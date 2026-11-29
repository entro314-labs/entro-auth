import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { entroAuth } from "../../auth/full";
import { getTestInstance } from "../../test-utils/test-instance";
import { outbox } from "../outbox";
import type { AccountEvent } from ".";
import { accountEvents } from ".";

const RECEIVER = "https://api.receiver.test/account-events";
const KEY = Buffer.from("account-events-signing-key");
const SECRET = `whsec_${KEY.toString("base64")}`;

interface Delivery {
	headers: Headers;
	body: string;
	event: AccountEvent;
}

/** Stands in for the receiving service and keeps what it was sent. */
function receiver(status = 200) {
	const deliveries: Delivery[] = [];
	const realFetch = globalThis.fetch;
	vi.stubGlobal(
		"fetch",
		async (input: RequestInfo | URL, init?: RequestInit) => {
			const url = input instanceof Request ? input.url : String(input);
			if (url !== RECEIVER) return realFetch(input, init);
			const body = String(init?.body);
			deliveries.push({
				headers: new Headers(init?.headers),
				body,
				event: JSON.parse(body) as AccountEvent,
			});
			return new Response(null, { status });
		},
	);
	return deliveries;
}

describe("account events", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	const instance = () =>
		getTestInstance({
			plugins: [accountEvents({ url: RECEIVER, secret: SECRET })],
		});

	const sessionOf = async (
		auth: Awaited<ReturnType<typeof instance>>["auth"],
		headers: Headers,
	) => {
		const session = await auth.api.getSession({ headers });
		if (!session) throw new Error("expected a session");
		return session;
	};

	it("tells the receiver when a sign-out ends the session, signed as Standard Webhooks", async () => {
		const deliveries = receiver();
		const { auth, signInWithTestUser } = await instance();
		const { headers } = await signInWithTestUser();
		const { session, user } = await sessionOf(auth, headers);

		await auth.api.signOut({ headers });

		expect(deliveries.map((delivery) => delivery.event)).toEqual([
			{ type: "session.ended", data: { id: session.id, user_id: user.id } },
		]);
		const [delivery] = deliveries;
		const id = delivery?.headers.get("webhook-id");
		const timestamp = delivery?.headers.get("webhook-timestamp");
		expect(id).toMatch(/^msg_/);
		expect(Math.abs(Date.now() / 1000 - Number(timestamp))).toBeLessThan(60);
		// The receiver's side of the check: HMAC-SHA256 over "id.timestamp.body"
		// with the key inside the secret.
		const expected = createHmac("sha256", KEY)
			.update(`${id}.${timestamp}.${delivery?.body}`)
			.digest("base64");
		expect(delivery?.headers.get("webhook-signature")).toBe(`v1,${expected}`);
	});

	it("names the one session that was revoked, and every session when all are", async () => {
		const deliveries = receiver();
		const { auth, signInWithTestUser } = await instance();
		const first = await signInWithTestUser();
		const second = await signInWithTestUser();
		const firstSession = await sessionOf(auth, first.headers);
		const secondSession = await sessionOf(auth, second.headers);

		await auth.api.revokeSession({
			headers: second.headers,
			body: { token: firstSession.session.token },
		});
		expect(deliveries.map((delivery) => delivery.event)).toEqual([
			{
				type: "session.ended",
				data: { id: firstSession.session.id, user_id: firstSession.user.id },
			},
		]);

		// Every session the person still has, whoever opened it.
		const live = await auth.api.listSessions({ headers: second.headers });
		expect(live.map((session) => session.id)).toContain(
			secondSession.session.id,
		);
		expect(live.length).toBeGreaterThan(1);
		deliveries.length = 0;
		await auth.api.revokeSessions({ headers: second.headers });

		const ended = deliveries.map((delivery) => delivery.event);
		expect(ended.every((event) => event.type === "session.ended")).toBe(true);
		expect(ended.map((event) => event.data.id).sort()).toEqual(
			live.map((session) => session.id).sort(),
		);
	});

	it("tells the receiver when the account is deleted, after its sessions", async () => {
		const deliveries = receiver();
		const { auth, signInWithTestUser } = await instance();
		const { headers } = await signInWithTestUser();
		const { session, user } = await sessionOf(auth, headers);

		const context = await auth.$context;
		await context.internalAdapter.deleteUser(user.id);

		const events = deliveries.map((delivery) => delivery.event);
		expect(events).toContainEqual({
			type: "session.ended",
			data: { id: session.id, user_id: user.id },
		});
		expect(events.at(-1)).toEqual({
			type: "user.deleted",
			data: { id: user.id },
		});
		expect(
			events.filter((event) => event.type === "user.deleted"),
		).toHaveLength(1);
	});

	it("still signs the person out when the receiver refuses the delivery", async () => {
		const deliveries = receiver(500);
		const { auth, signInWithTestUser } = await instance();
		const { headers } = await signInWithTestUser();

		await expect(auth.api.signOut({ headers })).resolves.toMatchObject({
			success: true,
		});

		expect(deliveries).toHaveLength(1);
		expect(await auth.api.getSession({ headers })).toBeNull();
	});

	it("sends nothing for a sign-out with no session", async () => {
		const deliveries = receiver();
		const { auth } = await instance();

		await auth.api.signOut({ headers: new Headers() });

		expect(deliveries).toHaveLength(0);
	});

	it("refuses a secret a receiver could not check", () => {
		expect(() =>
			accountEvents({ url: RECEIVER, secret: "not-a-webhook-secret" }),
		).toThrow(/whsec_/);
		expect(() =>
			accountEvents({ url: RECEIVER, secret: "whsec_not base64!" }),
		).toThrow(/whsec_/);
	});

	it("warns at start where ending a session deletes no row", async () => {
		const log = vi.fn();
		const auth = entroAuth({
			baseURL: "http://localhost:3000",
			secret: "account-events-test-secret-account-events-test",
			logger: { level: "warn", log },
			plugins: [accountEvents({ url: RECEIVER, secret: SECRET })],
		});
		await auth.$context;

		expect(
			log.mock.calls.some(
				([level, message]) =>
					level === "warn" &&
					String(message).includes("no `session.ended` event is sent"),
			),
		).toBe(true);
	});

	it("keeps a delivery the receiver refused and sends it again under the same id, when the outbox is there", async () => {
		const refused = receiver(503);
		const { auth, signInWithTestUser } = await getTestInstance({
			plugins: [outbox(), accountEvents({ url: RECEIVER, secret: SECRET })],
		});
		const { headers } = await signInWithTestUser();

		// The sign-out goes through whatever the receiver says.
		await expect(auth.api.signOut({ headers })).resolves.toMatchObject({
			success: true,
		});
		expect(refused).toHaveLength(1);

		vi.unstubAllGlobals();
		const taken = receiver();
		vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
		try {
			vi.setSystemTime(Date.now() + 31_000);
			expect(await auth.api.deliverOutbox({})).toMatchObject({
				delivered: 1,
				remaining: 0,
			});
		} finally {
			vi.useRealTimers();
		}

		const [first] = refused;
		const [again] = taken;
		expect(again?.event).toEqual(first?.event);
		expect(again?.headers.get("webhook-id")).toBe(
			first?.headers.get("webhook-id"),
		);
		// Signed anew for the time it was sent.
		const timestamp = again?.headers.get("webhook-timestamp");
		expect(Number(timestamp)).toBeGreaterThan(
			Number(first?.headers.get("webhook-timestamp")),
		);
		const expected = createHmac("sha256", KEY)
			.update(`${again?.headers.get("webhook-id")}.${timestamp}.${again?.body}`)
			.digest("base64");
		expect(again?.headers.get("webhook-signature")).toBe(`v1,${expected}`);
	});
});

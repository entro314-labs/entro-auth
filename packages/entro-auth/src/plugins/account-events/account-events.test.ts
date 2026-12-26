import { createHmac } from "node:crypto";
import type { EntroAuthPlugin } from "@entro-auth/core";
import { createAuthEndpoint } from "@entro-auth/core/api";
import {
	runWithRequestState,
	runWithTransaction,
} from "@entro-auth/core/context";
import { createOTP } from "@entro-auth/core/utils/otp";
import { afterEach, describe, expect, it, vi } from "vitest";
import { entroAuth } from "../../auth/full";
import { symmetricDecrypt } from "../../crypto";
import { convertSetCookieToCookie } from "../../test-utils/headers";
import { getTestInstance } from "../../test-utils/test-instance";
import { admin } from "../admin";
import { organization } from "../organization";
import { outbox } from "../outbox";
import { twoFactor } from "../two-factor";
import type { AccountEvent, AccountEventType, ReportedAccountEvent } from ".";
import { accountEvents, reportAccountEvent } from ".";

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

describe("account events: the catalogue", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	const PASSWORD = "a-password-for-events";

	/** Every delivery, checked as the receiver would: signed with the key. */
	function received(deliveries: Delivery[]) {
		return deliveries.map((delivery) => {
			const id = delivery.headers.get("webhook-id");
			const timestamp = delivery.headers.get("webhook-timestamp");
			const expected = createHmac("sha256", KEY)
				.update(`${id}.${timestamp}.${delivery.body}`)
				.digest("base64");
			expect(delivery.headers.get("webhook-signature")).toBe(`v1,${expected}`);
			return JSON.parse(delivery.body) as AccountEvent<AccountEventType>;
		});
	}

	function signUp(
		auth: {
			api: {
				signUpEmail: (input: {
					body: { email: string; password: string; name: string };
				}) => Promise<{ user: { id: string } }>;
			};
		},
		email: string,
	) {
		return auth.api.signUpEmail({
			body: { email, password: PASSWORD, name: "Person" },
		});
	}

	it("sends user.signed_up for a sign-up, with the user", async () => {
		const deliveries = receiver();
		const { auth } = await getTestInstance(
			{
				plugins: [
					accountEvents({
						url: RECEIVER,
						secret: SECRET,
						events: ["user.signed_up"],
					}),
				],
			},
			{ disableTestUser: true },
		);

		const { user } = await signUp(auth, "new@example.com");

		expect(received(deliveries)).toEqual([
			{
				type: "user.signed_up",
				data: {
					user: { id: user.id, email: "new@example.com", name: "Person" },
					metadata: {},
				},
			},
		]);
	});

	it("sends user.updated with the names of the fields and not their values", async () => {
		const deliveries = receiver();
		const { auth, signInWithTestUser } = await getTestInstance({
			plugins: [
				accountEvents({
					url: RECEIVER,
					secret: SECRET,
					events: ["user.updated"],
				}),
			],
		});
		const { headers } = await signInWithTestUser();
		const { user } = (await auth.api.getSession({ headers }))!;

		await auth.api.updateUser({
			headers,
			body: { name: "Renamed", image: "https://example.com/me.png" },
		});

		const events = received(deliveries);
		expect(events).toEqual([
			{
				type: "user.updated",
				data: {
					user: { id: user.id, email: user.email, name: "Renamed" },
					metadata: { fields: "image,name" },
				},
			},
		]);
		expect(JSON.stringify(events)).not.toContain("me.png");
	});

	it("sends user.email_verified when the address is verified", async () => {
		const deliveries = receiver();
		let token = "";
		const { auth } = await getTestInstance(
			{
				emailVerification: {
					async sendVerificationEmail(data) {
						token = data.token;
					},
				},
				plugins: [
					accountEvents({
						url: RECEIVER,
						secret: SECRET,
						events: ["user.email_verified"],
					}),
				],
			},
			{ disableTestUser: true },
		);
		const { user } = await signUp(auth, "verify@example.com");
		await auth.api.sendVerificationEmail({
			body: { email: "verify@example.com" },
		});

		await auth.api.verifyEmail({ query: { token } });

		expect(received(deliveries)).toEqual([
			{
				type: "user.email_verified",
				data: {
					user: { id: user.id, email: "verify@example.com", name: "Person" },
					metadata: {},
				},
			},
		]);
	});

	it("sends user.password_changed for a change and for a reset, never the password", async () => {
		const deliveries = receiver();
		let resetToken = "";
		const { auth, signInWithTestUser, testUser } = await getTestInstance({
			emailAndPassword: {
				enabled: true,
				async sendResetPassword(data) {
					resetToken = data.token;
				},
			},
			plugins: [
				accountEvents({
					url: RECEIVER,
					secret: SECRET,
					events: ["user.password_changed"],
				}),
			],
		});
		const { headers } = await signInWithTestUser();
		const { user } = (await auth.api.getSession({ headers }))!;

		await auth.api.changePassword({
			headers,
			body: { currentPassword: testUser.password, newPassword: PASSWORD },
		});
		await auth.api.requestPasswordReset({ body: { email: testUser.email } });
		await auth.api.resetPassword({
			body: { token: resetToken, newPassword: `${PASSWORD}-again` },
		});

		const events = received(deliveries);
		expect(events).toEqual([
			{
				type: "user.password_changed",
				data: {
					user: { id: user.id },
					metadata: { method: "change" },
				},
			},
			{
				type: "user.password_changed",
				data: { user: { id: user.id }, metadata: { method: "reset" } },
			},
		]);
		expect(deliveries.map((delivery) => delivery.body).join()).not.toContain(
			PASSWORD,
		);
	});

	it("sends two_factor.enabled and two_factor.disabled", async () => {
		const deliveries = receiver();
		const { auth, signInWithTestUser, testUser } = await getTestInstance({
			plugins: [
				twoFactor(),
				accountEvents({
					url: RECEIVER,
					secret: SECRET,
					events: ["two_factor.enabled", "two_factor.disabled"],
				}),
			],
		});
		const { headers } = await signInWithTestUser();
		const { user } = (await auth.api.getSession({ headers }))!;
		await auth.api.enableTwoFactor({
			body: { password: testUser.password },
			headers,
		});
		const context = await auth.$context;
		const record = await context.adapter.findOne<{ secret: string }>({
			model: "twoFactor",
			where: [{ field: "userId", value: user.id }],
		});
		const secret = await symmetricDecrypt({
			key: context.secret,
			data: record!.secret,
		});
		const verified = await auth.api.verifyTOTP({
			body: { code: await createOTP(secret).totp() },
			headers,
			asResponse: true,
		});
		// Turning two-factor on renews the session.
		const renewed = convertSetCookieToCookie(verified.headers);
		const after = await auth.api.disableTwoFactor({
			body: { password: testUser.password },
			headers: renewed,
			asResponse: true,
		});
		expect(after.status).toBe(200);

		const subject = { id: user.id, email: user.email, name: user.name };
		expect(received(deliveries)).toEqual([
			{ type: "two_factor.enabled", data: { user: subject, metadata: {} } },
			{ type: "two_factor.disabled", data: { user: subject, metadata: {} } },
		]);
		expect(deliveries.map((delivery) => delivery.body).join()).not.toContain(
			secret,
		);
	});

	it("sends session.created for a sign-in, and names the impersonating administrator", async () => {
		const deliveries = receiver();
		const { auth, signInWithTestUser } = await getTestInstance({
			plugins: [
				admin(),
				accountEvents({
					url: RECEIVER,
					secret: SECRET,
					events: ["session.created"],
				}),
			],
		});
		// The test user's sign-up made one before this.
		deliveries.length = 0;
		const { headers } = await signInWithTestUser();
		const { session, user } = (await auth.api.getSession({ headers }))!;
		expect(received(deliveries)).toEqual([
			{
				type: "session.created",
				data: { user: { id: user.id }, sessionId: session.id, metadata: {} },
			},
		]);

		const context = await auth.$context;
		await context.internalAdapter.updateUser(user.id, { role: "admin" });
		const target = await signUp(auth, "target@example.com");
		deliveries.length = 0;
		const impersonating = await auth.api.impersonateUser({
			headers,
			body: { userId: target.user.id },
		});

		expect(received(deliveries)).toEqual([
			{
				type: "session.created",
				data: {
					user: { id: target.user.id },
					sessionId: impersonating.session.id,
					metadata: { impersonatedBy: user.id },
				},
			},
		]);
	});

	it("sends user.banned and user.unbanned for an administrator's ban, and the password an administrator sets", async () => {
		const deliveries = receiver();
		const { auth, signInWithTestUser } = await getTestInstance({
			plugins: [
				admin(),
				accountEvents({
					url: RECEIVER,
					secret: SECRET,
					events: ["user.banned", "user.unbanned", "user.password_changed"],
				}),
			],
		});
		const { headers } = await signInWithTestUser();
		const adminId = (await auth.api.getSession({ headers }))!.user.id;
		const context = await auth.$context;
		await context.internalAdapter.updateUser(adminId, { role: "admin" });
		const { user } = await signUp(auth, "banned@example.com");
		const subject = {
			id: user.id,
			email: "banned@example.com",
			name: "Person",
		};

		await auth.api.banUser({
			headers,
			body: { userId: user.id, banReason: "spam", banExpiresIn: 3600 },
		});
		await auth.api.unbanUser({ headers, body: { userId: user.id } });
		await auth.api.setUserPassword({
			headers,
			body: { userId: user.id, newPassword: `${PASSWORD}-admin` },
		});

		const events = received(deliveries);
		expect(events).toEqual([
			{
				type: "user.banned",
				data: {
					user: subject,
					metadata: {
						actorId: adminId,
						reason: "spam",
						expiresAt: expect.any(String),
					},
				},
			},
			{
				type: "user.unbanned",
				data: { user: subject, metadata: { actorId: adminId } },
			},
			{
				type: "user.password_changed",
				data: {
					user: { id: user.id },
					metadata: { actorId: adminId, method: "admin" },
				},
			},
		]);
		const [banned] = events;
		expect(
			banned?.type === "user.banned" &&
				Math.abs(
					new Date(banned.data.metadata.expiresAt ?? 0).getTime() -
						(Date.now() + 3_600_000),
				),
		).toBeLessThan(60_000);
	});

	it("sends organization.member_added, member_role_changed and member_removed", async () => {
		const deliveries = receiver();
		let invitationId = "";
		const { auth, signInWithTestUser, signInWithUser } = await getTestInstance({
			plugins: [
				organization({
					async sendInvitationEmail(data) {
						invitationId = data.id;
					},
				}),
				accountEvents({
					url: RECEIVER,
					secret: SECRET,
					events: [
						"organization.member_added",
						"organization.member_removed",
						"organization.member_role_changed",
					],
				}),
			],
		});
		const { headers } = await signInWithTestUser();
		const ownerId = (await auth.api.getSession({ headers }))!.user.id;
		const added = await signUp(auth, "added@example.com");
		const invited = await signUp(auth, "invited@example.com");

		const created = await auth.api.createOrganization({
			headers,
			body: { name: "Acme", slug: "acme" },
		});
		const organizationId = created!.id;
		const member = await auth.api.addMember({
			body: { userId: added.user.id, organizationId, role: "member" },
		});
		await auth.api.updateMemberRole({
			headers,
			body: { memberId: member!.id, role: "admin", organizationId },
		});
		await auth.api.createInvitation({
			headers,
			body: { email: "invited@example.com", role: "member", organizationId },
		});
		const guest = await signInWithUser("invited@example.com", PASSWORD);
		await auth.api.acceptInvitation({
			headers: guest.headers,
			body: { invitationId },
		});
		await auth.api.removeMember({
			headers,
			body: { memberIdOrEmail: member!.id, organizationId },
		});

		expect(received(deliveries)).toEqual([
			{
				type: "organization.member_added",
				data: {
					user: { id: ownerId },
					organizationId,
					metadata: { role: "owner", via: "create" },
				},
			},
			{
				type: "organization.member_added",
				data: {
					user: { id: added.user.id },
					organizationId,
					metadata: { role: "member", via: "add" },
				},
			},
			{
				type: "organization.member_role_changed",
				data: {
					user: { id: added.user.id },
					organizationId,
					metadata: { actorId: ownerId, role: "admin" },
				},
			},
			{
				type: "organization.member_added",
				data: {
					user: { id: invited.user.id },
					organizationId,
					metadata: { role: "member", via: "invitation" },
				},
			},
			{
				type: "organization.member_removed",
				data: {
					user: { id: added.user.id },
					organizationId,
					metadata: { actorId: ownerId, role: "admin" },
				},
			},
		]);
	});

	it("sends only the events it was asked for", async () => {
		const deliveries = receiver();
		const { auth, signInWithTestUser } = await getTestInstance({
			plugins: [
				accountEvents({
					url: RECEIVER,
					secret: SECRET,
					events: ["user.updated"],
				}),
			],
		});
		// A sign-in, a sign-out and a new account: none of them asked for.
		const { headers } = await signInWithTestUser();
		await signUp(auth, "unasked@example.com");
		await auth.api.updateUser({ headers, body: { name: "Asked" } });
		await auth.api.signOut({ headers });

		expect(received(deliveries).map((event) => event.type)).toEqual([
			"user.updated",
		]);
	});

	it("refuses an event that does not exist", () => {
		expect(() =>
			accountEvents({
				url: RECEIVER,
				secret: SECRET,
				events: ["user.renamed" as AccountEventType],
			}),
		).toThrow(/user\.renamed/);
	});
});

describe("account events: attributing a change to the right account", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	const EVENTS: AccountEventType[] = [
		"user.updated",
		"user.banned",
		"user.unbanned",
	];

	/** Writes made in one request, without a route: the request scope alone. */
	const inOneRequest = <T>(work: () => Promise<T>) =>
		runWithRequestState(new WeakMap(), work);

	async function people(extra: EntroAuthPlugin[] = []) {
		const deliveries = receiver();
		const instance = await getTestInstance(
			{
				plugins: [
					admin(),
					accountEvents({ url: RECEIVER, secret: SECRET, events: EVENTS }),
					...extra,
				],
			},
			{ disableTestUser: true },
		);
		const make = async (email: string) =>
			(
				await instance.auth.api.signUpEmail({
					body: { email, password: "a-password-for-events", name: "P" },
				})
			).user;
		const other = await make("other@example.com");
		const target = await make("target@example.com");
		const context = await instance.auth.$context;
		return { ...instance, deliveries, other, target, context };
	}

	const eventsFor = (deliveries: Delivery[], id: string) =>
		deliveries
			.map((delivery) => delivery.event as AccountEvent<AccountEventType>)
			.filter((event) => "user" in event.data && event.data.user.id === id);

	it("outside a request, a write that matched no row lends its change to no later write", async () => {
		const { deliveries, target, context } = await people();

		await context.internalAdapter.updateUser("no-such-id", { banned: false });
		await context.internalAdapter.updateUser(target.id, { name: "Target" });

		expect(eventsFor(deliveries, target.id).map((event) => event.type)).toEqual(
			["user.updated"],
		);
	});

	it("in a request, a write another plugin refused lends its change to no later write", async () => {
		const veto = {
			id: "veto",
			init: () => ({
				options: {
					databaseHooks: {
						user: {
							update: {
								before: async (data: Record<string, unknown>) =>
									data.banned === false ? false : undefined,
							},
						},
					},
				},
			}),
		} satisfies EntroAuthPlugin;
		const { deliveries, other, target, context } = await people([veto]);

		await inOneRequest(async () => {
			await context.internalAdapter.updateUser(other.id, { banned: false });
			await context.internalAdapter.updateUser(target.id, { name: "Target" });
		});

		expect(eventsFor(deliveries, target.id).map((event) => event.type)).toEqual(
			["user.updated"],
		);
		expect(eventsFor(deliveries, other.id)).toEqual([]);
	});

	it("in a request, a write that matched no row lends its change to no later write", async () => {
		const { deliveries, target, context } = await people();

		await inOneRequest(async () => {
			await context.internalAdapter.updateUser("no-such-id", { banned: false });
			await context.internalAdapter.updateUser(target.id, { name: "Target" });
		});

		expect(eventsFor(deliveries, target.id).map((event) => event.type)).toEqual(
			["user.updated"],
		);
	});

	it("two accounts written in one transaction never get each other's change", async () => {
		const { deliveries, other, target, context } = await people();

		await inOneRequest(() =>
			runWithTransaction(context.adapter, async () => {
				await context.internalAdapter.updateUser(other.id, { banned: true });
				await context.internalAdapter.updateUser(target.id, { name: "Target" });
			}),
		);

		const forTarget = eventsFor(deliveries, target.id);
		expect(forTarget.map((event) => event.type)).toEqual(["user.updated"]);
		// Nothing says the target was banned.
		expect(JSON.stringify(forTarget)).not.toContain("banned");
		// The other account's own ban is reported as its own.
		expect(eventsFor(deliveries, other.id).map((event) => event.type)).toEqual([
			"user.banned",
			"user.updated",
		]);
	});

	/**
	 * The writes an SSO sign-in makes to one account in one transaction: the
	 * address marked verified, a lapsed ban lifted, the profile updated.
	 */
	const ssoWrites = (
		context: {
			internalAdapter: {
				updateUser: (
					id: string,
					data: Record<string, unknown>,
				) => Promise<unknown>;
			};
		},
		id: string,
	) => [
		() => context.internalAdapter.updateUser(id, { emailVerified: true }),
		() =>
			context.internalAdapter.updateUser(id, {
				banned: false,
				banReason: null,
				banExpires: null,
			}),
		() => context.internalAdapter.updateUser(id, { name: "From IdP" }),
	];

	const SSO_EVENTS = [
		{ type: "user.email_verified", metadata: {} },
		{ type: "user.unbanned", metadata: {} },
		{
			type: "user.updated",
			metadata: { fields: "banExpires,banReason,banned" },
		},
		{ type: "user.updated", metadata: { fields: "name" } },
	];

	it("pairs each of several writes to one account in one transaction with its own change", async () => {
		const deliveries = receiver();
		const instance = await getTestInstance(
			{
				plugins: [
					admin(),
					accountEvents({
						url: RECEIVER,
						secret: SECRET,
						events: [...EVENTS, "user.email_verified"],
					}),
				],
			},
			{ disableTestUser: true },
		);
		const context = await instance.auth.$context;
		const { user } = await instance.auth.api.signUpEmail({
			body: {
				email: "sso@example.com",
				password: "a-password-for-events",
				name: "S",
			},
		});
		await context.internalAdapter.updateUser(user.id, { banned: true });
		deliveries.length = 0;

		await inOneRequest(() =>
			runWithTransaction(context.adapter, async () => {
				for (const write of ssoWrites(context, user.id)) await write();
			}),
		);

		expect(
			deliveries
				.map((delivery) => delivery.event as AccountEvent<AccountEventType>)
				.map((event) => ({
					type: event.type,
					metadata: "metadata" in event.data ? event.data.metadata : null,
				})),
		).toEqual(SSO_EVENTS);
	});

	it("pairs the writes of a transaction the adapter ran twice once each", async () => {
		const deliveries = receiver();
		const instance = await getTestInstance(
			{
				plugins: [
					admin(),
					accountEvents({
						url: RECEIVER,
						secret: SECRET,
						events: [...EVENTS, "user.email_verified"],
					}),
				],
			},
			{ disableTestUser: true },
		);
		const context = await instance.auth.$context;
		const { user } = await instance.auth.api.signUpEmail({
			body: {
				email: "retry@example.com",
				password: "a-password-for-events",
				name: "R",
			},
		});
		await context.internalAdapter.updateUser(user.id, { banned: true });
		deliveries.length = 0;
		// As an adapter does after a transient abort: the first attempt runs
		// every write, then rolls back, and the callback runs again.
		const retrying: typeof context.adapter = {
			...context.adapter,
			transaction: async (callback) => {
				await context.adapter
					.transaction(async (trx) => {
						await callback(trx);
						throw new Error("transient abort");
					})
					.catch(() => {});
				return context.adapter.transaction(callback);
			},
		};

		await inOneRequest(() =>
			runWithTransaction(retrying, async () => {
				for (const write of ssoWrites(context, user.id)) await write();
			}),
		);

		expect(
			deliveries
				.map((delivery) => delivery.event as AccountEvent<AccountEventType>)
				.map((event) => ({
					type: event.type,
					metadata: "metadata" in event.data ? event.data.metadata : null,
				})),
		).toEqual(SSO_EVENTS);
	});

	it("strips control characters from free text and caps its length", async () => {
		const deliveries = receiver();
		const { auth, signInWithTestUser } = await getTestInstance({
			plugins: [
				admin(),
				accountEvents({
					url: RECEIVER,
					secret: SECRET,
					events: ["user.banned"],
				}),
			],
		});
		const { headers } = await signInWithTestUser();
		const adminId = (await auth.api.getSession({ headers }))!.user.id;
		const context = await auth.$context;
		await context.internalAdapter.updateUser(adminId, { role: "admin" });
		const { user } = await auth.api.signUpEmail({
			body: {
				email: "noisy@example.com",
				password: "a-password-for-events",
				name: "\u202eevil\u001b[2J",
			},
		});

		await auth.api.banUser({
			headers,
			body: {
				userId: user.id,
				banReason: `\u001b[31mspam\u0007${"x".repeat(5000)}`,
			},
		});

		const [banned] = deliveries.map(
			(delivery) => delivery.event as AccountEvent<AccountEventType>,
		);
		expect(banned?.type).toBe("user.banned");
		if (banned?.type !== "user.banned") return;
		expect(banned.data.user.name).toBe("evil[2J");
		expect(banned.data.metadata.reason?.startsWith("[31mspam")).toBe(true);
		expect(banned.data.metadata.reason).toHaveLength(512);
		expect(deliveries[0]?.body).not.toMatch(/\\u001b|\\u0007|\\u202e/);
	});

	it("with the default events, an organization request reads no session of its own", async () => {
		const countLookups = async (plugins: EntroAuthPlugin[]) => {
			const { auth, signInWithTestUser } = await getTestInstance({
				plugins: [organization(), ...plugins],
			});
			const { headers } = await signInWithTestUser();
			const context = await auth.$context;
			const findSession = vi.spyOn(context.internalAdapter, "findSession");
			await auth.api.createOrganization({
				headers,
				body: { name: "Count", slug: "count" },
			});
			return findSession.mock.calls.length;
		};
		receiver();

		const without = await countLookups([]);
		const withDefaults = await countLookups([
			accountEvents({ url: RECEIVER, secret: SECRET }),
		]);

		expect(withDefaults).toBe(without);
	});

	describe("the written data decides", () => {
		const typesFor = (deliveries: Delivery[], id: string) =>
			eventsFor(deliveries, id).map((event) =>
				event.type === "user.updated"
					? `user.updated ${event.data.metadata.fields ?? "(no fields)"}`
					: event.type,
			);

		it("outside any request, a ban is reported as a ban", async () => {
			const { deliveries, target, context } = await people();

			await context.internalAdapter.updateUser(target.id, { banned: true });

			expect(typesFor(deliveries, target.id)).toEqual([
				"user.banned",
				"user.updated banned",
			]);
		});

		it("two writes running at once in one request each report their own change", async () => {
			const { deliveries, other, target, context } = await people();

			await inOneRequest(() =>
				Promise.all([
					context.internalAdapter.updateUser(other.id, { banned: true }),
					context.internalAdapter.updateUser(target.id, { name: "Target" }),
				]),
			);

			expect(typesFor(deliveries, other.id)).toEqual([
				"user.banned",
				"user.updated banned",
			]);
			expect(typesFor(deliveries, target.id)).toEqual(["user.updated name"]);
		});

		it("a write after one another plugin refused still reports its change", async () => {
			const veto = {
				id: "veto-names",
				init: () => ({
					options: {
						databaseHooks: {
							user: {
								update: {
									before: async (data: Record<string, unknown>) =>
										data.name === "Refused" ? false : undefined,
								},
							},
						},
					},
				}),
			} satisfies EntroAuthPlugin;
			const { deliveries, other, target, context } = await people([veto]);

			await inOneRequest(async () => {
				await context.internalAdapter.updateUser(other.id, { name: "Refused" });
				await context.internalAdapter.updateUser(target.id, { banned: true });
			});

			expect(typesFor(deliveries, target.id)).toEqual([
				"user.banned",
				"user.updated banned",
			]);
			expect(eventsFor(deliveries, other.id)).toEqual([]);
		});

		it("reports what another plugin's before hook made the write", async () => {
			// A plugin that turns a rename it does not allow into a ban.
			const rewrite = {
				id: "rename-to-ban",
				init: () => ({
					options: {
						databaseHooks: {
							user: {
								update: {
									before: async (data: Record<string, unknown>) =>
										data.name === "Forbidden"
											? { data: { banned: true, banReason: "renamed" } }
											: undefined,
								},
							},
						},
					},
				}),
			} satisfies EntroAuthPlugin;
			const { deliveries, target, context } = await people([rewrite]);

			await inOneRequest(() =>
				context.internalAdapter.updateUser(target.id, { name: "Forbidden" }),
			);

			expect(typesFor(deliveries, target.id)).toEqual([
				"user.banned",
				"user.updated banReason,banned,name",
			]);
		});

		it("names the user whose password server code wrote directly", async () => {
			const deliveries = receiver();
			const { auth, signInWithTestUser } = await getTestInstance({
				plugins: [
					accountEvents({
						url: RECEIVER,
						secret: SECRET,
						events: ["user.password_changed"],
					}),
				],
			});
			const { headers } = await signInWithTestUser();
			const { user } = (await auth.api.getSession({ headers }))!;
			const context = await auth.$context;

			await context.internalAdapter.updatePassword(
				user.id,
				await context.password.hash("a-new-password-123"),
			);

			expect(deliveries.map((delivery) => delivery.event)).toEqual([
				{
					type: "user.password_changed",
					data: { user: { id: user.id }, metadata: {} },
				},
			]);
		});
	});

	it("sends one event for a change that writes several credential accounts", async () => {
		const deliveries = receiver();
		const { auth, signInWithTestUser, testUser } = await getTestInstance({
			plugins: [
				accountEvents({
					url: RECEIVER,
					secret: SECRET,
					events: ["user.password_changed"],
				}),
			],
		});
		const { headers } = await signInWithTestUser();
		const { user } = (await auth.api.getSession({ headers }))!;
		const { internalAdapter, password } = await auth.$context;
		await internalAdapter.linkAccount({
			userId: user.id,
			providerId: "credential",
			accountId: user.id,
			password: await password.hash("another-password-123"),
		});
		deliveries.splice(0);

		await auth.api.changePassword({
			headers,
			body: {
				currentPassword: testUser.password,
				newPassword: "a-new-password-123",
			},
		});

		const hashes = (await internalAdapter.findAccounts(user.id)).map(
			(account) => account.password,
		);
		expect(hashes).toHaveLength(2);
		expect(new Set(hashes).size).toBe(1);
		expect(deliveries.map(({ event }) => event.type)).toEqual([
			"user.password_changed",
		]);
	});

	describe("only what was stored", () => {
		it("sends nothing for a password write that matched no account", async () => {
			const deliveries = receiver();
			const { auth } = await getTestInstance(
				{
					plugins: [
						accountEvents({
							url: RECEIVER,
							secret: SECRET,
							events: ["user.password_changed"],
						}),
					],
				},
				{ disableTestUser: true },
			);
			const context = await auth.$context;

			await context.internalAdapter.updatePassword(
				"nobody",
				await context.password.hash("a-password-for-nobody"),
			);

			expect(deliveries).toEqual([]);
		});

		it("sends no ban or two-factor event where the schema has no such field", async () => {
			const deliveries = receiver();
			// Neither the admin nor the two-factor plugin: no such columns.
			const { auth } = await getTestInstance(
				{
					plugins: [
						accountEvents({
							url: RECEIVER,
							secret: SECRET,
							events: ["user.banned", "user.updated", "two_factor.enabled"],
						}),
					],
				},
				{ disableTestUser: true },
			);
			const context = await auth.$context;
			const { user } = await auth.api.signUpEmail({
				body: {
					email: "plain@example.com",
					password: "a-password-123",
					name: "P",
				},
			});

			await context.internalAdapter.updateUser(user.id, {
				banned: true,
				twoFactorEnabled: true,
				name: "Stored",
			});

			expect(
				deliveries.map((delivery) => {
					const event = delivery.event as AccountEvent<AccountEventType>;
					return event.type === "user.updated"
						? `user.updated ${event.data.metadata.fields}`
						: event.type;
				}),
			).toEqual(["user.updated name"]);
		});

		it("sends what another plugin reports, to a receiver that subscribed to it", async () => {
			const deliveries = receiver();
			const event: ReportedAccountEvent = {
				type: "identity.verification_decided",
				data: {
					user: { id: "u1" },
					metadata: {
						provider: "test",
						verificationId: "v1",
						purpose: "age_check",
						outcome: "approved",
					},
				},
			};
			const verifier = {
				id: "verifier",
				endpoints: {
					decide: createAuthEndpoint(
						"/verifier/decide",
						{ method: "POST" },
						async (ctx) => {
							await reportAccountEvent(ctx, event);
							return ctx.json({ ok: true });
						},
					),
				},
			} satisfies EntroAuthPlugin;
			const decide = async (events?: AccountEventType[]) => {
				const { auth } = await getTestInstance({
					plugins: [
						verifier,
						...(events
							? [accountEvents({ url: RECEIVER, secret: SECRET, events })]
							: []),
					],
				});
				expect(await auth.api.decide()).toEqual({ ok: true });
			};

			await decide();
			await decide(["session.ended"]);
			expect(deliveries).toEqual([]);

			await decide(["identity.verification_decided"]);
			expect(deliveries.map((delivery) => delivery.event)).toEqual([event]);
		});

		it("sends no user.unbanned when an administrator unbans a user who is not banned", async () => {
			const deliveries = receiver();
			const { auth, signInWithTestUser } = await getTestInstance({
				plugins: [
					admin(),
					accountEvents({
						url: RECEIVER,
						secret: SECRET,
						events: ["user.unbanned"],
					}),
				],
			});
			const { headers } = await signInWithTestUser();
			const adminId = (await auth.api.getSession({ headers }))!.user.id;
			const context = await auth.$context;
			await context.internalAdapter.updateUser(adminId, { role: "admin" });
			const { user } = await auth.api.signUpEmail({
				body: {
					email: "free@example.com",
					password: "a-password-123",
					name: "F",
				},
			});

			const answer = await auth.api.unbanUser({
				headers,
				body: { userId: user.id },
			});

			expect(answer.user).toMatchObject({ id: user.id, banned: false });
			expect(deliveries).toEqual([]);
		});
	});
});

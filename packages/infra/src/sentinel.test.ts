import { magicLink } from "entro-auth/plugins";
import { getTestInstance } from "entro-auth/test";
import { describe, expect, it, vi } from "vitest";
import { errorAnswer, fakeService } from "./fake-service";
import type { SentinelOptions } from "./sentinel";
import { sentinel } from "./sentinel";

const BASE = "http://localhost:3000/api/auth";
const PASSWORD = "correct-horse-battery";

function post(
	auth: { handler: (request: Request) => Promise<Response> },
	path: string,
	body: unknown,
) {
	return auth.handler(
		new Request(`${BASE}${path}`, {
			method: "POST",
			headers: {
				"content-type": "application/json",
				origin: "http://localhost:3000",
				"user-agent": "Vitest/1.0",
				"x-vercel-ip-country": "de",
				"x-forwarded-for": "198.51.100.4",
			},
			body: JSON.stringify(body),
		}),
	);
}

const decision = (value: "allow" | "block", reasons: string[] = []) =>
	Response.json({ decision: value, reasons, requestId: "req_42" });

async function setup(
	options: {
		answer?: Parameters<typeof fakeService>[0];
		sentinel?: Omit<SentinelOptions, "fetch">;
		withKey?: boolean;
	} = {},
) {
	const service = fakeService(options.answer);
	const logs: { level: string; message: string }[] = [];
	const sentLinks: string[] = [];
	const instance = await getTestInstance(
		{
			logger: {
				level: "warn",
				log: (level, message) => {
					logs.push({ level, message });
				},
			},
			plugins: [
				sentinel({
					...(options.withKey === false ? {} : { apiKey: "ei_test" }),
					fetch: service.fetch,
					...options.sentinel,
				}),
				magicLink({
					async sendMagicLink({ email }) {
						sentLinks.push(email);
					},
				}),
			],
		},
		{ disableTestUser: true },
	);
	const checks = () =>
		service.requests.filter(
			(request) => request.path === "/infra/v1/sentinel/check",
		);
	return { ...instance, service, logs, sentLinks, checks };
}

async function userExists(
	auth: Awaited<ReturnType<typeof setup>>["auth"],
	email: string,
) {
	const context = await auth.$context;
	return Boolean(await context.internalAdapter.findUserByEmail(email));
}

describe("sentinel()", () => {
	it("refuses a sign-up the service blocks, before the user is created", async () => {
		const { auth, checks } = await setup({
			answer: (request) =>
				request.path === "/infra/v1/sentinel/check"
					? decision("block", ["disposable_email"])
					: undefined,
		});

		const response = await post(auth, "/sign-up/email", {
			email: "Ada@Mailinator.com",
			password: PASSWORD,
			name: "Ada",
		});

		expect(response.status).toBe(403);
		expect(await response.json()).toMatchObject({ code: "SENTINEL_BLOCKED" });
		expect(await userExists(auth, "ada@mailinator.com")).toBe(false);
		expect(checks()).toHaveLength(1);
		expect(checks()[0]?.body).toEqual({
			action: "sign-up",
			email: "ada@mailinator.com",
			ip: "198.51.100.4",
			userAgent: "Vitest/1.0",
			country: "DE",
		});
		expect(checks()[0]?.text).not.toContain(PASSWORD);
	});

	it("lets an allowed sign-in through and reports the decision", async () => {
		const onDecision = vi.fn();
		const { auth, checks } = await setup({ sentinel: { onDecision } });
		await post(auth, "/sign-up/email", {
			email: "ada@example.com",
			password: PASSWORD,
			name: "Ada",
		});

		const response = await post(auth, "/sign-in/email", {
			email: "ada@example.com",
			password: PASSWORD,
		});

		expect(response.status).toBe(200);
		expect(checks().map((check) => check.body)).toMatchObject([
			{ action: "sign-up" },
			{ action: "sign-in", email: "ada@example.com" },
		]);
		expect(onDecision).toHaveBeenLastCalledWith(
			{ decision: "allow", reasons: [], requestId: "req_1" },
			expect.objectContaining({ action: "sign-in", path: "/sign-in/email" }),
		);
	});

	it("asks about a magic link as a sign-up for a new address and a sign-in for a known one", async () => {
		const { auth, checks, sentLinks } = await setup();
		await post(auth, "/sign-up/email", {
			email: "ada@example.com",
			password: PASSWORD,
			name: "Ada",
		});

		await post(auth, "/sign-in/magic-link", { email: "ada@example.com" });
		await post(auth, "/sign-in/magic-link", { email: "grace@example.com" });

		expect(sentLinks).toEqual(["ada@example.com", "grace@example.com"]);
		expect(
			checks()
				.slice(1)
				.map((check) => check.body),
		).toMatchObject([
			{ action: "sign-in", email: "ada@example.com" },
			{ action: "sign-up", email: "grace@example.com" },
		]);
	});

	it("does not ask about an action that is turned off", async () => {
		const { auth, checks } = await setup({
			sentinel: { actions: ["sign-up"] },
		});
		await post(auth, "/sign-up/email", {
			email: "ada@example.com",
			password: PASSWORD,
			name: "Ada",
		});

		const response = await post(auth, "/sign-in/email", {
			email: "ada@example.com",
			password: PASSWORD,
		});

		expect(response.status).toBe(200);
		expect(checks().map((check) => check.body)).toMatchObject([
			{ action: "sign-up" },
		]);
	});

	it("fails open by default: an error lets the request through and is logged", async () => {
		const { auth, checks, logs } = await setup({
			answer: () => errorAnswer(500, "internal", "down"),
		});

		const response = await post(auth, "/sign-up/email", {
			email: "ada@example.com",
			password: PASSWORD,
			name: "Ada",
		});

		expect(checks()).toHaveLength(1);
		expect(response.status).toBe(200);
		expect(await userExists(auth, "ada@example.com")).toBe(true);
		expect(
			logs.filter(
				(log) =>
					log.level === "warn" &&
					log.message.includes(
						"/sign-up/email was let through unchecked: down",
					),
			),
		).toHaveLength(1);
	});

	it("fails open on a timeout", async () => {
		const { auth, logs } = await setup({
			sentinel: {
				apiOptions: { timeout: 50 },
			},
			answer: () => new Promise<Response>(() => {}),
		});
		const response = await post(auth, "/sign-up/email", {
			email: "ada@example.com",
			password: PASSWORD,
			name: "Ada",
		});
		expect(response.status).toBe(200);
		expect(
			logs.some((log) => log.message.includes("did not answer within 50 ms")),
		).toBe(true);
	});

	it("fails closed when asked to: an error refuses the request", async () => {
		const { auth, checks } = await setup({
			sentinel: { failOpen: false },
			answer: () => errorAnswer(500, "internal", "down"),
		});

		const response = await post(auth, "/sign-up/email", {
			email: "ada@example.com",
			password: PASSWORD,
			name: "Ada",
		});

		expect(checks()).toHaveLength(1);
		expect(response.status).toBe(503);
		expect(await response.json()).toMatchObject({
			code: "SENTINEL_UNAVAILABLE",
		});
		expect(await userExists(auth, "ada@example.com")).toBe(false);
	});
});

describe("sentinel() without a key", () => {
	it("lets requests through unchecked, after one warning, when it fails open", async () => {
		vi.stubEnv("ENTRO_AUTH_API_KEY", "");
		const { auth, service, logs } = await setup({ withKey: false });
		const response = await post(auth, "/sign-up/email", {
			email: "ada@example.com",
			password: PASSWORD,
			name: "Ada",
		});
		expect(response.status).toBe(200);
		expect(service.requests).toEqual([]);
		expect(
			logs.filter((log) => log.message.includes("sentinel: no API key")),
		).toHaveLength(1);
		vi.unstubAllEnvs();
	});

	it("refuses checked requests when it fails closed", async () => {
		vi.stubEnv("ENTRO_AUTH_API_KEY", "");
		const { auth, service } = await setup({
			withKey: false,
			sentinel: { failOpen: false },
		});
		const response = await post(auth, "/sign-up/email", {
			email: "ada@example.com",
			password: PASSWORD,
			name: "Ada",
		});
		expect(response.status).toBe(503);
		expect(service.requests).toEqual([]);
		vi.unstubAllEnvs();
	});
});

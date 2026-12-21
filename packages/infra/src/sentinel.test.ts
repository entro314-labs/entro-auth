import { genericOAuth, magicLink } from "entro-auth/plugins";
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
	auth: {
		$context: Promise<{
			internalAdapter: { findUserByEmail(email: string): Promise<unknown> };
		}>;
	},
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

describe("sentinel() and provider sign-ins", () => {
	let providerEmail = "ada@example.com";

	async function providerSetup(
		answer?: Parameters<typeof fakeService>[0],
		failOpen?: boolean,
	) {
		const service = fakeService(answer);
		const { auth } = await getTestInstance(
			{
				plugins: [
					sentinel({ apiKey: "ei_test", fetch: service.fetch, failOpen }),
					genericOAuth({
						config: [
							{
								providerId: "acme",
								clientId: "acme-client",
								clientSecret: "acme-secret",
								authorizationUrl: "https://idp.example.com/authorize",
								tokenUrl: "https://idp.example.com/token",
								getToken: async () => ({ accessToken: "acme-access" }),
								getUserInfo: async () => ({
									id: `acme-${providerEmail}`,
									email: providerEmail,
									name: "Ada",
									emailVerified: true,
								}),
							},
						],
					}),
				],
			},
			{ disableTestUser: true },
		);
		const checks = () =>
			service.requests.filter(
				(request) => request.path === "/infra/v1/sentinel/check",
			);
		return { auth, service, checks };
	}

	/** Starts at `/sign-in/social` and comes back to `/callback/acme`. */
	async function signInWithAcme(
		auth: Awaited<ReturnType<typeof providerSetup>>["auth"],
	) {
		const start = await post(auth, "/sign-in/social", {
			provider: "acme",
			callbackURL: "/dashboard",
			errorCallbackURL: "/auth-error",
		});
		expect(start.status).toBe(200);
		const { url } = (await start.json()) as { url: string };
		const state = new URL(url).searchParams.get("state") ?? "";
		const cookie = start.headers
			.getSetCookie()
			.map((value) => value.split(";")[0])
			.join("; ");
		return auth.handler(
			new Request(
				`${BASE}/callback/acme?code=abc&state=${encodeURIComponent(state)}`,
				{
					headers: {
						cookie,
						"user-agent": "Vitest/1.0",
						"x-forwarded-for": "198.51.100.4",
					},
				},
			),
		);
	}

	it("asks once, with the provider's address, for a sign-up and then a sign-in", async () => {
		providerEmail = "Ada@Example.com";
		const { auth, checks } = await providerSetup();

		const first = await signInWithAcme(auth);
		const second = await signInWithAcme(auth);

		expect(first.status).toBe(302);
		expect(first.headers.get("location")).not.toContain("error=");
		expect(second.headers.get("location")).not.toContain("error=");
		// The start at /sign-in/social asks nothing: the address is not known there.
		expect(checks().map((check) => check.body)).toEqual([
			{
				action: "sign-up",
				email: "ada@example.com",
				ip: "198.51.100.4",
				userAgent: "Vitest/1.0",
			},
			{
				action: "sign-in",
				email: "ada@example.com",
				ip: "198.51.100.4",
				userAgent: "Vitest/1.0",
			},
		]);
	});

	it("sends a blocked provider sign-up to the error page with the code, creating no user", async () => {
		providerEmail = "grace@mailinator.com";
		const { auth, checks } = await providerSetup((request) =>
			request.path === "/infra/v1/sentinel/check"
				? decision("block", ["disposable_email"])
				: undefined,
		);

		const response = await signInWithAcme(auth);

		expect(checks()).toHaveLength(1);
		expect(response.status).toBe(302);
		const location = new URL(
			response.headers.get("location") ?? "",
			"http://localhost:3000",
		);
		expect(location.pathname).toBe("/auth-error");
		expect(location.searchParams.get("error")).toBe("SENTINEL_BLOCKED");
		expect(response.headers.getSetCookie().join(";")).not.toContain(
			"entro-auth.session_token=",
		);
		expect(await userExists(auth, "grace@mailinator.com")).toBe(false);
	});

	it("lets a provider sign-up through when the service fails, by default", async () => {
		providerEmail = "ada@example.com";
		const { auth, checks } = await providerSetup((request) =>
			request.path === "/infra/v1/sentinel/check"
				? errorAnswer(500, "internal", "down")
				: undefined,
		);

		const response = await signInWithAcme(auth);

		expect(checks()).toHaveLength(1);
		expect(response.headers.get("location")).not.toContain("error=");
		expect(await userExists(auth, "ada@example.com")).toBe(true);
	});

	it("ends a provider sign-up on the error page when the service fails and failOpen is false", async () => {
		providerEmail = "ada@example.com";
		const { auth, checks } = await providerSetup(
			(request) =>
				request.path === "/infra/v1/sentinel/check"
					? errorAnswer(500, "internal", "down")
					: undefined,
			false,
		);

		const response = await signInWithAcme(auth);

		expect(checks()).toHaveLength(1);
		const location = new URL(
			response.headers.get("location") ?? "",
			"http://localhost:3000",
		);
		expect(location.searchParams.get("error")).toBe("SENTINEL_UNAVAILABLE");
		expect(await userExists(auth, "ada@example.com")).toBe(false);
	});

	it("sends a blocked provider sign-in to the error page without a session", async () => {
		providerEmail = "ada@example.com";
		let block = false;
		const { auth, checks } = await providerSetup((request) =>
			request.path === "/infra/v1/sentinel/check" && block
				? decision("block", ["impossible_travel"])
				: undefined,
		);
		await signInWithAcme(auth);
		block = true;

		const response = await signInWithAcme(auth);

		expect(
			checks().map((check) => Reflect.get(Object(check.body), "action")),
		).toEqual(["sign-up", "sign-in"]);
		const location = new URL(
			response.headers.get("location") ?? "",
			"http://localhost:3000",
		);
		expect(location.searchParams.get("error")).toBe("SENTINEL_BLOCKED");
		expect(response.headers.getSetCookie().join(";")).not.toContain(
			"entro-auth.session_token=",
		);
	});
});

/** An ID token whose claims name Ada; its signature is not checked here. */
function unsignedIdToken() {
	const part = (value: object) =>
		btoa(JSON.stringify(value))
			.replaceAll("+", "-")
			.replaceAll("/", "_")
			.replace(/=+$/, "");
	return [
		part({ alg: "RS256", typ: "JWT" }),
		part({
			iss: "https://accounts.google.com",
			aud: "google-client",
			sub: "google-ada",
			email: "Ada@Example.com",
			email_verified: true,
			name: "Ada",
			iat: Math.floor(Date.now() / 1000),
			exp: Math.floor(Date.now() / 1000) + 3600,
		}),
		"signature",
	].join(".");
}

describe("sentinel() and ID-token sign-ins", () => {
	async function idTokenSetup(answer?: Parameters<typeof fakeService>[0]) {
		const service = fakeService(answer);
		const { auth } = await getTestInstance(
			{
				socialProviders: {
					google: {
						clientId: "google-client",
						clientSecret: "google-secret",
						// The token's signature is the provider's business; here it passes.
						verifyIdToken: async () => true,
					},
				},
				plugins: [sentinel({ apiKey: "ei_test", fetch: service.fetch })],
			},
			{ disableTestUser: true },
		);
		const checks = () =>
			service.requests.filter(
				(request) => request.path === "/infra/v1/sentinel/check",
			);
		const signIn = () =>
			post(auth, "/sign-in/social", {
				provider: "google",
				idToken: { token: unsignedIdToken() },
			});
		return { auth, checks, signIn };
	}

	it("asks with the address the provider gives, once for the sign-up and once for a later sign-in", async () => {
		const { checks, signIn } = await idTokenSetup();

		expect((await signIn()).status).toBe(200);
		expect((await signIn()).status).toBe(200);

		expect(checks().map((check) => check.body)).toMatchObject([
			{ action: "sign-up", email: "ada@example.com" },
			{ action: "sign-in", email: "ada@example.com" },
		]);
	});

	it("refuses a blocked ID-token sign-up with 403 and creates no user", async () => {
		const { auth, signIn } = await idTokenSetup((request) =>
			request.path === "/infra/v1/sentinel/check"
				? decision("block", ["bot"])
				: undefined,
		);

		const response = await signIn();

		expect(response.status).toBe(403);
		expect(await response.json()).toMatchObject({ code: "SENTINEL_BLOCKED" });
		expect(await userExists(auth, "ada@example.com")).toBe(false);
	});
});

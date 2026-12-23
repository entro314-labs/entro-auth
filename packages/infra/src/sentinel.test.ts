import { genericOAuth, magicLink, oneTap, siwe } from "entro-auth/plugins";
import { getTestInstance } from "entro-auth/test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

/** How many rows each of these tables holds. */
async function countRows<Model extends string>(
	auth: {
		$context: Promise<{
			adapter: { count(query: { model: string }): Promise<number> };
		}>;
	},
	...models: Model[]
) {
	const { adapter } = await auth.$context;
	const counts: Partial<Record<Model, number>> = {};
	for (const model of models) counts[model] = await adapter.count({ model });
	return counts;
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

/**
 * A Google key pair made here, whose public half the stubbed certs endpoint
 * serves, so One Tap verifies a really signed token.
 */
describe("sentinel() and Google One Tap", () => {
	const GOOGLE_CERTS = "https://www.googleapis.com/oauth2/v3/certs";
	const ALGORITHM = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
	let privateKey: CryptoKey;

	beforeEach(async () => {
		const pair = await crypto.subtle.generateKey(
			{
				...ALGORITHM,
				modulusLength: 2048,
				publicExponent: new Uint8Array([1, 0, 1]),
			},
			true,
			["sign", "verify"],
		);
		privateKey = pair.privateKey;
		const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
		const realFetch = globalThis.fetch;
		vi.stubGlobal(
			"fetch",
			async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
				const url = input instanceof Request ? input.url : String(input);
				if (url !== GOOGLE_CERTS) return realFetch(input, init);
				return Response.json({
					keys: [{ ...jwk, kid: "test-key", alg: "RS256", use: "sig" }],
				});
			},
		);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	async function googleIdToken(nonce: string) {
		const part = (value: object) =>
			Buffer.from(JSON.stringify(value)).toString("base64url");
		const now = Math.floor(Date.now() / 1000);
		const signed = [
			part({ alg: "RS256", typ: "JWT", kid: "test-key" }),
			part({
				iss: "https://accounts.google.com",
				aud: "google-client",
				sub: "google-ada",
				email: "Ada@Example.com",
				email_verified: true,
				name: "Ada",
				nonce,
				iat: now,
				exp: now + 3600,
			}),
		].join(".");
		const signature = await crypto.subtle.sign(
			ALGORITHM,
			privateKey,
			new TextEncoder().encode(signed),
		);
		return `${signed}.${Buffer.from(signature).toString("base64url")}`;
	}

	async function oneTapSetup(answer?: Parameters<typeof fakeService>[0]) {
		const service = fakeService(answer);
		const onDecision = vi.fn<NonNullable<SentinelOptions["onDecision"]>>();
		const { auth } = await getTestInstance(
			{
				plugins: [
					sentinel({ apiKey: "ei_test", fetch: service.fetch, onDecision }),
					oneTap({ clientId: "google-client" }),
				],
			},
			{ disableTestUser: true },
		);
		const signIn = async () => {
			const issued = await post(auth, "/one-tap/nonce", {});
			const { nonce } = (await issued.json()) as { nonce: string };
			return post(auth, "/one-tap/callback", {
				idToken: await googleIdToken(nonce),
				nonce,
			});
		};
		return {
			auth,
			signIn,
			bodies: () => service.requests.map((request) => request.body),
			askedFrom: () => onDecision.mock.calls.map(([, check]) => check.path),
		};
	}

	it("asks with Google's address, once for the sign-up and once for a later sign-in", async () => {
		const { auth, signIn, bodies, askedFrom } = await oneTapSetup();

		expect((await signIn()).status).toBe(200);
		expect(bodies()).toMatchObject([
			{ action: "sign-up", email: "ada@example.com" },
		]);
		expect((await signIn()).status).toBe(200);

		expect(bodies()).toMatchObject([
			{ action: "sign-up", email: "ada@example.com" },
			{ action: "sign-in", email: "ada@example.com" },
		]);
		expect(askedFrom()).toEqual(["/one-tap/callback", "/one-tap/callback"]);
		expect(await countRows(auth, "user", "session")).toEqual({
			user: 1,
			session: 2,
		});
	});

	it("refuses a blocked One Tap sign-up with 403 and creates nothing", async () => {
		const { auth, signIn, bodies, askedFrom } = await oneTapSetup(() =>
			decision("block", ["disposable_email"]),
		);

		const response = await signIn();

		expect(response.status).toBe(403);
		expect(await response.json()).toMatchObject({ code: "SENTINEL_BLOCKED" });
		expect(response.headers.getSetCookie().join(";")).not.toContain(
			"session_token=",
		);
		expect(bodies()).toMatchObject([
			{ action: "sign-up", email: "ada@example.com" },
		]);
		expect(askedFrom()).toEqual(["/one-tap/callback"]);
		expect(await countRows(auth, "user", "account", "session")).toEqual({
			user: 0,
			account: 0,
			session: 0,
		});
	});
});

describe("sentinel() and wallet sign-ins", () => {
	const WALLET = "0x000000000000000000000000000000000000dEaD";
	/** What `post` tells about the sender: the whole body when no address is known. */
	const SENDER = {
		ip: "198.51.100.4",
		userAgent: "Vitest/1.0",
		country: "DE",
	};

	async function walletSetup(
		options: {
			answer?: Parameters<typeof fakeService>[0];
			anonymous?: boolean;
		} = {},
	) {
		const service = fakeService(options.answer);
		const onDecision = vi.fn<NonNullable<SentinelOptions["onDecision"]>>();
		const { auth } = await getTestInstance(
			{
				plugins: [
					sentinel({ apiKey: "ei_test", fetch: service.fetch, onDecision }),
					siwe({
						domain: "example.com",
						anonymous: options.anonymous,
						getNonce: async () => crypto.randomUUID().replaceAll("-", ""),
						verifyMessage: async ({ signature }) =>
							signature === "valid_signature",
					}),
				],
			},
			{ disableTestUser: true },
		);
		const signIn = async (email?: string, chainId = 1) => {
			const issued = await post(auth, "/siwe/nonce", {});
			const { nonce } = (await issued.json()) as { nonce: string };
			const message = [
				"example.com wants you to sign in with your Ethereum account:",
				WALLET,
				"",
				"Sign in.",
				"",
				"URI: https://example.com",
				"Version: 1",
				`Chain ID: ${chainId}`,
				`Nonce: ${nonce}`,
				"Issued At: 2024-01-01T00:00:00.000Z",
			].join("\n");
			return post(auth, "/siwe/verify", {
				message,
				signature: "valid_signature",
				email,
			});
		};
		return {
			auth,
			signIn,
			requests: service.requests,
			bodies: () => service.requests.map((request) => request.body),
			askedFrom: () => onDecision.mock.calls.map(([, check]) => check.path),
		};
	}

	it("asks without an address for a wallet that gave none, at the sign-up and at a later sign-in", async () => {
		const { auth, signIn, requests, bodies, askedFrom } = await walletSetup();

		expect((await signIn()).status).toBe(200);
		expect(bodies()).toEqual([{ action: "sign-up", ...SENDER }]);
		expect((await signIn()).status).toBe(200);

		expect(bodies()).toEqual([
			{ action: "sign-up", ...SENDER },
			{ action: "sign-in", ...SENDER },
		]);
		expect(askedFrom()).toEqual(["/siwe/verify", "/siwe/verify"]);
		// The account does have a made-up address, and it was never sent.
		const { adapter } = await auth.$context;
		const users = await adapter.findMany<{ email: string }>({ model: "user" });
		expect(users).toHaveLength(1);
		expect(users[0]?.email.toLowerCase()).toContain(WALLET.toLowerCase());
		for (const { text } of requests) {
			expect(text).not.toContain("@");
			expect(text.toLowerCase()).not.toContain(WALLET.toLowerCase());
		}
		expect(await countRows(auth, "session")).toEqual({ session: 2 });
	});

	it("asks with the address the request gave, lowercased", async () => {
		const { auth, signIn, bodies, askedFrom } = await walletSetup({
			anonymous: false,
		});

		expect((await signIn("Ada@Example.com")).status).toBe(200);

		expect(bodies()).toEqual([
			{ action: "sign-up", email: "ada@example.com", ...SENDER },
		]);
		expect(askedFrom()).toEqual(["/siwe/verify"]);
		expect(await userExists(auth, "ada@example.com")).toBe(true);
	});

	it.each([
		{ name: "without an address", anonymous: true, email: undefined },
		{ name: "with an address", anonymous: false, email: "ada@mailinator.com" },
	])(
		"refuses a blocked wallet sign-up $name with 403 and creates nothing",
		async ({ anonymous, email }) => {
			const { auth, signIn, bodies, askedFrom } = await walletSetup({
				anonymous,
				answer: () => decision("block", ["bot"]),
			});

			const response = await signIn(email);

			expect(response.status).toBe(403);
			expect(await response.json()).toMatchObject({ code: "SENTINEL_BLOCKED" });
			expect(response.headers.getSetCookie().join(";")).not.toContain(
				"session_token=",
			);
			expect(bodies()).toEqual([
				{ action: "sign-up", ...(email && { email }), ...SENDER },
			]);
			expect(askedFrom()).toEqual(["/siwe/verify"]);
			expect(
				await countRows(auth, "user", "account", "walletAddress", "session"),
			).toEqual({ user: 0, account: 0, walletAddress: 0, session: 0 });
		},
	);

	it("refuses a blocked sign-in of an existing wallet with 403 and opens no session", async () => {
		let block = false;
		const { auth, signIn, bodies } = await walletSetup({
			answer: () => (block ? decision("block", ["bot"]) : undefined),
		});
		expect((await signIn()).status).toBe(200);
		block = true;

		const response = await signIn();

		expect(response.status).toBe(403);
		expect(await response.json()).toMatchObject({ code: "SENTINEL_BLOCKED" });
		expect(bodies()).toEqual([
			{ action: "sign-up", ...SENDER },
			{ action: "sign-in", ...SENDER },
		]);
		expect(await countRows(auth, "user", "session")).toEqual({
			user: 1,
			session: 1,
		});
	});

	// The chain is linked before the session is made, outside a transaction, so
	// the refusal keeps the link: the wallet's signature was verified by then.
	it("refuses a blocked sign-in of a known wallet on a new chain, which stays linked", async () => {
		let block = false;
		const { auth, signIn, bodies } = await walletSetup({
			answer: () => (block ? decision("block", ["bot"]) : undefined),
		});
		expect((await signIn(undefined, 1)).status).toBe(200);
		block = true;

		const response = await signIn(undefined, 10);

		expect(response.status).toBe(403);
		expect(await response.json()).toMatchObject({ code: "SENTINEL_BLOCKED" });
		expect(bodies()).toEqual([
			{ action: "sign-up", ...SENDER },
			{ action: "sign-in", ...SENDER },
		]);
		expect(
			await countRows(auth, "user", "walletAddress", "account", "session"),
		).toEqual({ user: 1, walletAddress: 2, account: 2, session: 1 });
	});
});

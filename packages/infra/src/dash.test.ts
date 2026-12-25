import type { EntroAuthOptions } from "entro-auth";
import { entroAuth } from "entro-auth";
import { bearer, organization } from "entro-auth/plugins";
import { getTestInstance } from "entro-auth/test";
import { describe, expect, it, vi } from "vitest";
import { dash } from "./dash";
import type { InfraEvent } from "./events";
import { postEvents } from "./events";
import { errorAnswer, fakeService } from "./fake-service";

const BASE = "http://localhost:3000/api/auth";
const PASSWORD = "correct-horse-battery";

const visitor = {
	"user-agent": "Vitest/1.0",
	"cf-ipcountry": "GR",
	"x-forwarded-for": "203.0.113.7",
};

function call(
	auth: { handler: (request: Request) => Promise<Response> },
	path: string,
	body?: unknown,
	headers: Record<string, string> = {},
) {
	return auth.handler(
		new Request(`${BASE}${path}`, {
			method: body === undefined ? "GET" : "POST",
			headers: {
				"content-type": "application/json",
				origin: "http://localhost:3000",
				...visitor,
				...headers,
			},
			body: body === undefined ? undefined : JSON.stringify(body),
		}),
	);
}

function sessionCookie(response: Response) {
	const cookie = response.headers
		.getSetCookie()
		.find((value) => value.startsWith("entro-auth.session_token="));
	return cookie?.split(";")[0] ?? "";
}

async function setup(
	options: {
		answer?: Parameters<typeof fakeService>[0];
		dash?: Parameters<typeof dash>[0];
		auth?: Parameters<typeof getTestInstance>[0];
	} = {},
) {
	const service = fakeService(options.answer);
	const tasks: Promise<unknown>[] = [];
	const logs: { level: string; message: string }[] = [];
	const instance = await getTestInstance(
		{
			...options.auth,
			advanced: {
				backgroundTasks: {
					handler: (task: Promise<unknown>) => {
						tasks.push(task);
					},
				},
			},
			logger: {
				level: "warn",
				log: (level, message) => {
					logs.push({ level, message });
				},
			},
			plugins: [
				dash({ apiKey: "ei_test", fetch: service.fetch, ...options.dash }),
				...(options.auth?.plugins ?? []),
			],
		},
		{ disableTestUser: true },
	);
	/** Waits for what was sent after the requests. */
	const settle = async () => {
		while (tasks.length) await Promise.all(tasks.splice(0));
	};
	const signUp = async (email = "ada@example.com") => {
		const response = await call(instance.auth, "/sign-up/email", {
			email,
			password: PASSWORD,
			name: "Ada",
		});
		expect(response.status).toBe(200);
		return response;
	};
	return { ...instance, service, tasks, logs, settle, signUp };
}

const ofType = (
	events: InfraEvent[] | ReturnType<ReturnType<typeof fakeService>["events"]>,
	type: string,
) => events.filter((event) => event.type === type);

describe("dash() events", () => {
	it("sends a sign-up and its sign-in in one call, with distinct ids and without secrets", async () => {
		const { service, settle, signUp } = await setup();
		service.requests.length = 0;

		const response = await signUp();
		const token = sessionCookie(response).split("=")[1] ?? "";
		await settle();

		const batches = service.batches();
		expect(batches).toHaveLength(1);
		expect(service.endpoints()).toEqual(["http://localhost:3000/api/auth"]);
		const [signedUp, signedIn] = batches[0] ?? [];
		expect(signedUp?.type).toBe("user.signed_up");
		expect(signedIn?.type).toBe("user.signed_in");
		expect(signedUp?.id).not.toBe(signedIn?.id);
		expect(signedIn).toMatchObject({
			user: { email: "ada@example.com", name: "Ada" },
			ip: "203.0.113.7",
			userAgent: "Vitest/1.0",
			country: "GR",
			metadata: { method: "password" },
		});
		expect(signedIn?.sessionId).toEqual(expect.any(String));
		expect(signedUp?.user?.id).toBe(signedIn?.user?.id);
		const request = service.requests[0];
		expect(request?.headers.get("authorization")).toBe("Bearer ei_test");
		expect(request?.text).not.toContain(PASSWORD);
		expect(token.length).toBeGreaterThan(10);
		expect(request?.text).not.toContain(token.split(".")[0]);
	});

	it("sends a sign-in, and failed sign-ins with the account when one has the address", async () => {
		const { auth, service, settle, signUp } = await setup();
		await signUp();
		await settle();
		const adaId = ofType(service.events(), "user.signed_up")[0]?.user?.id;
		service.requests.length = 0;

		const ok = await call(auth, "/sign-in/email", {
			email: "ada@example.com",
			password: PASSWORD,
		});
		const wrongPassword = await call(auth, "/sign-in/email", {
			email: "Ada@Example.com",
			password: "not-the-password",
		});
		const noAccount = await call(auth, "/sign-in/email", {
			email: "Nobody@Example.com",
			password: "not-the-password",
		});
		expect([ok.status, wrongPassword.status, noAccount.status]).toEqual([
			200, 401, 401,
		]);
		await settle();

		const events = service.events();
		expect(events.map((event) => event.type)).toEqual([
			"user.signed_in",
			"user.sign_in_failed",
			"user.sign_in_failed",
		]);
		expect(events[0]).toMatchObject({
			user: { id: adaId, email: "ada@example.com" },
			metadata: { method: "password" },
		});
		// A known account: the user, and no address in the metadata.
		expect(events[1]).toMatchObject({
			success: false,
			user: { id: adaId, email: "ada@example.com" },
			metadata: { method: "password", code: "INVALID_EMAIL_OR_PASSWORD" },
		});
		expect(events[1]?.metadata).not.toHaveProperty("email");
		// No account: no user, and the attempted address, lowercased.
		expect(events[2]?.user).toBeUndefined();
		expect(events[2]).toMatchObject({
			success: false,
			metadata: {
				method: "password",
				email: "nobody@example.com",
				code: "INVALID_EMAIL_OR_PASSWORD",
			},
		});
		expect(
			service.requests.map((request) => request.text).join(""),
		).not.toContain("not-the-password");
	});

	it("takes a verification link for a sign-in only when it starts a session", async () => {
		const links: string[] = [];
		const { auth, service, settle, signUp } = await setup({
			auth: {
				emailVerification: {
					sendOnSignUp: true,
					autoSignInAfterVerification: true,
					async sendVerificationEmail({ url }) {
						links.push(url);
					},
				},
			},
		});
		const cookie = sessionCookie(await signUp());
		await signUp("grace@example.com");
		await settle();
		service.requests.length = 0;

		// Ada is signed in: her session cookie is set again, no session starts.
		const ada = await auth.handler(
			new Request(links[0] ?? "", { headers: { ...visitor, cookie } }),
		);
		expect(sessionCookie(ada)).not.toBe("");
		// Grace is not: verifying signs her in.
		const grace = await auth.handler(
			new Request(links[1] ?? "", { headers: visitor }),
		);
		expect(sessionCookie(grace)).not.toBe("");
		await settle();

		expect(
			service.events().map((event) => [event.type, event.user?.email]),
		).toEqual([
			["user.email_verified", "ada@example.com"],
			["user.email_verified", "grace@example.com"],
			["user.signed_in", "grace@example.com"],
		]);
		expect(ofType(service.events(), "user.signed_in")[0]?.metadata).toEqual({
			method: "email-link",
		});
	});

	it("sends a sign-out with the user and the session that ended", async () => {
		const { auth, service, settle, signUp } = await setup();
		const response = await signUp();
		await settle();
		const signedIn = ofType(service.events(), "user.signed_in")[0];
		service.requests.length = 0;

		const out = await call(
			auth,
			"/sign-out",
			{},
			{ cookie: sessionCookie(response) },
		);
		expect(out.status).toBe(200);
		await settle();

		const [signedOut] = service.events();
		expect(signedOut).toMatchObject({
			type: "user.signed_out",
			user: { id: signedIn?.user?.id, email: "ada@example.com" },
			sessionId: signedIn?.sessionId,
		});
	});

	/**
	 * @see https://github.com/better-auth/better-auth/issues/12636
	 */
	it("sends a sign-out of a session signed in before a secret rotation", async () => {
		const old = { version: 1, value: "old-secret-that-is-at-least-32-chars" };
		const current = {
			version: 2,
			value: "new-secret-that-is-at-least-32-chars",
		};
		const before = await setup({ auth: { secrets: [old] } });
		const cookie = sessionCookie(await before.signUp());
		const { database }: EntroAuthOptions = before.auth.options;
		const signOut = async (secrets: (typeof old)[]) => {
			const { auth, service, settle } = await setup({
				auth: { database, secrets },
			});
			await call(auth, "/sign-out", {}, { cookie });
			await settle();
			return ofType(service.events(), "user.signed_out").map(
				({ user }) => user?.email,
			);
		};

		// Without the secret of its cookie, nobody is known to have signed out.
		expect(await signOut([current])).toEqual([undefined]);
		expect(await signOut([current, old])).toEqual(["ada@example.com"]);
	});

	it.each(["before", "after"] as const)(
		"names the bearer token's session in a sign-out, not the cookie's (dash listed %s bearer)",
		async (order) => {
			const { auth, service, settle, signUp } = await setup();
			const own = dash({ apiKey: "ei_test", fetch: service.fetch });
			const ordered = entroAuth({
				...auth.options,
				plugins: order === "before" ? [own, bearer()] : [bearer(), own],
			});
			const sent = await signUp("bearer@example.com");
			const cookie = sessionCookie(await signUp("cookie@example.com"));
			await settle();
			service.requests.length = 0;

			await call(
				ordered,
				"/sign-out",
				{},
				{
					cookie,
					authorization: `Bearer ${sent.headers.get("set-auth-token")}`,
				},
			);
			await settle();

			expect(
				ofType(service.events(), "user.signed_out").map(
					({ user }) => user?.email,
				),
			).toEqual(["bearer@example.com"]);
		},
	);

	it("sends updates, verification, password resets and revocations", async () => {
		let verifyURL = "";
		let resetToken = "";
		const { auth, service, settle, signUp } = await setup({
			auth: {
				emailVerification: {
					sendOnSignUp: true,
					async sendVerificationEmail({ url }) {
						verifyURL = url;
					},
				},
				emailAndPassword: {
					enabled: true,
					async sendResetPassword({ token }) {
						resetToken = token;
					},
				},
			},
		});
		const response = await signUp();
		const cookie = sessionCookie(response);
		await settle();
		const userId = ofType(service.events(), "user.signed_up")[0]?.user?.id;
		service.requests.length = 0;

		expect(
			(await call(auth, "/update-user", { name: "Ada L." }, { cookie })).status,
		).toBe(200);
		expect(
			(await auth.handler(new Request(verifyURL, { headers: visitor }))).status,
		).toBeLessThan(400);
		expect(
			(
				await call(auth, "/request-password-reset", {
					email: "ADA@example.com",
				})
			).status,
		).toBe(200);
		await settle();
		expect(resetToken).not.toBe("");
		expect(
			(
				await call(auth, "/reset-password", {
					token: resetToken,
					newPassword: "another-good-password",
				})
			).status,
		).toBe(200);
		const again = await call(auth, "/sign-in/email", {
			email: "ada@example.com",
			password: "another-good-password",
		});
		expect(
			(
				await call(
					auth,
					"/revoke-sessions",
					{},
					{ cookie: sessionCookie(again) },
				)
			).status,
		).toBe(200);
		await settle();

		const events = service.events();
		expect(ofType(events, "user.updated")[0]).toMatchObject({
			user: { id: userId, name: "Ada L." },
			metadata: { fields: "name" },
		});
		expect(ofType(events, "user.email_verified")[0]?.user?.id).toBe(userId);
		expect(ofType(events, "user.password_reset_requested")[0]).toMatchObject({
			metadata: { email: "ada@example.com" },
		});
		expect(ofType(events, "user.password_changed")[0]).toMatchObject({
			user: { id: userId },
			metadata: { method: "reset" },
		});
		expect(ofType(events, "session.revoked")[0]).toMatchObject({
			user: { id: userId },
			metadata: { scope: "all" },
		});
		const sent = service.requests.map((request) => request.text).join("");
		expect(sent).not.toContain(resetToken);
		expect(sent).not.toContain("another-good-password");
		expect(sent).not.toContain("passwordDigest");
	});

	it("sends a deletion made outside any request at once", async () => {
		const { auth, service, settle, signUp } = await setup();
		await signUp();
		await settle();
		const userId =
			ofType(service.events(), "user.signed_up")[0]?.user?.id ?? "";
		service.requests.length = 0;

		const context = await auth.$context;
		await context.internalAdapter.deleteUser(userId);
		await settle();

		expect(service.events()).toMatchObject([
			{ type: "user.deleted", user: { id: userId } },
		]);
	});

	it("sends organization events when the organization plugin is present", async () => {
		const { auth, service, settle, signUp } = await setup({
			auth: { plugins: [organization()] },
		});
		const owner = sessionCookie(await signUp());
		await signUp("grace@example.com");
		await settle();
		const adaId = ofType(service.events(), "user.signed_up")[0]?.user?.id;
		const graceId =
			ofType(service.events(), "user.signed_up")[1]?.user?.id ?? "";
		service.requests.length = 0;

		const created = await call(
			auth,
			"/organization/create",
			{ name: "Analytical", slug: "analytical" },
			{ cookie: owner },
		);
		expect(created.status).toBe(200);
		const organizationId = ((await created.json()) as { id: string }).id;
		// A member added by the server (`addMember` has no path, so no event).
		const context = await auth.$context;
		await context.adapter.create({
			model: "member",
			data: {
				userId: graceId,
				organizationId,
				role: "member",
				createdAt: new Date(),
			},
		});
		const removed = await call(
			auth,
			"/organization/remove-member",
			{ memberIdOrEmail: "grace@example.com", organizationId },
			{ cookie: owner },
		);
		expect(removed.status).toBe(200);
		await settle();

		const events = service.events();
		expect(ofType(events, "organization.created")[0]).toMatchObject({
			organizationId,
			user: { id: adaId },
			metadata: { slug: "analytical" },
		});
		expect(ofType(events, "organization.member_removed")[0]).toMatchObject({
			organizationId,
			user: { id: graceId },
			metadata: { role: "member" },
		});
	});
});

describe("dash() and the app's endpoint", () => {
	it("reports the address a dynamic base URL resolves to for the request", async () => {
		const { auth, service, settle } = await setup({
			auth: {
				baseURL: { allowedHosts: ["app.example.com"], protocol: "https" },
			},
		});
		service.requests.length = 0;

		const response = await auth.handler(
			new Request("https://app.example.com/api/auth/sign-up/email", {
				method: "POST",
				headers: {
					"content-type": "application/json",
					origin: "https://app.example.com",
					...visitor,
				},
				body: JSON.stringify({
					email: "ada@example.com",
					password: PASSWORD,
					name: "Ada",
				}),
			}),
		);
		expect(response.status).toBe(200);
		await settle();

		expect(service.endpoints()).toEqual(["https://app.example.com/api/auth"]);
	});

	it("leaves the endpoint out where the service could not call it", async () => {
		const { auth, service, settle } = await setup({
			auth: { baseURL: "http://app.example.com" },
		});
		service.requests.length = 0;

		const response = await auth.handler(
			new Request("http://app.example.com/api/auth/sign-up/email", {
				method: "POST",
				headers: {
					"content-type": "application/json",
					origin: "http://app.example.com",
					...visitor,
				},
				body: JSON.stringify({
					email: "ada@example.com",
					password: PASSWORD,
					name: "Ada",
				}),
			}),
		);
		expect(response.status).toBe(200);
		await settle();

		expect(service.batches()).toHaveLength(1);
		expect(service.endpoints()).toEqual([undefined]);
	});
});

describe("dash() and a failing service", () => {
	it("logs a failing service and still signs in", async () => {
		const { auth, logs, settle, signUp } = await setup({
			answer: () => errorAnswer(500, "internal", "down"),
		});
		await signUp();
		const response = await call(auth, "/sign-in/email", {
			email: "ada@example.com",
			password: PASSWORD,
		});
		expect(response.status).toBe(200);
		await settle();
		expect(
			logs.filter(
				(log) =>
					log.level === "error" &&
					log.message.includes("were not recorded: down"),
			).length,
		).toBeGreaterThan(0);
	});

	it("answers a sign-in while the service has not answered", async () => {
		const unsettled = new Set<number>();
		let attempts = 0;
		// The service never answers: each attempt ends at the timeout.
		const hang = (_url: string, init: RequestInit) =>
			new Promise<Response>((_resolve, reject) => {
				const attempt = attempts++;
				unsettled.add(attempt);
				init.signal?.addEventListener("abort", () => {
					unsettled.delete(attempt);
					reject(init.signal?.reason);
				});
			});
		const { auth, logs, settle, signUp } = await setup({
			dash: { apiOptions: { timeout: 1500 }, fetch: hang },
		});
		await signUp();

		const response = await call(auth, "/sign-in/email", {
			email: "ada@example.com",
			password: PASSWORD,
		});
		expect(response.status).toBe(200);
		// The sign-up's events were still on their way when the sign-in answered.
		expect(unsettled.has(0)).toBe(true);

		await settle();
		expect(attempts).toBe(2);
		expect(unsettled.size).toBe(0);
		expect(
			logs.filter((log) =>
				log.message.includes("did not answer within 1500 ms"),
			),
		).toHaveLength(2);
	});
});

describe("dash() without a key", () => {
	it("warns once when the instance starts and sends nothing", async () => {
		vi.stubEnv("ENTRO_AUTH_API_KEY", "");
		const { logs, service, settle, signUp } = await setup({
			dash: { apiKey: undefined },
		});
		await signUp();
		await signUp("grace@example.com");
		await settle();
		expect(service.requests).toEqual([]);
		expect(
			logs.filter((log) => log.message.includes("dash: no API key")),
		).toHaveLength(1);
		vi.unstubAllEnvs();
	});

	it("reads ENTRO_AUTH_API_KEY when no key is given", async () => {
		vi.stubEnv("ENTRO_AUTH_API_KEY", "ei_from_env");
		const { service, settle, signUp } = await setup({
			dash: { apiKey: undefined },
		});
		await signUp();
		await settle();
		expect(service.requests.at(-1)?.headers.get("authorization")).toBe(
			"Bearer ei_from_env",
		);
		vi.unstubAllEnvs();
	});
});

describe("postEvents", () => {
	it("sends at most 100 events a call", async () => {
		const service = fakeService();
		const events: InfraEvent[] = Array.from({ length: 250 }, (_, index) => ({
			id: `evt_${index}`,
			type: "user.signed_in",
			occurredAt: new Date().toISOString(),
		}));
		const accepted = await postEvents(events, {
			apiKey: "ei_test",
			fetch: service.fetch,
		});
		expect(accepted).toBe(250);
		expect(service.batches().map((batch) => batch.length)).toEqual([
			100, 100, 50,
		]);
		expect(new Set(service.events().map((event) => event.id)).size).toBe(250);
	});
});

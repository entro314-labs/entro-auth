import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { HttpResponse, http } from "msw";
import { setupServer } from "msw/node";
import {
	afterAll,
	afterEach,
	beforeAll,
	describe,
	expect,
	it,
	vi,
} from "vitest";
import { signJWT } from "../../crypto";
import { getTestInstance } from "../../test-utils/test-instance";
import type { EntroAuthOptions } from "../../types";
import { admin } from "../admin";
import { anonymous } from "../anonymous";
import { emailOTP } from "../email-otp";
import { magicLink } from "../magic-link";
import { organization } from "../organization";
import type { WaitlistEntry, WaitlistOptions } from ".";
import { waitlist } from ".";
import { waitlistClient } from "./client";

/**
 * With the plugin on, nobody signs up without an invitation. People ask to
 * be invited, the application invites whom it chooses, and the invitation,
 * opened in a browser, lets that browser sign up with the invited address.
 */
const BASE = "http://localhost:3000/api/auth";

afterEach(() => vi.unstubAllGlobals());
const PASSWORD = "a-password-for-tests";

async function listed(
	options: Partial<EntroAuthOptions> = {},
	plugin: Partial<WaitlistOptions> = {},
) {
	const invitations: { email: string; token: string; expiresAt: Date }[] = [];
	const codes = new Map<string, string>();
	const links = new Map<string, string>();
	const { auth, db } = await getTestInstance(
		{
			...options,
			plugins: [
				waitlist({
					...plugin,
					async sendInvitation(invitation) {
						invitations.push(invitation);
					},
				}),
				emailOTP({
					async sendVerificationOTP({ email, otp }) {
						codes.set(email, otp);
					},
				}),
				magicLink({
					async sendMagicLink({ email, token }) {
						links.set(email, token);
					},
				}),
				anonymous(),
				admin(),
			],
		},
		{ disableTestUser: true },
	);
	const post = (
		path: string,
		body: unknown,
		cookie = "",
		headers: Record<string, string> = {},
	) =>
		auth.handler(
			new Request(`${BASE}${path}`, {
				method: "POST",
				headers: {
					"content-type": "application/json",
					origin: "http://localhost:3000",
					cookie,
					...headers,
				},
				body: JSON.stringify(body),
			}),
		);
	const cookiesOf = (response: Response) =>
		response.headers
			.getSetCookie()
			.map((entry) => entry.split(";")[0] ?? "")
			.filter((entry) => !entry.endsWith("="))
			.join("; ");
	const codeOf = async (response: Response) =>
		((await response.json()) as { code?: string }).code;
	const entries = () => db.findMany<WaitlistEntry>({ model: "waitlist" });
	/** Invites an address and opens the invitation: the cookie that carries it. */
	const invited = async (email: string) => {
		await auth.api.inviteToWaitlist({ body: { email } });
		const token = invitations.findLast(
			(sent) => sent.email === email.toLowerCase(),
		)?.token;
		const opened = await post("/waitlist/accept-invitation", { token });
		return { token, opened, cookie: cookiesOf(opened) };
	};
	const signUp = (email: string, cookie = "") =>
		post("/sign-up/email", { email, password: PASSWORD, name: "A" }, cookie);
	return {
		auth,
		db,
		post,
		cookiesOf,
		codeOf,
		entries,
		invited,
		signUp,
		invitations,
		codes,
		links,
	};
}

describe("waitlist: asking to be invited", () => {
	it("lists an address once, and answers the same for one it knows in any way", async () => {
		const list = await listed();
		const { cookie } = await list.invited("member@example.com");
		expect((await list.signUp("member@example.com", cookie)).status).toBe(200);
		await list.auth.api.inviteToWaitlist({
			body: { email: "guest@example.com" },
		});

		const answers: unknown[] = [];
		for (const email of [
			"new@example.com",
			"NEW@example.com",
			"guest@example.com",
			"member@example.com",
		]) {
			const answer = await list.post("/waitlist/join", { email });
			answers.push([answer.status, await answer.json()]);
		}
		expect(new Set(answers.map((answer) => JSON.stringify(answer)))).toEqual(
			new Set([JSON.stringify([200, { status: true }])]),
		);
		expect(
			(await list.entries())
				.map(({ email, status }) => `${email} ${status}`)
				.sort(),
		).toEqual([
			"guest@example.com invited",
			"member@example.com accepted",
			"new@example.com waiting",
		]);
	});

	it("limits how often it can be asked", async () => {
		const list = await listed({ rateLimit: { enabled: true } });
		const statuses: number[] = [];
		for (let asked = 0; asked < 6; asked += 1) {
			statuses.push(
				(await list.post("/waitlist/join", { email: `a${asked}@example.com` }))
					.status,
			);
		}
		expect(statuses).toEqual([200, 200, 200, 200, 200, 429]);
	});
});

describe("waitlist: signing up", () => {
	it("refuses a sign-up without an invitation, whether or not the address has an account", async () => {
		const list = await listed();
		const { cookie } = await list.invited("member@example.com");
		await list.signUp("member@example.com", cookie);

		const unknown = await list.signUp("stranger@example.com");
		const registered = await list.signUp("member@example.com");
		expect([unknown.status, await list.codeOf(unknown)]).toEqual([
			403,
			"INVITATION_REQUIRED",
		]);
		expect([registered.status, await list.codeOf(registered)]).toEqual([
			403,
			"INVITATION_REQUIRED",
		]);
		// Being on the list is not an invitation.
		await list.post("/waitlist/join", { email: "waiting@example.com" });
		expect((await list.signUp("waiting@example.com")).status).toBe(403);
	});

	it("lets the invited address sign up, verified, and uses the invitation up", async () => {
		const list = await listed();
		const { token, opened, cookie } = await list.invited("Guest@Example.com");
		expect(opened.status).toBe(200);
		expect(await opened.json()).toEqual({ email: "guest@example.com" });
		// Only the hash of the token is kept.
		expect(JSON.stringify(await list.entries())).not.toContain(token);

		const signedUp = await list.signUp("guest@example.com", cookie);
		expect(signedUp.status).toBe(200);
		expect(
			((await signedUp.json()) as { user: { emailVerified: boolean } }).user
				.emailVerified,
		).toBe(true);
		expect(await list.entries()).toMatchObject([
			{ email: "guest@example.com", status: "accepted", token: null },
		]);

		// Neither the cookie nor the token opens anything a second time.
		expect((await list.signUp("second@example.com", cookie)).status).toBe(403);
		const again = await list.post("/waitlist/accept-invitation", { token });
		expect([again.status, await list.codeOf(again)]).toEqual([
			400,
			"INVALID_INVITATION",
		]);
	});

	it("lets an opened invitation through for its own address only", async () => {
		const list = await listed();
		const { cookie } = await list.invited("guest@example.com");
		const other = await list.signUp("someone-else@example.com", cookie);
		expect([other.status, await list.codeOf(other)]).toEqual([
			403,
			"INVITATION_REQUIRED",
		]);
		expect((await list.signUp("guest@example.com", cookie)).status).toBe(200);
	});

	it("refuses a token that is wrong, replaced, expired, or taken off the list", async () => {
		const list = await listed();
		const wrong = await list.post("/waitlist/accept-invitation", {
			token: "not-a-token",
		});
		expect(await list.codeOf(wrong)).toBe("INVALID_INVITATION");

		// A second invitation of the address replaces the first, opened or not.
		const first = await list.invited("guest@example.com");
		const second = await list.invited("guest@example.com");
		expect(second.token).not.toBe(first.token);
		expect(
			(await list.post("/waitlist/accept-invitation", { token: first.token }))
				.status,
		).toBe(400);
		expect((await list.signUp("guest@example.com", first.cookie)).status).toBe(
			403,
		);
		expect((await list.signUp("guest@example.com", second.cookie)).status).toBe(
			200,
		);

		// One that ran out, opened or not.
		const late = await list.invited("late@example.com");
		await list.db.update({
			model: "waitlist",
			where: [{ field: "email", value: "late@example.com" }],
			update: { expiresAt: new Date(Date.now() - 1000) },
		});
		expect(
			(await list.post("/waitlist/accept-invitation", { token: late.token }))
				.status,
		).toBe(400);
		expect((await list.signUp("late@example.com", late.cookie)).status).toBe(
			403,
		);
		// Inviting the address again does not bring the one that ran out back.
		await list.auth.api.inviteToWaitlist({
			body: { email: "late@example.com" },
		});
		expect((await list.signUp("late@example.com", late.cookie)).status).toBe(
			403,
		);

		// One whose address was taken off the list.
		const removed = await list.invited("removed@example.com");
		await list.auth.api.removeFromWaitlist({
			body: { email: "removed@example.com" },
		});
		expect(
			(await list.signUp("removed@example.com", removed.cookie)).status,
		).toBe(403);
	});
});

describe("waitlist: every way in", () => {
	it("holds for a sign-in that would create the account, and lets it through with the invitation", async () => {
		const list = await listed();
		const email = "by-code@example.com";
		const byCode = async (cookie = "") => {
			await list.post("/email-otp/send-verification-otp", {
				email,
				type: "sign-in",
			});
			return list.post(
				"/sign-in/email-otp",
				{ email, otp: list.codes.get(email) },
				cookie,
			);
		};
		const refused = await byCode();
		expect([refused.status, await list.codeOf(refused)]).toEqual([
			403,
			"INVITATION_REQUIRED",
		]);

		const { cookie } = await list.invited(email);
		expect((await byCode(cookie)).status).toBe(200);
		expect(await list.entries()).toMatchObject([{ email, status: "accepted" }]);
		// Signing in again creates nothing, and needs nothing.
		expect((await byCode()).status).toBe(200);
	});

	it("sends a provider's new user back with the refusal, and lets one through with the invitation", async () => {
		const secret = "waitlist-provider-test-secret-0123456789";
		const list = await listed({
			secret,
			socialProviders: { google: { clientId: "test", clientSecret: "test" } },
		});
		const email = "from-google@example.com";
		const realFetch = globalThis.fetch;
		vi.stubGlobal(
			"fetch",
			async (input: RequestInfo | URL, init?: RequestInit) => {
				const url = input instanceof Request ? input.url : String(input);
				if (!url.startsWith("https://oauth2.googleapis.com/token")) {
					return realFetch(input, init);
				}
				return Response.json({
					access_token: "test",
					refresh_token: "test",
					id_token: await signJWT(
						{
							email,
							email_verified: true,
							name: "From Google",
							sub: "google-subject",
							aud: "test",
							iss: "https://accounts.google.com",
						},
						secret,
					),
				});
			},
		);
		/** A whole provider sign-in; answers where the browser is sent in the end. */
		const throughGoogle = async (cookie = "") => {
			const started = await list.post(
				"/sign-in/social",
				{ provider: "google", callbackURL: "/home" },
				cookie,
			);
			const { url } = (await started.json()) as { url: string };
			const state = new URL(url).searchParams.get("state") ?? "";
			const returned = await list.auth.handler(
				new Request(`${BASE}/callback/google?code=test&state=${state}`, {
					headers: {
						cookie: [list.cookiesOf(started), cookie]
							.filter(Boolean)
							.join("; "),
					},
				}),
			);
			return new URL(
				returned.headers.get("location") ?? "",
				"http://localhost:3000",
			);
		};

		const refused = await throughGoogle();
		expect(refused.searchParams.get("error")).toBe("INVITATION_REQUIRED");
		expect(await list.entries()).toEqual([]);

		const { cookie } = await list.invited(email);
		const letIn = await throughGoogle(cookie);
		expect(letIn.pathname).toBe("/home");
		expect(letIn.searchParams.get("error")).toBeNull();
		expect(await list.entries()).toMatchObject([{ email, status: "accepted" }]);
	});

	it("holds for a sign-in link that would create the account", async () => {
		const list = await listed();
		const email = "by-link@example.com";
		const followed = async (cookie = "") => {
			await list.post("/sign-in/magic-link", { email, callbackURL: "/home" });
			return list.auth.handler(
				new Request(
					`${BASE}/magic-link/verify?token=${list.links.get(email)}&callbackURL=/home`,
					{ headers: { cookie } },
				),
			);
		};
		// The browser following the link is sent on with the refusal.
		const refused = await followed();
		expect(refused.status).toBe(302);
		const sentTo = new URL(refused.headers.get("location") ?? "");
		expect(sentTo.pathname).toBe("/home");
		expect(sentTo.searchParams.get("error")).toBe("INVITATION_REQUIRED");
		expect(refused.headers.getSetCookie().join(";")).not.toContain(
			"session_token=",
		);
		expect(await list.entries()).toEqual([]);

		const { cookie } = await list.invited(email);
		const letIn = await followed(cookie);
		expect(letIn.status).toBe(302);
		expect(new URL(letIn.headers.get("location") ?? "").pathname).toBe("/home");
	});

	it("holds for an account with no address of its own", async () => {
		const list = await listed();
		const guest = await list.post("/sign-in/anonymous", {});
		expect([guest.status, await list.codeOf(guest)]).toEqual([
			403,
			"INVITATION_REQUIRED",
		]);
	});

	it("leaves alone a user made by the application's own code, or by an administrator", async () => {
		const list = await listed();
		const { internalAdapter, password } = await list.auth.$context;
		const owner = await internalAdapter.createUser(
			{
				email: "owner@example.com",
				name: "Owner",
				emailVerified: true,
				role: "admin",
			},
			{ method: "admin" },
		);
		await internalAdapter.linkAccount({
			userId: owner.id,
			providerId: "credential",
			accountId: owner.id,
			password: await password.hash(PASSWORD),
		});
		const signedIn = await list.post("/sign-in/email", {
			email: "owner@example.com",
			password: PASSWORD,
		});
		expect(signedIn.status).toBe(200);

		const made = await list.post(
			"/admin/create-user",
			{ email: "staff@example.com", password: PASSWORD, name: "Staff" },
			list.cookiesOf(signedIn),
		);
		expect(made.status).toBe(200);
	});
});

describe("waitlist: the application's side", () => {
	/** An account made by the application's own code, signed in. */
	const member = async (
		list: Awaited<ReturnType<typeof listed>>,
		email: string,
		role: string,
	) => {
		const { internalAdapter, password } = await list.auth.$context;
		const user = await internalAdapter.createUser(
			{ email, name: role, emailVerified: true, role },
			{ method: "admin" },
		);
		await internalAdapter.linkAccount({
			userId: user.id,
			providerId: "credential",
			accountId: user.id,
			password: await password.hash(PASSWORD),
		});
		return list.cookiesOf(
			await list.post("/sign-in/email", { email, password: PASSWORD }),
		);
	};

	it("refuses inviting, listing and removing over HTTP unless the application says who may", async () => {
		const list = await listed();
		const signedIn = await member(list, "anyone@example.com", "user");
		for (const cookie of ["", signedIn]) {
			const invite = await list.post(
				"/waitlist/invite",
				{ email: "a@example.com" },
				cookie,
			);
			const remove = await list.post(
				"/waitlist/remove",
				{ email: "a@example.com" },
				cookie,
			);
			const all = await list.auth.handler(
				new Request(`${BASE}/waitlist/list`, { headers: { cookie } }),
			);
			expect([invite.status, remove.status, all.status]).toEqual(
				cookie ? [403, 403, 403] : [401, 401, 401],
			);
		}
		expect(await list.entries()).toEqual([]);
		expect(list.invitations).toEqual([]);
		// The application's own code is not a request, and is let through.
		await list.auth.api.inviteToWaitlist({ body: { email: "a@example.com" } });
		expect(list.invitations).toHaveLength(1);
	});

	it("lets the people the application names manage the list over HTTP", async () => {
		const list = await listed(
			{},
			{ canManage: (user) => user.role === "admin" },
		);
		const admin = await member(list, "admin@example.com", "admin");
		const other = await member(list, "other@example.com", "user");

		const refused = await list.post(
			"/waitlist/invite",
			{ email: "guest@example.com" },
			other,
		);
		expect([refused.status, await list.codeOf(refused)]).toEqual([
			403,
			"NOT_ALLOWED_TO_MANAGE_WAITLIST",
		]);

		const invited = await list.post(
			"/waitlist/invite",
			{ email: "guest@example.com" },
			admin,
		);
		expect(invited.status).toBe(200);
		expect(list.invitations.map(({ email }) => email)).toEqual([
			"guest@example.com",
		]);

		const all = await list.auth.handler(
			new Request(`${BASE}/waitlist/list?status=invited`, {
				headers: { cookie: admin },
			}),
		);
		const body = (await all.json()) as { entries: Record<string, unknown>[] };
		expect(body.entries).toMatchObject([
			{ email: "guest@example.com", status: "invited" },
		]);
		expect(body.entries.every((entry) => !("token" in entry))).toBe(true);

		const removed = await list.post(
			"/waitlist/remove",
			{ email: "guest@example.com" },
			admin,
		);
		expect(removed.status).toBe(200);
		expect(await list.entries()).toEqual([]);
	});

	it("lists the entries without their tokens, and by status", async () => {
		const list = await listed();
		await list.post("/waitlist/join", { email: "waiting@example.com" });
		await list.auth.api.inviteToWaitlist({
			body: { email: "guest@example.com" },
		});

		const all = await list.auth.api.listWaitlist({});
		expect(all.entries.map(({ email }) => email)).toEqual([
			"waiting@example.com",
			"guest@example.com",
		]);
		expect(all.entries.every((entry) => !("token" in entry))).toBe(true);
		const waiting = await list.auth.api.listWaitlist({
			query: { status: "waiting" },
		});
		expect(waiting.entries).toMatchObject([{ email: "waiting@example.com" }]);
	});

	it("does not invite an address that has an account", async () => {
		const list = await listed();
		const { cookie } = await list.invited("member@example.com");
		await list.signUp("member@example.com", cookie);
		await expect(
			list.auth.api.inviteToWaitlist({ body: { email: "member@example.com" } }),
		).rejects.toMatchObject({ body: { code: "USER_ALREADY_EXISTS" } });
	});
});

describe("waitlist: without cookies", () => {
	it("takes the invitation's token in a header, for a client that keeps none", async () => {
		const list = await listed();
		await list.auth.api.inviteToWaitlist({
			body: { email: "guest@example.com" },
		});
		const token = list.invitations[0]?.token ?? "";

		const wrong = await list.post(
			"/sign-up/email",
			{ email: "guest@example.com", password: PASSWORD, name: "A" },
			"",
			{ "x-invitation-token": "not-the-token" },
		);
		expect(wrong.status).toBe(403);

		const signedUp = await list.post(
			"/sign-up/email",
			{ email: "guest@example.com", password: PASSWORD, name: "A" },
			"",
			{ "x-invitation-token": token },
		);
		expect(signedUp.status).toBe(200);
		expect(await list.entries()).toMatchObject([
			{ email: "guest@example.com", status: "accepted", token: null },
		]);
	});

	/**
	 * A native app starts a provider sign-in itself and the provider answers in
	 * the system browser, which has none of the app's cookies. The invitation
	 * the app's request brought has to reach the callback another way.
	 */
	it("carries the invitation through a provider sign-in that comes back in another browser", async () => {
		const secret = "waitlist-provider-test-secret-0123456789";
		const list = await listed({
			secret,
			socialProviders: { google: { clientId: "test", clientSecret: "test" } },
		});
		const email = "from-the-app@example.com";
		const realFetch = globalThis.fetch;
		vi.stubGlobal(
			"fetch",
			async (input: RequestInfo | URL, init?: RequestInit) => {
				const url = input instanceof Request ? input.url : String(input);
				if (!url.startsWith("https://oauth2.googleapis.com/token")) {
					return realFetch(input, init);
				}
				return Response.json({
					access_token: "test",
					refresh_token: "test",
					id_token: await signJWT(
						{
							email,
							email_verified: true,
							name: "From The App",
							sub: "google-subject-app",
							aud: "test",
							iss: "https://accounts.google.com",
						},
						secret,
					),
				});
			},
		);
		/** Starts with what the app sends, and comes back with nothing of the app's. */
		const throughGoogle = async (
			body: Record<string, unknown>,
			headers: Record<string, string>,
		) => {
			const started = await list.post(
				"/sign-in/social",
				{ provider: "google", callbackURL: "/home", ...body },
				"",
				headers,
			);
			const { url } = (await started.json()) as { url: string };
			const state = new URL(url).searchParams.get("state") ?? "";
			const returned = await list.auth.handler(
				new Request(`${BASE}/callback/google?code=test&state=${state}`, {
					headers: { cookie: list.cookiesOf(started) },
				}),
			);
			return new URL(
				returned.headers.get("location") ?? "",
				"http://localhost:3000",
			);
		};
		await list.auth.api.inviteToWaitlist({ body: { email } });
		const token = list.invitations[0]?.token ?? "";
		const stored = (await list.entries())[0]?.token ?? "";

		// What the client can write into the state does not stand for an
		// invitation, even with the stored hash in hand.
		const smuggled = await throughGoogle(
			{
				additionalData: {
					waitlistInvitation: stored,
					serverContext: { waitlistInvitation: stored },
				},
			},
			{},
		);
		expect(smuggled.searchParams.get("error")).toBe("INVITATION_REQUIRED");

		const letIn = await throughGoogle({}, { "x-invitation-token": token });
		expect(letIn.pathname).toBe("/home");
		expect(letIn.searchParams.get("error")).toBeNull();
		expect(await list.entries()).toMatchObject([{ email, status: "accepted" }]);
	});
});

/**
 * A native app can also hand the provider's ID token over itself, with no
 * redirect and, in the Expo client, no cookie on the request. The opened
 * invitation cannot reach that request; the token in the header can.
 */
describe("waitlist: an ID token handed over directly", async () => {
	const keys = await generateKeyPair("RS256");
	const jwks = setupServer(
		http.get("https://www.googleapis.com/oauth2/v3/certs", async () =>
			HttpResponse.json({
				keys: [
					{
						...(await exportJWK(keys.publicKey)),
						kid: "waitlist",
						alg: "RS256",
					},
				],
			}),
		),
	);
	beforeAll(() => jwks.listen({ onUnhandledFrame: "bypass" }));
	afterAll(() => jwks.close());
	const idToken = (email: string) =>
		new SignJWT({
			email,
			email_verified: true,
			name: "Native",
			sub: `sub-${email}`,
		})
			.setProtectedHeader({ alg: "RS256", kid: "waitlist" })
			.setIssuedAt()
			.setIssuer("https://accounts.google.com")
			.setAudience("test")
			.setExpirationTime("1h")
			.sign(keys.privateKey);

	it("is refused without the invitation's token, and let through with it", async () => {
		const list = await listed({
			socialProviders: { google: { clientId: "test", clientSecret: "test" } },
		});
		const email = "native@example.com";
		await list.auth.api.inviteToWaitlist({ body: { email } });
		const body = async () => ({
			provider: "google",
			idToken: { token: await idToken(email) },
		});

		const refused = await list.post("/sign-in/social", await body());
		expect([refused.status, await list.codeOf(refused)]).toEqual([
			403,
			"INVITATION_REQUIRED",
		]);

		const signedIn = await list.post("/sign-in/social", await body(), "", {
			"x-invitation-token": list.invitations[0]?.token ?? "",
		});
		expect(signedIn.status).toBe(200);
		expect(await list.entries()).toMatchObject([{ email, status: "accepted" }]);
	});
});

describe("waitlist: opened to everyone", () => {
	it("lets anyone sign up, and still takes an invitation for what it is", async () => {
		const list = await listed({}, { signUp: "open" });
		const anyone = await list.signUp("anyone@example.com");
		expect(anyone.status).toBe(200);
		expect(
			((await anyone.json()) as { user: { emailVerified: boolean } }).user
				.emailVerified,
		).toBe(false);

		// The list goes on working: joining, and an invitation that verifies.
		await list.post("/waitlist/join", { email: "later@example.com" });
		const { cookie } = await list.invited("later@example.com");
		const invited = await list.signUp("later@example.com", cookie);
		expect(
			((await invited.json()) as { user: { emailVerified: boolean } }).user
				.emailVerified,
		).toBe(true);
		expect(await list.entries()).toMatchObject([
			{ email: "later@example.com", status: "accepted" },
		]);
	});
});

describe("waitlist: the client", () => {
	it("joins the list and opens an invitation", async () => {
		const invitations: { email: string; token: string }[] = [];
		const { auth, client, db } = await getTestInstance(
			{
				plugins: [
					waitlist({
						async sendInvitation(invitation) {
							invitations.push(invitation);
						},
					}),
				],
			},
			{ disableTestUser: true, clientOptions: { plugins: [waitlistClient()] } },
		);
		const joined = await client.waitlist.join({ email: "guest@example.com" });
		expect(joined.data).toEqual({ status: true });
		expect(
			await db.findMany<WaitlistEntry>({ model: "waitlist" }),
		).toMatchObject([{ email: "guest@example.com", status: "waiting" }]);

		await auth.api.inviteToWaitlist({ body: { email: "guest@example.com" } });
		const opened = await client.waitlist.acceptInvitation({
			token: invitations[0]?.token ?? "",
		});
		expect(opened.data).toEqual({ email: "guest@example.com" });
		const refused = await client.waitlist.acceptInvitation({ token: "wrong" });
		expect(refused.error?.code).toBe("INVALID_INVITATION");
	});
});

/** Endpoints are put together by their key, so two of one name cannot be. */
it.each(["before", "after"])(
	"leaves the organization plugin its endpoint for invitations (listed %s it)",
	async (order) => {
		const invited: string[] = [];
		const list = waitlist({
			signUp: "open",
			sendInvitation: async ({ token }) => {
				invited.push(token);
			},
		});
		const { auth } = await getTestInstance({
			plugins:
				order === "before" ? [list, organization()] : [organization(), list],
		});
		const post = (path: string, body: object, cookie = "") =>
			auth.handler(
				new Request(`${BASE}${path}`, {
					method: "POST",
					headers: {
						"content-type": "application/json",
						origin: "http://localhost:3000",
						cookie,
					},
					body: JSON.stringify(body),
				}),
			);

		await auth.api.inviteToWaitlist({ body: { email: "asked@test.com" } });
		const token = invited[0] ?? "";
		const opened = await post("/waitlist/accept-invitation", { token });
		expect(await opened.json()).toMatchObject({ email: "asked@test.com" });
		expect(
			await auth.api.acceptWaitlistInvitation({ body: { token } }),
		).toMatchObject({ email: "asked@test.com" });

		const join = async (email: string) => {
			const response = await auth.api.signUpEmail({
				body: { email, password: PASSWORD, name: email },
				asResponse: true,
			});
			return new Headers({
				cookie: response.headers
					.getSetCookie()
					.map((line) => line.split(";")[0])
					.join("; "),
			});
		};
		const owner = await join("owner@test.com");
		const team = await auth.api.createOrganization({
			headers: owner,
			body: { name: "Team", slug: "team" },
		});
		const accept = async (email: string) => {
			const headers = await join(email);
			const { id } = await auth.api.createInvitation({
				headers: owner,
				body: { email, role: "member", organizationId: team.id },
			});
			return { headers, invitationId: id };
		};
		const first = await accept("first@test.com");
		const overHttp = await post(
			"/organization/accept-invitation",
			{ invitationId: first.invitationId },
			first.headers.get("cookie") ?? "",
		);
		expect(overHttp.status).toBe(200);
		const { headers, invitationId } = await accept("second@test.com");
		const accepted = await auth.api.acceptInvitation({
			headers,
			body: { invitationId },
		});
		expect(accepted?.member.organizationId).toBe(team.id);
	},
);

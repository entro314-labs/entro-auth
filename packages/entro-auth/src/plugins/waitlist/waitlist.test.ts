import { afterEach, describe, expect, it, vi } from "vitest";
import { signJWT } from "../../crypto";
import { getTestInstance } from "../../test-utils/test-instance";
import type { EntroAuthOptions } from "../../types";
import { admin } from "../admin";
import { anonymous } from "../anonymous";
import { emailOTP } from "../email-otp";
import { magicLink } from "../magic-link";
import type { WaitlistEntry } from ".";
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

async function listed(options: Partial<EntroAuthOptions> = {}) {
	const invitations: { email: string; token: string; expiresAt: Date }[] = [];
	const codes = new Map<string, string>();
	const links = new Map<string, string>();
	const { auth, db } = await getTestInstance(
		{
			...options,
			plugins: [
				waitlist({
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
	const post = (path: string, body: unknown, cookie = "") =>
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
	it("keeps inviting, listing and removing off the router", async () => {
		const list = await listed();
		for (const path of ["/waitlist/invite", "/waitlist/remove"]) {
			expect((await list.post(path, { email: "a@example.com" })).status).toBe(
				404,
			);
		}
		expect(
			(await list.auth.handler(new Request(`${BASE}/waitlist/list`))).status,
		).toBe(404);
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

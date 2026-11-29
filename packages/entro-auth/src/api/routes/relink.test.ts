import type { GoogleProfile } from "@entro314labs/entro-auth-core/social-providers";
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
import { parseSetCookieHeader } from "../../cookies";
import { signJWT } from "../../crypto";
import { getTestInstance } from "../../test-utils/test-instance";
import { DEFAULT_SECRET } from "../../utils/constants";

let sub = "g-1";
let scope = "openid email";
const server = setupServer(
	http.post("https://oauth2.googleapis.com/token", async () => {
		const profile = {
			sub,
			email: "test@test.com",
			email_verified: true,
			name: "From Google",
		} as GoogleProfile;
		return HttpResponse.json({
			access_token: "test",
			id_token: await signJWT(profile, DEFAULT_SECRET),
			scope,
		});
	}),
);
beforeAll(() => server.listen({ onUnhandledFrame: "bypass" }));
afterEach(() => vi.useRealTimers());
afterAll(() => server.close());

const TWO_DAYS = 2 * 24 * 60 * 60 * 1000;

/**
 * Asking a provider that is already linked for more access. It went through
 * `/link-social`, which wants a session that signed in recently, so a person
 * who only wanted to grant a calendar scope was sent to sign in again.
 */
describe("re-linking a provider that is already linked", async () => {
	const { auth, client, signInWithTestUser } = await getTestInstance({
		socialProviders: {
			google: { clientId: "test", clientSecret: "test", enabled: true },
			github: { clientId: "test", clientSecret: "test", enabled: true },
		},
		account: { accountLinking: { allowDifferentEmails: true } },
	});
	const ctx = await auth.$context;

	/** Starts a link and comes back from the provider; answers where it landed. */
	const link = async (headers: Headers, scopes?: string[]) => {
		let stateCookie = "";
		const started = await client.linkSocial(
			{ provider: "google", callbackURL: "/linked", scopes },
			{
				headers,
				onSuccess(context) {
					const cookies = parseSetCookieHeader(
						context.response.headers.get("set-cookie") || "",
					);
					stateCookie = `entro-auth.state=${cookies.get("entro-auth.state")?.value}`;
				},
			},
		);
		if (started.error) return { started, location: null };
		const state = new URL(started.data!.url!).searchParams.get("state")!;
		let location: string | null = null;
		await client.$fetch("/callback/google", {
			method: "GET",
			query: { state, code: "test" },
			headers: { cookie: stateCookie },
			onError(context) {
				location = context.response.headers.get("location");
			},
		});
		return { started, location };
	};
	const google = async (userId: string) =>
		(await ctx.internalAdapter.findAccounts(userId)).filter(
			(account) => account.providerId === "google",
		);
	const later = () => {
		vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
		vi.setSystemTime(Date.now() + TWO_DAYS);
	};

	const { headers, user } = await signInWithTestUser();

	it("needs no fresh session, and adds the scopes to the same account", async () => {
		const first = await link(headers);
		expect(first.location).toContain("/linked");
		expect(await google(user.id)).toMatchObject([{ accountId: "g-1" }]);

		later();
		scope = "openid email https://www.googleapis.com/auth/calendar.readonly";
		const again = await link(headers, [
			"https://www.googleapis.com/auth/calendar.readonly",
		]);

		expect(again.started.error).toBeNull();
		expect(again.location).toContain("/linked");
		const accounts = await google(user.id);
		expect(accounts).toHaveLength(1);
		expect(accounts[0]?.scope).toContain("calendar.readonly");
	});

	it("refuses when the provider comes back with another account", async () => {
		later();
		sub = "g-2";
		const other = await link(headers);
		sub = "g-1";

		expect(other.location).toContain("error=account_does_not_match");
		expect(await google(user.id)).toMatchObject([{ accountId: "g-1" }]);
	});

	it("refuses when the account was unlinked while the person was at the provider", async () => {
		const mine = await signInWithTestUser();
		const [account] = await google(mine.user.id);
		later();
		let stateCookie = "";
		const started = await client.linkSocial(
			{ provider: "google", callbackURL: "/linked" },
			{
				headers: mine.headers,
				onSuccess(context) {
					const cookies = parseSetCookieHeader(
						context.response.headers.get("set-cookie") || "",
					);
					stateCookie = `entro-auth.state=${cookies.get("entro-auth.state")?.value}`;
				},
			},
		);
		expect(started.error).toBeNull();
		await ctx.internalAdapter.deleteAccount(account!.id);

		let location: string | null = null;
		await client.$fetch("/callback/google", {
			method: "GET",
			query: {
				state: new URL(started.data!.url!).searchParams.get("state")!,
				code: "test",
			},
			headers: { cookie: stateCookie },
			onError(context) {
				location = context.response.headers.get("location");
			},
		});

		expect(location).toContain("error=account_does_not_match");
		expect(await google(mine.user.id)).toEqual([]);
	});

	it("still asks for a fresh session to link a provider that is not linked, and for an id token", async () => {
		const mine = await signInWithTestUser();
		later();

		const unlinked = await client.linkSocial(
			{ provider: "github", callbackURL: "/linked" },
			{ headers: mine.headers },
		);
		expect(unlinked.error).toMatchObject({
			status: 403,
			code: "SESSION_NOT_FRESH",
		});

		const byToken = await client.linkSocial(
			{
				provider: "google",
				callbackURL: "/linked",
				idToken: { token: "any", nonce: "any" },
			},
			{ headers: mine.headers },
		);
		expect(byToken.error).toMatchObject({
			status: 403,
			code: "SESSION_NOT_FRESH",
		});
	});
});

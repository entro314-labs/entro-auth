import { entroAuth } from "entro-auth";
import { applySetCookies } from "entro-auth/cookies";
import { bearer } from "entro-auth/plugins";
import { getTestInstance } from "entro-auth/test";
import { expect, it } from "vitest";
import { sso } from ".";
import { SAML_SESSION_BY_ID_PREFIX } from "./constants";

const BASE = "http://localhost:3000/api/auth";
const PERSON = { email: "test@test.com", password: "test123456" };

/**
 * The record is how the identity provider's logout finds the session. A
 * request can bring the bearer token of one session beside the cookie of
 * another, and signing out ends the token's.
 */
it.each(["before", "after"] as const)(
	"keeps the SAML record of the cookie's session when a bearer token signs out (sso listed %s bearer)",
	async (order) => {
		const singleLogout = () => sso({ saml: { enableSingleLogout: true } });
		const instance = await getTestInstance({ plugins: [singleLogout()] });
		const auth = entroAuth({
			...instance.auth.options,
			plugins:
				order === "before"
					? [singleLogout(), bearer()]
					: [bearer(), singleLogout()],
		});
		const post = (path: string, body: object, headers = new Headers()) => {
			headers.set("content-type", "application/json");
			headers.set("origin", "http://localhost:3000");
			return auth.handler(
				new Request(`${BASE}${path}`, {
					method: "POST",
					headers,
					body: JSON.stringify(body),
				}),
			);
		};
		const { internalAdapter } = await auth.$context;
		/** Signs in and leaves the record a SAML sign-in would. */
		const signIn = async () => {
			const response = await post("/sign-in/email", PERSON);
			const token = response.headers.get("set-auth-token") ?? "";
			const found = await internalAdapter.findSession(
				token.split(".")[0] ?? "",
			);
			const id = found?.session.id ?? "";
			const expiresAt = new Date(Date.now() + 60_000);
			await internalAdapter.createVerificationValue({
				identifier: `saml-session:idp:${id}`,
				value: JSON.stringify({ sessionId: id, nameID: id }),
				expiresAt,
			});
			await internalAdapter.createVerificationValue({
				identifier: `${SAML_SESSION_BY_ID_PREFIX}${id}`,
				value: `saml-session:idp:${id}`,
				expiresAt,
			});
			const cookies = new Headers();
			applySetCookies(cookies, response.headers.getSetCookie());
			const hasRecord = async () =>
				!!(await internalAdapter.findVerificationValue(
					`${SAML_SESSION_BY_ID_PREFIX}${id}`,
				)) &&
				!!(await internalAdapter.findVerificationValue(
					`saml-session:idp:${id}`,
				));
			return { token, cookies, hasRecord };
		};
		const sent = await signIn();
		const kept = await signIn();
		expect(await sent.hasRecord()).toBe(true);
		const both = new Headers(kept.cookies);
		both.set("authorization", `Bearer ${sent.token}`);

		expect((await post("/sign-out", {}, both)).status).toBe(200);

		expect(await kept.hasRecord()).toBe(true);
		expect(await sent.hasRecord()).toBe(false);
		// The browser's own sign-out takes its record along.
		await post("/sign-out", {}, kept.cookies);
		expect(await kept.hasRecord()).toBe(false);
	},
);

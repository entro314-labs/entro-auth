import type { EntroAuthOptions } from "entro-auth";
import { applySetCookies } from "entro-auth/cookies";
import { twoFactor } from "entro-auth/plugins/two-factor";
import { getTestInstance } from "entro-auth/test";
import { describe, expect, it } from "vitest";
import { createAuthenticator } from "../test/webauthn";
import { passkey } from ".";

const ORIGIN = "http://localhost:3000";
const PERSON = { email: "test@test.com", password: "test123456" };
const ceremony = { origin: ORIGIN, userVerified: true };
const secretA = {
	version: 1,
	value: "secret-a-that-is-at-least-32-chars-long",
};
const secretB = {
	version: 2,
	value: "secret-b-that-is-at-least-32-chars-long",
};

interface Deployment {
	auth: { handler: (request: Request) => Promise<Response> };
}

/** Sends a request with the cookies in `jar`, and keeps the ones it sets. */
async function send(
	{ auth }: Deployment,
	path: string,
	jar: Headers,
	body?: object,
) {
	const headers = new Headers(jar);
	headers.set("origin", ORIGIN);
	if (body) headers.set("content-type", "application/json");
	const response = await auth.handler(
		new Request(`${ORIGIN}/api/auth${path}`, {
			method: body ? "POST" : "GET",
			headers,
			body: body && JSON.stringify(body),
		}),
	);
	applySetCookies(jar, response.headers.getSetCookie());
	return { status: response.status, body: await response.json() };
}

/**
 * One application before, during and after a rotation, over one database:
 * `before` knows only the first secret, `rotated` signs with the second and
 * keeps the first, and `dropped` has removed it.
 */
async function setup() {
	const options = () => ({
		plugins: [twoFactor(), passkey({ secondFactor: true })],
	});
	const before = await getTestInstance({ ...options(), secrets: [secretA] });
	const { database }: EntroAuthOptions = before.auth.options;
	const restart = (secrets: (typeof secretA)[]) =>
		getTestInstance(
			{ ...options(), database, secrets },
			{ disableTestUser: true },
		);
	const jar = new Headers();
	const signedIn = await send(before, "/sign-in/email", jar, PERSON);
	const authenticator = await createAuthenticator("localhost");
	/** Starts on `before` and adds the passkey on `instance`. */
	const register = async (instance: Deployment) => {
		const cookies = new Headers(jar);
		const { body } = await send(
			before,
			"/passkey/generate-register-options",
			cookies,
		);
		return send(instance, "/passkey/verify-registration", cookies, {
			response: authenticator.register(body.challenge, ceremony),
		});
	};
	return {
		before,
		rotated: await restart([secretB, secretA]),
		dropped: await restart([secretB]),
		userId: signedIn.body.user.id as string,
		authenticator,
		register,
	};
}

/**
 * @see https://github.com/better-auth/better-auth/issues/12636
 */
describe("a passkey challenge issued before a secret rotation", () => {
	it("can still be answered to add a passkey", async () => {
		const { rotated, dropped, register } = await setup();
		expect((await register(dropped)).status).toBe(401);
		expect(await register(rotated)).toMatchObject({
			status: 200,
			body: { credentialID: expect.any(String) },
		});
	});

	it("can still be answered to sign in", async () => {
		const { before, rotated, dropped, userId, authenticator, register } =
			await setup();
		expect((await register(before)).status).toBe(200);
		const signIn = async (instance: Deployment) => {
			const jar = new Headers();
			const { body } = await send(
				before,
				"/passkey/generate-authenticate-options",
				jar,
			);
			return send(instance, "/passkey/verify-authentication", jar, {
				response: await authenticator.assert(body.challenge, ceremony),
			});
		};

		expect(await signIn(dropped)).toMatchObject({
			status: 400,
			body: { code: "CHALLENGE_NOT_FOUND" },
		});
		expect(await signIn(rotated)).toMatchObject({
			status: 200,
			body: { session: { userId } },
		});
	});

	it("can still be answered as the second step of a sign-in", async () => {
		const { before, rotated, dropped, userId, authenticator, register } =
			await setup();
		expect((await register(before)).status).toBe(200);
		const { internalAdapter } = await before.auth.$context;
		await internalAdapter.updateUser(userId, { twoFactorEnabled: true });
		const signIn = async (instance: Deployment) => {
			const jar = new Headers();
			const pending = await send(before, "/sign-in/email", jar, PERSON);
			expect(pending.body.twoFactorRedirect).toBe(true);
			const { body } = await send(before, "/two-factor/passkey-options", jar);
			return send(instance, "/two-factor/verify-passkey", jar, {
				response: await authenticator.assert(body.challenge, ceremony),
			});
		};

		expect((await signIn(dropped)).status).toBe(401);
		expect(await signIn(rotated)).toMatchObject({
			status: 200,
			body: { user: { id: userId } },
		});
	});
});

import { emailOTP } from "entro-auth/plugins/email-otp";
import { getTestInstance } from "entro-auth/test";
import { describe, expect, it } from "vitest";
import { apiKey } from ".";

/**
 * A session made from an API key has no row in the session store: the key is
 * its token. A route that reads the request's session must not write it into
 * a session cookie, which would hand the key to the browser's cookie jar and
 * keep a revoked key alive in the cookie cache.
 */
describe("API-key sessions on session routes", () => {
	async function setup() {
		let emailCode = "";
		const instance = await getTestInstance({
			session: { cookieCache: { enabled: true } },
			plugins: [
				apiKey({ enableSessionForAPIKeys: true }),
				emailOTP({
					sendVerificationOTP: async ({ otp }) => {
						emailCode = otp;
					},
				}),
			],
		});
		const { headers, user } = await instance.signInWithTestUser();
		const created = await instance.auth.api.createApiKey({
			body: { name: "automation" },
			headers,
		});
		return {
			...instance,
			user,
			key: created.key,
			apiKeyHeaders: new Headers({ "x-api-key": created.key }),
			readEmailOTP: () => emailCode,
		};
	}

	it("does not write session cookies when updating the user", async () => {
		const { auth, user, key, apiKeyHeaders } = await setup();

		const { headers } = await auth.api.updateUser({
			body: { name: "Renamed with a key" },
			headers: apiKeyHeaders,
			returnHeaders: true,
		});

		expect(headers.getSetCookie()).toEqual([]);
		expect(headers.getSetCookie().join("\n")).not.toContain(key);
		const context = await auth.$context;
		expect(await context.internalAdapter.findUserById(user.id)).toMatchObject({
			name: "Renamed with a key",
		});
	});

	it("does not write the cookie cache when verifying the email", async () => {
		const { auth, user, apiKeyHeaders, readEmailOTP } = await setup();
		await auth.api.sendVerificationOTP({
			body: { email: user.email, type: "email-verification" },
		});

		const { headers } = await auth.api.verifyEmailOTP({
			body: { email: user.email, otp: readEmailOTP() },
			headers: apiKeyHeaders,
			returnHeaders: true,
		});

		expect(headers.getSetCookie()).toEqual([]);
		const context = await auth.$context;
		expect(await context.internalAdapter.findUserById(user.id)).toMatchObject({
			emailVerified: true,
		});
	});
});

describe("API-key session expiry", () => {
	it("reads session.expiresIn as seconds for a key that does not expire", async () => {
		const expiresInSeconds = 60 * 60;
		const { auth, signInWithTestUser } = await getTestInstance({
			session: { expiresIn: expiresInSeconds },
			plugins: [apiKey({ enableSessionForAPIKeys: true })],
		});
		const { user } = await signInWithTestUser();
		const created = await auth.api.createApiKey({ body: { userId: user.id } });
		expect(created.expiresAt).toBeNull();

		const before = Date.now();
		const session = await auth.api.getSession({
			headers: new Headers({ "x-api-key": created.key }),
		});

		const ttlMs = new Date(session!.session.expiresAt).getTime() - before;
		// Read as milliseconds, one hour of seconds is 3.6 seconds.
		expect(ttlMs).toBeGreaterThan(30 * 60 * 1000);
		expect(ttlMs).toBeLessThan(2 * expiresInSeconds * 1000);
	});
});

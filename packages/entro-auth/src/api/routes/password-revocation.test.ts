import { base32 } from "@entro-auth/core/utils/base32";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emailOTP } from "../../plugins/email-otp";
import { twoFactor } from "../../plugins/two-factor";
import { nextTotpCode } from "../../plugins/two-factor/test-totp";
import { send, withCookies } from "../../test-utils/secret-rotation";
import { getTestInstance } from "../../test-utils/test-instance";
import type { EntroAuthOptions } from "../../types";

const EMAIL = "person@test.com";
const OLD = "old-password-1";
const NEW = "new-password-1";

afterEach(() => {
	vi.restoreAllMocks();
});

function memoryStorage(
	parsed = false,
): NonNullable<EntroAuthOptions["secondaryStorage"]> {
	const stored = new Map<string, string>();
	// Some clients hand JSON back as the object it was.
	const read = (key: string) => {
		const value = stored.get(key) ?? null;
		return parsed && value?.startsWith("{") ? JSON.parse(value) : value;
	};
	return {
		get: read,
		set: (key, value) => {
			stored.set(key, value);
		},
		delete: (key) => {
			stored.delete(key);
		},
		getAndDelete: (key) => {
			const value = read(key);
			stored.delete(key);
			return value;
		},
		increment: (key) => {
			const count = Number(stored.get(key) ?? 0) + 1;
			stored.set(key, String(count));
			return count;
		},
	};
}

async function setup({
	secondaryStorage = false,
	parsed = false,
	transactions = false,
	secondStep = false,
} = {}) {
	let token = "";
	let otp = "";
	const instance = await getTestInstance(
		{
			...(secondaryStorage ? { secondaryStorage: memoryStorage(parsed) } : {}),
			emailAndPassword: {
				enabled: true,
				sendResetPassword: async (data) => {
					token = data.token;
				},
			},
			plugins: [
				twoFactor(),
				emailOTP({
					sendVerificationOTP: async (data) => {
						otp = data.otp;
					},
				}),
			],
		},
		{ disableTestUser: true },
	);
	const context = await instance.auth.$context;
	if (!transactions && context.adapter.options) {
		// Another request can then write while the change is under way.
		context.adapter.options.adapterConfig.transaction = false;
	}
	const joined = await send(instance, "/sign-up/email", {
		body: { email: EMAIL, password: OLD, name: "Person" },
	});
	const { user } = await joined.clone().json();
	let cookies = withCookies(joined);
	let secret = "";
	if (secondStep) {
		const enabled = await send(instance, "/two-factor/enable", {
			headers: cookies,
			body: { password: OLD },
		});
		const { totpURI } = await enabled.json();
		secret = new TextDecoder().decode(
			base32.decode(new URL(totpURI).searchParams.get("secret") ?? ""),
		);
		cookies = withCookies(
			await send(instance, "/two-factor/verify-totp", {
				headers: cookies,
				body: { code: await nextTotpCode(secret) },
			}),
			cookies,
		);
	}
	const { internalAdapter } = context;
	const signIn = () =>
		send(instance, "/sign-in/email", { body: { email: EMAIL, password: OLD } });

	/** The routes that end sessions with a new password. */
	const routes = {
		"/reset-password": async () => {
			await send(instance, "/request-password-reset", {
				body: { email: EMAIL },
			});
			return send(instance, "/reset-password", {
				body: { newPassword: NEW, token },
			});
		},
		"/email-otp/reset-password": async () => {
			await send(instance, "/email-otp/request-password-reset", {
				body: { email: EMAIL },
			});
			return send(instance, "/email-otp/reset-password", {
				body: { email: EMAIL, otp, password: NEW },
			});
		},
		"/change-password": () =>
			send(instance, "/change-password", {
				headers: cookies,
				body: {
					currentPassword: OLD,
					newPassword: NEW,
					revokeOtherSessions: true,
				},
			}),
	};
	/** Runs `race` after the sessions were revoked, before the write. */
	const beforeTheWrite = (race: () => Promise<void>) => {
		const { updatePassword, updateAccount } = internalAdapter;
		let raced = false;
		const once = async () => {
			if (raced) return;
			raced = true;
			// The first revocation is through. In secondary storage it waits for
			// the end of the change, for the sessions there were at this point.
			if (!secondaryStorage) {
				expect(await internalAdapter.listSessions(user.id)).toEqual([]);
			}
			await race();
		};
		vi.spyOn(internalAdapter, "updatePassword").mockImplementation(
			async (...args) => {
				await once();
				return updatePassword(...args);
			},
		);
		vi.spyOn(internalAdapter, "updateAccount").mockImplementation(
			async (...args) => {
				await once();
				return updateAccount(...args);
			},
		);
		return () => raced;
	};
	const isLive = async (headers: Headers) => {
		const read = await send(instance, "/get-session", { headers });
		return (await read.json()) !== null;
	};
	return {
		instance,
		internalAdapter,
		user,
		cookies,
		secret,
		signIn,
		routes,
		beforeTheWrite,
		isLive,
	};
}

/**
 * Sessions are revoked before the new password is written, so a sign-in with
 * the old one can still get in between the two.
 */
describe.each([
	"/reset-password",
	"/email-otp/reset-password",
	"/change-password",
] as const)("a session made while %s replaces the password", (path) => {
	it.each([
		{ name: "the database", secondaryStorage: false },
		{ name: "secondary storage", secondaryStorage: true },
	])(
		"does not outlast it, by the password alone (sessions in $name)",
		async ({ secondaryStorage }) => {
			const world = await setup({ secondaryStorage });
			let raced = new Headers();
			const ran = world.beforeTheWrite(async () => {
				const signedIn = await world.signIn();
				expect(signedIn.status).toBe(200);
				raced = withCookies(signedIn);
				expect(await world.isLive(raced)).toBe(true);
			});

			const changed = await world.routes[path]();

			expect(changed.status).toBe(200);
			expect(ran()).toBe(true);
			expect(await world.isLive(raced)).toBe(false);
			expect(await world.isLive(world.cookies)).toBe(false);
			if (path !== "/change-password") return;
			// The session the change came back with is the caller's own.
			const own = withCookies(changed);
			expect(await world.isLive(own)).toBe(true);
			expect(
				(await world.internalAdapter.listSessions(world.user.id)).length,
			).toBe(1);
		},
	);

	it("does not outlast it, by a second step", async () => {
		const world = await setup({ secondStep: true });
		const held = withCookies(await world.signIn());
		let raced = new Headers();
		const ran = world.beforeTheWrite(async () => {
			const verified = await send(world.instance, "/two-factor/verify-totp", {
				headers: held,
				body: { code: await nextTotpCode(world.secret) },
			});
			expect(verified.status).toBe(200);
			raced = withCookies(verified);
		});
		const changed = await world.routes[path]();
		expect(changed.status).toBe(200);
		expect(ran()).toBe(true);
		expect(await world.isLive(raced)).toBe(false);
	});

	it("does not outlast it where the change is one transaction", async () => {
		const world = await setup({ transactions: true });
		const { internalAdapter, user } = world;
		let token = "";
		const ran = world.beforeTheWrite(async () => {
			token = (await internalAdapter.createSession(user.id)).token;
		});
		const changed = await world.routes[path]();
		expect(changed.status).toBe(200);
		expect(ran()).toBe(true);
		expect(await internalAdapter.findSession(token)).toBeNull();
	});
});

describe("a password reset that is refused", () => {
	it("ends no session, also without transactions", async () => {
		const world = await setup();
		await send(world.instance, "/email-otp/request-password-reset", {
			body: { email: EMAIL },
		});
		const refused = await send(world.instance, "/email-otp/reset-password", {
			body: { email: EMAIL, otp: "wrong", password: NEW },
		});
		expect(refused.status).toBe(400);
		const expired = await send(world.instance, "/reset-password", {
			body: { newPassword: NEW, token: "no-such-token" },
		});
		expect(expired.status).toBe(400);
		expect(await world.isLive(world.cookies)).toBe(true);
	});
});

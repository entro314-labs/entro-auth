import { APIError, EntroAuthError } from "@entro-auth/core/error";
import { base32 } from "@entro-auth/core/utils/base32";
import { getResetPasswordIdentifier } from "@entro-auth/core/utils/reset-password-token";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emailOTP } from "../../plugins/email-otp";
import { phoneNumber } from "../../plugins/phone-number";
import { twoFactor } from "../../plugins/two-factor";
import { nextTotpCode } from "../../plugins/two-factor/test-totp";
import { username } from "../../plugins/username";
import { send, withCookies } from "../../test-utils/secret-rotation";
import { getTestInstance } from "../../test-utils/test-instance";
import type { EntroAuthOptions, EntroAuthPlugin } from "../../types";

const EMAIL = "person@test.com";
const PHONE = "+15550001";
const OLD = "old-password-1";
const NEW = "new-password-1";
const OLD_LINK = "a".repeat(24);

afterEach(() => {
	vi.restoreAllMocks();
});

type SecondaryStorage = NonNullable<EntroAuthOptions["secondaryStorage"]>;

/** Secondary storage in memory, whose content and calls a test can touch. */
function memoryStorage(parsed = false) {
	const stored = new Map<string, string>();
	// Some clients hand JSON back as the object it was.
	const read = (key: string) => {
		const value = stored.get(key) ?? null;
		return parsed && value?.startsWith("{") ? JSON.parse(value) : value;
	};
	return {
		stored,
		storage: {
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
		} satisfies SecondaryStorage,
	};
}

async function setup({
	secondaryStorage = false,
	parsed = false,
	transactions = false,
	secondStep = false,
	session,
	databaseHooks,
	onPasswordReset,
	plugins = [],
	verify,
}: {
	secondaryStorage?: boolean;
	parsed?: boolean;
	transactions?: boolean;
	secondStep?: boolean;
	session?: EntroAuthOptions["session"];
	databaseHooks?: EntroAuthOptions["databaseHooks"];
	onPasswordReset?: () => Promise<void>;
	plugins?: EntroAuthPlugin[];
	verify?: (data: { hash: string; password: string }) => Promise<boolean>;
} = {}) {
	const memory = memoryStorage(parsed);
	let token = "";
	let otp = "";
	/** What the requests failed with. */
	const failedWith: unknown[] = [];
	const instance = await getTestInstance(
		{
			onAPIError: {
				onError: (error) => {
					failedWith.push(error);
				},
			},
			...(secondaryStorage ? { secondaryStorage: memory.storage } : {}),
			session,
			databaseHooks,
			emailAndPassword: {
				enabled: true,
				onPasswordReset,
				password: {
					hash: async (password) => `hash:${password}`,
					verify:
						verify ??
						(async ({ hash, password }) => hash === `hash:${password}`),
				},
				sendResetPassword: async (data) => {
					token = data.token;
				},
			},
			plugins: [
				...plugins,
				username(),
				phoneNumber({
					sendOTP: () => {},
					sendPasswordResetOTP: ({ code }) => {
						otp = code;
					},
				}),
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
	await instance.db.update({
		model: "user",
		where: [{ field: "id", value: user.id }],
		update: {
			username: "person",
			phoneNumber: PHONE,
			phoneNumberVerified: true,
		},
	});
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
	const signInWith = (password: string) =>
		send(instance, "/sign-in/email", { body: { email: EMAIL, password } });
	const signIn = () => signInWith(OLD);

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
		"/phone-number/reset-password": async () => {
			await send(instance, "/phone-number/request-password-reset", {
				body: { phoneNumber: PHONE },
			});
			return send(instance, "/phone-number/reset-password", {
				body: { phoneNumber: PHONE, otp, newPassword: NEW },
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
		memory,
		failedWith,
		context,
		linkToken: () => token,
		internalAdapter,
		user,
		cookies,
		secret,
		signIn,
		signInWith,
		routes,
		beforeTheWrite,
		isLive,
	};
}

const storages = [
	{ name: "the database", secondaryStorage: false },
	{ name: "secondary storage", secondaryStorage: true },
];

/** Has a reset link sent, and returns its token. */
async function requestLink(world: Awaited<ReturnType<typeof setup>>) {
	await send(world.instance, "/request-password-reset", {
		body: { email: EMAIL },
	});
	return { token: world.linkToken() };
}

/**
 * Sessions are revoked before the new password is written, so a sign-in with
 * the old one can still get in between the two. Guards the second revocation,
 * by every route that has one: not the look at the password after a sign-in.
 */
describe.each([
	"/reset-password",
	"/email-otp/reset-password",
	"/phone-number/reset-password",
	"/change-password",
] as const)("a session made while %s replaces the password", (path) => {
	it.each(storages)(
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

	// A guard: the link is spent before anything is revoked.
	it("guard: ends no session, for a link that another request spent first", async () => {
		const world = await setup();
		const { token } = await requestLink(world);
		const { password } = world.context;
		const { hash } = password;
		let owner = new Headers();
		// Both found the link good. The other one goes through, and its owner
		// signs in, before this one gets to spend it.
		vi.spyOn(password, "hash").mockImplementationOnce(async (value) => {
			const first = await send(world.instance, "/reset-password", {
				body: { newPassword: NEW, token },
			});
			expect(first.status).toBe(200);
			owner = withCookies(await world.signInWith(NEW));
			return hash(value);
		});
		const second = await send(world.instance, "/reset-password", {
			body: { newPassword: "somebody-elses-1", token },
		});
		expect((await second.json()).code).toBe("INVALID_TOKEN");
		expect(await world.isLive(owner)).toBe(true);
		expect((await world.signInWith(NEW)).status).toBe(200);
	});
});

/**
 * The password is checked, a reset goes through from start to end, and only
 * then the session is made: no revocation is left to find it.
 */
describe("a sign-in that is overtaken by a password reset", () => {
	const routes = {
		"/sign-in/email": { email: EMAIL },
		"/sign-in/username": { username: "person" },
		"/sign-in/phone-number": { phoneNumber: PHONE },
	};

	it.each(
		Object.entries(routes).flatMap(([path, name]) =>
			storages.map((storage) => ({ path, person: name, ...storage })),
		),
	)(
		"is refused like a wrong password ($path, sessions in $name)",
		async ({ path, person, secondaryStorage }) => {
			const world = await setup({ secondaryStorage, transactions: true });
			const { instance, internalAdapter, user } = world;
			const create = internalAdapter.createSession;
			let reset: Response | undefined;
			const held = vi
				.spyOn(internalAdapter, "createSession")
				.mockImplementationOnce(async (...args) => {
					reset = await world.routes["/reset-password"]();
					return create(...args);
				});

			const refused = await send(instance, path, {
				body: { ...person, password: OLD },
			});

			expect(held).toHaveBeenCalledOnce();
			expect(reset?.status).toBe(200);
			expect(refused.status).toBe(401);
			expect(refused.headers.getSetCookie()).toEqual([]);
			expect(await internalAdapter.listSessions(user.id)).toEqual([]);
			const wrong = await send(instance, path, {
				body: { ...person, password: OLD },
			});
			expect(await refused.json()).toEqual(await wrong.json());
			const right = await send(instance, path, {
				body: { ...person, password: NEW },
			});
			expect(right.status).toBe(200);
		},
	);

	it.each(
		Object.entries(routes).flatMap(([path, person]) =>
			(["read", "checked"] as const).map((step) => ({ path, person, step })),
		),
	)(
		"leaves no session when the password cannot be $step again ($path)",
		async ({ path, person, step }) => {
			const world = await setup({ secondaryStorage: true });
			const { internalAdapter, context, user } = world;
			const had = await internalAdapter.listSessions(user.id);
			const create = internalAdapter.createSession;
			let made = "";
			vi.spyOn(internalAdapter, "createSession").mockImplementationOnce(
				async (...args) => {
					const session = await create(...args);
					made = session.token;
					const failure = new Error("not this time");
					if (step === "read") {
						vi.spyOn(
							internalAdapter,
							"findCredentialAccount",
						).mockRejectedValueOnce(failure);
					} else {
						await internalAdapter.updatePassword(user.id, "malformed");
						vi.spyOn(context.password, "verify").mockRejectedValueOnce(failure);
					}
					return session;
				},
			);
			const failed = await send(world.instance, path, {
				body: { ...person, password: OLD },
			});
			expect(made).not.toBe("");
			expect(failed.status).toBe(500);
			expect(failed.headers.getSetCookie()).toEqual([]);
			expect(world.memory.stored.has(made)).toBe(false);
			expect(await internalAdapter.listSessions(user.id)).toEqual(had);
		},
	);

	it.each(["replaced", "unreadable"] as const)(
		"answers the same when its session cannot be deleted (password %s)",
		async (why) => {
			const world = await setup();
			const { internalAdapter, context } = world;
			const unreadable = new Error("not this time");
			const create = internalAdapter.createSession;
			vi.spyOn(internalAdapter, "createSession").mockImplementationOnce(
				async (...args) => {
					const session = await create(...args);
					if (why === "replaced") {
						await internalAdapter.updatePassword(world.user.id, `hash:${NEW}`);
					} else {
						vi.spyOn(
							internalAdapter,
							"findCredentialAccount",
						).mockRejectedValueOnce(unreadable);
					}
					return session;
				},
			);
			const removal = vi
				.spyOn(internalAdapter, "deleteSession")
				.mockRejectedValueOnce(new Error("the store is down"));
			// The logger that is to tell of it fails too.
			const log = vi
				.spyOn(context.logger, "error")
				.mockImplementationOnce(() => {
					throw new Error("the logger is down");
				});
			const refused = await world.signIn();
			expect(removal).toHaveBeenCalledOnce();
			expect(log).toHaveBeenCalledOnce();
			expect(refused.headers.getSetCookie()).toEqual([]);
			if (why === "replaced") {
				expect(refused.status).toBe(401);
				expect((await refused.json()).code).toBe("INVALID_EMAIL_OR_PASSWORD");
			} else {
				expect(refused.status).toBe(500);
				expect(world.failedWith).toEqual([unreadable]);
			}
		},
	);

	it.each([
		{ name: "the database", secondaryStorage: false, session: undefined },
		{
			name: "secondary storage with rows",
			secondaryStorage: true,
			session: { storeSessionInDatabase: true },
		},
	])(
		"says so once when a hook keeps its session (sessions in $name)",
		async ({ secondaryStorage, session }) => {
			const world = await setup({
				secondaryStorage,
				session,
				databaseHooks: {
					session: { delete: { before: async () => false } },
				},
			});
			const { internalAdapter, context } = world;
			const create = internalAdapter.createSession;
			let made = "";
			vi.spyOn(internalAdapter, "createSession").mockImplementationOnce(
				async (...args) => {
					const session = await create(...args);
					made = session.token;
					await internalAdapter.updatePassword(world.user.id, `hash:${NEW}`);
					return session;
				},
			);
			const warn = vi.spyOn(context.logger, "warn");
			const refused = await world.signIn();
			expect(refused.status).toBe(401);
			expect(refused.headers.getSetCookie()).toEqual([]);
			expect(await internalAdapter.findSession(made)).not.toBeNull();
			const told = warn.mock.calls.filter(([message]) =>
				message.includes("session.delete.before"),
			);
			expect(told).toHaveLength(1);
			expect(JSON.stringify(told)).not.toContain(made);
		},
	);

	it.each([
		{ kept: false, status: 401 },
		{ kept: true, status: 200 },
	])(
		'is told apart without "remember me" as well (password still good: $kept)',
		async ({ kept, status }) => {
			const world = await setup();
			const { internalAdapter, instance, user } = world;
			const had = await internalAdapter.listSessions(user.id);
			const create = internalAdapter.createSession;
			vi.spyOn(internalAdapter, "createSession").mockImplementationOnce(
				async (...args) => {
					const session = await create(...args);
					if (!kept) {
						await internalAdapter.updatePassword(user.id, `hash:${NEW}`);
					}
					return session;
				},
			);
			const answer = await send(instance, "/sign-in/email", {
				body: { email: EMAIL, password: OLD, rememberMe: false },
			});
			expect(answer.status).toBe(status);
			const cookies = answer.headers.getSetCookie();
			const sessions = await internalAdapter.listSessions(user.id);
			if (!kept) {
				expect(cookies).toEqual([]);
				expect(sessions).toEqual(had);
				return;
			}
			expect(sessions).toHaveLength(had.length + 1);
			const cookie = cookies.find((one) => one.includes("session_token="));
			expect(cookie).toBeDefined();
			expect(cookie).not.toMatch(/max-age/i);
		},
	);

	it("goes on to its second step when the hash was upgraded meanwhile", async () => {
		let upgrade = async () => {};
		const world = await setup({
			secondStep: true,
			verify: async ({ hash, password }) => {
				const valid = hash.replace(/^new-/, "") === `hash:${password}`;
				if (valid) await upgrade();
				return valid;
			},
		});
		upgrade = () =>
			world.internalAdapter.updatePassword(world.user.id, `new-hash:${OLD}`);
		const held = await world.signIn();
		expect((await held.clone().json()).twoFactorRedirect).toBe(true);
		const verified = await send(world.instance, "/two-factor/verify-totp", {
			headers: withCookies(held),
			body: { code: await nextTotpCode(world.secret) },
		});
		expect(verified.status).toBe(200);
		expect(await world.isLive(withCookies(verified))).toBe(true);
	});

	// A guard: holds without the check as well, and keeps it from refusing them.
	it.each(Object.entries(routes))(
		"guard: is not one when only the hash was replaced, by an upgrade (%s)",
		async (path, person) => {
			// An application that upgrades old hashes as people sign in.
			let upgrade = async () => {};
			const world = await setup({
				verify: async ({ hash, password }) => {
					const valid = hash.replace(/^new-/, "") === `hash:${password}`;
					if (valid) await upgrade();
					return valid;
				},
			});
			upgrade = () =>
				world.internalAdapter.updatePassword(world.user.id, `new-hash:${OLD}`);
			const signedIn = await send(world.instance, path, {
				body: { ...person, password: OLD },
			});
			expect(signedIn.status).toBe(200);
			expect(await world.isLive(withCookies(signedIn))).toBe(true);
		},
	);
});

describe("a second revocation that fails", () => {
	const DOWN = new Error("the store is down");
	/** The first goes through, the one after the commit does not. */
	const failSecond = (world: Awaited<ReturnType<typeof setup>>) => {
		const remove = world.internalAdapter.deleteUserSessions;
		let calls = 0;
		vi.spyOn(world.internalAdapter, "deleteUserSessions").mockImplementation(
			async (...args) => {
				calls += 1;
				if (calls === 2) throw DOWN;
				return remove(...args);
			},
		);
		return () => calls;
	};

	it.each([
		"/reset-password",
		"/email-otp/reset-password",
		"/phone-number/reset-password",
	] as const)(
		"does not keep a reset from being announced, and is told (%s)",
		async (path) => {
			const told: string[] = [];
			const world = await setup({
				plugins: [
					{
						id: "listens",
						onPasswordReset: async () => {
							told.push("plugin");
						},
					},
				],
				onPasswordReset: async () => {
					told.push("application");
				},
			});
			const calls = failSecond(world);
			const reset = await world.routes[path]();
			expect(calls()).toBe(2);
			expect(reset.status).toBe(500);
			expect(told).toEqual(["plugin", "application"]);
			if (path === "/email-otp/reset-password") {
				const user = await world.internalAdapter.findUserById(world.user.id);
				expect(user?.emailVerified).toBe(true);
			}
		},
	);

	it("does not keep a reset from being announced with the whole store down", async () => {
		const told: string[] = [];
		const world = await setup({
			secondaryStorage: true,
			session: { storeSessionInDatabase: true },
			onPasswordReset: async () => {
				told.push("application");
			},
		});
		const { token } = await requestLink(world);
		vi.spyOn(world.memory.storage, "delete").mockImplementation(() => {
			throw DOWN;
		});
		const reset = await send(world.instance, "/reset-password", {
			body: { newPassword: NEW, token },
		});
		expect(reset.status).toBe(500);
		expect(told).toEqual(["application"]);
	});

	/** What a request answered with, and every error it is made of. */
	const revocationFailure = (errors: unknown[]) => {
		const [error] = errors;
		expect(errors).toHaveLength(1);
		if (!(error instanceof EntroAuthError)) throw error;
		expect(error.message).toMatch(/^The password was reset, but/);
		return error.cause instanceof AggregateError
			? error.cause.errors
			: [error.cause];
	};

	it.each([
		{ later: "a plugin's callback", told: [] },
		{ later: "the application's callback", told: ["plugin"] },
		{ later: "marking the address", told: ["plugin", "application"] },
	])(
		"is what the request answers with when $later fails as well",
		async ({ later, told: expected }) => {
			const told: string[] = [];
			// As an answer of its own, it would read as a reset that was refused.
			const refusal = new APIError("BAD_REQUEST", { code: "LATER_FAILED" });
			const world = await setup({
				plugins: [
					{
						id: "listens",
						onPasswordReset: async () => {
							if (later === "a plugin's callback") throw refusal;
							told.push("plugin");
						},
					},
				],
				onPasswordReset: async () => {
					if (later === "the application's callback") throw refusal;
					told.push("application");
				},
			});
			failSecond(world);
			if (later === "marking the address") {
				vi.spyOn(world.internalAdapter, "updateUser").mockRejectedValueOnce(
					refusal,
				);
			}
			// Nobody is told by the log.
			vi.spyOn(world.context.logger, "error").mockImplementation(() => {
				throw new Error("the logger is down");
			});

			const reset = await world.routes["/email-otp/reset-password"]();

			expect(reset.status).toBe(500);
			expect(await reset.text()).toBe("");
			expect(revocationFailure(world.failedWith)).toEqual([DOWN, refusal]);
			expect(told).toEqual(expected);
			expect((await world.signInWith(NEW)).status).toBe(200);
		},
	);

	// A guard: as it was before a failed revocation was carried past them.
	it("guard: does not matter to a plugin's own failure when there is none", async () => {
		const told: string[] = [];
		const world = await setup({
			plugins: [
				{
					id: "fails",
					onPasswordReset: async () => {
						throw new APIError("BAD_REQUEST", { code: "PLUGIN_FAILED" });
					},
				},
				{
					id: "listens",
					onPasswordReset: async () => {
						told.push("plugin");
					},
				},
			],
			onPasswordReset: async () => {
				told.push("application");
			},
		});
		const reset = await world.routes["/email-otp/reset-password"]();
		expect((await reset.json()).code).toBe("PLUGIN_FAILED");
		// The other plugins are told. What follows them does not run.
		expect(told).toEqual(["plugin"]);
		const user = await world.internalAdapter.findUserById(world.user.id);
		expect(user?.emailVerified).toBe(false);
	});

	// The first revocation leaves the cached sessions for after the save. When
	// only that fails, the second has ended them, and nothing is carried.
	it("guard: is not one when only what the first left for later fails", async () => {
		const told: string[] = [];
		const world = await setup({
			secondaryStorage: true,
			onPasswordReset: async () => {
				told.push("application");
			},
		});
		const { internalAdapter, memory, user } = world;
		const [session] = await internalAdapter.listSessions(user.id);
		const remove = memory.storage.delete;
		let calls = 0;
		vi.spyOn(memory.storage, "delete").mockImplementation((key) => {
			if (key === session?.token) {
				calls += 1;
				if (calls === 2) throw DOWN;
			}
			remove(key);
		});
		const reset = await world.routes["/reset-password"]();
		expect(calls).toBe(2);
		expect(reset.status).toBe(500);
		expect(world.failedWith).toEqual([DOWN]);
		expect(told).toEqual([]);
		expect(await world.isLive(world.cookies)).toBe(false);
	});

	it("is told of a reset as well when logging it fails", async () => {
		const told: string[] = [];
		const world = await setup({
			onPasswordReset: async () => {
				told.push("application");
			},
		});
		failSecond(world);
		let unlogged = 0;
		vi.spyOn(world.context.logger, "error").mockImplementation((message) => {
			if (!message.startsWith("Failed to revoke")) return;
			unlogged += 1;
			throw new Error("the logger is down");
		});
		const reset = await world.routes["/reset-password"]();
		expect(reset.status).toBe(500);
		expect(unlogged).toBe(1);
		expect(told).toEqual(["application"]);
	});
});

// Guards of the second revocation, which was there before these sign-ins were
// looked at again. The first keeps it from running a session's hooks twice.
describe("the delete hooks of the sessions a reset ends", () => {
	it("guard: run once for each", async () => {
		const ended: string[] = [];
		const world = await setup({
			databaseHooks: {
				session: {
					delete: {
						after: async (session) => {
							ended.push(session.token);
						},
					},
				},
			},
		});
		const before = await world.internalAdapter.listSessions(world.user.id);
		let raced = "";
		world.beforeTheWrite(async () => {
			raced = (await (await world.signIn()).json()).token;
		});
		expect((await world.routes["/reset-password"]()).status).toBe(200);
		expect(ended.sort()).toEqual([...before.map((s) => s.token), raced].sort());
	});

	it.each(["/reset-password", "/change-password"] as const)(
		"guard: are asked twice when they keep one (%s)",
		async (path) => {
			let asked = 0;
			const world = await setup({
				databaseHooks: {
					session: {
						delete: {
							before: async () => {
								asked += 1;
								return false;
							},
						},
					},
				},
			});
			asked = 0;
			expect((await world.routes[path]()).status).toBe(200);
			expect(asked).toBe(2);
			expect(await world.isLive(world.cookies)).toBe(true);
		},
	);
});

/** Values kept there are JSON, in which a date is a string. */
describe("verification values in secondary storage alone", () => {
	it.each([
		{ as: "text", parsed: false },
		{ as: "objects", parsed: true },
	])("are read with their dates (kept as $as)", async ({ parsed }) => {
		const { internalAdapter } = await setup({ secondaryStorage: true, parsed });
		await internalAdapter.createVerificationValue({
			identifier: "some-value",
			value: "value",
			expiresAt: new Date(Date.now() + 60_000),
		});
		const dates = {
			createdAt: expect.any(Date),
			updatedAt: expect.any(Date),
			expiresAt: expect.any(Date),
		};
		expect(await internalAdapter.findVerificationValue("some-value")).toEqual(
			expect.objectContaining(dates),
		);
		expect(
			await internalAdapter.consumeVerificationValue("some-value"),
		).toEqual(expect.objectContaining(dates));
	});

	it.each([
		{ changed: false, status: 200 },
		{ changed: true, status: 400 },
	])(
		"hold a reset link from before links recorded the password (changed since: $changed)",
		async ({ changed, status }) => {
			const { instance, internalAdapter, user } = await setup({
				secondaryStorage: true,
			});
			await instance.db.update({
				model: "account",
				where: [{ field: "userId", value: user.id }],
				update: { updatedAt: new Date(Date.now() - (changed ? 0 : 60_000)) },
			});
			await internalAdapter.createVerificationValue({
				identifier: await getResetPasswordIdentifier(OLD_LINK),
				value: user.id,
				createdAt: new Date(Date.now() - 30_000),
				expiresAt: new Date(Date.now() + 60_000),
			});
			const reset = await send(instance, "/reset-password", {
				body: { newPassword: NEW, token: OLD_LINK },
			});
			expect(reset.status).toBe(status);
		},
	);
});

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

/** Secondary storage in memory, whose content and writes a test can touch. */
function memoryStorage(parsed = false) {
	const stored = new Map<string, string>();
	let late: [string, string][] | undefined;
	// Some clients hand JSON back as the object it was.
	const read = (key: string) => {
		const value = stored.get(key) ?? null;
		return parsed && value?.startsWith("{") ? JSON.parse(value) : value;
	};
	return {
		stored,
		/** Leaves the cached copies of sessions to be written by the answer. */
		holdSessions() {
			late = [];
			return () => {
				for (const [key, value] of late ?? []) stored.set(key, value);
				late = undefined;
			};
		},
		storage: {
			get: read,
			set: (key, value) => {
				if (late && value.startsWith('{"session"')) late.push([key, value]);
				else stored.set(key, value);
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
	const instance = await getTestInstance(
		{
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
	"/phone-number/reset-password",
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
});

describe("a password reset that another one got ahead of", () => {
	it("ends no session where writes cannot be taken back", async () => {
		const world = await setup();
		const { instance, internalAdapter } = world;
		const consume = internalAdapter.consumeVerificationValue;
		let refused = 0;
		vi.spyOn(internalAdapter, "consumeVerificationValue").mockImplementation(
			async (identifier) => {
				// The link was good when it was looked up, and is spent by now.
				if (!identifier.startsWith("reset-password:")) {
					return consume(identifier);
				}
				refused += 1;
				return null;
			},
		);
		const response = await world.routes["/reset-password"]();
		expect(response.status).toBe(400);
		expect(refused).toBe(1);
		expect(await world.isLive(world.cookies)).toBe(true);
		const { status } = await send(instance, "/sign-in/email", {
			body: { email: EMAIL, password: OLD },
		});
		expect(status).toBe(200);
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
	const storages = [
		{ name: "the database", secondaryStorage: false },
		{ name: "secondary storage", secondaryStorage: true },
	];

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

	it.each(Object.entries(routes))(
		"goes on when only the hash was replaced (%s)",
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

	it("does not put the changed password over the reset one", async () => {
		const world = await setup();
		const { instance, internalAdapter, cookies, user } = world;
		const { hash } = (await instance.auth.$context).password;
		let reset: Response | undefined;
		// `/change-password` hashes the new password, checks the old, then writes.
		const remove = internalAdapter.deleteUserSessions;
		vi.spyOn(internalAdapter, "deleteUserSessions").mockImplementationOnce(
			async (...args) => {
				reset = await world.routes["/reset-password"]();
				return remove(...args);
			},
		);
		const changed = await send(instance, "/change-password", {
			headers: cookies,
			body: {
				currentPassword: OLD,
				newPassword: "somebody-elses-1",
				revokeOtherSessions: true,
			},
		});
		expect(reset?.status).toBe(200);
		expect(changed.status).toBe(400);
		expect((await changed.json()).code).toBe("INVALID_PASSWORD");
		expect(changed.headers.getSetCookie()).toEqual([]);
		const account = await internalAdapter.findCredentialAccount(user.id);
		expect(account?.password).toBe(await hash(NEW));
		expect(await internalAdapter.listSessions(user.id)).toEqual([]);
	});
});

/**
 * Secondary storage keeps a list of a user's sessions, and sign-ins at the
 * same moment can leave one out of it. A copy can also be written after the
 * session was ended.
 */
describe("the sessions a password change ends in secondary storage", () => {
	it.each([
		{ name: "alone", session: undefined },
		{
			name: "with rows that are preserved",
			session: {
				storeSessionInDatabase: true,
				preserveSessionInDatabase: true,
			},
		},
		{ name: "with rows", session: { storeSessionInDatabase: true } },
	])("include one that is not on the list ($name)", async ({ session }) => {
		const world = await setup({ secondaryStorage: true, session });
		const { internalAdapter, user, memory } = world;
		// A cutoff is a time in milliseconds: none falls in the one a session
		// was made in.
		const create = internalAdapter.createSession;
		vi.spyOn(internalAdapter, "createSession").mockImplementation(
			async (...args) => {
				const made = await create(...args);
				await new Promise((resolve) => setTimeout(resolve, 5));
				return made;
			},
		);
		/** As if a sign-in at the same moment had written the list over. */
		const dropFromList = (of: Headers) => {
			const key = `active-sessions-${user.id}`;
			const token = /session_token=([^.%;]+)/.exec(of.get("cookie") ?? "");
			const list: { token: string }[] = JSON.parse(
				memory.stored.get(key) ?? "[]",
			);
			const others = list.filter((entry) => entry.token !== token?.[1]);
			expect(others).toHaveLength(list.length - 1);
			memory.stored.set(key, JSON.stringify(others));
		};
		let raced = new Headers();
		let release = () => {};
		const ran = world.beforeTheWrite(async () => {
			release = memory.holdSessions();
			raced = withCookies(await world.signIn());
			dropFromList(raced);
		});

		const changed = await world.routes["/change-password"]();
		release();

		expect(changed.status).toBe(200);
		expect(ran()).toBe(true);
		expect(await world.isLive(raced)).toBe(false);
		expect(await world.isLive(world.cookies)).toBe(false);
		// The caller's own is spared, and ends with the next revocation.
		const own = withCookies(changed);
		expect(await world.isLive(own)).toBe(true);
		expect(await internalAdapter.listSessions(user.id)).toHaveLength(1);
		dropFromList(own);
		expect(await world.isLive(own)).toBe(true);
		await internalAdapter.deleteUserSessions(user.id);
		expect(await world.isLive(own)).toBe(false);
	});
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
		"does not keep a reset from being announced (%s)",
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

	it("leaves the caller of a password change signed in, and says so", async () => {
		const world = await setup();
		const calls = failSecond(world);
		const changed = await world.routes["/change-password"]();
		expect(calls()).toBe(2);
		expect(changed.status).toBe(500);
		expect((await changed.clone().json()).code).toBe(
			"PASSWORD_CHANGED_BUT_NOT_FINISHED",
		);
		expect(await world.isLive(withCookies(changed))).toBe(true);
		const signedIn = await send(world.instance, "/sign-in/email", {
			body: { email: EMAIL, password: NEW },
		});
		expect(signedIn.status).toBe(200);
	});

	it("still tries every session in secondary storage", async () => {
		const world = await setup({ secondaryStorage: true });
		const { storage, stored } = world.memory;
		await world.signIn();
		await world.signIn();
		const sessions = await world.internalAdapter.listSessions(world.user.id);
		expect(sessions).toHaveLength(3);
		const remove = storage.delete;
		let failed = false;
		vi.spyOn(storage, "delete").mockImplementation((key) => {
			if (key === sessions[0]?.token && !failed) {
				failed = true;
				throw DOWN;
			}
			remove(key);
		});
		await expect(
			world.internalAdapter.deleteUserSessions(world.user.id),
		).rejects.toThrow(DOWN);
		expect(sessions.map(({ token }) => stored.has(token))).toEqual([
			true,
			false,
			false,
		]);
	});
});

it("runs the delete hooks once for each session a reset ends", async () => {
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

/** Values kept there are JSON, in which a date is a string. */
describe("verification values in secondary storage alone", () => {
	it.each([
		{ as: "text", parsed: false },
		{ as: "objects", parsed: true },
	])(
		"have dates, however the client returns them (as $as)",
		async ({ parsed }) => {
			const { internalAdapter } = await setup({
				secondaryStorage: true,
				parsed,
			});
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
		},
	);

	it.each([
		{ changed: false, status: 200 },
		{ changed: true, status: 400 },
	])(
		"keep a reset link without a password digest good until the password changes (changed: $changed)",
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

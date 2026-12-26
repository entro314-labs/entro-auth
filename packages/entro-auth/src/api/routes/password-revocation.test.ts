import { APIError, EntroAuthError } from "@entro-auth/core/error";
import { base32 } from "@entro-auth/core/utils/base32";
import { getResetPasswordIdentifier } from "@entro-auth/core/utils/reset-password-token";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeSignature } from "../../crypto";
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
	/** Runs `race` once the sessions that were found have been ended. */
	const afterTheFirstRevocation = (race: () => Promise<void>) => {
		const remove = internalAdapter.deleteUserSessions;
		let raced = false;
		vi.spyOn(internalAdapter, "deleteUserSessions").mockImplementationOnce(
			async (...args) => {
				await remove(...args);
				raced = true;
				await race();
			},
		);
		return () => raced;
	};
	/**
	 * A session as a sign-in leaves it that saw the old password to the end,
	 * since the new one was not committed yet. Without transactions a new
	 * password is there for everybody at once, so a real sign-in is refused.
	 */
	const sessionOfOldPassword = async () => {
		const { token } = await internalAdapter.createSession(user.id);
		const signature = await makeSignature(token, context.secret);
		const headers = new Headers({
			cookie: `${context.authCookies.sessionToken.name}=${token}.${signature}`,
		});
		expect(await isLive(headers)).toBe(true);
		return headers;
	};
	const passwordNow = async () =>
		(await internalAdapter.findCredentialAccount(user.id))?.password;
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
		afterTheFirstRevocation,
		sessionOfOldPassword,
		passwordNow,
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

/** Routes that replace a password by a proof other than the old one. */
const resets = [
	"/reset-password",
	"/email-otp/reset-password",
	"/phone-number/reset-password",
] as const;

/**
 * Until the new password is committed, a sign-in with the old one succeeds,
 * and the first revocation does not find its session. Guards the second, which
 * was there before the write came first.
 */
describe.each([...resets, "/change-password"] as const)(
	"a session made while %s replaces the password",
	(path) => {
		it.each(storages)(
			"does not outlast it (sessions in $name)",
			async ({ secondaryStorage }) => {
				const world = await setup({ secondaryStorage });
				let raced = new Headers();
				const ran = world.afterTheFirstRevocation(async () => {
					raced = await world.sessionOfOldPassword();
				});

				const changed = await world.routes[path]();

				expect(changed.status).toBe(200);
				expect(ran()).toBe(true);
				expect(await world.isLive(raced)).toBe(false);
				expect(await world.isLive(world.cookies)).toBe(false);
				if (path !== "/change-password") return;
				// The session the change came back with is the caller's own.
				expect(await world.isLive(withCookies(changed))).toBe(true);
				expect(
					await world.internalAdapter.listSessions(world.user.id),
				).toHaveLength(1);
			},
		);

		// Without transactions the new password is there for everybody at once.
		// Where it is not, `password-memory.test.ts` runs the real requests.
		it("is refused to a real sign-in and second step without transactions", async () => {
			const world = await setup({ secondStep: true });
			const held = withCookies(await world.signIn());
			const answers: Response[] = [];
			const ran = world.afterTheFirstRevocation(async () => {
				answers.push(
					await world.signIn(),
					await send(world.instance, "/two-factor/verify-totp", {
						headers: held,
						body: { code: await nextTotpCode(world.secret) },
					}),
				);
			});
			expect((await world.routes[path]()).status).toBe(200);
			expect(ran()).toBe(true);
			expect(answers.map(({ status }) => status)).toEqual([401, 401]);
		});

		it("does not outlast it where the change is one transaction", async () => {
			const world = await setup({ transactions: true });
			const { internalAdapter, user } = world;
			let token = "";
			const ran = world.afterTheFirstRevocation(async () => {
				token = (await internalAdapter.createSession(user.id)).token;
			});
			const changed = await world.routes[path]();
			expect(changed.status).toBe(200);
			expect(ran()).toBe(true);
			expect(await internalAdapter.findSession(token)).toBeNull();
		});
	},
);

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

	// A guard: the link is spent before anything is written or revoked.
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
 * Somebody who knows the old password, and is signed in, changes it at the
 * moment its owner resets it.
 */
describe("a password change that a reset gets ahead of", () => {
	const change = (
		{ instance, cookies }: Awaited<ReturnType<typeof setup>>,
		revokeOtherSessions: boolean,
	) =>
		send(instance, "/change-password", {
			headers: cookies,
			body: {
				currentPassword: OLD,
				newPassword: "somebody-elses-1",
				revokeOtherSessions,
			},
		});

	it.each(
		storages.flatMap((storage) =>
			(["check", "last read"] as const).flatMap((after) =>
				[true, false].map((revoke) => ({ ...storage, after, revoke })),
			),
		),
	)(
		"is refused, and the owner stays signed in (after its $after, revoking: $revoke, sessions in $name)",
		async ({ secondaryStorage, after, revoke }) => {
			const world = await setup({ secondaryStorage });
			const { internalAdapter, context } = world;
			let owner = new Headers();
			let ran = 0;
			const reset = async () => {
				ran += 1;
				expect((await world.routes["/reset-password"]()).status).toBe(200);
				const signedIn = await world.signInWith(NEW);
				expect(signedIn.status).toBe(200);
				owner = withCookies(signedIn);
			};
			if (after === "check") {
				const { verify } = context.password;
				vi.spyOn(context.password, "verify").mockImplementationOnce(
					async (data) => {
						const valid = await verify(data);
						await reset();
						return valid;
					},
				);
			} else {
				const write = internalAdapter.updateAccount;
				vi.spyOn(internalAdapter, "updateAccount").mockImplementationOnce(
					async (...args) => {
						await reset();
						return write(...args);
					},
				);
			}

			const refused = await change(world, revoke);

			expect(ran).toBe(1);
			expect(refused.status).toBe(400);
			expect((await refused.json()).code).toBe("INVALID_PASSWORD");
			expect(refused.headers.getSetCookie()).toEqual([]);
			expect(await world.passwordNow()).toBe(`hash:${NEW}`);
			expect(await world.isLive(owner)).toBe(true);
			expect(await world.isLive(world.cookies)).toBe(false);
		},
	);

	it.each(storages)(
		"does not sign its caller in when the reset comes right after it (sessions in $name)",
		async ({ secondaryStorage }) => {
			const world = await setup({ secondaryStorage });
			const { internalAdapter } = world;
			// By a code: a link would be void, being bound to the old password.
			const create = internalAdapter.createSession;
			let owner = new Headers();
			vi.spyOn(internalAdapter, "createSession").mockImplementationOnce(
				async (...args) => {
					expect(
						(await world.routes["/email-otp/reset-password"]()).status,
					).toBe(200);
					owner = withCookies(await world.signInWith(NEW));
					return create(...args);
				},
			);
			const changed = await change(world, true);
			expect(changed.status).toBe(500);
			expect((await changed.clone().json()).code).toBe(
				"PASSWORD_CHANGED_BUT_NOT_FINISHED",
			);
			expect(await world.isLive(withCookies(changed, world.cookies))).toBe(
				false,
			);
			expect(await world.isLive(owner)).toBe(true);
			expect(await internalAdapter.listSessions(world.user.id)).toHaveLength(1);
		},
	);

	it("goes on when the hash was upgraded by the check itself", async () => {
		let upgrade: () => Promise<unknown> = async () => {};
		const world = await setup({
			verify: async ({ hash, password }) => {
				const valid = hash.replace(/^new-/, "") === `hash:${password}`;
				if (valid) await upgrade();
				return valid;
			},
		});
		upgrade = async () => {
			upgrade = async () => {};
			await world.internalAdapter.updatePassword(
				world.user.id,
				`new-hash:${OLD}`,
			);
		};
		const changed = await world.routes["/change-password"]();
		expect(changed.status).toBe(200);
		expect(await world.passwordNow()).toBe(`hash:${NEW}`);
		expect(await world.isLive(withCookies(changed))).toBe(true);
	});
});

it("lets one of two password changes at once through", async () => {
	const world = await setup();
	const { instance, context } = world;
	const second = withCookies(await world.signIn());
	const { verify } = context.password;
	let checked = 0;
	let release = () => {};
	const both = new Promise<void>((resolve) => {
		release = resolve;
	});
	vi.spyOn(context.password, "verify").mockImplementation(async (data) => {
		const valid = await verify(data);
		checked += 1;
		if (checked === 2) release();
		await both;
		return valid;
	});
	const change = (headers: Headers, newPassword: string) =>
		send(instance, "/change-password", {
			headers,
			body: { currentPassword: OLD, newPassword, revokeOtherSessions: true },
		});
	const answers = await Promise.all([
		change(world.cookies, "first-password-1"),
		change(second, "second-password-1"),
	]);
	expect(answers.map(({ status }) => status).sort()).toEqual([200, 400]);
	const won = answers.findIndex(({ status }) => status === 200);
	const [winner, loser] = won === 0 ? answers : [...answers].reverse();
	expect((await loser?.json()).code).toBe("INVALID_PASSWORD");
	expect(await world.passwordNow()).toBe(
		`hash:${["first-password-1", "second-password-1"][won]}`,
	);
	// The one that lost is signed out, by the one that won.
	expect(await world.isLive(won === 0 ? second : world.cookies)).toBe(false);
	expect(await world.isLive(withCookies(winner ?? new Response()))).toBe(true);
	expect(await world.internalAdapter.listSessions(world.user.id)).toHaveLength(
		1,
	);
});

/**
 * A reset checks its proof, takes its time over the new hash, and writes. A
 * password that was saved meanwhile is not the one it was asked to replace.
 */
describe.each(resets)("a password saved while %s is under way", (path) => {
	const code = path === "/reset-password" ? "INVALID_TOKEN" : "INVALID_OTP";

	it.each(
		storages.flatMap((storage) =>
			(["is hashed", "is written"] as const).map((before) => ({
				...storage,
				before,
			})),
		),
	)(
		"is kept, and its owner signed in (before the new one $before, sessions in $name)",
		async ({ secondaryStorage, before }) => {
			const world = await setup({ secondaryStorage });
			const { internalAdapter, context, user } = world;
			const { updateAccount, updatePassword } = internalAdapter;
			let owner = new Headers();
			let ran = 0;
			const save = async () => {
				ran += 1;
				await updatePassword(user.id, "hash:the-owners-1");
				owner = withCookies(await world.signInWith("the-owners-1"));
			};
			if (before === "is hashed") {
				const { hash } = context.password;
				vi.spyOn(context.password, "hash").mockImplementationOnce(
					async (password) => {
						await save();
						return hash(password);
					},
				);
			} else {
				vi.spyOn(internalAdapter, "updateAccount").mockImplementationOnce(
					async (...args) => {
						await save();
						return updateAccount(...args);
					},
				);
			}
			const refused = await world.routes[path]();
			expect(ran).toBe(1);
			expect(refused.status).toBe(400);
			expect((await refused.json()).code).toBe(code);
			expect(await world.passwordNow()).toBe("hash:the-owners-1");
			expect(await world.isLive(owner)).toBe(true);
		},
	);

	it("is one a reset can be asked for again", async () => {
		const world = await setup();
		const { internalAdapter, user } = world;
		const { updateAccount, updatePassword } = internalAdapter;
		vi.spyOn(internalAdapter, "updateAccount").mockImplementationOnce(
			async (...args) => {
				await updatePassword(user.id, "hash:the-owners-1");
				return updateAccount(...args);
			},
		);
		expect((await world.routes[path]()).status).toBe(400);
		expect((await world.routes[path]()).status).toBe(200);
		expect(await world.passwordNow()).toBe(`hash:${NEW}`);
	});
});

/** `account.update.before` returning `false` leaves the old password. */
describe("a new password that a hook vetoes", () => {
	const veto = () => {
		let refuse = false;
		const told: string[] = [];
		return {
			told,
			on: () => {
				refuse = true;
			},
			options: {
				databaseHooks: {
					account: {
						update: { before: async () => (refuse ? false : undefined) },
					},
				},
				onPasswordReset: async () => {
					told.push("application");
				},
			},
		};
	};

	it.each(
		storages.flatMap((storage) =>
			[true, false].map((revoke) => ({ ...storage, revoke })),
		),
	)(
		"ends no session and makes none at /change-password (revoking: $revoke, sessions in $name)",
		async ({ secondaryStorage, revoke }) => {
			const { on, options } = veto();
			const world = await setup({ secondaryStorage, ...options });
			const other = withCookies(await world.signIn());
			const had = await world.internalAdapter.listSessions(world.user.id);
			on();
			const answer = await send(world.instance, "/change-password", {
				headers: world.cookies,
				body: {
					currentPassword: OLD,
					newPassword: NEW,
					revokeOtherSessions: revoke,
				},
			});
			// As it answered before, and with no session: none was made.
			expect(answer.status).toBe(200);
			expect((await answer.json()).token).toBeNull();
			expect(answer.headers.getSetCookie()).toEqual([]);
			expect(await world.passwordNow()).toBe(`hash:${OLD}`);
			expect(await world.isLive(other)).toBe(true);
			expect(await world.isLive(world.cookies)).toBe(true);
			expect(
				await world.internalAdapter.listSessions(world.user.id),
			).toHaveLength(had.length);
		},
	);

	it.each(resets)(
		"ends no session at %s for a user who had none, by account.create.before",
		async (path) => {
			let refuse = false;
			const world = await setup({
				databaseHooks: {
					account: {
						create: { before: async () => (refuse ? false : undefined) },
					},
				},
			});
			const { internalAdapter, user } = world;
			const [account] = await internalAdapter.findAccounts(user.id);
			await internalAdapter.deleteAccount(String(account?.id));
			refuse = true;
			expect((await world.routes[path]()).status).toBe(200);
			expect(await internalAdapter.findAccounts(user.id)).toEqual([]);
			expect(await world.isLive(world.cookies)).toBe(true);
		},
	);

	it.each([...resets, "/change-password"] as const)(
		"is refused with the hook's own answer when it throws one (%s)",
		async (path) => {
			let refuse = false;
			const world = await setup({
				databaseHooks: {
					account: {
						update: {
							before: async () => {
								if (refuse) {
									throw new APIError("FORBIDDEN", { code: "NOT_THIS_ONE" });
								}
							},
						},
					},
				},
			});
			refuse = true;
			const refused = await world.routes[path]();
			expect(refused.status).toBe(403);
			expect((await refused.json()).code).toBe("NOT_THIS_ONE");
			expect(await world.passwordNow()).toBe(`hash:${OLD}`);
			expect(await world.isLive(world.cookies)).toBe(true);
		},
	);

	it.each(resets)("ends no session at %s", async (path) => {
		const { on, options, told } = veto();
		const world = await setup(options);
		on();
		const answer = await world.routes[path]();
		expect(await world.passwordNow()).toBe(`hash:${OLD}`);
		expect(await world.isLive(world.cookies)).toBe(true);
		// A guard: both are as they were.
		expect(answer.status).toBe(200);
		expect(told).toEqual(["application"]);
	});
});

/**
 * An adapter can be wrong about a write: a driver that tells no count, or a
 * connection that breaks before its answer comes. The row says what is true.
 */
describe("a password whose write is misreported", () => {
	const DOWN = new Error("the connection broke");
	type Report = "found no row" | "failed";
	const misreport = (
		world: Awaited<ReturnType<typeof setup>>,
		report: Report,
		wrote: boolean,
	) => {
		const { adapter } = world.context;
		const lie = <A extends unknown[], R>(
			write: (...args: A) => Promise<R>,
			none: R,
		) =>
			vi.fn(async (...args: A): Promise<R> => {
				const [query] = args;
				const result =
					wrote || !JSON.stringify(query).includes("password")
						? await write(...args)
						: none;
				if (!JSON.stringify(query).includes("password")) return result;
				if (report === "failed") throw DOWN;
				return none;
			});
		const { incrementOne, updateMany } = adapter;
		const lying = {
			...adapter,
			incrementOne: lie(incrementOne, null) as typeof incrementOne,
			updateMany: lie(updateMany, 0),
		};
		vi.spyOn(adapter, "incrementOne").mockImplementation(lying.incrementOne);
		vi.spyOn(adapter, "updateMany").mockImplementation(lying.updateMany);
		vi.spyOn(adapter, "transaction").mockImplementation((work) => work(lying));
	};

	it.each(
		[...resets, "/change-password" as const].flatMap((path) =>
			(["found no row", "failed"] as const).map((report) => ({ path, report })),
		),
	)(
		"is saved when it was written ($path, $report)",
		async ({ path, report }) => {
			const told: string[] = [];
			const world = await setup({
				onPasswordReset: async () => {
					told.push("application");
				},
			});
			const other = withCookies(await world.signIn());
			misreport(world, report, true);
			const answer = await world.routes[path]();
			expect(await world.passwordNow()).toBe(`hash:${NEW}`);
			expect(answer.status).toBe(200);
			expect(await world.isLive(other)).toBe(false);
			expect(told).toEqual(path === "/change-password" ? [] : ["application"]);
		},
	);

	it.each([...resets, "/change-password"] as const)(
		"is not taken for a refusal when it was not written (%s)",
		async (path) => {
			const world = await setup();
			misreport(world, "failed", false);
			const answer = await world.routes[path]();
			expect(answer.status).toBe(500);
			expect(await answer.text()).toBe("");
			expect(world.failedWith).toEqual([DOWN]);
			expect(await world.passwordNow()).toBe(`hash:${OLD}`);
			expect(await world.isLive(world.cookies)).toBe(true);
		},
	);
});

it.each([...resets, "/change-password"] as const)(
	"does not call a password refused when nobody can tell (%s)",
	async (path) => {
		const world = await setup();
		const { adapter } = world.context;
		const DOWN = new Error("the connection broke");
		const { incrementOne } = adapter;
		// It writes, reports that it found no row, and cannot be read again.
		const broken: typeof adapter = {
			...adapter,
			incrementOne: async (query) => {
				await incrementOne(query);
				vi.spyOn(broken, "findOne").mockRejectedValue(DOWN);
				return null;
			},
		};
		vi.spyOn(adapter, "transaction").mockImplementation((work) => work(broken));
		const answer = await world.routes[path]();
		expect(answer.status).toBe(500);
		expect(world.failedWith).toEqual([DOWN]);
	},
);

/** A user can have several, from requests that made one at the same time. */
describe("several credential accounts of one user", () => {
	const OTHER = "another-password-1";
	const several = async () => {
		const world = await setup();
		const { internalAdapter, user } = world;
		// The older one counts, whichever the database returns first.
		await internalAdapter.linkAccount({
			userId: user.id,
			providerId: "credential",
			accountId: user.id,
			password: `hash:${OTHER}`,
			createdAt: new Date(Date.now() - 60_000),
		});
		const hashes = async () =>
			(await internalAdapter.findAccounts(user.id)).map(
				({ password }) => password,
			);
		expect(await hashes()).toHaveLength(2);
		return { ...world, hashes };
	};

	it.each([
		["/sign-in/email", { email: EMAIL }],
		["/sign-in/username", { username: "person" }],
		["/sign-in/phone-number", { phoneNumber: PHONE }],
	])("are read by one rule (%s)", async (path, person) => {
		const { instance } = await several();
		const by = async (password: string) =>
			(await send(instance, path, { body: { ...person, password } })).status;
		expect(await by(OTHER)).toBe(200);
		expect(await by(OLD)).toBe(401);
	});

	it.each(resets)("all have the new password after %s", async (path) => {
		const { routes, hashes, signInWith } = await several();
		expect((await routes[path]()).status).toBe(200);
		expect(await hashes()).toEqual([`hash:${NEW}`, `hash:${NEW}`]);
		expect((await signInWith(NEW)).status).toBe(200);
		expect((await signInWith(OLD)).status).toBe(401);
		expect((await signInWith(OTHER)).status).toBe(401);
	});

	it("all have the new password after /change-password, which asks for the one that counts", async () => {
		const { instance, cookies, hashes } = await several();
		const change = (currentPassword: string) =>
			send(instance, "/change-password", {
				headers: cookies,
				body: { currentPassword, newPassword: NEW },
			});
		expect((await change(OLD)).status).toBe(400);
		expect((await change(OTHER)).status).toBe(200);
		expect(await hashes()).toEqual([`hash:${NEW}`, `hash:${NEW}`]);
	});

	it.each(resets)(
		"do not come from %s beside a first password",
		async (path) => {
			const world = await setup();
			const { internalAdapter, instance, user } = world;
			const [account] = await internalAdapter.findAccounts(user.id);
			await internalAdapter.deleteAccount(String(account?.id));
			// The other request makes the account just ahead of this one.
			const create = internalAdapter.createAccount;
			vi.spyOn(internalAdapter, "createAccount").mockImplementationOnce(
				async (data) => {
					await internalAdapter.linkAccount({
						...data,
						password: "hash:the-owners-1",
						createdAt: new Date(Date.now() - 1000),
					});
					return create(data);
				},
			);
			const refused = await world.routes[path]();
			expect(refused.status).toBe(400);
			expect((await refused.json()).code).toBe(
				path === "/reset-password" ? "INVALID_TOKEN" : "INVALID_OTP",
			);
			const left = await internalAdapter.findAccounts(user.id);
			expect(left.map(({ password }) => password)).toEqual([
				"hash:the-owners-1",
			]);
			expect(
				(
					await send(instance, "/sign-in/email", {
						body: { email: EMAIL, password: "the-owners-1" },
					})
				).status,
			).toBe(200);
		},
	);
});

/** The hash that is replaced decides whether to write. It goes no further. */
describe("the hooks of an account whose password is replaced", () => {
	it.each([...resets, "/change-password"] as const)(
		"are not handed the old hash (%s)",
		async (path) => {
			const seen: unknown[] = [];
			const world = await setup({
				databaseHooks: {
					account: {
						update: {
							before: async (data) => {
								seen.push(data);
							},
							after: async (account, _context, written) => {
								seen.push(account, written);
							},
						},
					},
				},
			});
			expect((await world.routes[path]()).status).toBe(200);
			expect(seen).toHaveLength(3);
			expect(JSON.stringify(seen)).toContain(`hash:${NEW}`);
			expect(JSON.stringify(seen)).not.toContain(`hash:${OLD}`);
			// What chose the account is there.
			expect(seen[2]).toMatchObject({
				where: [{ field: "id", value: expect.any(String) }],
			});
		},
	);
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
		let upgrade: () => Promise<unknown> = async () => {};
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
			let upgrade: () => Promise<unknown> = async () => {};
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

/**
 * Secondary storage keeps a list of a user's sessions, and sign-ins at the
 * same moment can leave one out of it. A copy can also be written after the
 * session was ended.
 */
describe("the sessions a password change ends in secondary storage", () => {
	const sessionIn = (headers: Headers) => ({
		token:
			/session_token=([^.%;]+)/.exec(headers.get("cookie") ?? "")?.[1] ?? "",
	});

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
		/** As if a sign-in at the same moment had written the list over. */
		const dropFromList = (of: Headers) => {
			const key = `active-sessions-${user.id}`;
			const { token } = sessionIn(of);
			const list: { token: string }[] = JSON.parse(
				memory.stored.get(key) ?? "[]",
			);
			const others = list.filter((entry) => entry.token !== token);
			expect(others).toHaveLength(list.length - 1);
			memory.stored.set(key, JSON.stringify(others));
		};
		let raced = new Headers();
		let release = () => {};
		const ran = world.afterTheFirstRevocation(async () => {
			raced = await world.sessionOfOldPassword();
			release = memory.holdSessions();
			const { token } = sessionIn(raced);
			memory.storage.set(token, memory.stored.get(token) ?? "");
			dropFromList(raced);
			// The cutoff is a time in milliseconds, and ends what is older. The
			// next test is about the same millisecond.
			await new Promise((resolve) => setTimeout(resolve, 5));
		});

		const changed = await world.routes["/change-password"]();
		release();

		expect(changed.status).toBe(200);
		expect(ran()).toBe(true);
		expect(await world.isLive(raced)).toBe(false);
		expect(await world.isLive(world.cookies)).toBe(false);
		// The caller's own came after it, and ends with the next revocation.
		const own = withCookies(changed);
		expect(await world.isLive(own)).toBe(true);
		expect(await internalAdapter.listSessions(user.id)).toHaveLength(1);
		dropFromList(own);
		expect(await world.isLive(own)).toBe(true);
		// Nothing but its age tells it from the others, so that a server which
		// was not updated yet takes it for live as well.
		const cutoff = Number(
			memory.stored.get(`revoked-sessions-before-${user.id}`),
		);
		const copy = JSON.parse(memory.stored.get(sessionIn(own).token) ?? "");
		expect(cutoff).toBeGreaterThan(0);
		expect(Date.parse(copy.session.createdAt)).toBeGreaterThanOrEqual(cutoff);
		await new Promise((resolve) => setTimeout(resolve, 5));
		await internalAdapter.deleteUserSessions(user.id);
		expect(await world.isLive(own)).toBe(false);
	});

	it("do not include the caller's own, made in the same millisecond", async () => {
		const world = await setup({ secondaryStorage: true });
		const { memory, user } = world;
		let raced = new Headers();
		let unlisted = new Headers();
		let release = () => {};
		vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
		try {
			const ran = world.afterTheFirstRevocation(async () => {
				raced = await world.sessionOfOldPassword();
				unlisted = await world.sessionOfOldPassword();
				release = memory.holdSessions();
				const { token } = sessionIn(unlisted);
				memory.storage.set(token, memory.stored.get(token) ?? "");
				const key = `active-sessions-${user.id}`;
				const list: { token: string }[] = JSON.parse(
					memory.stored.get(key) ?? "[]",
				);
				memory.stored.set(
					key,
					JSON.stringify(list.filter((entry) => entry.token !== token)),
				);
			});
			const changed = await world.routes["/change-password"]();
			release();
			expect(changed.status).toBe(200);
			expect(ran()).toBe(true);
			expect(await world.isLive(withCookies(changed))).toBe(true);
			// Ended by the list.
			expect(await world.isLive(raced)).toBe(false);
			// The limit of a cutoff in milliseconds: off the list as well, one from
			// this very millisecond cannot be told from the caller's own.
			expect(await world.isLive(unlisted)).toBe(true);
		} finally {
			vi.useRealTimers();
		}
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

	it("is carried in the same way when it is the first, and the password cannot be taken back", async () => {
		const told: string[] = [];
		const world = await setup({
			onPasswordReset: async () => {
				told.push("application");
			},
		});
		vi.spyOn(world.internalAdapter, "deleteUserSessions").mockRejectedValueOnce(
			DOWN,
		);
		const reset = await world.routes["/reset-password"]();
		expect(reset.status).toBe(500);
		expect(revocationFailure(world.failedWith)).toEqual([DOWN]);
		expect(told).toEqual(["application"]);
		expect(await world.passwordNow()).toBe(`hash:${NEW}`);
		// The second went through.
		expect(await world.isLive(world.cookies)).toBe(false);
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

/**
 * Once the new password is saved, `/change-password` says so whatever fails:
 * an answer that reads as a refusal would leave the person with a password
 * they do not know of.
 */
describe("a password change that is saved and not finished", () => {
	const DOWN = new Error("the store is down");
	const REFUSAL = new APIError("FORBIDDEN", { code: "NOT_NOW" });
	type World = Awaited<ReturnType<typeof setup>>;

	/** Every error the answer is made of, as it is logged, first things first. */
	const listen = (world: World, fails = false) => {
		const causes: unknown[] = [];
		vi.spyOn(world.context.logger, "error").mockImplementation(
			(message, cause) => {
				if (message.startsWith("The password was changed")) causes.push(cause);
				if (fails) throw new Error("the logger is down");
			},
		);
		return () => {
			expect(causes).toHaveLength(1);
			const [cause] = causes;
			return cause instanceof AggregateError ? cause.errors : [cause];
		};
	};
	const unfinished = async (world: World, signedIn: boolean) => {
		const changed = await world.routes["/change-password"]();
		expect(changed.status).toBe(500);
		expect((await changed.clone().json()).code).toBe(
			"PASSWORD_CHANGED_BUT_NOT_FINISHED",
		);
		expect(await world.passwordNow()).toBe(`hash:${NEW}`);
		expect(await world.isLive(withCookies(changed, world.cookies))).toBe(
			signedIn,
		);
		return changed;
	};

	it.each([
		{ which: "first", logger: "works" },
		{ which: "second", logger: "works" },
		{ which: "second", logger: "fails as well" },
	])(
		"leaves its caller signed in when the $which revocation fails (the logger $logger)",
		async ({ which, logger }) => {
			const world = await setup();
			const remove = world.internalAdapter.deleteUserSessions;
			let calls = 0;
			vi.spyOn(world.internalAdapter, "deleteUserSessions").mockImplementation(
				async (...args) => {
					calls += 1;
					if (calls === (which === "first" ? 1 : 2)) throw DOWN;
					return remove(...args);
				},
			);
			const madeOf = listen(world, logger !== "works");
			await unfinished(world, true);
			expect(calls).toBe(2);
			expect(madeOf()).toEqual([DOWN]);
		},
	);

	it.each([
		{ hook: "account.update.after", revocation: "works" },
		{ hook: "session.delete.after", revocation: "works" },
		{ hook: "session.create.after", revocation: "works" },
		{ hook: "account.update.after", revocation: "fails as well" },
	])(
		"does not read as a refusal by $hook (the second revocation $revocation)",
		async ({ hook, revocation }) => {
			for (const transactions of [true, false]) {
				let refuse = false;
				const at = (name: string) => async () => {
					if (refuse && name === hook) throw REFUSAL;
				};
				const world = await setup({
					transactions,
					databaseHooks: {
						account: { update: { after: at("account.update.after") } },
						session: {
							create: { after: at("session.create.after") },
							delete: { after: at("session.delete.after") },
						},
					},
				});
				refuse = true;
				const fails = revocation !== "works";
				if (fails) {
					const remove = world.internalAdapter.deleteUserSessions;
					let calls = 0;
					vi.spyOn(
						world.internalAdapter,
						"deleteUserSessions",
					).mockImplementation(async (...args) => {
						calls += 1;
						if (calls === 2) throw DOWN;
						return remove(...args);
					});
				}
				const madeOf = listen(world);
				await unfinished(world, true);
				// The revocation comes first: other sessions may still be live.
				expect(madeOf()).toEqual(fails ? [DOWN, REFUSAL] : [REFUSAL]);
				vi.restoreAllMocks();
			}
		},
	);

	it("is told apart from one whose hook failed and that ends no session", async () => {
		let refuse = false;
		const world = await setup({
			databaseHooks: {
				account: {
					update: {
						after: async () => {
							if (refuse) throw REFUSAL;
						},
					},
				},
			},
		});
		refuse = true;
		const madeOf = listen(world);
		const changed = await send(world.instance, "/change-password", {
			headers: world.cookies,
			body: { currentPassword: OLD, newPassword: NEW },
		});
		expect((await changed.json()).code).toBe(
			"PASSWORD_CHANGED_BUT_NOT_FINISHED",
		);
		expect(madeOf()).toEqual([REFUSAL]);
		expect(await world.isLive(world.cookies)).toBe(true);
	});

	it("signs its caller out when the cookie of the new session cannot be made", async () => {
		let broken = false;
		const world = await setup({
			session: {
				cookieCache: {
					enabled: true,
					version: () => {
						if (broken) throw DOWN;
						return "1";
					},
				},
			},
		});
		const had = (await world.internalAdapter.listSessions(world.user.id))
			.length;
		expect(had).toBe(1);
		const create = world.internalAdapter.createSession;
		vi.spyOn(world.internalAdapter, "createSession").mockImplementationOnce(
			async (...args) => {
				broken = true;
				return create(...args);
			},
		);
		const madeOf = listen(world);
		const changed = await world.routes["/change-password"]();
		broken = false;
		expect(changed.status).toBe(500);
		expect((await changed.clone().json()).code).toBe(
			"PASSWORD_CHANGED_BUT_NOT_FINISHED",
		);
		expect(madeOf()).toEqual([DOWN]);
		expect(await world.isLive(withCookies(changed, world.cookies))).toBe(false);
		// Nobody has the new one, so it is not left either.
		expect(await world.internalAdapter.listSessions(world.user.id)).toEqual([]);
	});

	it("is not one whose commit fails: nothing is changed then", async () => {
		const world = await setup({ transactions: true });
		const { adapter } = world.context;
		const { transaction } = adapter;
		vi.spyOn(adapter, "transaction").mockImplementationOnce((work) =>
			transaction(async (trx) => {
				await work(trx);
				throw DOWN;
			}),
		);
		const changed = await world.routes["/change-password"]();
		expect(changed.status).toBe(500);
		expect(await changed.text()).toBe("");
		expect(world.failedWith).toEqual([DOWN]);
		expect(await world.passwordNow()).toBe(`hash:${OLD}`);
		expect(await world.isLive(world.cookies)).toBe(true);
	});
});

/** `session.delete.before` returning `false` keeps the session it is asked of. */
describe("a session that a hook keeps when the password is replaced", () => {
	it.each(
		([...resets, "/change-password"] as const).flatMap((path) =>
			[
				{ name: "the database", secondaryStorage: false, session: undefined },
				{
					name: "secondary storage with rows",
					secondaryStorage: true,
					session: { storeSessionInDatabase: true },
				},
				{
					name: "secondary storage with rows that are preserved",
					secondaryStorage: true,
					session: {
						storeSessionInDatabase: true,
						preserveSessionInDatabase: true,
					},
				},
			].map((storage) => ({ path, ...storage })),
		),
	)(
		"is the only one that stays ($path, sessions in $name)",
		async ({ path, secondaryStorage, session }) => {
			let keep = "";
			const asked: string[] = [];
			const world = await setup({
				secondaryStorage,
				session,
				databaseHooks: {
					session: {
						delete: {
							before: async ({ token }) => {
								asked.push(token);
								return token === keep ? false : undefined;
							},
						},
					},
				},
			});
			const kept = await world.signIn();
			keep = (await kept.clone().json()).token;
			const attacker = withCookies(await world.signIn());

			const answer = await world.routes[path]();

			expect(answer.status).toBe(200);
			expect(asked).toContain(keep);
			expect(await world.isLive(attacker)).toBe(false);
			expect(await world.isLive(world.cookies)).toBe(false);
			expect(await world.isLive(withCookies(kept))).toBe(true);
			const left = await world.internalAdapter.listSessions(world.user.id);
			expect(left).toHaveLength(path === "/change-password" ? 2 : 1);
		},
	);

	it.each([
		{ copy: "is there", late: false },
		// The limit: with a session kept, there is no cutoff to refuse it.
		{ copy: "is written once more after it was ended", late: true },
	])(
		"does not hide one that the list in secondary storage has missed (its cached copy $copy)",
		async ({ late }) => {
			let keep = "";
			const world = await setup({
				secondaryStorage: true,
				session: { storeSessionInDatabase: true },
				databaseHooks: {
					session: {
						delete: {
							before: async ({ token }) => (token === keep ? false : undefined),
						},
					},
				},
			});
			const { memory, user } = world;
			const kept = await world.signIn();
			keep = (await kept.clone().json()).token;
			const attacker = await world.signIn();
			const { token } = await attacker.clone().json();
			// As if a sign-in at the same moment had written the list over.
			const key = `active-sessions-${user.id}`;
			const list: { token: string }[] = JSON.parse(
				memory.stored.get(key) ?? "",
			);
			memory.stored.set(
				key,
				JSON.stringify(list.filter((entry) => entry.token !== token)),
			);
			const copy = memory.stored.get(token) ?? "";
			expect((await world.routes["/reset-password"]()).status).toBe(200);
			if (late) memory.stored.set(token, copy);
			expect(await world.isLive(withCookies(attacker))).toBe(late);
			expect(await world.isLive(withCookies(kept))).toBe(true);
		},
	);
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
		world.afterTheFirstRevocation(async () => {
			raced = (await world.internalAdapter.createSession(world.user.id)).token;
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

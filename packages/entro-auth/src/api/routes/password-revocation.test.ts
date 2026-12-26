import { APIError } from "@entro-auth/core/error";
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
	/**
	 * Runs `race` in a reset, once the sessions were revoked and before the
	 * password is written.
	 */
	const beforeTheWrite = (race: () => Promise<void>) => {
		const { updatePassword } = internalAdapter;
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
		return () => raced;
	};
	/** Runs `race` once a change has ended the sessions it found. */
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
	const signInWith = (password: string) =>
		send(instance, "/sign-in/email", { body: { email: EMAIL, password } });
	const passwordNow = async () =>
		(await internalAdapter.findCredentialAccount(user.id))?.password;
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
		context,
		linkToken: () => token,
		beforeTheWrite,
		afterTheFirstRevocation,
		sessionOfOldPassword,
		signInWith,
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

/**
 * A reset revokes the sessions before it writes the new password, so a sign-in
 * with the old one can still get in between the two.
 */
describe.each([
	"/reset-password",
	"/email-otp/reset-password",
	"/phone-number/reset-password",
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

describe("a session made while /change-password replaces the password", () => {
	it.each(storages)(
		"does not outlast it, and the caller's own does (sessions in $name)",
		async ({ secondaryStorage }) => {
			const world = await setup({ secondaryStorage });
			let raced = new Headers();
			const ran = world.afterTheFirstRevocation(async () => {
				raced = await world.sessionOfOldPassword();
			});

			const changed = await world.routes["/change-password"]();

			expect(changed.status).toBe(200);
			expect(ran()).toBe(true);
			expect(await world.isLive(raced)).toBe(false);
			expect(await world.isLive(world.cookies)).toBe(false);
			expect(await world.isLive(withCookies(changed))).toBe(true);
			expect(
				await world.internalAdapter.listSessions(world.user.id),
			).toHaveLength(1);
		},
	);
});

describe("a password reset that is refused", () => {
	// The routes check these before the reset starts: it holds whatever the
	// order of the steps inside is, which the next test is about.
	it("ends no session, for a wrong code or link", async () => {
		const world = await setup();
		const { instance } = world;
		await send(instance, "/email-otp/request-password-reset", {
			body: { email: EMAIL },
		});
		const wrongCode = await send(instance, "/email-otp/reset-password", {
			body: { email: EMAIL, otp: "wrong", password: NEW },
		});
		expect((await wrongCode.json()).code).toBe("INVALID_OTP");
		await send(instance, "/phone-number/request-password-reset", {
			body: { phoneNumber: PHONE },
		});
		const wrongText = await send(instance, "/phone-number/reset-password", {
			body: { phoneNumber: PHONE, otp: "wrong", newPassword: NEW },
		});
		expect((await wrongText.json()).code).toBe("INVALID_OTP");
		const noLink = await send(instance, "/reset-password", {
			body: { newPassword: NEW, token: "no-such-token" },
		});
		expect((await noLink.json()).code).toBe("INVALID_TOKEN");
		expect(await world.isLive(world.cookies)).toBe(true);
		expect((await world.signIn()).status).toBe(200);
	});

	it("ends no session, for a link that another request spent first", async () => {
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
		expect(await world.passwordNow()).toBe(`hash:${NEW}`);
	});

	it("does not put its password over one that was changed since the link was checked", async () => {
		const world = await setup();
		const { internalAdapter, user } = world;
		const { token } = await requestLink(world);
		const write = internalAdapter.updatePassword;
		vi.spyOn(internalAdapter, "updatePassword").mockImplementationOnce(
			async (...args) => {
				await write(user.id, `hash:${NEW}`);
				return write(...args);
			},
		);
		const late = await send(world.instance, "/reset-password", {
			body: { newPassword: "somebody-elses-1", token },
		});
		expect(late.status).toBe(400);
		expect((await late.json()).code).toBe("INVALID_TOKEN");
		expect(await world.passwordNow()).toBe(`hash:${NEW}`);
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
		let upgrade = async () => {};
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

	// Holds without the check as well: it keeps the check from refusing them.
	it.each(Object.entries(routes))(
		"is not one when only the hash was replaced, by an upgrade (%s)",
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

	it.each([
		{ revocation: "works", fails: false },
		{ revocation: "fails as well", fails: true },
	])(
		"changes nothing for a plugin's own failure (the revocation $revocation)",
		async ({ fails }) => {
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
			if (fails) failSecond(world);
			const reset = await world.routes["/email-otp/reset-password"]();
			expect((await reset.json()).code).toBe("PLUGIN_FAILED");
			// The other plugins are told. What follows them does not run.
			expect(told).toEqual(["plugin"]);
			const user = await world.internalAdapter.findUserById(world.user.id);
			expect(user?.emailVerified).toBe(false);
		},
	);

	it.each([
		{ logger: "works", throws: false },
		{ logger: "fails as well", throws: true },
	])(
		"leaves the caller of a password change signed in, and says so (the logger $logger)",
		async ({ throws }) => {
			const world = await setup();
			const calls = failSecond(world);
			if (throws) {
				vi.spyOn(world.context.logger, "error").mockImplementation(() => {
					throw new Error("the logger is down");
				});
			}
			const changed = await world.routes["/change-password"]();
			expect(calls()).toBe(2);
			expect(changed.status).toBe(500);
			expect((await changed.clone().json()).code).toBe(
				"PASSWORD_CHANGED_BUT_NOT_FINISHED",
			);
			expect(await world.isLive(withCookies(changed))).toBe(true);
			expect((await world.signInWith(NEW)).status).toBe(200);
		},
	);

	it("is told of a reset as well when logging it fails", async () => {
		const told: string[] = [];
		const world = await setup({
			onPasswordReset: async () => {
				told.push("application");
			},
		});
		failSecond(world);
		vi.spyOn(world.context.logger, "error").mockImplementationOnce(() => {
			throw new Error("the logger is down");
		});
		const reset = await world.routes["/reset-password"]();
		expect(reset.status).toBe(500);
		expect(told).toEqual(["application"]);
	});

	it.each([
		{ thrown: "an error", error: DOWN },
		{
			thrown: "an answer of its own",
			error: new APIError("FORBIDDEN", { code: "NOT_NOW" }),
		},
	])(
		"says so too when it is the first, and the password cannot be taken back ($thrown)",
		async ({ error }) => {
			const world = await setup();
			vi.spyOn(
				world.internalAdapter,
				"deleteUserSessions",
			).mockRejectedValueOnce(error);
			const changed = await world.routes["/change-password"]();
			expect(changed.status).toBe(500);
			expect((await changed.clone().json()).code).toBe(
				"PASSWORD_CHANGED_BUT_NOT_FINISHED",
			);
			expect(await world.passwordNow()).toBe(`hash:${NEW}`);
			expect(await world.isLive(withCookies(changed))).toBe(true);
			// The second went through.
			expect(await world.isLive(world.cookies)).toBe(false);
		},
	);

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

// The first holds with one revocation as well: it keeps the second from
// running the hooks of a session again.
describe("the delete hooks of the sessions a reset ends", () => {
	it("run once for each", async () => {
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
		"are asked twice when they keep one (%s)",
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

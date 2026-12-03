import type { SecondaryStorage } from "@entro314labs/entro-auth-core/db";
import { createOTP } from "@entro314labs/entro-auth-core/utils/otp";
import { describe, expect, it } from "vitest";
import { symmetricDecrypt } from "../../crypto";
import { getTestInstance } from "../../test-utils/test-instance";
import type { EntroAuthOptions } from "../../types";
import { DEFAULT_SECRET } from "../../utils/constants";
import { twoFactor } from ".";
import type { TwoFactorOptions, TwoFactorTable } from "./types";

/**
 * Turning two-factor on or off changes what the account's sessions are worth,
 * so the session that asked gets a new token. It is renewed, not replaced: it
 * keeps its id and its expiry, and what was issued in it (an OAuth grant, for
 * one) stays valid. Ending it and starting another, as these endpoints once
 * did, cut every such grant off.
 */
function stringStorage(): SecondaryStorage {
	const store = new Map<string, string>();
	return {
		set(key, value) {
			store.set(key, value);
		},
		get(key) {
			return store.get(key) ?? null;
		},
		getAndDelete(key) {
			const value = store.get(key) ?? null;
			store.delete(key);
			return value;
		},
		increment(key) {
			const count = Number(store.get(key) ?? 0) + 1;
			store.set(key, String(count));
			return count;
		},
		delete(key) {
			store.delete(key);
		},
	};
}

const stores: { name: string; options: () => Partial<EntroAuthOptions> }[] = [
	{ name: "the database alone", options: () => ({}) },
	{
		name: "secondary storage alone",
		options: () => ({ secondaryStorage: stringStorage() }),
	},
	{
		name: "secondary storage with the database behind it",
		options: () => ({
			secondaryStorage: stringStorage(),
			session: { storeSessionInDatabase: true },
		}),
	},
];

const cookieOf = (response: Response) =>
	response.headers
		.getSetCookie()
		.map((entry) => entry.split(";")[0] ?? "")
		.filter(
			(entry) =>
				entry.startsWith("entro-auth.session_token=") && !entry.endsWith("="),
		)
		.join("; ");

type Read = {
	session: { id: string; token: string; expiresAt: string };
	user: { twoFactorEnabled?: boolean | null };
} | null;

async function signedIn(
	options: Partial<EntroAuthOptions> = {},
	plugin: TwoFactorOptions = {},
) {
	let sent = "";
	const { auth, signInWithTestUser, testUser, db } = await getTestInstance({
		secret: DEFAULT_SECRET,
		...options,
		plugins: [
			twoFactor({
				...plugin,
				otpOptions: {
					async sendOTP({ otp }) {
						sent = otp;
					},
				},
			}),
		],
	});
	const cookie = (await signInWithTestUser()).headers.get("cookie") ?? "";
	const post = (path: string, body: unknown, withCookie: string) =>
		auth.handler(
			new Request(`http://localhost:3000/api/auth${path}`, {
				method: "POST",
				headers: {
					"content-type": "application/json",
					origin: "http://localhost:3000",
					cookie: withCookie,
				},
				body: JSON.stringify(body),
			}),
		);
	/** The session and user a cookie stands for, read past the cookie cache. */
	const read = async (withCookie: string) =>
		(await (
			await auth.handler(
				new Request(
					"http://localhost:3000/api/auth/get-session?disableCookieCache=true",
					{ headers: { cookie: withCookie } },
				),
			)
		).json()) as Read;
	const appCode = async () => {
		const row = await db.findOne<TwoFactorTable>({
			model: "twoFactor",
			where: [],
		});
		const secret = await symmetricDecrypt({
			key: DEFAULT_SECRET,
			data: row?.secret ?? "",
		});
		return createOTP(secret).totp();
	};
	/**
	 * The change answered with a new token for the same session, which shows
	 * the account as it is now; the token it was asked with is dead.
	 */
	const renewed = async (
		asked: string,
		response: Response,
		twoFactorEnabled: boolean,
	) => {
		const before = await read(asked);
		expect(response.status).toBe(200);
		const answered = cookieOf(response);
		expect(answered).not.toBe("");
		expect(answered).not.toBe(asked);
		// Read before the call for the id; the call has run by now, so this
		// is the old token, and it stands for nothing.
		expect(before).toBeNull();
		const after = await read(answered);
		expect(after?.user.twoFactorEnabled).toBe(twoFactorEnabled);
		return { cookie: answered, session: after?.session };
	};
	return {
		auth,
		cookie,
		post,
		read,
		renewed,
		appCode,
		testUser,
		sentCode: () => sent,
	};
}

describe.each(stores)(
	"two-factor: a change renews the session, with $name",
	({ options }) => {
		it("when sent codes turn it on at enable", async () => {
			const account = await signedIn(options());
			const before = await account.read(account.cookie);
			const answer = await account.post(
				"/two-factor/enable",
				{ password: account.testUser.password, method: "otp" },
				account.cookie,
			);
			const after = await account.renewed(account.cookie, answer, true);
			expect(after.session?.id).toBe(before?.session.id);
			expect(after.session?.expiresAt).toBe(before?.session.expiresAt);
		});

		it("when an app is turned on at enable, and when it is turned off again", async () => {
			const account = await signedIn(options(), {
				skipVerificationOnEnable: true,
			});
			const before = await account.read(account.cookie);
			const on = await account.renewed(
				account.cookie,
				await account.post(
					"/two-factor/enable",
					{ password: account.testUser.password },
					account.cookie,
				),
				true,
			);
			expect(on.session?.id).toBe(before?.session.id);

			const off = await account.renewed(
				on.cookie,
				await account.post(
					"/two-factor/disable",
					{ password: account.testUser.password },
					on.cookie,
				),
				false,
			);
			expect(off.session?.id).toBe(before?.session.id);
			expect(off.session?.expiresAt).toBe(before?.session.expiresAt);
		});

		it("when the app's first code finishes its setup", async () => {
			const account = await signedIn(options());
			const before = await account.read(account.cookie);
			const started = await account.post(
				"/two-factor/enable",
				{ password: account.testUser.password },
				account.cookie,
			);
			// Starting a setup turns nothing on, and leaves the session alone.
			expect(cookieOf(started)).toBe("");
			const after = await account.renewed(
				account.cookie,
				await account.post(
					"/two-factor/verify-totp",
					{ code: await account.appCode() },
					account.cookie,
				),
				true,
			);
			expect(after.session?.id).toBe(before?.session.id);
		});

		it("when a sent code turns it on", async () => {
			const account = await signedIn(options());
			const before = await account.read(account.cookie);
			await account.post("/two-factor/send-otp", {}, account.cookie);
			const after = await account.renewed(
				account.cookie,
				await account.post(
					"/two-factor/verify-otp",
					{ code: account.sentCode() },
					account.cookie,
				),
				true,
			);
			expect(after.session?.id).toBe(before?.session.id);
		});
	},
);

/**
 * The change is written before the session is renewed, so a session that
 * cannot be renewed must not undo it, fail the call, or be brought back.
 */
describe("two-factor: a change whose session cannot be renewed", () => {
	it("stands, and keeps the token, when an update hook of the application refuses", async () => {
		const account = await signedIn(
			{
				databaseHooks: {
					session: { update: { before: async () => false } },
				},
			},
			{ skipVerificationOnEnable: true },
		);
		const before = await account.read(account.cookie);
		const answer = await account.post(
			"/two-factor/enable",
			{ password: account.testUser.password },
			account.cookie,
		);
		expect(answer.status).toBe(200);
		// The cookie is written again all the same, for the user as it is now.
		expect(cookieOf(answer)).toContain(
			`session_token=${before?.session.token}.`,
		);
		const after = await account.read(account.cookie);
		expect(after?.session.token).toBe(before?.session.token);
		expect(after?.user.twoFactorEnabled).toBe(true);
	});

	it("stands, and brings nothing back, when the session ended meanwhile", async () => {
		let end: (() => Promise<void>) | undefined;
		const account = await signedIn(
			{
				databaseHooks: {
					user: {
						update: {
							// Between the change and the renewal: the session is
							// signed out from somewhere else.
							after: async () => {
								await end?.();
							},
						},
					},
				},
			},
			{ skipVerificationOnEnable: true },
		);
		const before = await account.read(account.cookie);
		const { internalAdapter } = await account.auth.$context;
		const userId =
			(await internalAdapter.findUserByEmail(account.testUser.email))?.user
				.id ?? "";
		const ids = async () =>
			(await internalAdapter.listSessions(userId)).map(({ id }) => id).sort();
		const others = (await ids()).filter((id) => id !== before?.session.id);
		end = () => internalAdapter.deleteSession(before?.session.token ?? "");

		const answer = await account.post(
			"/two-factor/enable",
			{ password: account.testUser.password },
			account.cookie,
		);
		end = undefined;
		expect(answer.status).toBe(200);
		expect(cookieOf(answer)).toBe("");
		expect(await account.read(account.cookie)).toBeNull();
		// The ended session is gone and none was started in its place.
		expect(await ids()).toEqual(others);
	});
});

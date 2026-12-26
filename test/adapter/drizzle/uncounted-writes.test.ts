import { DatabaseSync } from "node:sqlite";
import type { EntroAuthOptions } from "@entro-auth/core";
import { buildDrizzleAdapter } from "@entro-auth/drizzle-adapter/build-schema";
import { drizzle as drizzleDurable } from "drizzle-orm/durable-sqlite";
import { drizzle as drizzleSqlJs } from "drizzle-orm/sql-js";
import { drizzle as drizzleProxy } from "drizzle-orm/sqlite-proxy";
import { entroAuth } from "entro-auth";
import { getMigrations } from "entro-auth/db/migration";
import { emailOTP, phoneNumber } from "entro-auth/plugins";
import { describe, expect, it } from "vitest";

/**
 * SQLite drivers that do not say how many rows a write changed. A write must
 * not be taken for one that changed nothing: a reset that was saved would be
 * answered as refused, with every session of the old password still live.
 *
 * The drivers are Drizzle's own. What is under them is `node:sqlite`, behind
 * the part of each client that Drizzle calls.
 */
type Value = string | number | bigint | null | Uint8Array;

const drivers = {
	/** The user's callback decides what `run` returns: `{ rows }` as a rule. */
	"sqlite-proxy": (sqlite: DatabaseSync, relations: never) => {
		const all = async (sql: string, params: unknown[], as?: string) => {
			const statement = sqlite.prepare(sql);
			if (as === "array") statement.setReturnArrays(true);
			return statement.all(...(params as Value[]));
		};
		return drizzleProxy(
			{
				all: all as never,
				get: (async (sql: string, params: unknown[], as?: string) =>
					(await all(sql, params, as))[0]) as never,
				run: async (sql: string, params: unknown[]) => ({
					rows: await all(sql, params),
				}),
			} as never,
			{ relations },
		);
	},
	/** Returns the cursor of the statement, which holds no count. */
	"durable-sqlite": (sqlite: DatabaseSync, relations: never) => {
		const exec = (sql: string, ...params: Value[]) => {
			const statement = sqlite.prepare(sql);
			const rows = statement.all(...params);
			return {
				toArray: () => rows,
				raw: () => ({
					toArray: () => rows.map((row) => Object.values(row)),
				}),
			};
		};
		return drizzleDurable(
			{
				sql: { exec },
				transactionSync: (run: () => unknown) => run(),
			} as never,
			{ relations },
		);
	},
	/** `Statement.run` of sql.js answers `true` or nothing. */
	"sql-js": (sqlite: DatabaseSync, relations: never) => {
		const prepare = (sql: string) => {
			let rows: Record<string, unknown>[] = [];
			let at = -1;
			const bind = (params: Value[]) => {
				rows = sqlite.prepare(sql).all(...params);
				return true;
			};
			return {
				bind,
				run: bind,
				step: () => ++at < rows.length,
				get: () => Object.values(rows[at] ?? {}),
				getAsObject: () => rows[at],
				free: () => true,
			};
		};
		return drizzleSqlJs({ prepare } as never, { relations });
	},
};

const EMAIL = "person@test.com";
const PHONE = "+15550001";
const OLD = "old-password-1";
const NEW = "new-password-1";

async function setup(driver: keyof typeof drivers) {
	const sqlite = new DatabaseSync(":memory:");
	const sent = { link: "", code: "" };
	const told: string[] = [];
	const options = {
		secret: "test-secret-that-is-at-least-32-chars-long!!",
		baseURL: "http://localhost:3000",
		rateLimit: { enabled: false },
		emailAndPassword: {
			enabled: true,
			allowSetPassword: true,
			password: {
				hash: async (password) => `hash:${password}`,
				verify: async ({ hash, password }) => hash === `hash:${password}`,
			},
			sendResetPassword: async ({ token }) => {
				sent.link = token;
			},
			onPasswordReset: async () => {
				told.push("application");
			},
		},
		plugins: [
			emailOTP({
				sendVerificationOTP: async ({ otp }) => {
					sent.code = otp;
				},
			}),
			phoneNumber({
				sendOTP: () => {},
				sendPasswordResetOTP: ({ code }) => {
					sent.code = code;
				},
			}),
		],
	} satisfies EntroAuthOptions;
	const { runMigrations } = await getMigrations({
		...options,
		database: sqlite,
	});
	await runMigrations();
	const auth = entroAuth({
		...options,
		database: buildDrizzleAdapter(
			(relations) => drivers[driver](sqlite, relations as never),
			{ provider: "sqlite", camelCase: true },
		),
	});
	const post = (path: string, body: object, cookie = "") =>
		auth.handler(
			new Request(`http://localhost:3000/api/auth${path}`, {
				method: "POST",
				headers: {
					"content-type": "application/json",
					origin: "http://localhost:3000",
					cookie,
				},
				body: JSON.stringify(body),
			}),
		);
	const cookieOf = (response: Response) =>
		response.headers
			.getSetCookie()
			.map((one) => one.split(";")[0])
			.join("; ");
	const joined = await post("/sign-up/email", {
		email: EMAIL,
		password: OLD,
		name: "Person",
	});
	expect(joined.status).toBe(200);
	const cookie = cookieOf(joined);
	const other = cookieOf(
		await post("/sign-in/email", { email: EMAIL, password: OLD }),
	);
	sqlite
		.prepare('update "user" set "phoneNumber" = ?, "phoneNumberVerified" = 1')
		.run(PHONE);
	const { internalAdapter } = await auth.$context;
	const ways = {
		"/change-password": () =>
			post(
				"/change-password",
				{ currentPassword: OLD, newPassword: NEW, revokeOtherSessions: true },
				cookie,
			),
		"/reset-password": async () => {
			await post("/request-password-reset", { email: EMAIL });
			return post("/reset-password", { newPassword: NEW, token: sent.link });
		},
		"/email-otp/reset-password": async () => {
			await post("/email-otp/request-password-reset", { email: EMAIL });
			return post("/email-otp/reset-password", {
				email: EMAIL,
				otp: sent.code,
				password: NEW,
			});
		},
		"/phone-number/reset-password": async () => {
			await post("/phone-number/request-password-reset", {
				phoneNumber: PHONE,
			});
			return post("/phone-number/reset-password", {
				phoneNumber: PHONE,
				otp: sent.code,
				newPassword: NEW,
			});
		},
		"/set-password": () => {
			sqlite.prepare('update "account" set "password" = null').run();
			return post("/set-password", { newPassword: NEW }, cookie);
		},
	};
	return {
		ways,
		told,
		internalAdapter,
		adapter: (await auth.$context).adapter,
		password: () =>
			sqlite.prepare('select "password" from "account"').get()?.password,
		save: (hash: string) =>
			sqlite.prepare('update "account" set "password" = ?').run(hash),
		isLive: async (headers: string) =>
			(await auth.api.getSession({
				headers: new Headers({ cookie: headers }),
			})) !== null,
		other,
	};
}

const paths = [
	"/change-password",
	"/reset-password",
	"/email-otp/reset-password",
	"/phone-number/reset-password",
	"/set-password",
] as const;

describe.each(Object.keys(drivers) as (keyof typeof drivers)[])(
	"%s",
	(driver) => {
		it("counts the rows a bulk write changed", async () => {
			const { adapter } = await setup(driver);
			const where = (value: string) => [{ field: "email", value }];
			const write = (value: string) =>
				adapter.updateMany({
					model: "user",
					where: where(value),
					update: { name: "Renamed" },
				});
			expect(await write(EMAIL)).toBe(1);
			expect(await write("nobody@test.com")).toBe(0);
			expect(
				await adapter.deleteMany({
					model: "session",
					where: [{ field: "token", value: "none" }],
				}),
			).toBe(0);
			expect(await adapter.deleteMany({ model: "session", where: [] })).toBe(2);
		});

		it.each(paths)("%s tells of the password it saved", async (path) => {
			const world = await setup(driver);
			const answer = await world.ways[path]();
			expect(world.password()).toBe(`hash:${NEW}`);
			expect(answer.status).toBe(200);
			if (path === "/set-password") return;
			expect(await world.isLive(world.other)).toBe(false);
			if (path === "/change-password") return;
			expect(world.told).toEqual(["application"]);
		});

		it.each(paths)("%s still refuses one that moved on", async (path) => {
			const world = await setup(driver);
			// The hash is the last step before the write that a test can hold.
			const { password } = world;
			const context = world.internalAdapter;
			const { updateAccount } = context;
			context.updateAccount = async (...args) => {
				world.save("hash:the-owners-1");
				return updateAccount(...args);
			};
			const answer = await world.ways[path]();
			expect(answer.status).toBe(400);
			expect(password()).toBe("hash:the-owners-1");
			expect(await world.isLive(world.other)).toBe(true);
			expect(world.told).toEqual([]);
		});
	},
);

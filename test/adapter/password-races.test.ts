import type { EntroAuthOptions } from "@entro-auth/core";
import { drizzleAdapter } from "@entro-auth/drizzle-adapter";
import { buildDrizzleSchema } from "@entro-auth/drizzle-adapter/build-schema";
import { drizzle as drizzleMysql } from "drizzle-orm/mysql2";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { entroAuth } from "entro-auth";
import { getMigrations } from "entro-auth/db/migration";
import { createPool } from "mysql2/promise";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

/**
 * A password change that meets another write of the same password, not yet
 * committed, on another connection. It sees the old password until then, and
 * must not put its own over the new one afterwards.
 *
 * Needs the databases from docker-compose.yml:
 * `docker compose up -d postgres mysql`. It creates databases of its own.
 */
const name = "entro_auth_password_races";
const OLD = "old-password-1";

const pgUrl = new URL(
	process.env.DRIZZLE_PG_URL ??
		"postgres://user:password@localhost:5432/entro_auth",
);
const pgAdmin = new Pool({ connectionString: pgUrl.toString() });
await pgAdmin.query(`drop database if exists ${name} with (force)`);
await pgAdmin.query(`create database ${name}`);
pgUrl.pathname = `/${name}`;
const pgPool = new Pool({ connectionString: pgUrl.toString() });

const mysqlUrl = new URL(
	process.env.DRIZZLE_MYSQL_ROOT_URL ??
		"mysql://root:root_password@127.0.0.1:3306/mysql",
);
const mysqlAdmin = createPool({ uri: mysqlUrl.toString() });
await mysqlAdmin.query(`drop database if exists ${name}`);
await mysqlAdmin.query(`create database ${name}`);
mysqlUrl.pathname = `/${name}`;
const mysqlPool = createPool({ uri: mysqlUrl.toString(), timezone: "Z" });

afterAll(async () => {
	await pgPool.end();
	// The pool's connections close a moment after `end()` resolves; a forced
	// drop would cut them off mid-close.
	await vi.waitFor(() => pgAdmin.query(`drop database if exists ${name}`), {
		timeout: 5_000,
		interval: 50,
	});
	await pgAdmin.end();
	await mysqlPool.end();
	await mysqlAdmin.query(`drop database if exists ${name}`);
	await mysqlAdmin.end();
});

const options = {
	secret: "test-secret-that-is-at-least-32-chars-long!!",
	baseURL: "http://localhost:3000",
	emailAndPassword: {
		enabled: true,
		password: {
			hash: async (password) => `hash:${password}`,
			verify: async ({ hash, password }) => hash === `hash:${password}`,
		},
	},
	rateLimit: { enabled: false },
} satisfies EntroAuthOptions;

/** Writes a password on a connection of its own, and commits when told to. */
const writers = {
	pg: async (userId: string, hash: string) => {
		const client = await pgPool.connect();
		await client.query("begin");
		await client.query(
			`update "account" set "password" = $1 where "userId" = $2`,
			[hash, userId],
		);
		return async () => {
			await client.query("commit");
			client.release();
		};
	},
	mysql: async (userId: string, hash: string) => {
		const client = await mysqlPool.getConnection();
		await client.beginTransaction();
		await client.execute(
			"update `account` set `password` = ? where `userId` = ?",
			[hash, userId],
		);
		return async () => {
			await client.commit();
			client.release();
		};
	},
};

const cases = {
	"kysely on PostgreSQL": {
		provider: "pg",
		database: pgPool,
	},
	"kysely on MySQL": {
		provider: "mysql",
		database: mysqlPool,
	},
	"drizzle on PostgreSQL": {
		provider: "pg",
		database: (() => {
			const { tables, relations } = buildDrizzleSchema(options, {
				provider: "pg",
				camelCase: true,
			});
			return drizzleAdapter(drizzlePg({ client: pgPool, relations }), {
				provider: "pg",
				schema: { ...tables, relations },
				transaction: true,
			});
		})(),
	},
	"drizzle on MySQL": {
		provider: "mysql",
		database: (() => {
			const { tables, relations } = buildDrizzleSchema(options, {
				provider: "mysql",
				camelCase: true,
			});
			return drizzleAdapter(drizzleMysql({ client: mysqlPool, relations }), {
				provider: "mysql",
				schema: { ...tables, relations },
				transaction: true,
			});
		})(),
	},
} satisfies Record<
	string,
	{
		provider: keyof typeof writers;
		database: EntroAuthOptions["database"];
	}
>;

// Both adapters use the tables Kysely creates.
beforeAll(async () => {
	for (const database of [pgPool, mysqlPool]) {
		const { runMigrations } = await getMigrations({ ...options, database });
		await runMigrations();
	}
});

describe.each(Object.entries(cases))("%s", (title, { provider, database }) => {
	const auth = entroAuth({ ...options, database });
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

	it.each([
		{ what: "another password", kept: "hash:the-owners-new-1", status: 400 },
		{ what: "nothing new", kept: `hash:${OLD}`, status: 200 },
	])(
		"answers $status when the other write brings $what",
		async ({ kept, status }) => {
			const email = `${title.replace(/\W/g, "-")}-${status}@test.com`;
			const joined = await post("/sign-up/email", {
				email,
				password: OLD,
				name: "Person",
			});
			expect(joined.status).toBe(200);
			const { user } = await joined.clone().json();
			const cookie = joined.headers
				.getSetCookie()
				.map((one) => one.split(";")[0])
				.join("; ");
			const { internalAdapter } = await auth.$context;

			const commit = await writers[provider](user.id, kept);
			let answered = false;
			const change = post(
				"/change-password",
				{
					currentPassword: OLD,
					newPassword: "somebody-elses-1",
					revokeOtherSessions: true,
				},
				cookie,
			).finally(() => {
				answered = true;
			});
			await new Promise((resolve) => setTimeout(resolve, 300));
			// It waits for the row.
			expect(answered).toBe(false);
			await commit();

			const changed = await change;
			expect(changed.status).toBe(status);
			const account = await internalAdapter.findCredentialAccount(user.id);
			const sessions = await internalAdapter.listSessions(user.id);
			expect(sessions).toHaveLength(1);
			if (status === 200) {
				expect(account?.password).toBe("hash:somebody-elses-1");
				return;
			}
			expect((await changed.json()).code).toBe("INVALID_PASSWORD");
			expect(account?.password).toBe(kept);
			// Refused, so the session it was sent with is still there.
			const { session } = await auth.api
				.getSession({ headers: new Headers({ cookie }) })
				.then((found) => found ?? { session: null });
			expect(session?.id).toBe(sessions[0]?.id);
		},
	);

	it("compares a password that is not there", async () => {
		const { internalAdapter } = await auth.$context;
		const { user } = await (
			await post("/sign-up/email", {
				email: `${title.replace(/\W/g, "-")}-none@test.com`,
				password: OLD,
				name: "Person",
			})
		).json();
		const account = await internalAdapter.findCredentialAccount(user.id);
		if (!account) throw new Error("the account is there");
		await internalAdapter.updateAccount(account.id, { password: null });
		const write = (password: string) =>
			internalAdapter.updateAccount(
				account.id,
				{ password },
				{
					where: [{ field: "password", value: null }],
					missed: () => new Error("missed"),
				},
			);
		expect((await write("hash:first")).password).toBe("hash:first");
		await expect(write("hash:second")).rejects.toThrow("missed");
		await expect(
			internalAdapter.updatePassword(user.id, "hash:third", {
				where: [{ field: "password", value: "hash:other" }],
				missed: () => new Error("missed"),
			}),
		).rejects.toThrow("missed");
		await internalAdapter.updatePassword(user.id, "hash:third", {
			where: [{ field: "password", value: "hash:first" }],
			missed: () => new Error("missed"),
		});
		expect(
			(await internalAdapter.findCredentialAccount(user.id))?.password,
		).toBe("hash:third");
	});
});

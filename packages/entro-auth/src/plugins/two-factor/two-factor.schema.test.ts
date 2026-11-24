import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import { getMigrations } from "../../db/get-migration";
import { twoFactor } from ".";

/**
 * `userId` became unique after the table existed in the field: an account
 * holds one two-factor row. A database created before that has the table
 * without the constraint, and the migration has to add it.
 */
describe("the unique userId of the two-factor table", () => {
	function createdBefore() {
		const database = new DatabaseSync(":memory:");
		database.exec(
			'CREATE TABLE "twoFactor" ("id" text primary key, "secret" text not null, "backupCodes" text not null, "userId" text not null, "verified" integer, "failedVerificationCount" integer, "lockedUntil" date); CREATE INDEX "twoFactor_userId_idx" ON "twoFactor" ("userId"); CREATE INDEX "twoFactor_secret_idx" ON "twoFactor" ("secret");',
		);
		const row = (id: string, userId: string) =>
			database
				.prepare(
					'INSERT INTO "twoFactor" ("id", "secret", "backupCodes", "userId") VALUES (?, ?, ?, ?)',
				)
				.run(id, "secret", "[]", userId);
		return { database, row };
	}

	it("is added by the migration to a table created before it", async () => {
		const { database, row } = createdBefore();
		row("one", "ada");
		const { runMigrations } = await getMigrations({
			database,
			plugins: [twoFactor()],
		});

		await runMigrations();

		expect(() => row("two", "ada")).toThrow(/UNIQUE/);
		expect(() => row("three", "grace")).not.toThrow();
	});

	it("cannot be added while an account holds two rows", async () => {
		const { database, row } = createdBefore();
		row("one", "ada");
		row("two", "ada");
		const { runMigrations } = await getMigrations({
			database,
			plugins: [twoFactor()],
		});

		await expect(runMigrations()).rejects.toThrow(/UNIQUE/);
	});
});

/**
 * The claim on an account's two-factor is a member of the user row, added
 * after accounts existed in the field. Every change to two-factor writes it,
 * so a database created before it has to be migrated first.
 */
describe("the claim member of the user table", () => {
	it("is added by the migration to a table created before it", async () => {
		const database = new DatabaseSync(":memory:");
		database.exec(
			'CREATE TABLE "user" ("id" text primary key, "name" text not null, "email" text not null unique, "emailVerified" integer not null, "image" text, "createdAt" date not null, "updatedAt" date not null, "twoFactorEnabled" integer);',
		);
		const columns = () =>
			database
				.prepare('PRAGMA table_info("user")')
				.all()
				.map((column) => column.name);
		expect(columns()).not.toContain("twoFactorClaim");
		const { runMigrations } = await getMigrations({
			database,
			plugins: [twoFactor()],
		});

		await runMigrations();

		expect(columns()).toContain("twoFactorClaim");
	});
});

// The host the suite runs on: a real database with schema validation on,
// verification values and rate-limit state in the database.
import { describe, expect, it } from "vitest";
import { libxml2Validator } from "../../src/saml/validator";
import { AUTH_BASE, createHost, signUp } from "../support/host";

describe("host stack (node:sqlite)", () => {
	it("passes validateSchema with the plugin's tables", async () => {
		const { auth } = await createHost();
		const ctx = await auth.$context;
		expect(ctx.options.advanced?.database?.validateSchema).toBe(true);
		if (ctx.checkSchema) await expect(ctx.checkSchema()).resolves.not.toThrow();
	});

	it("uses the atomic storage configuration (verification + rate limit in the database)", async () => {
		const { auth } = await createHost();
		const ctx = await auth.$context;
		expect(ctx.options.verification?.storeInDatabase).toBe(true);
		expect(ctx.options.rateLimit).toMatchObject({
			enabled: true,
			storage: "database",
		});
		expect(ctx.options.secondaryStorage).toBeUndefined();
		expect(ctx.options.plugins?.map((p) => p.id)).toEqual([
			"admin",
			"saml-idp",
		]);
	});

	it("signs up a user and records rate-limit state in the database", async () => {
		const { auth } = await createHost();
		const { cookie } = await signUp(auth);
		expect(cookie).toMatch(/entro-auth\.session_token=/);
		const ctx = await auth.$context;
		const rows = await ctx.adapter.findMany({ model: "rateLimit" });
		expect(rows.length).toBeGreaterThan(0);
	});

	it("serves schema-valid metadata", async () => {
		const { auth } = await createHost();
		const res = await auth.handler(
			new Request(`${AUTH_BASE}/saml2/idp/metadata`),
		);
		expect(res.status).toBe(200);
		expect(
			await libxml2Validator().validate(await res.text(), "metadata"),
		).toEqual({ valid: true });
	});
});

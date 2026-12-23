import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SCIM_PROVISIONING_ERROR_CODES } from "../src/error-codes";
import { createHost } from "./support/host";

const source = (file: string) =>
	readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8");

describe("provisioning error codes", () => {
	it("names each code by its key", () => {
		for (const [key, error] of Object.entries(SCIM_PROVISIONING_ERROR_CODES)) {
			expect(error.code).toBe(key);
			expect(error.message.length).toBeGreaterThan(0);
		}
	});

	it("raises no error without a declared code", () => {
		// Each file builds its errors in one helper that takes a declared code.
		for (const [file, helper] of [
			["index.ts", "new APIError(status, { code: error.code, message })"],
			["registry-endpoints.ts", "code: error.code,"],
		] as const) {
			const text = source(file);
			expect(text.match(/new APIError\(/g), file).toHaveLength(1);
			expect(text, file).toContain(helper);
		}
	});

	it("uses every declared code", () => {
		const text = source("index.ts") + source("registry-endpoints.ts");
		for (const key of Object.keys(SCIM_PROVISIONING_ERROR_CODES)) {
			expect(text, key).toContain(`SCIM_PROVISIONING_ERROR_CODES.${key}`);
		}
	});

	it("answers a call for a target that does not exist with its code", async () => {
		const h = await createHost({ targets: [{ id: "known" }] });
		await expect(
			h.auth.api.scimProvisioningDrift({ body: { targetId: "missing" } }),
		).rejects.toMatchObject({
			body: {
				code: "SCIM_PROVISIONING_TARGET_NOT_FOUND",
				message: "[scim] unknown target missing",
			},
		});
	});
});

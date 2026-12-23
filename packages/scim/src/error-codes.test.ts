import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SCIM_ERROR_CODES } from "./error-codes";
import { scim } from "./index";

const source = (file: string) =>
	readFileSync(new URL(file, import.meta.url), "utf8");

describe("SCIM error codes", () => {
	it("names each code by its key and hands the list to the plugin", () => {
		for (const [key, error] of Object.entries(SCIM_ERROR_CODES)) {
			expect(error.code).toBe(key);
			expect(error.message.length).toBeGreaterThan(0);
		}
		expect(
			scim({
				connections: [],
				managedConnections: { credentialHashSecret: "a".repeat(32) },
			}).$ERROR_CODES,
		).toBe(SCIM_ERROR_CODES);
	});

	it("raises no management error without a declared code", () => {
		// Every error of the management calls is built by `managedError`, which
		// takes a declared code; the transaction guard names its own.
		const managed = source("./managed-connections.ts");
		expect(managed.match(/new APIError\(/g)).toHaveLength(1);
		expect(managed).toContain(
			"return new APIError(status, { code: error.code, message });",
		);
		const guard = source("./transaction.ts");
		expect(guard.match(/new APIError\(/g)).toHaveLength(1);
		expect(guard).toContain("code: SCIM_REQUIRES_NATIVE_TRANSACTIONS");
	});

	it("uses every declared code", () => {
		const sources =
			source("./managed-connections.ts") + source("./transaction.ts");
		for (const key of Object.keys(SCIM_ERROR_CODES)) {
			expect(sources, key).toContain(`SCIM_ERROR_CODES.${key}`);
		}
	});
});

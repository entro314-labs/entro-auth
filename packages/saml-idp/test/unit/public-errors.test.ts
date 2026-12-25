// The package's public errors: made by a factory, recognised by a guard, and shaped as documented.
import { describe, expect, it } from "vitest";
import {
	assertionExchangeError,
	isAssertionExchangeError,
	isSamlIdpConfigError,
	isSpMetadataError,
	samlIdp,
	samlIdpConfigError,
	serviceProviderFromMetadata,
	spMetadataError,
} from "../../src/index";
import type {
	AssertionExchangeError,
	SamlIdpConfigError,
	SpMetadataError,
} from "../../src/index";
import { baseOptions } from "../support/config";

const thrownBy = async (fn: () => unknown): Promise<unknown> => {
	try {
		await fn();
	} catch (e) {
		return e;
	}
	throw new Error("expected a throw");
};

const cases = [
	{
		name: "SamlIdpConfigError",
		error: samlIdpConfigError(["loginPage: required", "entityId: required"]),
		is: isSamlIdpConfigError,
		message:
			"Invalid samlIdp options:\n  - loginPage: required\n  - entityId: required",
		fields: { issues: ["loginPage: required", "entityId: required"] },
	},
	{
		name: "AssertionExchangeError",
		error: assertionExchangeError("EXPIRED", "expired a minute ago"),
		is: isAssertionExchangeError,
		message: "expired a minute ago",
		fields: { code: "EXPIRED" },
	},
	{
		name: "SpMetadataError",
		error: spMetadataError("no SPSSODescriptor"),
		is: isSpMetadataError,
		message: "no SPSSODescriptor",
		fields: {},
	},
];

describe.each(cases)("public errors: $name", (c) => {
	it("is an Error with the name, message and fields it always had", () => {
		expect(c.error).toBeInstanceOf(Error);
		expect(c.error.name).toBe(c.name);
		expect(c.error.message).toBe(c.message);
		expect(String(c.error)).toBe(`${c.name}: ${c.message}`);
		expect({ ...c.error }).toEqual({ name: c.name, ...c.fields });
	});

	it("its guard accepts it and nothing else", () => {
		expect(c.is(c.error)).toBe(true);
		for (const other of cases)
			if (other !== c) expect(c.is(other.error)).toBe(false);
		// The name alone is not enough: anything can set it.
		const lookalike = Object.assign(new Error(c.message), {
			name: c.name,
			...c.fields,
		});
		for (const value of [lookalike, new Error("x"), {}, "x", null, undefined])
			expect(c.is(value)).toBe(false);
	});

	it("its guard accepts one made by another copy of the package", () => {
		const foreign = Object.defineProperty(
			new Error("from another copy"),
			Symbol.for(`@entro-auth/saml-idp:${c.name}`),
			{ value: true },
		);
		expect(c.is(foreign)).toBe(true);
	});
});

describe("public errors: what the package throws is recognised", () => {
	it("samlIdp() with invalid options", async () => {
		const e = await thrownBy(() => samlIdp(baseOptions({ loginPage: "" })));
		if (!isSamlIdpConfigError(e)) throw e;
		const error: SamlIdpConfigError = e;
		expect(error.issues.join()).toMatch(/loginPage/);
	});

	it("serviceProviderFromMetadata() with a document that isn't metadata", async () => {
		const e = await thrownBy(() =>
			serviceProviderFromMetadata("<!DOCTYPE x><x/>", { id: "x" }),
		);
		if (!isSpMetadataError(e)) throw e;
		const error: SpMetadataError = e;
		expect(error.message).toBe("DOCTYPE is not allowed");
	});

	it("an exchange refusal narrows to its code", () => {
		const e: unknown = assertionExchangeError("WRONG_CLIENT", "other client");
		if (!isAssertionExchangeError(e)) throw e;
		const error: AssertionExchangeError = e;
		expect(error.code).toBe("WRONG_CLIENT");
	});
});

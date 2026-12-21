import { describe, expect, it } from "vitest";
import {
	ASYMMETRIC_SIGNING_ALGORITHMS,
	idTokenAlgorithmsFromDiscovery,
	isAsymmetricSigningAlgorithm,
} from "./signing-algorithms";

/**
 * @see https://www.rfc-editor.org/rfc/rfc8725#section-3.1
 * @see https://www.rfc-editor.org/rfc/rfc9864
 */
describe("ID token signing algorithm allow-list", () => {
	it("lists the asymmetric algorithms Entro Auth verifies", () => {
		expect(ASYMMETRIC_SIGNING_ALGORITHMS).toEqual([
			"RS256",
			"RS384",
			"RS512",
			"PS256",
			"PS384",
			"PS512",
			"ES256",
			"ES384",
			"ES512",
			"EdDSA",
			"Ed25519",
			"ML-DSA-44",
			"ML-DSA-65",
			"ML-DSA-87",
		]);
	});

	it.for(ASYMMETRIC_SIGNING_ALGORITHMS)("allows %s", (alg) => {
		expect(isAsymmetricSigningAlgorithm(alg)).toBe(true);
	});

	it.for([
		"none",
		"HS256",
		"HS384",
		"HS512",
		"ES256K",
		"Ed448",
		"rs256",
		"",
		"toString",
		"__proto__",
		"constructor",
		"hasOwnProperty",
	])("refuses %j", (alg) => {
		expect(isAsymmetricSigningAlgorithm(alg)).toBe(false);
	});

	it.for([undefined, null, 256, {}, ["RS256"]])(
		"refuses non-string %j",
		(alg) => {
			expect(isAsymmetricSigningAlgorithm(alg)).toBe(false);
		},
	);

	describe("idTokenAlgorithmsFromDiscovery", () => {
		it.each([
			{
				label: "keeps the listed algorithms, in the advertised order",
				advertised: ["none", "HS256", "HS512", "ES256K", "RS256"],
				expected: ["RS256"],
			},
			{
				label: "keeps several listed algorithms",
				advertised: ["ES384", "none", "Ed25519", "PS256"],
				expected: ["ES384", "Ed25519", "PS256"],
			},
			{
				label: "drops members that are not strings",
				advertised: [256, null, { alg: "RS256" }, ["ES256"], "ES256"],
				expected: ["ES256"],
			},
			{
				label: "drops duplicates",
				advertised: ["RS256", "ES256", "RS256", "ES256"],
				expected: ["RS256", "ES256"],
			},
		])("$label", ({ advertised, expected }) => {
			expect(idTokenAlgorithmsFromDiscovery(advertised)).toEqual(expected);
		});

		it.for([
			["none", "HS256", "HS512", "ES256K"],
			[],
			undefined,
			null,
			"RS256",
			{ 0: "RS256", length: 1 },
		])(
			"falls back to the whole list when discovery advertises %j",
			(advertised) => {
				expect(idTokenAlgorithmsFromDiscovery(advertised)).toEqual([
					...ASYMMETRIC_SIGNING_ALGORITHMS,
				]);
			},
		);

		it("falls back to the given list", () => {
			expect(idTokenAlgorithmsFromDiscovery(["HS256"], ["ES256"])).toEqual([
				"ES256",
			]);
			expect(idTokenAlgorithmsFromDiscovery(undefined, ["ES256"])).toEqual([
				"ES256",
			]);
		});

		it("returns a new array the caller may change", () => {
			const algorithms = idTokenAlgorithmsFromDiscovery(undefined);
			algorithms.push("RS256");
			expect(ASYMMETRIC_SIGNING_ALGORITHMS).toHaveLength(14);
		});
	});
});

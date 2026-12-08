import type { GenericEndpointContext } from "@entro314labs/entro-auth-core";
import { EntroAuthError } from "@entro314labs/entro-auth-core/error";
import type { GenerateKeyPairOptions } from "jose";
import { exportJWK, generateKeyPair } from "jose";
import { symmetricEncrypt } from "../../crypto";
import type { TimeString } from "../../utils/time";
import { sec } from "../../utils/time";
import { CLASSICAL_JWK_ALG, getDefaultKeyAlg, getJwksAdapter } from "./adapter";
import type { JWKOptions, Jwk, JwtOptions, MlDsaAlgorithm } from "./types";

const ML_DSA_ALGORITHMS = [
	"ML-DSA-44",
	"ML-DSA-65",
	"ML-DSA-87",
] as const satisfies readonly MlDsaAlgorithm[];

function isMlDsaAlgorithm(alg: string | undefined): alg is MlDsaAlgorithm {
	return ML_DSA_ALGORITHMS.some((candidate) => candidate === alg);
}

/**
 * Refuses an ML-DSA algorithm in `keyPairConfig` or `keyPairConfigs` that the
 * runtime cannot sign with.
 *
 * ML-DSA runs on the runtime's Web Crypto API, which not every runtime has.
 * Generating a throwaway key pair is the check, so a deployment finds out when
 * it starts rather than at its first token.
 */
export async function assertMlDsaSupported(options?: JwtOptions | undefined) {
	const algorithms = new Set(
		[
			options?.jwks?.keyPairConfig?.alg,
			...(options?.jwks?.keyPairConfigs?.map((config) => config.alg) ?? []),
		].filter(isMlDsaAlgorithm),
	);
	for (const alg of algorithms) {
		try {
			await generateKeyPair(alg);
		} catch (error) {
			throw new EntroAuthError(
				`The JWT plugin is configured to sign with "${alg}", which this runtime's Web Crypto API does not support. ML-DSA needs Node.js 24.7.0 or later, Deno 2.8.2 or later, or Cloudflare Workers with the "webcrypto_modern_algorithms" compatibility flag.`,
				{ cause: error },
			);
		}
	}
}

/**
 * Converts an expirationTime to ISO seconds expiration time (the format of JWT exp)
 *
 * See https://github.com/panva/jose/blob/main/src/lib/jwt_claims_set.ts#L245
 *
 * @param expirationTime - see options.jwt.expirationTime
 * @param iat - the iat time to consolidate on
 * @returns
 */
export function toExpJWT(
	expirationTime: number | Date | string,
	iat: number,
): number {
	if (typeof expirationTime === "number") {
		return expirationTime;
	} else if (expirationTime instanceof Date) {
		return Math.floor(expirationTime.getTime() / 1000);
	} else {
		return iat + sec(expirationTime as TimeString);
	}
}

export async function generateExportedKeyPair(
	options?: JwtOptions | undefined,
) {
	const defaultAlg = getDefaultKeyAlg(options);
	const keyPairConfig: JWKOptions & GenerateKeyPairOptions =
		options?.jwks?.keyPairConfig ??
		(defaultAlg === CLASSICAL_JWK_ALG
			? { alg: defaultAlg, crv: "Ed25519" }
			: { alg: defaultAlg });
	const { alg, ...cfg } = keyPairConfig;
	const { publicKey, privateKey } = await generateKeyPair(alg, {
		...cfg,
		// 128-bit security. 2048-bit keys give 112.
		modulusLength: keyPairConfig.modulusLength ?? 3072,
		extractable: true,
	});

	const publicWebKey = await exportJWK(publicKey);
	const privateWebKey = await exportJWK(privateKey);

	return { publicWebKey, privateWebKey, alg, cfg };
}

/**
 * Creates a Jwk on the database
 *
 * @param ctx
 * @param options
 * @returns
 */
export async function createJwk(
	ctx: GenericEndpointContext,
	options?: JwtOptions | undefined,
) {
	const { publicWebKey, privateWebKey, alg, cfg } =
		await generateExportedKeyPair(options);

	// Resolve the curve for persistence. Two sources, in priority order:
	//   1. Explicit `keyPairConfig.crv` (e.g., Ed25519 for EdDSA).
	//   2. The curve jose derived from the algorithm at generation
	//      (e.g., P-256 for ES256, P-521 for ES512). Reading it off the
	//      exported JWK keeps `jwks.crv` populated for EC keys whose
	//      curve is implicit in the alg — without this, `crv` was null
	//      for everything except EdDSA, defeating the audience-pinning
	//      tripwire that depends on the column.
	const explicitCrv =
		cfg && "crv" in cfg ? (cfg as { crv: string }).crv : undefined;
	const derivedCrv =
		typeof (publicWebKey as { crv?: unknown }).crv === "string"
			? (publicWebKey as { crv: string }).crv
			: undefined;
	const crv = explicitCrv ?? derivedCrv;

	const stringifiedPrivateWebKey = JSON.stringify(privateWebKey);
	const privateKeyEncryptionEnabled =
		!options?.jwks?.disablePrivateKeyEncryption;
	const jwk: Omit<Jwk, "id"> = {
		alg,
		...(crv ? { crv: crv as (typeof jwk)["crv"] } : {}),
		publicKey: JSON.stringify(publicWebKey),
		privateKey: privateKeyEncryptionEnabled
			? JSON.stringify(
					await symmetricEncrypt({
						key: ctx.context.secretConfig,
						data: stringifiedPrivateWebKey,
					}),
				)
			: stringifiedPrivateWebKey,
		createdAt: new Date(),
		...(options?.jwks?.rotationInterval
			? {
					expiresAt: new Date(
						Date.now() + options.jwks.rotationInterval * 1000,
					),
				}
			: {}),
	};

	const adapter = getJwksAdapter(ctx.context.adapter, options);
	const key = await adapter.createJwk(ctx, jwk as Jwk);

	return key;
}

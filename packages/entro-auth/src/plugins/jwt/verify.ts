import type { GenericEndpointContext } from "@entro314labs/entro-auth-core";
import { getCurrentAuthEndpointContext } from "@entro314labs/entro-auth-core/context";
import { base64 } from "@entro314labs/entro-auth-core/utils/base64";
import type { JWTPayload } from "jose";
import { decodeJwt, errors, importJWK, jwtVerify } from "jose";
import { getDefaultKeyAlg, getJwksAdapter } from "./adapter";
import type { JwtOptions } from "./types";

/**
 * Verify a JWT token using the JWKS public keys.
 *
 * Returns the payload of a token that was checked and accepted, and `null`
 * for one that was checked and refused. When the keys cannot be read (the
 * database is away, a custom `getJwks` throws) it throws: nothing was checked,
 * and answering "not valid" would sign everybody out on an outage.
 */
export async function verifyJWT<T extends JWTPayload = JWTPayload>(
	token: string,
	options?: JwtOptions,
): Promise<(T & Required<Pick<JWTPayload, "sub" | "aud">>) | null> {
	const ctx = getCurrentAuthEndpointContext();
	let kid: unknown;
	try {
		const parts = token.split(".");
		if (parts.length !== 3) {
			return null;
		}
		const headerStr = new TextDecoder().decode(base64.decode(parts[0]!));
		kid = JSON.parse(headerStr).kid;
	} catch (error) {
		ctx.context.logger.debug("JWT verification failed", error);
		return null;
	}
	if (!kid) {
		ctx.context.logger.debug("JWT missing kid in header");
		return null;
	}

	// Outside any catch: a key store that does not answer is a failure, not a
	// verdict on the token.
	const adapter = getJwksAdapter(ctx.context.adapter, options);
	const keys = await adapter.getAllKeys(ctx as GenericEndpointContext);

	if (!keys || keys.length === 0) {
		ctx.context.logger.debug("No JWKS keys available");
		return null;
	}

	const key = keys.find((k) => k.id === kid);
	if (!key) {
		ctx.context.logger.debug(`No JWKS key found for kid: ${kid}`);
		return null;
	}

	const baseURLOrigin =
		typeof ctx.context.options.baseURL === "string"
			? ctx.context.options.baseURL
			: undefined;
	const issuer = options?.jwt?.issuer ?? baseURLOrigin;
	const audience = options?.jwt?.audience ?? baseURLOrigin;
	try {
		const publicKey = JSON.parse(key.publicKey);
		const alg = key.alg ?? getDefaultKeyAlg(options);
		const cryptoKey = await importJWK(publicKey, alg);

		if (!issuer || !audience) {
			ctx.context.logger.warn(
				"[entro-auth] The JWT plugin is verifying a JWT without checking its issuer or audience because no base URL was resolved for this call. Set `baseURL`, or `jwt.issuer` and `jwt.audience` in the JWT plugin options.",
			);
		}
		const { payload } = await jwtVerify(token, cryptoKey, {
			// jose checks an empty string as a value, so pass `undefined` to skip
			// the checks the warning above describes.
			issuer: issuer || undefined,
			audience: audience || undefined,
			algorithms: [alg],
		});

		if (!payload.sub || !payload.aud) {
			return null;
		}

		return payload as T & Required<Pick<JWTPayload, "sub" | "aud">>;
	} catch (error) {
		// A token signed by this server's own key for another issuer or
		// audience is nearly always two processes configured apart (a trailing
		// slash is enough), and a debug line would hide it.
		if (
			error instanceof errors.JWTClaimValidationFailed &&
			(error.claim === "iss" || error.claim === "aud")
		) {
			const claims = decodeJwt(token);
			const [name, got, expected] =
				error.claim === "iss"
					? ["issuer", claims.iss, issuer]
					: ["audience", claims.aud, audience];
			ctx.context.logger.warn(
				`[entro-auth] A JWT was refused: its ${name} is ${JSON.stringify(got)} and this server expects ${JSON.stringify(expected)}. They are compared to the character, a trailing slash included.`,
			);
			return null;
		}
		ctx.context.logger.debug("JWT verification failed", error);
		return null;
	}
}

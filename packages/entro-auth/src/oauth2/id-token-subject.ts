import type { JWTPayload } from "jose";
import { decodeJwt } from "jose";

function tryDecodeJwt(token: string): JWTPayload | null {
	try {
		return decodeJwt(token);
	} catch {
		// A provider may hand out an ID token that is not a JWT.
		return null;
	}
}

function normalizeJwtSubject(value: unknown): string | null {
	if (typeof value === "string") {
		return value.trim().length > 0 ? value : null;
	}
	if (typeof value === "number" && Number.isSafeInteger(value)) {
		return String(value);
	}
	return null;
}

/**
 * Whether a refreshed ID token names someone other than the stored one does:
 * another subject or issuer (OIDC Core 1.0 §12.2 requires both to stay the
 * same), or another Entra ID `oid` or `tid`.
 *
 * The tokens are read, not verified: the stored one was verified when it was
 * issued, and the refreshed one came from the provider's token endpoint over
 * TLS. A stored token that is not a JWT cannot be compared and passes.
 */
export function hasMismatchedRefreshedIdTokenSubject(
	previousIdToken: string | null | undefined,
	refreshedIdToken: string | undefined,
): boolean {
	if (!previousIdToken || !refreshedIdToken) {
		return false;
	}
	const previous = tryDecodeJwt(previousIdToken);
	if (!previous) {
		return false;
	}
	const next = tryDecodeJwt(refreshedIdToken);
	if (!next) {
		return true;
	}
	if (previous.sub !== undefined && previous.sub !== null) {
		const previousSub = normalizeJwtSubject(previous.sub);
		const nextSub = normalizeJwtSubject(next.sub);
		if (previousSub === null || nextSub === null || nextSub !== previousSub) {
			return true;
		}
	}
	if (previous.iss !== undefined && previous.iss !== null) {
		if (
			typeof previous.iss !== "string" ||
			previous.iss.trim().length === 0 ||
			typeof next.iss !== "string" ||
			next.iss.trim().length === 0 ||
			next.iss !== previous.iss
		) {
			return true;
		}
	}
	if (
		typeof previous.oid === "string" &&
		typeof next.oid === "string" &&
		previous.oid !== next.oid
	) {
		return true;
	}
	return (
		typeof previous.tid === "string" &&
		typeof next.tid === "string" &&
		previous.tid !== next.tid
	);
}

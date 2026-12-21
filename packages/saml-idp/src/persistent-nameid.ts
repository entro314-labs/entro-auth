import { createHmac } from "node:crypto";
import { base64url } from "./storage/pending";

/**
 * The persistent NameID a service provider knows a user by: opaque, stable, per service provider,
 * never re-assigned. An HMAC-SHA256 of the user ID, keyed with the identifier secret (see
 * `identifierSecret`), base64url. A tenant service provider's value also covers the tenant, so one
 * service provider registered in two tenants can't link a member of both organizations.
 *
 * Exported so an application can send the same value elsewhere, such as the `userName` or
 * `externalId` it provisions to that service provider.
 *
 * @param secret - The identifier secret: `identifierSecret(ctx, options.identifierSecret)`.
 * @param spEntityId - The service provider's entity ID.
 * @param tenantId - The service provider's tenant, or undefined for the root identity provider.
 * @param userId - The Entro Auth user ID.
 *
 * @example
 * ```ts
 * persistentNameId(secret, "https://sp.example.com/metadata", undefined, user.id);
 * ```
 */
export function persistentNameId(
	secret: string,
	spEntityId: string,
	tenantId: string | undefined,
	userId: string,
): string {
	const input =
		tenantId === undefined
			? `saml-idp:persistent\u0000${spEntityId}\u0000${userId}`
			: `saml-idp:persistent\u0000${tenantId}\u0000${spEntityId}\u0000${userId}`;
	return base64url(
		new Uint8Array(createHmac("sha256", secret).update(input).digest()),
	);
}

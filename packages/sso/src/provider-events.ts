import type { GenericEndpointContext } from "@entro-auth/core";
import { reportAccountEvent } from "entro-auth/plugins";

/** The members of a stored connection a change is reported with. */
interface ChangedProvider {
	providerId: string;
	userId?: string | null | undefined;
	organizationId?: string | null | undefined;
	domain: string;
	oidcConfig?: unknown;
	samlConfig?: unknown;
}

type ProviderChange =
	| { type: "sso.provider_registered" | "sso.provider_deleted" }
	| { type: "sso.provider_updated"; fields: string[] }
	| { type: "sso.domain_verified" };

/**
 * Tells the app's `accountEvents` and `auditLog` plugins that a connection was
 * registered, updated, deleted or had its domain verified. Call it once the
 * change is stored. It never throws, and does nothing where neither plugin is
 * set up or the connection names no registrant.
 */
export async function reportProviderChange(
	ctx: GenericEndpointContext,
	provider: ChangedProvider,
	change: ProviderChange,
): Promise<void> {
	if (!provider.userId) return;
	const subject = {
		user: { id: provider.userId },
		...(provider.organizationId
			? { organizationId: provider.organizationId }
			: {}),
	};
	const metadata = {
		providerId: provider.providerId,
		protocol:
			provider.oidcConfig && provider.samlConfig
				? ("oidc+saml" as const)
				: provider.samlConfig
					? ("saml" as const)
					: ("oidc" as const),
	};
	switch (change.type) {
		case "sso.provider_updated":
			return reportAccountEvent(ctx, {
				type: change.type,
				data: {
					...subject,
					metadata: {
						...metadata,
						fields: [...change.fields].sort().join(","),
					},
				},
			});
		case "sso.domain_verified":
			return reportAccountEvent(ctx, {
				type: change.type,
				data: {
					...subject,
					metadata: { ...metadata, domain: provider.domain },
				},
			});
		default:
			return reportAccountEvent(ctx, {
				type: change.type,
				data: { ...subject, metadata },
			});
	}
}

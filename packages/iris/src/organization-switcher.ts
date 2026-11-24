import type { ClientResponse } from "./response";
import { unwrap } from "./response";
import { need } from "./sign-in";

/** What the Iris UI `OrganizationSwitcher` draws. */
export interface OrganizationSwitcherData {
	organizations: { id: string; name: string }[];
	/** The organization in use; `null` outside any organization. */
	activeId: string | null;
}

/** The handler prop of the switcher. */
export interface OrganizationSwitcherHandlers {
	onSwitch: (id: string | null) => Promise<void>;
}

/** The part of an Entro Auth client the switcher needs: `organizationClient`. */
export interface OrganizationSwitcherClient {
	getSession(): Promise<
		ClientResponse<{
			session: { activeOrganizationId?: string | null | undefined };
		}>
	>;
	organization?: {
		list(): Promise<ClientResponse<{ id: string; name: string }[]>>;
		setActive(input: {
			organizationId: string | null;
		}): Promise<ClientResponse<unknown>>;
	};
}

/**
 * Loads what the Iris UI `OrganizationSwitcher` draws: the organizations the
 * person belongs to, and the one their session is in.
 */
export async function loadOrganizations(
	client: OrganizationSwitcherClient,
): Promise<OrganizationSwitcherData> {
	const organization = need(client.organization, "organizationClient");
	const session = unwrap(await client.getSession())?.session;
	return {
		organizations: (unwrap(await organization.list()) ?? []).map(
			({ id, name }) => ({ id, name }),
		),
		activeId: session?.activeOrganizationId ?? null,
	};
}

/**
 * The handler prop that connects an Iris UI `OrganizationSwitcher` to an Entro
 * Auth client. Switching changes the session's active organization, which is
 * what the organization endpoints act on by default.
 *
 * @example
 * ```tsx
 * const data = await loadOrganizations(authClient);
 *
 * <OrganizationSwitcher
 * 	{...data}
 * 	{...organizationSwitcherHandlers(authClient, { onChange: reload })}
 * />
 * ```
 */
export function organizationSwitcherHandlers(
	client: OrganizationSwitcherClient,
	options: { onChange?: () => void } = {},
): OrganizationSwitcherHandlers {
	const organization = need(client.organization, "organizationClient");
	return {
		async onSwitch(id) {
			try {
				unwrap(await organization.setActive({ organizationId: id }));
			} finally {
				// Also after a refusal: the server takes the session out of its
				// organization when it is asked for one the person is not in.
				options.onChange?.();
			}
		},
	};
}

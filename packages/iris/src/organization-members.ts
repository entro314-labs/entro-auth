import type { ClientResponse } from "./response";
import { unwrap } from "./response";
import { need } from "./sign-in";

/** What the Iris UI `OrganizationMembers` block draws. */
export interface OrganizationMembersData {
	members: {
		id: string;
		name: string;
		email: string;
		photo?: string;
		role: string;
		you?: boolean;
	}[];
	invitations?: { id: string; email: string; role: string; detail?: string }[];
}

/** The handler props of the block. */
export interface OrganizationMembersHandlers {
	onInvite: (email: string, role: string) => Promise<void>;
	onChangeRole: (memberId: string, role: string) => Promise<void>;
	onRemove: (memberId: string) => Promise<void>;
	onCancelInvitation: (invitationId: string) => Promise<void>;
}

interface InOrganization {
	organizationId?: string;
}

/** The part of an Entro Auth client the block needs: `organizationClient`. */
export interface OrganizationMembersClient {
	getSession(): Promise<ClientResponse<{ user: { id: string } }>>;
	organization?: {
		listMembers(input: { query: InOrganization }): Promise<
			ClientResponse<{
				members: {
					id: string;
					role: string;
					user: {
						id: string;
						name: string;
						email: string;
						image?: string | null | undefined;
					};
				}[];
			}>
		>;
		listInvitations(input: { query: InOrganization }): Promise<
			ClientResponse<
				{
					id: string;
					email: string;
					role?: string | null | undefined;
					status: string;
					expiresAt: Date | string;
				}[]
			>
		>;
		inviteMember(
			// A custom access control narrows the roles; a member can hold several.
			input: InOrganization & { email: string; role: string | string[] },
		): Promise<ClientResponse<unknown>>;
		updateMemberRole(
			input: InOrganization & { memberId: string; role: string | string[] },
		): Promise<ClientResponse<unknown>>;
		removeMember(
			input: InOrganization & { memberIdOrEmail: string },
		): Promise<ClientResponse<unknown>>;
		cancelInvitation(input: {
			invitationId: string;
		}): Promise<ClientResponse<unknown>>;
	};
}

export interface OrganizationMembersOptions {
	/** The organization to show. The person's active organization by default. */
	organizationId?: string;
	/**
	 * Load the pending invitations. Leave it off for people the server does not
	 * let read them, or the load is refused.
	 */
	invitations?: boolean;
	/** Called after a change, to load the data again. */
	onChange?: () => void;
	/** How the day an invitation runs out reads beside it. */
	formatExpiry?: (date: Date) => string;
}

/**
 * Loads what the Iris UI `OrganizationMembers` block draws. Call it again
 * after a change (see `onChange`).
 */
export async function loadOrganizationMembers(
	client: OrganizationMembersClient,
	options: OrganizationMembersOptions = {},
): Promise<OrganizationMembersData> {
	const organization = need(client.organization, "organizationClient");
	const query = options.organizationId
		? { organizationId: options.organizationId }
		: {};
	const formatExpiry =
		options.formatExpiry ??
		((date: Date) => `Expires ${date.toLocaleDateString()}`);
	const viewer = unwrap(await client.getSession())?.user.id;
	const listed = unwrap(await organization.listMembers({ query }));
	const data: OrganizationMembersData = {
		members: (listed?.members ?? []).map(({ id, role, user }) => ({
			id,
			name: user.name,
			email: user.email,
			role,
			...(user.image ? { photo: user.image } : {}),
			...(user.id === viewer ? { you: true } : {}),
		})),
	};
	if (options.invitations) {
		const invitations = unwrap(await organization.listInvitations({ query }));
		data.invitations = (invitations ?? [])
			.filter((invitation) => invitation.status === "pending")
			.map(({ id, email, role, expiresAt }) => ({
				id,
				email,
				role: role ?? "member",
				detail: formatExpiry(new Date(expiresAt)),
			}));
	}
	return data;
}

/**
 * The handler props that connect an Iris UI `OrganizationMembers` block to an
 * Entro Auth client. Pass them to the block only for people who may manage the
 * organization; the server refuses the others either way.
 *
 * @example
 * ```tsx
 * const options = { invitations: true, onChange: reload };
 * const data = await loadOrganizationMembers(authClient, options);
 *
 * <OrganizationMembers
 * 	{...data}
 * 	{...organizationMembersHandlers(authClient, options)}
 * />
 * ```
 */
export function organizationMembersHandlers(
	client: OrganizationMembersClient,
	options: OrganizationMembersOptions = {},
): OrganizationMembersHandlers {
	const organization = need(client.organization, "organizationClient");
	const inOrganization = options.organizationId
		? { organizationId: options.organizationId }
		: {};
	/** Runs a client call, throws its error, then asks for the data again. */
	async function change(call: Promise<ClientResponse<unknown>>) {
		unwrap(await call);
		options.onChange?.();
	}
	return {
		onInvite: (email, role) =>
			change(organization.inviteMember({ ...inOrganization, email, role })),
		onChangeRole: (memberId, role) =>
			change(
				organization.updateMemberRole({ ...inOrganization, memberId, role }),
			),
		onRemove: (memberId) =>
			change(
				organization.removeMember({
					...inOrganization,
					memberIdOrEmail: memberId,
				}),
			),
		onCancelInvitation: (invitationId) =>
			change(organization.cancelInvitation({ invitationId })),
	};
}

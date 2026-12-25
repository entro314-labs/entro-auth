import type { GenericEndpointContext } from "@entro-auth/core";
import { defineRequestState, hasRequestState } from "@entro-auth/core/context";
import { findAllPages } from "@entro-auth/core/db/internal";
import * as z from "zod";
import { APIError } from "../../api";
import { defaultRoles } from "./access";
import { ORGANIZATION_ERROR_CODES } from "./error-codes";
import type {
	HasPermissionBaseInput,
	PreparedPermissionCheck,
} from "./permission";
import {
	evaluatePreparedPermission,
	preparePermissionCheck,
} from "./permission";
import { parseRoleList } from "./roles";
import type { OrganizationRole } from "./schema";

export function throwPermissionCheckError(
	reason: Exclude<
		Extract<PreparedPermissionCheck, { ok: false }>["reason"],
		"missing_permissions"
	>,
): never {
	if (reason === "too_many_roles") {
		throw APIError.from(
			"BAD_REQUEST",
			ORGANIZATION_ERROR_CODES.TOO_MANY_MEMBER_ROLES,
		);
	}
	if (reason === "invalid_permissions") {
		throw APIError.from(
			"BAD_REQUEST",
			ORGANIZATION_ERROR_CODES.INVALID_PERMISSION_REQUEST,
		);
	}
	throw APIError.from(
		"BAD_REQUEST",
		ORGANIZATION_ERROR_CODES.PERMISSION_CHECK_LIMIT_EXCEEDED,
	);
}

const rolePermissionsSchema = z.record(z.string(), z.array(z.string()));

type ResolvedRoles = Map<
	string,
	Parameters<typeof evaluatePreparedPermission>[2]
>;

/**
 * Request-scoped role cache, isolated by adapter and organization options before
 * organization id. Nested calls to another auth instance can share request state,
 * but must never replace the caller's permission definitions.
 */
const resolvedOrganizationRoles = defineRequestState(
	() => new WeakMap<object, WeakMap<object, ResolvedRoles>>(),
);

async function getRequestScopedRolesCache(
	ctx: GenericEndpointContext,
	options: HasPermissionBaseInput["options"],
) {
	if (!(await hasRequestState())) {
		return undefined;
	}
	const adapters = await resolvedOrganizationRoles.get();
	const configurations: WeakMap<object, ResolvedRoles> =
		adapters.get(ctx.context.adapter) ?? new WeakMap();
	adapters.set(ctx.context.adapter, configurations);
	const roles: ResolvedRoles = configurations.get(options) ?? new Map();
	configurations.set(options, roles);
	return roles;
}

export const hasPermission = async (
	input: {
		organizationId: string;
		/**
		 * Reuse roles already loaded for this organization in the current request.
		 * The cache ends with the request.
		 *
		 * @default false
		 */
		useMemoryCache?: boolean | undefined;
	} & HasPermissionBaseInput,
	ctx: GenericEndpointContext,
) => {
	const prepared = preparePermissionCheck(input);
	if (!prepared.ok) {
		if (prepared.reason === "missing_permissions") {
			return false;
		}
		if (prepared.reason === "too_many_roles") {
			// The member cannot fix this and the caller only sees the code, so
			// the log names the organization for whoever can remove the roles.
			ctx.context.logger.warn(
				`[organization] A permission check was refused in organization ${input.organizationId}: the member holds more than 64 distinct roles. Remove roles from the member to let their checks through.`,
			);
		}
		throwPermissionCheckError(prepared.reason);
	}
	if (prepared.roles.length === 0) {
		return false;
	}
	const creatorRole = input.options.creatorRole || "owner";
	if (
		input.allowCreatorAllPermissions &&
		prepared.roles.includes(creatorRole)
	) {
		return true;
	}
	if (prepared.resourceCount === 0) {
		return false;
	}

	const acRoles: Parameters<typeof evaluatePreparedPermission>[2] =
		Object.assign(Object.create(null), input.options.roles || defaultRoles);
	const ac = input.options.ac;
	if (
		!ctx ||
		!input.organizationId ||
		!input.options.dynamicAccessControl?.enabled ||
		!ac
	) {
		return evaluatePreparedPermission(prepared, input, acRoles);
	}

	const cache = await getRequestScopedRolesCache(ctx, input.options);
	const cached = input.useMemoryCache
		? cache?.get(input.organizationId)
		: undefined;
	if (cached) {
		return evaluatePreparedPermission(prepared, input, cached);
	}

	// Load roles from database
	// Every role of the organization, a page at a time: a role past the limit
	// of a plain `findMany` would grant nothing.
	const roles = await findAllPages<
		Omit<OrganizationRole, "permission"> & { permission: string }
	>(
		ctx.context.adapter,
		{
			model: "organizationRole",
			where: [
				{
					field: "organizationId",
					value: input.organizationId,
				},
			],
		},
		{
			defaultPageSize:
				ctx.context.options.advanced?.database?.defaultFindManyLimit,
		},
	);

	// Oldest first, as an unpaged query returned them: when two rows name the
	// same role, the one made later is the one that counts.
	roles.sort(
		(a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
	);
	for (const { role, permission: permissionsString } of roles) {
		const permissions: unknown = JSON.parse(permissionsString);
		const result = rolePermissionsSchema.safeParse(permissions);

		if (!result.success) {
			ctx.context.logger.error(
				"[hasPermission] Invalid permissions for role " + role,
				{
					permissions,
				},
			);
			throw new APIError("INTERNAL_SERVER_ERROR", {
				message: "Invalid permissions for role " + role,
			});
		}

		// A copy without a prototype: a role or resource named like a property
		// of `Object.prototype` reads as absent, not as that property.
		const merged: Record<string, readonly string[]> = Object.assign(
			Object.create(null),
			Object.hasOwn(acRoles, role) ? acRoles[role]?.statements : undefined,
		);
		for (const [key, actions] of Object.entries(result.data)) {
			const existing = Object.hasOwn(merged, key) ? merged[key] : undefined;
			merged[key] = [...new Set([...(existing ?? []), ...actions])];
		}
		acRoles[role] = ac.newRole(merged);
	}

	cache?.set(input.organizationId, acRoles);
	return evaluatePreparedPermission(prepared, input, acRoles);
};

/**
 * Whether a member may see the organization's pending invitations.
 *
 * Invitation ids act as invitation links. Members who can create invitations
 * can mint such links anyway; any other role, including one that may only
 * cancel, must not see them.
 */
export const canViewInvitations = (
	input: Pick<
		Parameters<typeof hasPermission>[0],
		"organizationId" | "role" | "options"
	>,
	ctx: GenericEndpointContext,
) =>
	hasPermission(
		{
			...input,
			permissions: {
				invitation: ["create"],
			},
		},
		ctx,
	);

/**
 * Drops invitations that grant the creator role unless the member holds it,
 * matching the rule that only the creator role can hand it out.
 */
export const withoutCreatorRoleInvitations = <
	T extends Pick<HasPermissionBaseInput, "role">,
>(
	invitations: T[],
	input: Pick<HasPermissionBaseInput, "role" | "options">,
) => {
	const creatorRole = input.options.creatorRole || "owner";
	if (parseRoleList(input.role).includes(creatorRole)) return invitations;
	return invitations.filter(
		(invitation) => !parseRoleList(invitation.role).includes(creatorRole),
	);
};

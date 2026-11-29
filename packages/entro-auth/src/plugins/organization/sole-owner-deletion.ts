import type { GenericEndpointContext } from "@entro314labs/entro-auth-core";
import {
	createAuthEndpoint,
	createAuthMiddleware,
} from "@entro314labs/entro-auth-core/api";
import { APIError } from "@entro314labs/entro-auth-core/error";
import * as z from "zod";
import { getSessionFromCtx, sensitiveSessionMiddleware } from "../../api";
import { ORGANIZATION_ERROR_CODES } from "./error-codes";
import { parseRoleList } from "./roles";
import type { Member, Organization } from "./schema";
import type { OrganizationOptions } from "./types";

type Named = { id: string; name: string; slug: string };

const PAGE = 100;

/** Every row a query matches, a page at a time: `findMany` alone stops at its limit. */
async function all<T>(
	ctx: GenericEndpointContext,
	model: string,
	where: { field: string; value: string; operator?: "contains" }[],
): Promise<T[]> {
	const rows: T[] = [];
	for (let offset = 0; ; offset += PAGE) {
		const page = await ctx.context.adapter.findMany<T>({
			model,
			where,
			limit: PAGE,
			offset,
		});
		rows.push(...page);
		if (page.length < PAGE) return rows;
	}
}

/**
 * The organizations in which a person holds the creator role alone. A role
 * column can hold several roles, so the database narrows by substring and the
 * list is read role by role here: "co-owner" does not hold "owner".
 */
export async function soleOwnedOrganizations(
	ctx: GenericEndpointContext,
	userId: string,
	creatorRole: string,
): Promise<Named[]> {
	const holds = (member: Member) =>
		parseRoleList(member.role).includes(creatorRole);
	const mine = (
		await all<Member>(ctx, "member", [
			{ field: "userId", value: userId },
			{ field: "role", value: creatorRole, operator: "contains" },
		])
	).filter(holds);

	const organizations: Named[] = [];
	for (const membership of mine) {
		// One after another on purpose: an account owns few organizations, and
		// this runs on a deletion, not on a page view.
		// oxlint-disable-next-line no-await-in-loop
		const creators = await all<Member>(ctx, "member", [
			{ field: "organizationId", value: membership.organizationId },
			{ field: "role", value: creatorRole, operator: "contains" },
		]);
		if (creators.some((member) => member.userId !== userId && holds(member))) {
			continue;
		}
		// oxlint-disable-next-line no-await-in-loop
		const organization = await ctx.context.adapter.findOne<Organization>({
			model: "organization",
			where: [{ field: "id", value: membership.organizationId }],
		});
		if (organization) {
			organizations.push({
				id: organization.id,
				name: organization.name,
				slug: organization.slug,
			});
		}
	}
	return organizations;
}

const acknowledgementOf = (userId: string) =>
	`organization-sole-owner-deletion:${userId}`;

const creatorRoleOf = (options: OrganizationOptions | undefined) =>
	options?.creatorRole || "owner";

/**
 * Records that a person was shown the organizations their deletion would
 * leave without an owner, and accepts that. It is kept beside the account,
 * not sent with the deletion: the emailed link is a plain GET and can carry
 * nothing, and it has to be asked again if the list grew meanwhile.
 */
export const acknowledgeSoleOwnerDeletion = <O extends OrganizationOptions>(
	options: O,
) =>
	createAuthEndpoint(
		"/organization/acknowledge-sole-owner-deletion",
		{
			method: "POST",
			body: z.object({
				organizationIds: z.array(z.string()).meta({
					description:
						"The organizations the person accepts leaving without an owner",
				}),
			}),
			// A live session, read from the database. It need not be a fresh one:
			// this authorizes nothing by itself, and a deletion confirmed by a
			// password or an emailed link does not ask for one either.
			use: [sensitiveSessionMiddleware],
			metadata: {
				openapi: {
					description:
						"Accept that deleting the account leaves these organizations without an owner",
				},
			},
		},
		async (ctx) => {
			const userId = ctx.context.session.user.id;
			const named = new Set(ctx.body.organizationIds);
			const organizations = (
				await soleOwnedOrganizations(ctx, userId, creatorRoleOf(options))
			).filter((organization) => named.has(organization.id));

			const identifier = acknowledgementOf(userId);
			await ctx.context.internalAdapter.deleteVerificationByIdentifier(
				identifier,
			);
			// It has to outlive the emailed link it may be used with.
			const lifetime =
				ctx.context.options.user?.deleteUser?.deleteTokenExpiresIn ||
				60 * 60 * 24;
			await ctx.context.internalAdapter.createVerificationValue({
				identifier,
				value: JSON.stringify(organizations.map(({ id }) => id)),
				expiresAt: new Date(Date.now() + lifetime * 1000),
			});
			return ctx.json({ organizations });
		},
	);

async function acknowledgedIds(
	ctx: GenericEndpointContext,
	userId: string,
): Promise<Set<string>> {
	const stored = await ctx.context.internalAdapter.findVerificationValue(
		acknowledgementOf(userId),
	);
	if (!stored || stored.expiresAt <= new Date()) return new Set();
	const ids: unknown = JSON.parse(stored.value);
	return new Set(
		Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [],
	);
}

/**
 * Holds an account deletion until every organization it would leave without
 * an owner has been acknowledged. It runs before both ways of deleting: the
 * request, where it comes before the confirmation mail is sent, and the
 * emailed link, where it answers an error of its own. The link's route has
 * not checked `callbackURL` yet at this point, so nothing is redirected to.
 *
 * It does not run for an administrator's removal or for
 * `internalAdapter.deleteUser`: those are deliberate acts of the application.
 */
export const soleOwnerDeletionHook = (options: OrganizationOptions) => ({
	matcher: (ctx: { path?: string }) =>
		ctx.path === "/delete-user" || ctx.path === "/delete-user/callback",
	handler: createAuthMiddleware(async (ctx) => {
		const session = await getSessionFromCtx(ctx, { disableCookieCache: true });
		// Nobody signed in: the route answers that itself.
		if (!session) return;
		const owned = await soleOwnedOrganizations(
			ctx,
			session.user.id,
			creatorRoleOf(options),
		);
		if (owned.length === 0) return;
		const acknowledged = await acknowledgedIds(ctx, session.user.id);
		const organizations = owned.filter(({ id }) => !acknowledged.has(id));
		if (organizations.length === 0) return;
		throw new APIError("CONFLICT", {
			...ORGANIZATION_ERROR_CODES.YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION,
			organizations,
		});
	}),
});

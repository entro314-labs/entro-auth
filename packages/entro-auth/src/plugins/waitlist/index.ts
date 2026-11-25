import { base64Url } from "@better-auth/utils/base64";
import { createHash } from "@better-auth/utils/hash";
import type {
	EntroAuthPlugin,
	GenericEndpointContext,
} from "@entro314labs/entro-auth-core";
import {
	createAuthEndpoint,
	createAuthMiddleware,
} from "@entro314labs/entro-auth-core/api";
import { getCurrentAdapter } from "@entro314labs/entro-auth-core/context";
import {
	APIError,
	BASE_ERROR_CODES,
} from "@entro314labs/entro-auth-core/error";
import * as z from "zod";
import { expireCookie } from "../../cookies";
import { generateRandomString } from "../../crypto/random";
import { mergeSchema } from "../../db/schema";
import type { InferOptionSchema } from "../../types/plugins";
import { PACKAGE_VERSION } from "../../version";
import { WAITLIST_ERROR_CODES } from "./error-codes";
import type { WaitlistEntry } from "./schema";
import { schema } from "./schema";

export * from "./client";
export * from "./error-codes";
export type { WaitlistEntry, WaitlistStatus } from "./schema";

declare module "@entro314labs/entro-auth-core" {
	interface EntroAuthPluginRegistry<AuthOptions, Options> {
		waitlist: {
			creator: typeof waitlist;
		};
	}
}

export interface WaitlistOptions {
	/**
	 * Sends an invitation to the address. `token` is what the person brings
	 * back to `/waitlist/accept-invitation`: put it in a link to the page of
	 * your application that calls it.
	 */
	sendInvitation: (
		data: { email: string; token: string; expiresAt: Date },
		ctx?: GenericEndpointContext | undefined,
	) => Promise<void>;
	/**
	 * How long an invitation stays good, in seconds.
	 *
	 * @default 604800 (7 days)
	 */
	invitationExpiresIn?: number | undefined;
	/**
	 * Custom schema for the plugin
	 */
	schema?: InferOptionSchema<typeof schema> | undefined;
}

const INVITATION_COOKIE_NAME = "invitation";
const MODEL = "waitlist";

/** Only the hash is stored: a copy of the table gives no invitation away. */
async function hashToken(token: string) {
	const hash = await createHash("SHA-256").digest(
		new TextEncoder().encode(token),
	);
	return base64Url.encode(new Uint8Array(hash), { padding: false });
}

const emailBodySchema = z.object({
	email: z.email().meta({ description: "The email address" }),
});

/**
 * Closes sign-up to people who were not invited, and keeps the list of those
 * who asked to be.
 *
 * An address joins the list (`/waitlist/join`), your own code invites it
 * (`auth.api.inviteToWaitlist`, which also invites an address that never
 * asked), and the person opens the invitation (`/waitlist/accept-invitation`)
 * and signs up in any way that gives the invited address. Nobody else can
 * create an account: the rule is held where a user row is made, so it covers
 * every way in, whichever plugin provides it.
 */
export const waitlist = (options: WaitlistOptions) => {
	const invitationExpiresIn = options.invitationExpiresIn ?? 60 * 60 * 24 * 7;

	const findEntry = (ctx: GenericEndpointContext, email: string) =>
		ctx.context.adapter.findOne<WaitlistEntry>({
			model: MODEL,
			where: [{ field: "email", value: email }],
		});

	/**
	 * The invitation this browser opened, while it can still be used. The
	 * signed cookie carries the hash of the invitation's token, so it stands
	 * for that invitation and no other: one that was replaced, used or taken
	 * off the list has another token, or none, and is not found.
	 */
	async function openedInvitation(ctx: GenericEndpointContext) {
		const cookie = ctx.context.createAuthCookie(INVITATION_COOKIE_NAME);
		const token = await ctx.getSignedCookie(cookie.name, ctx.context.secret);
		if (!token) return null;
		// Asked from inside a sign-up too, whose transaction holds the
		// connection: the adapter of that transaction answers.
		const adapter = await getCurrentAdapter(ctx.context.adapter);
		const entry = await adapter.findOne<WaitlistEntry>({
			model: MODEL,
			where: [{ field: "token", value: token }],
		});
		if (
			!entry ||
			entry.status !== "invited" ||
			!entry.expiresAt ||
			new Date(entry.expiresAt) <= new Date()
		) {
			return null;
		}
		return entry;
	}

	/** Refuses unless the opened invitation is for this address. */
	async function invitationFor(ctx: GenericEndpointContext, email: unknown) {
		const invitation = await openedInvitation(ctx);
		if (
			!invitation ||
			typeof email !== "string" ||
			invitation.email !== email.toLowerCase()
		) {
			throw APIError.from(
				"FORBIDDEN",
				WAITLIST_ERROR_CODES.INVITATION_REQUIRED,
			);
		}
		return invitation;
	}

	return {
		id: "waitlist",
		version: PACKAGE_VERSION,
		init() {
			return {
				options: {
					databaseHooks: {
						user: {
							create: {
								/**
								 * No account is made without an invitation for its
								 * address. Held here, where every way in ends up, so a
								 * plugin that signs people up needs no rule of its own.
								 *
								 * Left alone: a user made outside a request (your own
								 * code calling the adapter), and one an administrator
								 * makes through the admin plugin.
								 */
								async before(user, context) {
									if (!context || context.path === "/admin/create-user") {
										return;
									}
									await invitationFor(context, user.email);
									// The invitation went to this address and came back,
									// which is what verifying an address asks for.
									return { data: { ...user, emailVerified: true } };
								},
								async after(user, context) {
									if (!context || context.path === "/admin/create-user") {
										return;
									}
									const invitation = await openedInvitation(context);
									if (!invitation || invitation.email !== user.email) return;
									const adapter = await getCurrentAdapter(
										context.context.adapter,
									);
									await adapter.update({
										model: MODEL,
										where: [{ field: "id", value: invitation.id }],
										update: {
											status: "accepted",
											token: null,
											updatedAt: new Date(),
										},
									});
									expireCookie(
										context,
										context.context.createAuthCookie(INVITATION_COOKIE_NAME),
									);
								},
							},
						},
					},
				},
			};
		},
		endpoints: {
			/**
			 * ### Endpoint
			 *
			 * POST `/waitlist/join`
			 *
			 * Adds an address to the list. It answers the same whether the
			 * address is new, already listed, invited, or has an account, so it
			 * tells nobody which addresses are known.
			 *
			 * ### API Methods
			 *
			 * **server:**
			 * `auth.api.joinWaitlist`
			 *
			 * **client:**
			 * `authClient.waitlist.join`
			 */
			joinWaitlist: createAuthEndpoint(
				"/waitlist/join",
				{
					method: "POST",
					body: emailBodySchema,
					metadata: {
						openapi: {
							operationId: "joinWaitlist",
							description: "Ask to be invited",
							responses: {
								200: {
									description: "Success",
									content: {
										"application/json": {
											schema: {
												type: "object",
												properties: { status: { type: "boolean" } },
												required: ["status"],
											},
										},
									},
								},
							},
						},
					},
				},
				async (ctx) => {
					const email = ctx.body.email.toLowerCase();
					const known =
						(await findEntry(ctx, email)) ??
						(await ctx.context.internalAdapter.findUserByEmail(email));
					if (!known) {
						const now = new Date();
						await ctx.context.adapter
							.create<Omit<WaitlistEntry, "id">>({
								model: MODEL,
								data: {
									email,
									status: "waiting",
									createdAt: now,
									updatedAt: now,
								},
							})
							.catch(async (error: unknown) => {
								// Two requests for one address: the entry the other
								// made is the one this asked for.
								if (!(await findEntry(ctx, email))) throw error;
							});
					}
					return ctx.json({ status: true });
				},
			),
			/**
			 * ### Endpoint
			 *
			 * POST `/waitlist/accept-invitation`
			 *
			 * Opens an invitation in this browser: for as long as it is good, a
			 * sign-up for the invited address is let through here. It is used up
			 * when the account is made.
			 *
			 * ### API Methods
			 *
			 * **server:**
			 * `auth.api.acceptInvitation`
			 *
			 * **client:**
			 * `authClient.waitlist.acceptInvitation`
			 */
			acceptInvitation: createAuthEndpoint(
				"/waitlist/accept-invitation",
				{
					method: "POST",
					body: z.object({
						token: z.string().meta({
							description: "The token the invitation was sent with",
						}),
					}),
					metadata: {
						openapi: {
							operationId: "acceptWaitlistInvitation",
							description: "Open an invitation, to sign up with its address",
							responses: {
								200: {
									description: "Success",
									content: {
										"application/json": {
											schema: {
												type: "object",
												properties: {
													email: {
														type: "string",
														description: "The invited address",
													},
												},
												required: ["email"],
											},
										},
									},
								},
							},
						},
					},
				},
				async (ctx) => {
					const hashed = await hashToken(ctx.body.token);
					const entry = await ctx.context.adapter.findOne<WaitlistEntry>({
						model: MODEL,
						where: [{ field: "token", value: hashed }],
					});
					const expiresAt = entry?.expiresAt ? new Date(entry.expiresAt) : null;
					if (
						!entry ||
						entry.status !== "invited" ||
						!expiresAt ||
						expiresAt <= new Date()
					) {
						throw APIError.from(
							"BAD_REQUEST",
							WAITLIST_ERROR_CODES.INVALID_INVITATION,
						);
					}
					const cookie = ctx.context.createAuthCookie(INVITATION_COOKIE_NAME, {
						maxAge: Math.floor((expiresAt.getTime() - Date.now()) / 1000),
					});
					await ctx.setSignedCookie(
						cookie.name,
						hashed,
						ctx.context.secret,
						cookie.attributes,
					);
					return ctx.json({ email: entry.email });
				},
			),
			/**
			 * Invites an address: one on the list, or one that never asked. It
			 * gets a new token, sent through `sendInvitation`; an earlier
			 * invitation of the address stops working.
			 *
			 * **server:**
			 * `auth.api.inviteToWaitlist`
			 */
			inviteToWaitlist: createAuthEndpoint.serverOnly(
				{
					method: "POST",
					body: emailBodySchema,
				},
				async (ctx) => {
					const email = ctx.body.email.toLowerCase();
					if (await ctx.context.internalAdapter.findUserByEmail(email)) {
						throw APIError.from(
							"BAD_REQUEST",
							BASE_ERROR_CODES.USER_ALREADY_EXISTS,
						);
					}
					const token = generateRandomString(32);
					const now = new Date();
					const expiresAt = new Date(
						now.getTime() + invitationExpiresIn * 1000,
					);
					const invitation = {
						status: "invited" as const,
						token: await hashToken(token),
						expiresAt,
						updatedAt: now,
					};
					const entry = await findEntry(ctx, email);
					if (entry) {
						await ctx.context.adapter.update({
							model: MODEL,
							where: [{ field: "id", value: entry.id }],
							update: invitation,
						});
					} else {
						await ctx.context.adapter.create<Omit<WaitlistEntry, "id">>({
							model: MODEL,
							data: { email, createdAt: now, ...invitation },
						});
					}
					await options.sendInvitation({ email, token, expiresAt }, ctx);
					return ctx.json({ email, status: "invited" as const, expiresAt });
				},
			),
			/**
			 * Takes an address off the list. An invitation it holds stops
			 * working.
			 *
			 * **server:**
			 * `auth.api.removeFromWaitlist`
			 */
			removeFromWaitlist: createAuthEndpoint.serverOnly(
				{
					method: "POST",
					body: emailBodySchema,
				},
				async (ctx) => {
					await ctx.context.adapter.delete({
						model: MODEL,
						where: [{ field: "email", value: ctx.body.email.toLowerCase() }],
					});
					return ctx.json({ status: true });
				},
			),
			/**
			 * The entries of the list, oldest first, without their tokens.
			 *
			 * **server:**
			 * `auth.api.listWaitlist`
			 */
			listWaitlist: createAuthEndpoint.serverOnly(
				{
					method: "GET",
					query: z
						.object({
							status: z.enum(["waiting", "invited", "accepted"]).optional(),
							limit: z.coerce.number().int().positive().optional(),
							offset: z.coerce.number().int().nonnegative().optional(),
						})
						.optional(),
				},
				async (ctx) => {
					const entries = await ctx.context.adapter.findMany<WaitlistEntry>({
						model: MODEL,
						where: ctx.query?.status
							? [{ field: "status", value: ctx.query.status }]
							: [],
						sortBy: { field: "createdAt", direction: "asc" },
						limit: ctx.query?.limit ?? 100,
						offset: ctx.query?.offset,
					});
					return ctx.json({
						entries: entries.map(({ token: _token, ...entry }) => entry),
					});
				},
			),
		},
		hooks: {
			before: [
				{
					/**
					 * Sign-up by email is refused here, before it looks the address
					 * up: left to the rule on user rows, an address that has an
					 * account would be answered differently from one that has not,
					 * and the refusal would say which addresses are registered.
					 */
					matcher: (context) => context.path === "/sign-up/email",
					handler: createAuthMiddleware(async (ctx) => {
						await invitationFor(ctx, ctx.body?.email);
					}),
				},
			],
		},
		schema: mergeSchema(schema, options.schema),
		rateLimit: [
			{
				pathMatcher: (path) =>
					path === "/waitlist/join" || path === "/waitlist/accept-invitation",
				window: 60,
				max: 5,
			},
		],
		options,
		$ERROR_CODES: WAITLIST_ERROR_CODES,
	} satisfies EntroAuthPlugin;
};

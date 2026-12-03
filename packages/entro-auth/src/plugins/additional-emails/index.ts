import type {
	AuthContext,
	EntroAuthPlugin,
	GenericEndpointContext,
} from "@entro314labs/entro-auth-core";
import { createAuthEndpoint } from "@entro314labs/entro-auth-core/api";
import { isUniqueViolation } from "@entro314labs/entro-auth-core/db/internal";
import { APIError } from "@entro314labs/entro-auth-core/error";
import { createHash } from "@entro314labs/entro-auth-core/utils/hash";
import * as z from "zod";
import { freshSessionMiddleware, sensitiveSessionMiddleware } from "../../api";
import { constantTimeEqual } from "../../crypto/buffer";
import { generateRandomString } from "../../crypto/random";
import { mergeSchema } from "../../db/schema";
import type { User } from "../../types";
import { PACKAGE_VERSION } from "../../version";
import { EMAIL_OTP_ERROR_CODES } from "../email-otp/error-codes";
import type { UserEmail } from "./schema";
import { schema } from "./schema";

export type { UserEmail } from "./schema";

declare module "@entro314labs/entro-auth-core" {
	interface EntroAuthPluginRegistry<AuthOptions, Options> {
		"additional-emails": {
			creator: typeof additionalEmails;
		};
	}
}

export interface AdditionalEmailsOptions {
	/**
	 * Mails the code to the address being added. The address belongs to the
	 * account only once the code has come back.
	 */
	sendVerificationCode: (
		data: { email: string; code: string; user: User },
		request?: Request,
	) => Promise<void>;
	/**
	 * How long a code is good for, in seconds.
	 * @default 600
	 */
	expiresIn?: number | undefined;
	/**
	 * How many wrong codes are taken before the code is spent.
	 * @default 3
	 */
	allowedAttempts?: number | undefined;
	schema?: Parameters<typeof mergeSchema<typeof schema>>[1];
}

const MODEL = "userEmail";
const emailBody = z.object({ email: z.email() });

/**
 * Lets an account hold more addresses than the one it signs in with, each
 * proven by a code sent to it.
 *
 * They are for the application to decide things by: "does this person own an
 * address at that domain". They are never a way into the account. Sign-in,
 * password reset, provider linking and `findUserByEmail` look at the user's
 * own `email` and nowhere else.
 *
 * An address is one account's at most. One that is somebody's proven sign-in
 * address, or somebody's extra, cannot be added, and asking for it answers
 * the same as for a free one. Nothing is refused the other way round: when an
 * account's sign-in address becomes verified, that address is taken off any
 * other account that held it as an extra, because the newest proof of a
 * mailbox is the one that counts.
 */
export const additionalEmails = (options: AdditionalEmailsOptions) => {
	const expiresIn = options.expiresIn ?? 600;
	const allowedAttempts = options.allowedAttempts ?? 3;
	const pending = (userId: string, email: string) =>
		`additional-email:${userId}:${email}`;
	const hash = (code: string) => createHash("SHA-256", "hex").digest(code);
	const invalid = () =>
		APIError.from("BAD_REQUEST", EMAIL_OTP_ERROR_CODES.INVALID_OTP);

	/** Whether nobody holds the address: as a proven sign-in address, or as an extra. */
	async function isFree(ctx: GenericEndpointContext, email: string) {
		const primary = await ctx.context.internalAdapter.findUserByEmail(email);
		if (
			primary &&
			(primary.user.emailVerified ||
				primary.user.id === ctx.context.session?.user.id)
		) {
			return false;
		}
		const extra = await ctx.context.adapter.findOne<UserEmail>({
			model: MODEL,
			where: [{ field: "email", value: email }],
		});
		return !extra;
	}

	/** Takes an address that was just proven as a sign-in address off every account's extras. */
	async function yieldTo(ctx: AuthContext, user: User) {
		if (!user.emailVerified || !user.email) return;
		await ctx.adapter.deleteMany({
			model: MODEL,
			where: [{ field: "email", value: user.email.toLowerCase() }],
		});
	}

	return {
		id: "additional-emails",
		version: PACKAGE_VERSION,
		init(ctx) {
			// After the write, when it is known to have happened. A failure
			// here must not fail a sign-up or a verification that succeeded.
			const after = (what: string, work: () => Promise<unknown>) =>
				work().catch((error: unknown) => {
					ctx.logger.error(`additionalEmails: ${what}`, error);
				});
			return {
				options: {
					databaseHooks: {
						user: {
							create: {
								after: async (user) => {
									await after(
										"an address proven as a sign-in address could not be taken off other accounts",
										() => yieldTo(ctx, user),
									);
								},
							},
							update: {
								after: async (user) => {
									await after(
										"an address proven as a sign-in address could not be taken off other accounts",
										() => yieldTo(ctx, user),
									);
								},
							},
							delete: {
								// The column cascades where the database has foreign
								// keys; this is for the ones that have none.
								after: async (user) => {
									await after(
										"a deleted account's additional addresses could not be removed",
										() =>
											ctx.adapter.deleteMany({
												model: MODEL,
												where: [{ field: "userId", value: user.id }],
											}),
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
			 * Sends a code to an address the signed-in person wants to add.
			 * The answer is the same whether or not one was sent, so it says
			 * nothing about who holds an address.
			 */
			requestAdditionalEmail: createAuthEndpoint(
				"/additional-email/request",
				{
					method: "POST",
					body: emailBody,
					use: [freshSessionMiddleware],
				},
				async (ctx) => {
					const email = ctx.body.email.toLowerCase();
					const { user } = ctx.context.session;
					if (await isFree(ctx, email)) {
						const code = generateRandomString(6, "0-9");
						const identifier = pending(user.id, email);
						await ctx.context.internalAdapter.deleteVerificationByIdentifier(
							identifier,
						);
						await ctx.context.internalAdapter.createVerificationValue({
							identifier,
							value: JSON.stringify({ hash: await hash(code), attempts: 0 }),
							expiresAt: new Date(Date.now() + expiresIn * 1000),
						});
						await ctx.context.runInBackgroundOrAwait(
							options.sendVerificationCode({ email, code, user }, ctx.request),
						);
					}
					return ctx.json({ status: true });
				},
			),
			/**
			 * Stores the address, given the code that was sent to it.
			 */
			verifyAdditionalEmail: createAuthEndpoint(
				"/additional-email/verify",
				{
					method: "POST",
					body: z.object({ email: z.email(), code: z.string() }),
					use: [freshSessionMiddleware],
				},
				async (ctx) => {
					const email = ctx.body.email.toLowerCase();
					const userId = ctx.context.session.user.id;
					const identifier = pending(userId, email);
					const stored =
						await ctx.context.internalAdapter.findVerificationValue(identifier);
					if (!stored || stored.expiresAt <= new Date()) throw invalid();
					const { hash: expected, attempts } = JSON.parse(stored.value) as {
						hash: string;
						attempts: number;
					};
					if (attempts >= allowedAttempts) {
						throw APIError.from(
							"FORBIDDEN",
							EMAIL_OTP_ERROR_CODES.TOO_MANY_ATTEMPTS,
						);
					}
					if (!constantTimeEqual(await hash(ctx.body.code), expected)) {
						await ctx.context.internalAdapter.updateVerificationByIdentifier(
							identifier,
							{
								value: JSON.stringify({
									hash: expected,
									attempts: attempts + 1,
								}),
							},
						);
						throw invalid();
					}
					await ctx.context.internalAdapter.deleteVerificationByIdentifier(
						identifier,
					);
					// Somebody may have proven it while this code was in the mail.
					if (!(await isFree(ctx, email))) throw invalid();
					try {
						await ctx.context.adapter.create<Omit<UserEmail, "id">, UserEmail>({
							model: MODEL,
							data: { userId, email, createdAt: new Date() },
						});
					} catch (error) {
						// Lost to another request at this very moment.
						if (isUniqueViolation(error)) throw invalid();
						throw error;
					}
					return ctx.json({ status: true });
				},
			),
			listAdditionalEmails: createAuthEndpoint(
				"/additional-email/list",
				{
					method: "GET",
					use: [sensitiveSessionMiddleware],
				},
				async (ctx) => {
					const rows = await ctx.context.adapter.findMany<UserEmail>({
						model: MODEL,
						where: [{ field: "userId", value: ctx.context.session.user.id }],
						sortBy: { field: "createdAt", direction: "asc" },
						limit: 1000,
					});
					return ctx.json(
						rows.map(({ email, createdAt }) => ({ email, createdAt })),
					);
				},
			),
			removeAdditionalEmail: createAuthEndpoint(
				"/additional-email/remove",
				{
					method: "POST",
					body: emailBody,
					use: [sensitiveSessionMiddleware],
				},
				async (ctx) => {
					await ctx.context.adapter.deleteMany({
						model: MODEL,
						where: [
							{ field: "userId", value: ctx.context.session.user.id },
							{ field: "email", value: ctx.body.email.toLowerCase() },
						],
					});
					return ctx.json({ status: true });
				},
			),
			/**
			 * Every address an account has proven: its sign-in address, when
			 * that is verified, and its extras. Server code only.
			 */
			listVerifiedEmails: createAuthEndpoint.serverOnly(
				{
					method: "POST",
					body: z.object({ userId: z.string() }),
				},
				async (ctx) => {
					const user = await ctx.context.internalAdapter.findUserById(
						ctx.body.userId,
					);
					if (!user) return ctx.json([] as string[]);
					const rows = await ctx.context.adapter.findMany<UserEmail>({
						model: MODEL,
						where: [{ field: "userId", value: user.id }],
						sortBy: { field: "createdAt", direction: "asc" },
						limit: 1000,
					});
					return ctx.json([
						...(user.emailVerified ? [user.email] : []),
						...rows.map((row) => row.email),
					]);
				},
			),
		},
		rateLimit: [
			{
				pathMatcher: (path) =>
					path === "/additional-email/request" ||
					path === "/additional-email/verify",
				window: 60,
				max: 5,
			},
		],
		schema: mergeSchema(schema, options.schema),
		options,
	} satisfies EntroAuthPlugin;
};

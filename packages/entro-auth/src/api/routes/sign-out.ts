import type { GenericEndpointContext } from "@entro-auth/core";
import { createAuthEndpoint } from "@entro-auth/core/api";
import { APIError, BASE_ERROR_CODES } from "@entro-auth/core/error";
import * as z from "zod";
import { hasServerAccountStore } from "../../context/store-capabilities";
import {
	deleteSessionCookie,
	getSignedCookie,
	decodeCookieCache,
	getChunkedCookie,
	readAccountCookieOf,
} from "../../cookies";
import { decryptOAuthToken } from "../../oauth2/utils";
import { isSessionAccepted } from "./session";

const signOutBodySchema = z
	.object({
		callbackURL: z
			.string()
			.meta({
				description: "The URL to redirect to after provider logout",
			})
			.optional(),
		disableRedirect: z
			.boolean()
			.meta({
				description: "Return the provider logout URL without redirecting",
			})
			.optional(),
		state: z
			.string()
			.meta({
				description: "State to pass to the provider logout endpoint",
			})
			.optional(),
	})
	.optional();

const signOutResponse = (
	providerLogout?: { url: string; redirect: boolean } | undefined,
) => ({
	success: true,
	url: providerLogout?.url,
	redirect: providerLogout?.redirect,
});

/** Whose session it is by the cookie cache, where no store has it. */
async function getCachedUserId(
	ctx: GenericEndpointContext,
	sessionToken: string,
) {
	const value = getChunkedCookie(ctx, ctx.context.authCookies.sessionData.name);
	const cache = value ? await decodeCookieCache(ctx, value) : null;
	return cache?.session.session.token === sessionToken
		? cache.session.user.id
		: undefined;
}

export const signOut = createAuthEndpoint(
	"/sign-out",
	{
		method: "POST",
		body: signOutBodySchema,
		operationId: "signOut",
		requireHeaders: true,
		metadata: {
			openapi: {
				operationId: "signOut",
				description: "Sign out the current user",
				responses: {
					"200": {
						description: "Success",
						content: {
							"application/json": {
								schema: {
									type: "object",
									properties: {
										success: {
											type: "boolean",
										},
										url: {
											type: "string",
											description:
												"Provider logout URL when RP-initiated logout is available",
										},
										redirect: {
											type: "boolean",
											description:
												"Whether the client should redirect to the provider logout URL",
										},
									},
								},
							},
						},
					},
				},
			},
		},
	},
	async (ctx) => {
		const sessionCookieToken = await getSignedCookie(
			ctx,
			ctx.context.authCookies.sessionToken.name,
		);
		let currentSession: Awaited<
			ReturnType<typeof ctx.context.internalAdapter.findSession>
		> | null = null;
		// Set when the session, or whether plugins accept it, is not known.
		let failure: { cause: unknown } | undefined;
		if (sessionCookieToken) {
			try {
				currentSession =
					await ctx.context.internalAdapter.findSession(sessionCookieToken);
			} catch (e) {
				failure = { cause: e };
				ctx.context.logger.error("Failed to read session from database", e);
			}
		}
		// A session that a plugin rejects, such as one presented without its
		// device-bound cookie, or one that plugins could not check because its
		// lookup failed, only signs this browser out: its cookies are cleared
		// but the session itself is kept.
		const hasValidators = !!ctx.context.options.plugins?.some(
			(plugin) => plugin.validateSession,
		);
		const accepted =
			!currentSession ||
			(await isSessionAccepted(ctx, currentSession).catch((e) => {
				failure = { cause: e };
				ctx.context.logger.error("Failed to validate session", e);
				return false;
			}));
		const keepSession = (!!failure && hasValidators) || !accepted;
		// Read here, and not through `getSession`: whether a bearer token stands
		// for this session, and the browser's cookies for another one.
		const { bearer: sent } = ctx.context.sessionCookieRecord ?? {};
		const bearer = sent?.sessionToken === sessionCookieToken ? sent : undefined;
		// A browser is signed out by clearing its cookies. For a bearer token
		// there is only the session, so what cannot be done is not called done.
		const failForBearer = (options: { cause: unknown }) => {
			if (!bearer) return;
			throw APIError.from(
				"INTERNAL_SERVER_ERROR",
				BASE_ERROR_CODES.FAILED_TO_GET_SESSION,
				options,
			);
		};
		if (failure) failForBearer(failure);
		// One that ended since the bearer plugin found it is signed out already,
		// and the request is still that session's.
		if (bearer && currentSession && !keepSession) {
			bearer.sessionId = currentSession.session.id;
			bearer.userId = currentSession.user.id;
		}
		if (keepSession) {
			currentSession = null;
		} else if (sessionCookieToken) {
			try {
				await ctx.context.internalAdapter.deleteSession(sessionCookieToken);
			} catch (e) {
				ctx.context.logger.error("Failed to delete session from database", e);
				failForBearer({ cause: e });
			}
		}
		deleteSessionCookie(ctx);
		const providerLogoutResult = await (async () => {
			try {
				const accounts = currentSession
					? await ctx.context.internalAdapter.findAccounts(
							currentSession.user.id,
						)
					: [];
				const providersById = new Map(
					ctx.context.socialProviders.map((provider) => [
						provider.id,
						provider,
					]),
				);
				const logoutAccounts = accounts
					.filter((account) =>
						Boolean(providersById.get(account.providerId)?.createEndSessionURL),
					)
					.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
				// Without a database, only the account cookie survives a restart.
				if (
					logoutAccounts.length === 0 &&
					sessionCookieToken &&
					ctx.context.options.account?.storeAccountCookie &&
					!hasServerAccountStore(ctx.context.options)
				) {
					const userId =
						currentSession?.user.id ??
						(await getCachedUserId(ctx, sessionCookieToken));
					const accountCookie =
						userId && (await readAccountCookieOf(ctx, userId))?.account;
					if (
						accountCookie &&
						providersById.get(accountCookie.providerId)?.createEndSessionURL
					) {
						logoutAccounts.push(accountCookie);
					}
				}
				if (logoutAccounts.length === 0) {
					return null;
				}
				const seenProviderIds = new Set<string>();
				const postLogoutRedirectURI = ctx.body?.callbackURL
					? new URL(ctx.body.callbackURL, ctx.context.baseURL).toString()
					: undefined;
				for (const account of logoutAccounts) {
					if (seenProviderIds.has(account.providerId)) continue;
					seenProviderIds.add(account.providerId);
					const provider = providersById.get(account.providerId);
					try {
						const url = await provider?.createEndSessionURL?.({
							idToken: await decryptOAuthToken(account.idToken, ctx.context),
							postLogoutRedirectURI,
							state: ctx.body?.state,
						});
						if (url) {
							return url.toString();
						}
					} catch (e) {
						ctx.context.logger.error(
							`Failed to create logout URL for provider "${account.providerId}"`,
							e,
						);
					}
				}
				return null;
			} catch (e) {
				ctx.context.logger.error("Failed to create provider logout URL", e);
				return null;
			}
		})();
		if (providerLogoutResult) {
			const shouldRedirect = !ctx.body?.disableRedirect;
			if (shouldRedirect) {
				ctx.setHeader("Location", providerLogoutResult);
			}
			return ctx.json(
				signOutResponse({
					url: providerLogoutResult,
					redirect: shouldRedirect,
				}),
			);
		}
		return ctx.json(signOutResponse());
	},
);

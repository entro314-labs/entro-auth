import type { EntroAuthPlugin, GenericEndpointContext } from "@entro-auth/core";
import { isUniqueViolation } from "@entro-auth/core/db/internal";
import {
	fetchWithDeadline,
	pushAuthorizationRequest,
	validateAuthorizationCode,
} from "@entro-auth/core/oauth2";
import { isRecord } from "@entro-auth/core/utils/is-record";
import { appendQueryParams } from "@entro-auth/core/utils/url";
import {
	APIError,
	createAuthEndpoint,
	getSessionFromCtx,
	originCheck,
	sessionMiddleware,
} from "entro-auth/api";
import { generateRandomString } from "entro-auth/crypto";
import { mergeSchema } from "entro-auth/db";
import { reportAccountEvent } from "entro-auth/plugins";
import type { InferOptionSchema } from "entro-auth/types";
import { createRemoteJWKSet, jwtVerify } from "jose";
import * as z from "zod";
import { assertPinnedAlgorithms, idTokenAlgorithms } from "./algorithms";
import type { OpsisIDIdTokenAlgorithm } from "./algorithms";
import { idTokenClaimsSchema, SIGN_IN_PURPOSE } from "./claims";
import type { OpsisIDResult } from "./claims";
import { OPSISID_ERROR_CODES } from "./error-codes";
import { schema } from "./schema";
import type { OpsisIDStatus, OpsisIDVerification } from "./schema";
import { PACKAGE_VERSION } from "./version";
import { verifyWebhookSignature } from "./webhook";

export { OPSISID_ID_TOKEN_ALGORITHMS } from "./algorithms";
export { getOpsisIDAssurance } from "./assurance";
export type { OpsisIDAssurance } from "./assurance";
export type { OpsisIDIdTokenAlgorithm } from "./algorithms";
export type { OpsisIDClaims, OpsisIDResult } from "./claims";
export { OPSISID_ERROR_CODES } from "./error-codes";
export type { OpsisIDStatus, OpsisIDVerification } from "./schema";
export { opsisidSignIn } from "./sign-in";
export type { OpsisIDSignInOptions } from "./sign-in";
export { verifyWebhookSignature } from "./webhook";

declare module "@entro-auth/core" {
	interface EntroAuthPluginRegistry<AuthOptions, Options> {
		opsisid: {
			creator: typeof opsisid;
		};
	}
}

export interface OpsisIDOptions {
	/** OpsisID's issuer URL, such as `https://opsisid.com`. */
	issuer: string;
	/** Your OpsisID workspace ID, shown under Settings → Sign in with OpsisID. */
	clientId: string;
	/** Your OpsisID API key. */
	clientSecret: string;
	/**
	 * The webhook signing secret (`whsec_…`). With it, `/opsisid/webhook`
	 * records decisions that a reviewer makes after the person has left; set
	 * your OpsisID webhook URL to that endpoint. Without it, the endpoint
	 * refuses every delivery.
	 */
	webhookSecret?: string | undefined;
	/** Defaults to `{baseURL}/opsisid/callback`; register it in OpsisID. */
	redirectURI?: string | undefined;
	/**
	 * Names this app in the `state` of every verification it starts, as
	 * `<statePrefix>.<random>`. For apps that share one OpsisID workspace: a
	 * workspace registers few redirect URIs, so they share one (`redirectURI`),
	 * and the address behind it reads the prefix from the `state` it is given
	 * and sends the browser on, query unchanged, to that app's own
	 * `/opsisid/callback`. Up to 64 letters, digits, `-` and `_`.
	 */
	statePrefix?: string | undefined;
	/**
	 * Deadline in milliseconds for each request to OpsisID: discovery, the
	 * pushed authorization request, the token exchange and the session read.
	 * `0` sets none. The key set is fetched under jose's own 5 second deadline.
	 *
	 * @default 10000
	 */
	timeout?: number | undefined;
	/**
	 * The algorithms the ID token may be signed with. Defaults to those
	 * OpsisID's discovery document advertises that are in
	 * `OPSISID_ID_TOKEN_ALGORITHMS`, or `["ES256"]` when it advertises
	 * none of them.
	 */
	algorithms?: OpsisIDIdTokenAlgorithm[] | undefined;
	/** Custom schema for the plugin. */
	schema?: InferOptionSchema<typeof schema> | undefined;
}

/**
 * What is sent to OpsisID as known about the person. It arrives under this
 * app's credentials, so OpsisID takes `email_verified` and `phone_verified`
 * as the app's word, while the request that carries them is the person's
 * own. They stay `true` only for the address and the number this server has
 * verified for that person.
 */
function attestedSubject<
	Subject extends {
		email?: string | undefined;
		email_verified?: boolean | undefined;
		phone?: string | undefined;
		phone_verified?: boolean | undefined;
	},
>(subject: Subject, user: Record<string, unknown>): Subject {
	const same = (given: string | undefined, held: unknown) =>
		typeof held === "string" &&
		given !== undefined &&
		given.trim().toLowerCase() === held.trim().toLowerCase();
	return {
		...subject,
		...(subject.email_verified === undefined
			? {}
			: {
					email_verified:
						subject.email_verified &&
						user.emailVerified === true &&
						same(subject.email, user.email),
				}),
		...(subject.phone_verified === undefined
			? {}
			: {
					phone_verified:
						subject.phone_verified &&
						user.phoneNumberVerified === true &&
						same(subject.phone, user.phoneNumber),
				}),
	};
}

const MODEL = "opsisidVerification";
/** As for every server-side request to an identity provider in Entro Auth. */
const DEFAULT_TIMEOUT_MS = 10_000;
// A timer fires at once for a delay above a signed 32-bit integer.
const MAX_TIMEOUT_MS = 2_147_483_647;
/** How long a started verification can take before its return is refused. */
const STATE_TTL_MS = 24 * 60 * 60 * 1000;
/** A prefix the `.` after it separates from the random part of a state. */
const STATE_PREFIX = /^[A-Za-z0-9_-]{1,64}$/;

const discoverySchema = z.looseObject({
	issuer: z.string(),
	authorization_endpoint: z.string(),
	token_endpoint: z.string(),
	jwks_uri: z.string(),
	pushed_authorization_request_endpoint: z.string(),
});
type Discovery = z.infer<typeof discoverySchema>;

const pendingSchema = z.object({
	userId: z.string(),
	codeVerifier: z.string(),
	nonce: z.string(),
	callbackURL: z.string(),
	errorCallbackURL: z.string().optional(),
});

const webhookSchema = z.looseObject({
	type: z.string(),
	session_id: z.string(),
	external_ref: z.string(),
	outcome: z.string(),
	grade: z
		.looseObject({
			level: z.number().int().nullable(),
			level_name: z.string().optional(),
			valid_until: z.string().optional(),
		})
		.optional(),
});

const verifyBodySchema = z.object({
	purpose: z
		.enum([
			"identity_proofing",
			"employment_screening",
			"aml_cdd",
			"age_check",
			"rental_seeker",
			"rental_lister",
		])
		.meta({
			description: "Why the user is verified; it sets the checks OpsisID runs",
		}),
	country: z
		.string()
		.length(2)
		.meta({ description: "The user's country, ISO 3166-1 alpha-2" }),
	level: z.number().int().min(0).optional().meta({
		description: "The level to reach, for rental_seeker and rental_lister",
	}),
	subject: z
		.strictObject({
			given_name: z.string(),
			family_name: z.string(),
			email: z.string(),
			email_verified: z.boolean(),
			phone: z.string(),
			phone_verified: z.boolean(),
			listing_ref: z.string(),
			listing_address: z.string(),
		})
		.partial()
		.optional()
		.meta({
			description:
				"What you hold about the user and want confirmed, for graded purposes",
		}),
	callbackURL: z
		.string()
		.meta({ description: "Where the user lands when they return" }),
	errorCallbackURL: z.string().optional().meta({
		description:
			"Where the user lands when the verification could not start or finish",
	}),
});

function base64url(bytes: Uint8Array) {
	let binary = "";
	for (const b of bytes) binary += String.fromCharCode(b);
	return btoa(binary)
		.replaceAll("+", "-")
		.replaceAll("/", "_")
		.replace(/=+$/, "");
}

async function s256(verifier: string) {
	const digest = await globalThis.crypto.subtle.digest(
		"SHA-256",
		new TextEncoder().encode(verifier),
	);
	return base64url(new Uint8Array(digest));
}

const sessionSchema = z.looseObject({
	id: z.string(),
	external_ref: z.string(),
	purpose: z.string(),
	country: z.string(),
	status: z.enum(["open", "review", "decided", "closed"]),
	decision: z
		.looseObject({
			outcome: z.string(),
			grade: z
				.looseObject({
					level: z.number().int().nullable(),
					level_name: z.string().optional(),
					valid_until: z.string().optional(),
				})
				.nullish(),
		})
		.nullish(),
});

/** The row fields an OpsisID result sets. */
function fieldsOf(result: {
	status: OpsisIDStatus;
	outcome?: string | null | undefined;
	grade?: OpsisIDResult["grade"] | null;
}) {
	const grade = result.grade;
	return {
		status: result.status,
		outcome: result.outcome ?? null,
		level: grade?.level ?? null,
		levelName: grade?.level_name ?? null,
		validUntil: grade?.valid_until ? new Date(grade.valid_until) : null,
	};
}

type ResultFields = ReturnType<typeof fieldsOf>;

/** Tells the app's account events and audit log that a verification is decided. */
async function reportDecision(
	ctx: GenericEndpointContext,
	verification: Pick<OpsisIDVerification, "userId" | "sessionId" | "purpose">,
	{ status, outcome, level }: ResultFields,
) {
	if (status !== "decided" || !outcome) return;
	await reportAccountEvent(ctx, {
		type: "identity.verification_decided",
		data: {
			user: { id: verification.userId },
			metadata: {
				provider: "opsisid",
				verificationId: verification.sessionId,
				purpose: verification.purpose,
				outcome,
				...(level === null ? {} : { level }),
			},
		},
	});
}

/**
 * Stores a verification the app has no row for yet. The person's return and
 * the webhook can arrive together and both find none: `sessionId` is unique,
 * so one of them creates the row and the other updates it.
 */
async function createVerification(
	ctx: GenericEndpointContext,
	verification: Pick<
		OpsisIDVerification,
		"userId" | "sessionId" | "purpose" | "country"
	>,
	fields: ResultFields,
) {
	const now = new Date();
	try {
		await ctx.context.adapter.create({
			model: MODEL,
			data: { ...verification, ...fields, createdAt: now, updatedAt: now },
		});
	} catch (error) {
		if (!isUniqueViolation(error)) throw error;
		const existing = await ctx.context.adapter.findOne<OpsisIDVerification>({
			model: MODEL,
			where: [{ field: "sessionId", value: verification.sessionId }],
		});
		if (!existing) throw error;
		await updateVerification(ctx, existing, fields);
		return;
	}
	await reportDecision(ctx, verification, fields);
}

/**
 * Stores a result on the row as it was read. OpsisID delivers a decision more
 * than once, and the person's return can carry the same one, so the write
 * counts only while the row still holds the status and outcome it was read
 * with: one of them changes the row, and that one reports the decision.
 */
async function updateVerification(
	ctx: GenericEndpointContext,
	row: OpsisIDVerification,
	fields: ResultFields,
): Promise<void> {
	// OpsisID never takes a decided session back to review, so a result that
	// says so was issued before the decision.
	if (row.status === "decided" && fields.status !== "decided") return;
	const written = await ctx.context.adapter.incrementOne<OpsisIDVerification>({
		model: MODEL,
		where: [
			{ field: "id", value: row.id },
			{ field: "status", value: row.status },
			{ field: "outcome", value: row.outcome ?? null },
		],
		increment: {},
		set: { ...fields, updatedAt: new Date() },
	});
	if (!written) {
		// Another request wrote it in between: decide again from what it left.
		const current = await ctx.context.adapter.findOne<OpsisIDVerification>({
			model: MODEL,
			where: [{ field: "id", value: row.id }],
		});
		if (current) await updateVerification(ctx, current, fields);
		return;
	}
	if (row.status !== "decided" || row.outcome !== fields.outcome) {
		await reportDecision(ctx, row, fields);
	}
}

/**
 * Verify a signed-in user's identity with OpsisID, and keep the result.
 *
 * `/opsisid/verify` pushes an authorization request to OpsisID naming the
 * user as `external_ref`, so the user cannot verify as someone else, and
 * sends them to OpsisID. They come back to `/opsisid/callback`, where the ID
 * token's result is stored as an `opsisidVerification` row. A decision a
 * reviewer makes later reaches `/opsisid/webhook`. Results are listed by
 * `/opsisid/verifications`.
 *
 * For signing in with an eID, use `opsisidSignIn` with the Generic OAuth
 * plugin.
 */
export const opsisid = (options: OpsisIDOptions) => {
	const issuer = options.issuer.replace(/\/$/, "");
	const timeout = options.timeout ?? DEFAULT_TIMEOUT_MS;
	if (!Number.isInteger(timeout) || timeout < 0 || timeout > MAX_TIMEOUT_MS) {
		throw new TypeError(
			`opsisid: \`timeout\` must be 0 or a whole number of milliseconds up to ${MAX_TIMEOUT_MS}`,
		);
	}
	if (options.algorithms) assertPinnedAlgorithms(options.algorithms);
	const statePrefix = options.statePrefix;
	if (statePrefix !== undefined && !STATE_PREFIX.test(statePrefix)) {
		throw new TypeError(
			"opsisid: `statePrefix` must be 1 to 64 letters, digits, `-` or `_`",
		);
	}
	let discovery: Promise<Discovery> | null = null;
	let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

	/**
	 * Concurrent callers share one attempt; a failed or timed-out attempt is
	 * dropped, so the next caller starts a new one.
	 */
	const discover = (): Promise<Discovery> => {
		discovery ??= (async () => {
			// The deadline covers the headers and the body.
			const { data, error } = await fetchWithDeadline<unknown>(
				`${issuer}/.well-known/openid-configuration`,
				{ timeout },
			);
			if (error) {
				throw new Error(`OpsisID discovery answered ${error.status}`);
			}
			const parsed = discoverySchema.safeParse(data);
			if (!parsed.success || parsed.data.issuer !== issuer) {
				throw new Error(
					"OpsisID discovery document is invalid or names another issuer",
				);
			}
			jwks = createRemoteJWKSet(new URL(parsed.data.jwks_uri));
			return parsed.data;
		})().catch((e: unknown) => {
			// A failed lookup is tried again on the next request.
			discovery = null;
			throw e;
		});
		return discovery;
	};

	/**
	 * Stores a decided session the app has no row for, when it is about one
	 * of its users: read with the API key, since the webhook leaves out the
	 * country and, for most purposes, the purpose. A failed read answers 502,
	 * so OpsisID delivers the webhook again.
	 */
	const recordUnseenSession = async (
		ctx: GenericEndpointContext,
		sessionID: string,
		externalRef: string,
	) => {
		const user = await ctx.context.internalAdapter.findUserById(externalRef);
		if (!user) return;
		// The body is read under the same deadline and error handling as the headers.
		const parsed = await fetchWithDeadline<unknown>(
			`${issuer}/v1/sessions/${encodeURIComponent(sessionID)}`,
			{
				headers: { authorization: `Bearer ${options.clientSecret}` },
				timeout,
			},
		)
			.then(({ data, error }) => (error ? null : sessionSchema.safeParse(data)))
			.catch((e: unknown) => {
				ctx.context.logger.error("OpsisID session read failed", e);
				return null;
			});
		if (!parsed?.success) {
			throw APIError.from(
				"BAD_GATEWAY",
				OPSISID_ERROR_CODES.OPSISID_UNAVAILABLE,
			);
		}
		const s = parsed.data;
		if (s.external_ref !== user.id || s.purpose === SIGN_IN_PURPOSE) return;
		await createVerification(
			ctx,
			{
				userId: user.id,
				sessionId: s.id,
				purpose: s.purpose,
				country: s.country,
			},
			fieldsOf({ status: s.status, ...s.decision }),
		);
	};

	return {
		id: "opsisid",
		version: PACKAGE_VERSION,
		schema: mergeSchema(schema, options.schema),
		$ERROR_CODES: OPSISID_ERROR_CODES,
		endpoints: {
			verifyWithOpsisID: createAuthEndpoint(
				"/opsisid/verify",
				{
					method: "POST",
					body: verifyBodySchema,
					use: [
						sessionMiddleware,
						originCheck((ctx) =>
							isRecord(ctx.body)
								? [ctx.body.callbackURL, ctx.body.errorCallbackURL]
								: undefined,
						),
					],
					metadata: {
						openapi: {
							operationId: "verifyWithOpsisID",
							description: "Start verifying the signed-in user with OpsisID",
						},
					},
				},
				async (ctx) => {
					const user = ctx.context.session.user;
					let d: Discovery;
					try {
						d = await discover();
					} catch (e) {
						ctx.context.logger.error("OpsisID discovery failed", e);
						throw APIError.from(
							"BAD_GATEWAY",
							OPSISID_ERROR_CODES.OPSISID_UNAVAILABLE,
						);
					}
					const random = generateRandomString(32);
					const state = statePrefix ? `${statePrefix}.${random}` : random;
					const codeVerifier = generateRandomString(64);
					const nonce = generateRandomString(32);
					const redirectURI =
						options.redirectURI ?? `${ctx.context.baseURL}/opsisid/callback`;
					const request = new URL(d.authorization_endpoint);
					const params: Record<string, string> = {
						response_type: "code",
						client_id: options.clientId,
						redirect_uri: redirectURI,
						scope: "openid",
						state,
						nonce,
						code_challenge: await s256(codeVerifier),
						code_challenge_method: "S256",
						purpose: ctx.body.purpose,
						country: ctx.body.country.toUpperCase(),
						external_ref: user.id,
					};
					if (ctx.body.level !== undefined)
						params.level = String(ctx.body.level);
					if (ctx.body.subject) {
						params.subject = JSON.stringify(
							attestedSubject(ctx.body.subject, user),
						);
					}
					for (const [k, v] of Object.entries(params))
						request.searchParams.set(k, v);
					let url: URL;
					try {
						url = await pushAuthorizationRequest({
							authorizationURL: request,
							authorizationEndpoint: d.authorization_endpoint,
							pushedAuthorizationRequestEndpoint:
								d.pushed_authorization_request_endpoint,
							tokenEndpoint: d.token_endpoint,
							issuer,
							options: {
								clientId: options.clientId,
								clientSecret: options.clientSecret,
								timeout,
							},
							authentication: "basic",
						});
					} catch (e) {
						ctx.context.logger.error(
							"OpsisID refused the authorization request",
							e,
						);
						throw APIError.from(
							"BAD_GATEWAY",
							OPSISID_ERROR_CODES.OPSISID_UNAVAILABLE,
						);
					}
					await ctx.context.internalAdapter.createVerificationValue({
						identifier: `opsisid:${state}`,
						value: JSON.stringify({
							userId: user.id,
							codeVerifier,
							nonce,
							callbackURL: ctx.body.callbackURL,
							errorCallbackURL: ctx.body.errorCallbackURL,
						} satisfies z.infer<typeof pendingSchema>),
						expiresAt: new Date(Date.now() + STATE_TTL_MS),
					});
					return ctx.json({ url: url.toString(), redirect: true });
				},
			),
			opsisidCallback: createAuthEndpoint(
				"/opsisid/callback",
				{
					method: "GET",
					query: z.object({
						code: z.string().optional(),
						state: z.string().optional(),
						error: z.string().optional(),
						error_description: z.string().optional(),
						iss: z.string().optional(),
					}),
					metadata: { isAction: false },
				},
				async (ctx) => {
					const { code, state, error, error_description, iss } = ctx.query;
					const stored = state
						? await ctx.context.internalAdapter.consumeVerificationValue(
								`opsisid:${state}`,
							)
						: null;
					const pending = stored
						? pendingSchema.safeParse(JSON.parse(stored.value))
						: null;
					if (!pending?.success) {
						const errorURL =
							ctx.context.options.onAPIError?.errorURL ??
							`${ctx.context.baseURL}/error`;
						throw ctx.redirect(
							appendQueryParams(
								errorURL,
								new URLSearchParams({ error: "invalid_state" }),
							),
						);
					}
					const p = pending.data;
					const fail = (reason: string, description?: string): never => {
						const params = new URLSearchParams({ error: reason });
						if (description) params.set("error_description", description);
						throw ctx.redirect(
							appendQueryParams(p.errorCallbackURL ?? p.callbackURL, params),
						);
					};
					if (error || !code) {
						return fail(error ?? "invalid_request", error_description);
					}
					// RFC 9207: a response from another authorization server is refused.
					if (iss !== undefined && iss !== issuer) {
						return fail("invalid_issuer");
					}
					const session = await getSessionFromCtx(ctx);
					if (session && session.user.id !== p.userId) {
						return fail(
							"user_mismatch",
							"the verification was started by another user",
						);
					}
					let claims: z.infer<typeof idTokenClaimsSchema>;
					try {
						const d = await discover();
						const tokens = await validateAuthorizationCode({
							code,
							codeVerifier: p.codeVerifier,
							redirectURI:
								options.redirectURI ??
								`${ctx.context.baseURL}/opsisid/callback`,
							options: {
								clientId: options.clientId,
								clientSecret: options.clientSecret,
								timeout,
							},
							tokenEndpoint: d.token_endpoint,
							issuer,
							authentication: "basic",
						});
						if (!tokens.idToken || !jwks) throw new Error("no ID token");
						const { payload } = await jwtVerify(tokens.idToken, jwks, {
							issuer,
							audience: options.clientId,
							algorithms:
								options.algorithms ??
								idTokenAlgorithms(d.id_token_signing_alg_values_supported),
						});
						if (payload.nonce !== p.nonce) throw new Error("nonce mismatch");
						claims = idTokenClaimsSchema.parse(payload);
					} catch (e) {
						ctx.context.logger.error("OpsisID token exchange failed", e);
						return fail("invalid_token");
					}
					if (
						claims.sub !== p.userId ||
						claims.opsisid.purpose === SIGN_IN_PURPOSE
					) {
						return fail("invalid_token");
					}
					const result = claims.opsisid;
					const existing =
						await ctx.context.adapter.findOne<OpsisIDVerification>({
							model: MODEL,
							where: [{ field: "sessionId", value: result.session_id }],
						});
					if (existing) {
						await updateVerification(ctx, existing, fieldsOf(result));
					} else {
						await createVerification(
							ctx,
							{
								userId: p.userId,
								sessionId: result.session_id,
								purpose: result.purpose,
								country: result.country,
							},
							fieldsOf(result),
						);
					}
					throw ctx.redirect(p.callbackURL);
				},
			),
			opsisidWebhook: createAuthEndpoint(
				"/opsisid/webhook",
				{
					method: "POST",
					requireRequest: true,
					cloneRequest: true,
					metadata: { isAction: false },
				},
				async (ctx) => {
					if (!options.webhookSecret) {
						throw APIError.from(
							"NOT_FOUND",
							OPSISID_ERROR_CODES.WEBHOOK_NOT_CONFIGURED,
						);
					}
					const raw = await ctx.request.clone().text();
					const valid = await verifyWebhookSignature(
						options.webhookSecret,
						ctx.request.headers.get("opsisid-signature"),
						raw,
					);
					if (!valid) {
						throw APIError.from(
							"UNAUTHORIZED",
							OPSISID_ERROR_CODES.INVALID_WEBHOOK_SIGNATURE,
						);
					}
					let body: unknown;
					try {
						body = JSON.parse(raw);
					} catch {
						throw APIError.from(
							"BAD_REQUEST",
							OPSISID_ERROR_CODES.INVALID_WEBHOOK_SIGNATURE,
						);
					}
					const event = webhookSchema.safeParse(body);
					// Other events, and sessions this app did not start, are acknowledged and left.
					if (!event.success || event.data.type !== "session.decided") {
						return ctx.json({ received: true });
					}
					const e = event.data;
					const row = await ctx.context.adapter.findOne<OpsisIDVerification>({
						model: MODEL,
						where: [{ field: "sessionId", value: e.session_id }],
					});
					if (!row) {
						// The user left before coming back to /opsisid/callback, so the
						// row is made here, from the session as OpsisID holds it.
						await recordUnseenSession(ctx, e.session_id, e.external_ref);
						return ctx.json({ received: true });
					}
					if (row.userId === e.external_ref) {
						await updateVerification(
							ctx,
							row,
							fieldsOf({
								status: "decided",
								outcome: e.outcome,
								grade: e.grade,
							}),
						);
					}
					return ctx.json({ received: true });
				},
			),
			listOpsisIDVerifications: createAuthEndpoint(
				"/opsisid/verifications",
				{
					method: "GET",
					use: [sessionMiddleware],
					metadata: {
						openapi: {
							operationId: "listOpsisIDVerifications",
							description:
								"The signed-in user's OpsisID verifications, newest first",
						},
					},
				},
				async (ctx) => {
					const rows = await ctx.context.adapter.findMany<OpsisIDVerification>({
						model: MODEL,
						where: [{ field: "userId", value: ctx.context.session.user.id }],
						sortBy: { field: "createdAt", direction: "desc" },
					});
					return ctx.json(rows);
				},
			),
		},
		options,
	} satisfies EntroAuthPlugin;
};

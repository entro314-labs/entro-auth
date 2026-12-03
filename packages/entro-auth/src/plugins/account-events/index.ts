import type { EntroAuthPlugin } from "@entro314labs/entro-auth-core";
import { EntroAuthError } from "@entro314labs/entro-auth-core/error";
import { base64 } from "@entro314labs/entro-auth-core/utils/base64";
import { createHMAC } from "@entro314labs/entro-auth-core/utils/hmac";
import { generateId } from "@entro314labs/entro-auth-core/utils/id";
import { PACKAGE_VERSION } from "../../version";
import { outboxOf } from "../outbox";

declare module "@entro314labs/entro-auth-core" {
	interface EntroAuthPluginRegistry<AuthOptions, Options> {
		"account-events": {
			creator: typeof accountEvents;
		};
	}
}

/** What a receiver is told. `data.id` names the session or the user. */
export type AccountEvent =
	| { type: "session.ended"; data: { id: string; user_id: string } }
	| { type: "user.deleted"; data: { id: string } };

export interface AccountEventsOptions {
	/** Where each event is posted. */
	url: string;
	/**
	 * The signing secret the receiver also holds: `whsec_` followed by the
	 * base64 of the key, as Standard Webhooks writes it.
	 */
	secret: string;
	/**
	 * How long one delivery may take, in milliseconds.
	 * @default 5000
	 */
	timeout?: number | undefined;
}

const SECRET_PREFIX = "whsec_";
const OUTBOX_TOPIC = "account-events";

/**
 * One delivery, signed as Standard Webhooks: HMAC-SHA256 over
 * `id.timestamp.body`, sent as `v1,<base64>` beside the id and the time.
 */
export async function signAccountEvent(
	secret: string,
	event: AccountEvent,
	now: Date = new Date(),
	/**
	 * The `webhook-id`. A delivery that is tried again keeps its id, so the
	 * receiver can tell a repeat; the time and the signature are made anew,
	 * since receivers refuse an old timestamp.
	 */
	id: string = `msg_${generateId(32)}`,
): Promise<{ headers: Record<string, string>; body: string }> {
	const hmac = createHMAC("SHA-256", "base64");
	const key = await hmac.importKey(
		base64.decode(secret.slice(SECRET_PREFIX.length)),
		"sign",
	);
	const timestamp = String(Math.floor(now.getTime() / 1000));
	const body = JSON.stringify(event);
	const signature = await hmac.sign(key, `${id}.${timestamp}.${body}`);
	return {
		headers: {
			"content-type": "application/json",
			"webhook-id": id,
			"webhook-timestamp": timestamp,
			"webhook-signature": `v1,${signature}`,
		},
		body,
	};
}

/**
 * Tells another service when a session ends or an account is deleted, so a
 * session that service opened for the person does not outlive this one.
 *
 * It is for a service that exchanges a token from here for a session of its
 * own, for example a backend that verifies the `jwt` plugin's token. Clients
 * of the OAuth provider plugin have back-channel logout for this instead.
 *
 * Each event is one signed POST (Standard Webhooks). A delivery the receiver
 * does not take is logged and does not fail the request that caused it: the
 * session or the account is already gone here. With the `outbox` plugin it is
 * also kept and tried again, under the same `webhook-id`.
 */
export const accountEvents = (options: AccountEventsOptions) => {
	// A secret in another shape signs nothing a receiver can check, so say so
	// when the server starts and not at the first sign-out.
	if (
		!options.secret.startsWith(SECRET_PREFIX) ||
		!/^[A-Za-z0-9+/]+={0,2}$/.test(options.secret.slice(SECRET_PREFIX.length))
	) {
		throw new EntroAuthError(
			"accountEvents: `secret` must be `whsec_` followed by the base64 of the signing key",
		);
	}
	const timeout = options.timeout ?? 5000;

	const deliver = async (event: AccountEvent, id?: string) => {
		const { headers, body } = await signAccountEvent(
			options.secret,
			event,
			new Date(),
			id,
		);
		const response = await fetch(options.url, {
			method: "POST",
			headers,
			body,
			signal: AbortSignal.timeout(timeout),
		});
		if (!response.ok) {
			throw new EntroAuthError(
				`The receiver answered ${response.status} to ${event.type}`,
			);
		}
	};

	return {
		id: "account-events",
		version: PACKAGE_VERSION,
		init(ctx) {
			// These events come from the session and user rows being deleted.
			// Where a session is not a row, ending it deletes none.
			if (
				!ctx.options.database ||
				(ctx.options.secondaryStorage &&
					!ctx.options.session?.storeSessionInDatabase)
			) {
				ctx.logger.warn(
					"accountEvents: sessions are not stored in a database here, so no `session.ended` event is sent when one ends. Set a database (with `session.storeSessionInDatabase` when you use secondary storage).",
				);
			}
			// With the outbox plugin a delivery is kept until the receiver takes
			// it, and tried again when it does not. Without it there is one try.
			const kept = outboxOf(ctx);
			kept?.register(OUTBOX_TOPIC, async ({ key, payload }) => {
				await deliver(payload as AccountEvent, key);
			});
			const send = async (event: AccountEvent) => {
				if (kept) {
					try {
						await kept.enqueue(ctx, {
							topic: OUTBOX_TOPIC,
							key: `msg_${generateId(32)}`,
							payload: event,
						});
					} catch (error) {
						// The session or the account is already gone: this must
						// not turn into a failed sign-out.
						ctx.logger.error(
							`accountEvents: ${event.type} could not be recorded for delivery`,
							error,
						);
					}
					return;
				}
				await ctx.runInBackgroundOrAwait(
					deliver(event).catch((error: unknown) => {
						ctx.logger.error(
							`accountEvents: ${event.type} was not delivered`,
							error,
						);
					}),
				);
			};
			return {
				options: {
					databaseHooks: {
						session: {
							delete: {
								after: async (session) => {
									await send({
										type: "session.ended",
										data: { id: session.id, user_id: session.userId },
									});
								},
							},
						},
						user: {
							delete: {
								after: async (user) => {
									await send({ type: "user.deleted", data: { id: user.id } });
								},
							},
						},
					},
				},
			};
		},
		options,
	} satisfies EntroAuthPlugin;
};

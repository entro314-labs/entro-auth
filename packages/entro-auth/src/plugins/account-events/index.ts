import type { EntroAuthPlugin } from "@entro-auth/core";
import { EntroAuthError } from "@entro-auth/core/error";
import { base64 } from "@entro-auth/core/utils/base64";
import { createHMAC } from "@entro-auth/core/utils/hmac";
import { generateId } from "@entro-auth/core/utils/id";
import { PACKAGE_VERSION } from "../../version";
import { outboxOf } from "../outbox";
import type { AccountEvent, AccountEventType } from "./catalogue";
import { ACCOUNT_EVENT_TYPES, observeAccountEvents } from "./catalogue";

export type {
	AccountEvent,
	AccountEventData,
	AccountEventType,
	AccountEventUser,
	PasswordChangeMethod,
	ReportedAccountEvent,
} from "./catalogue";
export { ACCOUNT_EVENT_TYPES, reportAccountEvent } from "./catalogue";

declare module "@entro-auth/core" {
	interface EntroAuthPluginRegistry<AuthOptions, Options> {
		"account-events": {
			creator: typeof accountEvents;
		};
	}
}

export interface AccountEventsOptions {
	/** Where each event is posted. */
	url: string;
	/**
	 * The signing secret the receiver also holds: `whsec_` followed by the
	 * base64 of the key, as Standard Webhooks writes it.
	 */
	secret: string;
	/**
	 * The events this receiver is sent. The plugin's documentation lists each
	 * one with what it carries.
	 *
	 * @default ["session.ended", "user.deleted"]
	 */
	events?: AccountEventType[] | undefined;
	/**
	 * How long one delivery may take, in milliseconds.
	 * @default 5000
	 */
	timeout?: number | undefined;
}

const SECRET_PREFIX = "whsec_";
const OUTBOX_TOPIC = "account-events";
const DEFAULT_EVENTS: AccountEventType[] = ["session.ended", "user.deleted"];

/**
 * One delivery, signed as Standard Webhooks: HMAC-SHA256 over
 * `id.timestamp.body`, sent as `v1,<base64>` beside the id and the time.
 */
export async function signAccountEvent(
	secret: string,
	event: AccountEvent<AccountEventType>,
	now: Date = new Date(),
	/**
	 * The `webhook-id`. A delivery that is tried again keeps its id, so the
	 * receiver can tell a repeat; the time and the signature are made anew,
	 * since receivers refuse an old timestamp.
	 */
	id = `msg_${generateId(32)}`,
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
 * Tells another service what happens to accounts here. By default that is
 * when a session ends or an account is deleted, so a session that service
 * opened for the person does not outlive this one; `events` adds sign-ups,
 * changes to the account, password and two-factor changes, bans, new sessions
 * and organization membership.
 *
 * It is for a service that exchanges a token from here for a session of its
 * own, for example a backend that verifies the `jwt` plugin's token, or one
 * that keeps its own copy of the people who use it. Clients of the OAuth
 * provider plugin have back-channel logout for ending sessions instead.
 *
 * Each event is one signed POST (Standard Webhooks). A delivery the receiver
 * does not take is logged and does not fail the request that caused it: what
 * it reports has already happened here. With the `outbox` plugin it is also
 * kept and tried again, under the same `webhook-id`.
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
	const subscribed = new Set<string>(options.events ?? DEFAULT_EVENTS);
	const known = new Set<string>(ACCOUNT_EVENT_TYPES);
	const unknown = [...subscribed].filter((type) => !known.has(type));
	if (unknown.length) {
		throw new EntroAuthError(
			`accountEvents: there is no event called ${unknown.map((type) => `"${type}"`).join(", ")}`,
		);
	}
	const timeout = options.timeout ?? 5000;

	const deliver = async (
		event: AccountEvent<AccountEventType>,
		id?: string,
	) => {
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

	const observer = observeAccountEvents(
		options,
		async (ctx, { event }) => {
			// With the outbox plugin a delivery is kept until the receiver takes
			// it, and tried again when it does not. Without it there is one try.
			const kept = outboxOf(ctx);
			if (kept) {
				try {
					await kept.enqueue(ctx, {
						topic: OUTBOX_TOPIC,
						key: `msg_${generateId(32)}`,
						payload: event,
					});
				} catch (error) {
					// What the event reports has already happened: this must not
					// turn into a failed request.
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
		},
		(type) => subscribed.has(type),
	);

	return {
		id: "account-events",
		version: PACKAGE_VERSION,
		init(ctx) {
			// `session.ended` comes from session rows being deleted. Where a
			// session is not a row, ending it deletes none.
			if (
				subscribed.has("session.ended") &&
				(!ctx.options.database ||
					(ctx.options.secondaryStorage &&
						!ctx.options.session?.storeSessionInDatabase))
			) {
				ctx.logger.warn(
					"accountEvents: sessions are not stored in a database here, so no `session.ended` event is sent when one ends. Set a database (with `session.storeSessionInDatabase` when you use secondary storage).",
				);
			}
			outboxOf(ctx)?.register(OUTBOX_TOPIC, async ({ key, payload }) => {
				await deliver(payload as AccountEvent<AccountEventType>, key);
			});
			return {
				options: { databaseHooks: observer.databaseHooks(ctx) },
			};
		},
		hooks: { after: observer.afterHooks },
		options,
	} satisfies EntroAuthPlugin;
};

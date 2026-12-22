import type { AuthContext, EntroAuthPlugin } from "@entro-auth/core";
import { createAuthEndpoint } from "@entro-auth/core/api";
import {
	getCurrentAdapter,
	queueAfterTransactionHook,
} from "@entro-auth/core/context";
import type { Where } from "@entro-auth/core/db/adapter";
import { isUniqueViolation } from "@entro-auth/core/db/internal";
import { generateId } from "@entro-auth/core/utils/id";
import * as z from "zod";
import { mergeSchema } from "../../db/schema";
import { PACKAGE_VERSION } from "../../version";
import type { OutboxRow } from "./schema";
import { schema } from "./schema";

export type { OutboxRow, OutboxStatus } from "./schema";

declare module "@entro-auth/core" {
	interface EntroAuthPluginRegistry<AuthOptions, Options> {
		outbox: {
			creator: typeof outbox;
		};
	}
}

/** What a handler is given. */
export type OutboxEvent = {
	id: string;
	topic: string;
	/**
	 * The same for every attempt at this event. A handler that writes somewhere
	 * stores it, or sends it along, so that a second attempt changes nothing.
	 */
	key: string;
	payload: Record<string, unknown>;
	/** 1 for the first attempt. */
	attempt: number;
};

export type OutboxHandler = (event: OutboxEvent) => Promise<void> | void;

export interface OutboxOptions {
	/** The work for each topic. One that throws is tried again later. */
	handlers?: Record<string, OutboxHandler> | undefined;
	/**
	 * How many times an event is tried before it is left as `failed`.
	 * @default 8
	 */
	maxAttempts?: number | undefined;
	/**
	 * How long to wait after a failed attempt, in seconds, given the number of
	 * the attempt that failed.
	 * @default 30 seconds after the first, doubling, at most an hour
	 */
	retryAfter?: ((attempt: number) => number) | undefined;
	/**
	 * How long a delivered event is kept, in seconds. Its key is refused as a
	 * duplicate for as long as the row exists, and no longer.
	 * @default 7 days
	 */
	keepDeliveredFor?: number | undefined;
	schema?: Parameters<typeof mergeSchema<typeof schema>>[1];
}

type Recorded = { id: string | null; duplicate: boolean };

type Outbox = {
	enqueue: (
		ctx: AuthContext,
		event: { topic: string; payload?: Record<string, unknown>; key?: string },
	) => Promise<Recorded>;
	/** For another plugin that delivers through the outbox. */
	register: (topic: string, handler: OutboxHandler) => void;
};

/** Each configured outbox, by the options object its plugin exposes. */
const outboxes = new WeakMap<object, Outbox>();

/** The outbox of an instance, or `null` where the plugin is not configured. */
export function outboxOf(ctx: AuthContext): Outbox | null {
	const plugin = ctx.getPlugin("outbox");
	return (plugin && outboxes.get(plugin.options)) ?? null;
}

const MODEL = "outboxEvent";
const describeError = (error: unknown) =>
	(error instanceof Error ? error.message : String(error)).slice(0, 500);

/**
 * Work that has to happen because of something the library did, kept in a
 * table until it has happened.
 *
 * A hook that runs after the library's write and fails leaves the two sides
 * apart: the account exists and the application's row does not, the session
 * ended and nobody was told. Recording the work here first means a failure is
 * tried again, after the response, and never fails the request.
 *
 * An event is delivered at least once and in no particular order, so a
 * handler has to be safe to run twice and should read the current state
 * instead of trusting what the payload said.
 */
export const outbox = (options: OutboxOptions = {}) => {
	const maxAttempts = options.maxAttempts ?? 8;
	const retryAfter =
		options.retryAfter ??
		((attempt: number) => Math.min(30 * 2 ** (attempt - 1), 60 * 60));
	const keepDeliveredFor = options.keepDeliveredFor ?? 60 * 60 * 24 * 7;
	const handlers = new Map<string, OutboxHandler>(
		Object.entries(options.handlers ?? {}),
	);

	/**
	 * One attempt at one row. The claim raises `attempts` only while it still
	 * holds the value this caller read, so of two callers one gets the row. It
	 * also moves the next attempt into the future before the handler starts: a
	 * process that dies in the handler leaves a row that is tried again.
	 */
	async function attempt(
		ctx: AuthContext,
		row: OutboxRow,
	): Promise<"delivered" | "failed" | "taken"> {
		const number = row.attempts + 1;
		const claimed = await ctx.adapter.incrementOne<OutboxRow>({
			model: MODEL,
			where: [
				{ field: "id", value: row.id },
				{ field: "attempts", value: row.attempts },
				{ field: "status", value: "pending" },
			],
			increment: { attempts: 1 },
			set: {
				nextAttemptAt: new Date(Date.now() + retryAfter(number) * 1000),
			},
		});
		if (!claimed) return "taken";

		const byId = [{ field: "id", value: row.id }];
		try {
			const handler = handlers.get(row.topic);
			if (!handler) {
				throw new Error(`No handler is configured for "${row.topic}"`);
			}
			const payload: unknown = JSON.parse(row.payload);
			await handler({
				id: row.id,
				topic: row.topic,
				key: row.key,
				payload: (payload ?? {}) as Record<string, unknown>,
				attempt: number,
			});
			await ctx.adapter.update({
				model: MODEL,
				where: byId,
				update: {
					status: "delivered",
					deliveredAt: new Date(),
					lastError: null,
				},
			});
			return "delivered";
		} catch (error) {
			const exhausted = number >= maxAttempts;
			ctx.logger.error(
				`outbox: "${row.topic}" was not delivered (attempt ${number} of ${maxAttempts}${exhausted ? ", the last" : ""})`,
				error,
			);
			await ctx.adapter.update({
				model: MODEL,
				where: byId,
				update: {
					lastError: describeError(error),
					...(exhausted ? { status: "failed" } : {}),
				},
			});
			return "failed";
		}
	}

	async function deliverDue(ctx: AuthContext, limit: number) {
		const due = await ctx.adapter.findMany<OutboxRow>({
			model: MODEL,
			where: [
				{ field: "status", value: "pending" },
				{ field: "nextAttemptAt", operator: "lte", value: new Date() },
			],
			sortBy: { field: "nextAttemptAt", direction: "asc" },
			limit,
		});
		const outcome = { delivered: 0, failed: 0 };
		for (const row of due) {
			// One at a time: handlers call other services, and a burst of them
			// from one drain is not what a retry is for.
			// oxlint-disable-next-line no-await-in-loop
			const result = await attempt(ctx, row);
			if (result !== "taken") outcome[result] += 1;
		}
		return outcome;
	}

	const enqueue: Outbox["enqueue"] = async (ctx, event) => {
		const key = event.key ?? generateId(32);
		const payload = event.payload ?? {};
		if (!ctx.options.database) {
			// Nowhere to keep it: the handler runs once, as a hook would have.
			const handler = handlers.get(event.topic);
			await ctx.runInBackgroundOrAwait(
				(async () => {
					if (!handler) {
						throw new Error(`No handler is configured for "${event.topic}"`);
					}
					await handler({
						id: key,
						topic: event.topic,
						key,
						payload,
						attempt: 1,
					});
				})().catch((error: unknown) => {
					ctx.logger.error(
						`outbox: "${event.topic}" was not delivered, and without a database it is not tried again`,
						error,
					);
				}),
			);
			return { id: null, duplicate: false };
		}

		const now = new Date();
		let row: OutboxRow;
		try {
			row = await (
				await getCurrentAdapter(ctx.adapter)
			).create<OutboxRow>({
				model: MODEL,
				data: {
					topic: event.topic,
					key,
					payload: JSON.stringify(payload),
					status: "pending",
					attempts: 0,
					nextAttemptAt: now,
					createdAt: now,
				},
			});
		} catch (error) {
			if (isUniqueViolation(error)) return { id: null, duplicate: true };
			throw error;
		}
		// After the surrounding transaction, if the library is in one: before
		// that the row is not there for anybody else to see, and may never be.
		await queueAfterTransactionHook(
			async () => {
				await ctx.runInBackgroundOrAwait(
					(async () => {
						await attempt(ctx, row);
						// And a few that were waiting, so that retries move even
						// where nothing calls `deliverOutbox` on a schedule.
						await deliverDue(ctx, 5);
					})().catch((error: unknown) => {
						ctx.logger.error(
							"outbox: a delivery could not be attempted",
							error,
						);
					}),
				);
			},
			{
				onError: (error) => {
					ctx.logger.error("outbox: a delivery could not be attempted", error);
				},
			},
		);
		return { id: row.id, duplicate: false };
	};

	outboxes.set(options, {
		enqueue,
		register: (topic, handler) => handlers.set(topic, handler),
	});

	return {
		id: "outbox",
		version: PACKAGE_VERSION,
		init(ctx) {
			if (!ctx.options.database) {
				ctx.logger.warn(
					"outbox: there is no database here, so an event is handed to its handler once and is not kept or tried again.",
				);
			}
		},
		endpoints: {
			/**
			 * Records an event. Server code only: `auth.api.enqueueOutboxEvent`.
			 */
			enqueueOutboxEvent: createAuthEndpoint.serverOnly(
				{
					method: "POST",
					body: z.object({
						topic: z.string().min(1),
						payload: z.record(z.string(), z.unknown()).optional(),
						key: z.string().min(1).optional(),
					}),
				},
				async (ctx) => ctx.json(await enqueue(ctx.context, ctx.body)),
			),
			/**
			 * Tries the events that are due, and removes delivered ones that
			 * have been kept long enough. Server code only, for a schedule:
			 * `auth.api.deliverOutbox`.
			 */
			deliverOutbox: createAuthEndpoint.serverOnly(
				{
					method: "POST",
					body: z
						.object({ limit: z.number().int().positive().max(500).optional() })
						.optional(),
				},
				async (ctx) => {
					const outcome = await deliverDue(ctx.context, ctx.body?.limit ?? 50);
					await ctx.context.adapter.deleteMany({
						model: MODEL,
						where: [
							{ field: "status", value: "delivered" },
							{
								field: "deliveredAt",
								operator: "lt",
								value: new Date(Date.now() - keepDeliveredFor * 1000),
							},
						],
					});
					const remaining = await ctx.context.adapter.count({
						model: MODEL,
						where: [{ field: "status", value: "pending" }],
					});
					return ctx.json({ ...outcome, remaining });
				},
			),
			/**
			 * The events in the table as they are stored, newest first, to see
			 * what is waiting and what failed. Server code only:
			 * `auth.api.listOutboxEvents`.
			 */
			listOutboxEvents: createAuthEndpoint.serverOnly(
				{
					method: "GET",
					query: z
						.object({
							status: z.enum(["pending", "delivered", "failed"]).optional(),
							topic: z.string().min(1).optional(),
							limit: z.number().int().positive().max(500).optional(),
							offset: z.number().int().nonnegative().optional(),
						})
						.optional(),
				},
				async (ctx) => {
					const { status, topic, limit = 50, offset } = ctx.query ?? {};
					const where: Where[] = [
						...(status ? [{ field: "status", value: status }] : []),
						...(topic ? [{ field: "topic", value: topic }] : []),
					];
					const [events, total] = await Promise.all([
						ctx.context.adapter.findMany<OutboxRow>({
							model: MODEL,
							where,
							sortBy: { field: "createdAt", direction: "desc" },
							limit,
							offset,
						}),
						ctx.context.adapter.count({ model: MODEL, where }),
					]);
					return ctx.json({ events, total });
				},
			),
			/**
			 * Makes failed events pending again, due now and with all their
			 * attempts ahead of them: the ones named, those of one topic, or
			 * every one. The next delivery tries them. Server code only:
			 * `auth.api.retryOutboxEvents`.
			 */
			retryOutboxEvents: createAuthEndpoint.serverOnly(
				{
					method: "POST",
					body: z
						.object({
							ids: z.array(z.string().min(1)).min(1).max(500).optional(),
							topic: z.string().min(1).optional(),
						})
						.optional(),
				},
				async (ctx) => {
					const { ids, topic } = ctx.body ?? {};
					// Nothing claims a failed row, so one statement is enough: of two
					// calls at once, each row is counted by one.
					const retried = await ctx.context.adapter.updateMany({
						model: MODEL,
						where: [
							{ field: "status", value: "failed" },
							...(ids
								? [{ field: "id", operator: "in" as const, value: ids }]
								: []),
							...(topic ? [{ field: "topic", value: topic }] : []),
						],
						update: {
							status: "pending",
							attempts: 0,
							nextAttemptAt: new Date(),
							lastError: null,
						},
					});
					return ctx.json({ retried });
				},
			),
		},
		schema: mergeSchema(schema, options.schema),
		options,
	} satisfies EntroAuthPlugin;
};

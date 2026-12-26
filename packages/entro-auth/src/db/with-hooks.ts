import type { EntroAuthOptions, IndependentAfterHook } from "@entro-auth/core";
import {
	getCurrentAdapter,
	queueAfterTransactionHook,
	tryGetCurrentAuthEndpointContext,
} from "@entro-auth/core/context";
import type { BaseModelNames } from "@entro-auth/core/db";
import type { DBAdapter, Where } from "@entro-auth/core/db/adapter";
import { findAllPages } from "@entro-auth/core/db/internal";
import { createLogger } from "@entro-auth/core/env";
import {
	ATTR_CONTEXT,
	ATTR_DB_COLLECTION_NAME,
	ATTR_HOOK_TYPE,
	createWithSpan,
} from "@entro-auth/core/instrumentation";

export type DatabaseHooksEntry = {
	source: string;
	hooks: Exclude<EntroAuthOptions["databaseHooks"], undefined>;
};

/** The rows a bulk delete found, as its `delete.before` hooks answered. */
export type AskedOf<T> = {
	/** Those a hook returned `false` for. */
	kept: T[];
	others: T[];
};

export function getWithHooks(
	adapter: DBAdapter<EntroAuthOptions>,
	ctx: {
		options: EntroAuthOptions;
		hooks: DatabaseHooksEntry[];
		logger?:
			| { error: (message: string, ...args: unknown[]) => void }
			| undefined;
	},
) {
	const withSpan = createWithSpan(ctx.options);
	const hooksEntries = ctx.hooks;
	// A runner made without one (the SSO plugin's own) logs as the options say.
	const logger = ctx.logger ?? createLogger(ctx.options.logger);

	/**
	 * A copy no other hook and no caller shares: nested objects, dates and
	 * arrays included. Values `structuredClone` cannot copy (a function in a
	 * field) leave a copy of the top level only.
	 */
	function ownCopy<T extends object>(value: T): T {
		try {
			return structuredClone(value);
		} catch {
			return Array.isArray(value) ? (value.slice() as T) : { ...value };
		}
	}

	/**
	 * The `after` hooks of one write, queued in order. Outside a transaction
	 * each runs at once; inside one, at commit.
	 *
	 * A hook without `independentAfter` keeps the rule every `after` hook has
	 * always had: once one has failed, the later ones are skipped, and the
	 * failure is thrown, here once the write's hooks are queued (`finish`), or
	 * at commit inside a transaction. A hook with `independentAfter` runs for
	 * every committed write whatever an earlier hook did; it is queued as
	 * handled, so a transaction runs it after a failure too, and its own
	 * failure goes to its `onError`, or the log, never to the caller.
	 */
	function afterHookQueue() {
		let failure: { error: unknown } | undefined;
		return {
			async add(
				independent: IndependentAfterHook | undefined,
				run: () => Promise<void>,
			) {
				if (independent) {
					const onError =
						typeof independent === "object" ? independent.onError : undefined;
					await queueAfterTransactionHook(
						async () => {
							try {
								await run();
							} catch (error) {
								try {
									if (onError) await onError(error);
									else logger.error("An independent after hook failed", error);
								} catch (handlerError) {
									logger.error(
										"The error handler of an independent after hook failed",
										handlerError,
									);
								}
							}
						},
						// Never throws, so nothing is for the queue to handle.
						{ onError: () => {} },
					);
					return;
				}
				if (failure) return;
				try {
					await queueAfterTransactionHook(run);
				} catch (error) {
					// Only outside a transaction, where the hook ran at once.
					failure = { error };
				}
			},
			finish() {
				if (failure) throw failure.error;
			},
		};
	}
	async function createWithHooks<T extends Record<string, any>>(
		data: T,
		model: BaseModelNames,
		customCreateFn?:
			| {
					fn: (data: Record<string, any>) => void | Promise<any>;
					executeMainFn?: boolean;
			  }
			| undefined,
	) {
		const context = tryGetCurrentAuthEndpointContext();
		let actualData = data;
		for (const { source, hooks } of hooksEntries) {
			const toRun = hooks[model]?.create?.before;
			if (toRun) {
				const result = await withSpan(
					`db create.before ${model}`,
					{
						[ATTR_HOOK_TYPE]: "create.before",
						[ATTR_DB_COLLECTION_NAME]: model,
						[ATTR_CONTEXT]: source,
					},
					() =>
						// @ts-expect-error context type mismatch
						toRun(actualData as any, context),
				);
				if (result === false) {
					return null;
				}
				const isObject = typeof result === "object" && "data" in result;
				if (isObject) {
					actualData = {
						...actualData,
						...result.data,
					};
				}
			}
		}

		let created: any = null;
		if (!customCreateFn || customCreateFn.executeMainFn) {
			created = await (
				await getCurrentAdapter(adapter)
			).create<T>({
				model,
				data: actualData as any,
				forceAllowId: true,
			});
		}
		if (customCreateFn?.fn) {
			created = await customCreateFn.fn(created ?? actualData);
		}

		const afterHooks = afterHookQueue();
		for (const { source, hooks } of hooksEntries) {
			const toRun = hooks[model]?.create?.after;
			if (toRun) {
				await afterHooks.add(
					hooks[model]?.create?.independentAfter,
					async () => {
						await withSpan(
							`db create.after ${model}`,
							{
								[ATTR_HOOK_TYPE]: "create.after",
								[ATTR_DB_COLLECTION_NAME]: model,
								[ATTR_CONTEXT]: source,
							},
							() =>
								// @ts-expect-error context type mismatch
								toRun(created as any, context),
						);
					},
				);
			}
		}

		afterHooks.finish();
		return created;
	}

	async function updateWithHooks<T extends Record<string, any>>(
		data: any,
		where: Where[],
		model: BaseModelNames,
		customUpdateFn?:
			| {
					fn?: (data: Record<string, any>) => void | Promise<any>;
					executeMainFn?: boolean;
					/** Runs after a successful update and before the `update.after` hooks. */
					onUpdated?: (data: Partial<T>) => Promise<void>;
			  }
			| undefined,
	) {
		const context = tryGetCurrentAuthEndpointContext();
		let actualData = data;

		for (const { source, hooks } of hooksEntries) {
			const toRun = hooks[model]?.update?.before;
			if (toRun) {
				const result = await withSpan(
					`db update.before ${model}`,
					{
						[ATTR_HOOK_TYPE]: "update.before",
						[ATTR_DB_COLLECTION_NAME]: model,
						[ATTR_CONTEXT]: source,
					},
					() =>
						// @ts-expect-error context type mismatch
						toRun(data as any, context),
				);
				if (result === false) {
					return null;
				}
				const isObject = typeof result === "object" && "data" in result;
				if (isObject) {
					actualData = {
						...actualData,
						...result.data,
					};
				}
			}
		}

		const customUpdated = customUpdateFn?.fn
			? await customUpdateFn.fn(actualData)
			: null;

		const updated =
			!customUpdateFn || customUpdateFn.executeMainFn
				? await (
						await getCurrentAdapter(adapter)
					).update<T>({
						model,
						update: actualData,
						where,
					})
				: customUpdated;
		// Nothing matched, so there is no record to hand to the after hooks.
		if (!updated) return updated;

		// The update already happened, so the after hooks run even when this
		// fails; the failure is rethrown once they are queued.
		let onUpdatedError: { error: unknown } | undefined;
		if (customUpdateFn?.onUpdated) {
			try {
				await customUpdateFn.onUpdated(actualData);
			} catch (error) {
				onUpdatedError = { error };
			}
		}

		const afterHooks = afterHookQueue();
		for (const { source, hooks } of hooksEntries) {
			const toRun = hooks[model]?.update?.after;
			if (toRun) {
				await afterHooks.add(
					hooks[model]?.update?.independentAfter,
					async () => {
						await withSpan(
							`db update.after ${model}`,
							{
								[ATTR_HOOK_TYPE]: "update.after",
								[ATTR_DB_COLLECTION_NAME]: model,
								[ATTR_CONTEXT]: source,
							},
							() =>
								// @ts-expect-error context type mismatch
								toRun(updated as any, context, {
									// Each hook gets its own copy of what was written.
									data: ownCopy(actualData),
									where: ownCopy(where),
								}),
						);
					},
				);
			}
		}
		afterHooks.finish();
		if (onUpdatedError) throw onUpdatedError.error;
		return updated;
	}

	async function updateManyWithHooks<_T extends Record<string, any>>(
		data: any,
		where: Where[],
		model: BaseModelNames,
		customUpdateFn?:
			| {
					fn: (data: Record<string, any>) => void | Promise<any>;
					executeMainFn?: boolean;
			  }
			| undefined,
	) {
		const context = tryGetCurrentAuthEndpointContext();
		let actualData = data;

		for (const { source, hooks } of hooksEntries) {
			const toRun = hooks[model]?.update?.before;
			if (toRun) {
				const result = await withSpan(
					`db updateMany.before ${model}`,
					{
						[ATTR_HOOK_TYPE]: "updateMany.before",
						[ATTR_DB_COLLECTION_NAME]: model,
						[ATTR_CONTEXT]: source,
					},
					() =>
						// @ts-expect-error context type mismatch
						toRun(data as any, context),
				);
				if (result === false) {
					return null;
				}
				const isObject = typeof result === "object" && "data" in result;
				if (isObject) {
					actualData = {
						...actualData,
						...result.data,
					};
				}
			}
		}

		const customUpdated = customUpdateFn
			? await customUpdateFn.fn(actualData)
			: null;

		const updated =
			!customUpdateFn || customUpdateFn.executeMainFn
				? await (
						await getCurrentAdapter(adapter)
					).updateMany({
						model,
						update: actualData,
						where,
					})
				: customUpdated;

		const afterHooks = afterHookQueue();
		for (const { source, hooks } of hooksEntries) {
			const toRun = hooks[model]?.update?.after;
			if (toRun) {
				await afterHooks.add(
					hooks[model]?.update?.independentAfter,
					async () => {
						await withSpan(
							`db updateMany.after ${model}`,
							{
								[ATTR_HOOK_TYPE]: "updateMany.after",
								[ATTR_DB_COLLECTION_NAME]: model,
								[ATTR_CONTEXT]: source,
							},
							() =>
								// @ts-expect-error context type mismatch
								toRun(updated as any, context, {
									data: ownCopy(actualData),
									where: ownCopy(where),
								}),
						);
					},
				);
			}
		}

		afterHooks.finish();
		return updated;
	}

	async function deleteWithHooks<T extends Record<string, any>>(
		where: Where[],
		model: BaseModelNames,
		customDeleteFn?:
			| {
					fn: (where: Where[]) => void | Promise<any>;
					executeMainFn?: boolean;
			  }
			| undefined,
	) {
		const context = tryGetCurrentAuthEndpointContext();
		const currentAdapter = await getCurrentAdapter(adapter);
		const entities = await currentAdapter.findMany<T>({
			model,
			where,
			limit: 1,
		});
		const entityToDelete = entities[0] || null;

		if (entityToDelete) {
			for (const { source, hooks } of hooksEntries) {
				const toRun = hooks[model]?.delete?.before;
				if (toRun) {
					const result = await withSpan(
						`db delete.before ${model}`,
						{
							[ATTR_HOOK_TYPE]: "delete.before",
							[ATTR_DB_COLLECTION_NAME]: model,
							[ATTR_CONTEXT]: source,
						},
						() =>
							// @ts-expect-error context type mismatch
							toRun(entityToDelete as any, context),
					);
					if (result === false) {
						return null;
					}
				}
			}
		}

		const customDeleted = customDeleteFn
			? await customDeleteFn.fn(where)
			: null;

		const shouldRunAdapterDelete =
			!customDeleteFn || customDeleteFn.executeMainFn;
		const deleted =
			shouldRunAdapterDelete && entityToDelete
				? await (
						await getCurrentAdapter(adapter)
					).delete({
						model,
						where,
					})
				: customDeleted;

		const afterHooks = afterHookQueue();
		if (entityToDelete) {
			for (const { source, hooks } of hooksEntries) {
				const toRun = hooks[model]?.delete?.after;
				if (toRun) {
					await afterHooks.add(
						hooks[model]?.delete?.independentAfter,
						async () => {
							await withSpan(
								`db delete.after ${model}`,
								{
									[ATTR_HOOK_TYPE]: "delete.after",
									[ATTR_DB_COLLECTION_NAME]: model,
									[ATTR_CONTEXT]: source,
								},
								() =>
									// @ts-expect-error context type mismatch
									toRun(entityToDelete as any, context),
							);
						},
					);
				}
			}
		}

		afterHooks.finish();
		return deleted;
	}

	/**
	 * Deletes every row that matches. A `delete.before` hook that returns
	 * `false` for a session keeps that session, and the others are deleted. For
	 * any other model it keeps all of them.
	 */
	async function deleteManyWithHooks<T extends Record<string, any>>(
		where: Where[],
		model: BaseModelNames,
		customDeleteFn?:
			| {
					fn: (where: Where[], rows: AskedOf<T>) => void | Promise<any>;
					executeMainFn?: boolean;
			  }
			| undefined,
	) {
		const context = tryGetCurrentAuthEndpointContext();
		// Every row the delete will remove, a page at a time: `findMany` alone
		// stops at its limit, and the rows after it would go without their hooks.
		// Without delete hooks for the model there is nothing to read them for.
		const hasDeleteHooks = hooksEntries.some(
			({ hooks }) =>
				Boolean(hooks[model]?.delete?.before) ||
				Boolean(hooks[model]?.delete?.after),
		);
		const entitiesToDelete = hasDeleteHooks
			? await findAllPages<T>(
					await getCurrentAdapter(adapter),
					{ model, where },
					{
						defaultPageSize:
							ctx.options.advanced?.database?.defaultFindManyLimit,
					},
				)
			: [];

		const rows: AskedOf<T> = { kept: [], others: [] };
		asking: for (const entity of entitiesToDelete) {
			for (const { source, hooks } of hooksEntries) {
				const toRun = hooks[model]?.delete?.before;
				if (toRun) {
					const result = await withSpan(
						`db delete.before ${model}`,
						{
							[ATTR_HOOK_TYPE]: "delete.before",
							[ATTR_DB_COLLECTION_NAME]: model,
							[ATTR_CONTEXT]: source,
						},
						() =>
							// @ts-expect-error context type mismatch
							toRun(entity as any, context),
					);
					if (result === false) {
						if (model !== "session") return null;
						rows.kept.push(entity);
						continue asking;
					}
				}
			}
			rows.others.push(entity);
		}
		if (rows.kept.length && !rows.others.length) return null;
		// The others by their ids, and not all but the kept ones: `in` is what
		// every adapter is asked for already, and `not_in` is not.
		const whereDeleted: Where[] = rows.kept.length
			? [
					...where,
					{
						field: "id",
						operator: "in",
						value: rows.others.map(({ id }) => id),
					},
				]
			: where;

		const customDeleted = customDeleteFn
			? await customDeleteFn.fn(whereDeleted, rows)
			: null;

		const deleted =
			!customDeleteFn || customDeleteFn.executeMainFn
				? await (
						await getCurrentAdapter(adapter)
					).deleteMany({
						model,
						where: whereDeleted,
					})
				: customDeleted;

		const afterHooks = afterHookQueue();
		for (const entity of rows.others) {
			for (const { source, hooks } of hooksEntries) {
				const toRun = hooks[model]?.delete?.after;
				if (toRun) {
					// Queue after hooks to run post-transaction
					await afterHooks.add(
						hooks[model]?.delete?.independentAfter,
						async () => {
							await withSpan(
								`db delete.after ${model}`,
								{
									[ATTR_HOOK_TYPE]: "delete.after",
									[ATTR_DB_COLLECTION_NAME]: model,
									[ATTR_CONTEXT]: source,
								},
								() =>
									// @ts-expect-error context type mismatch
									toRun(entity as any, context),
							);
						},
					);
				}
			}
		}

		afterHooks.finish();
		return deleted;
	}

	/**
	 * Wraps an atomic consume operation in the plugin `delete.before` and
	 * `delete.after` hook lifecycle. The caller supplies a `consumeFn` that
	 * performs the actual single-row delete-and-return (typically the
	 * adapter's `consumeOne`). The first concurrent caller wins, subsequent
	 * racers resolve to `null` without firing `delete.after` hooks.
	 *
	 * `preSnapshot` lets the caller hand in a row it already fetched so
	 * `delete.before` hooks don't trigger a second read. Without it, the
	 * helper falls back to a best-effort `findMany` against `hookWhere`.
	 * The snapshot only feeds `delete.before`; the `consumeFn` return value
	 * is the race gate.
	 *
	 * Returning `false` from a `delete.before` hook aborts the consume and
	 * the helper resolves to `null` (no `consumeFn` call, no after hooks).
	 */
	async function consumeOneWithHooks<T extends Record<string, any>>(
		model: BaseModelNames,
		hookWhere: Where[],
		consumeFn: () => Promise<T | null>,
		preSnapshot?: T | null,
	): Promise<T | null> {
		const context = tryGetCurrentAuthEndpointContext();
		const beforeHooks = hooksEntries.flatMap(({ source, hooks }) => {
			const fn = hooks[model]?.delete?.before;
			return fn ? [{ source, fn }] : [];
		});

		let snapshot: T | null = preSnapshot ?? null;
		if (beforeHooks.length) {
			if (!snapshot) {
				try {
					const rows = await (
						await getCurrentAdapter(adapter)
					).findMany<T>({
						model,
						where: hookWhere,
						limit: 1,
					});
					snapshot = rows[0] || null;
				} catch {}
			}

			if (snapshot) {
				for (const { source, fn } of beforeHooks) {
					const result = await withSpan(
						`db delete.before ${model}`,
						{
							[ATTR_HOOK_TYPE]: "delete.before",
							[ATTR_DB_COLLECTION_NAME]: model,
							[ATTR_CONTEXT]: source,
						},
						() =>
							// @ts-expect-error context type mismatch
							fn(snapshot as any, context),
					);
					if (result === false) {
						return null;
					}
				}
			}
		}

		const consumed = await consumeFn();
		if (!consumed) return null;

		const afterHooks = afterHookQueue();
		for (const { source, hooks } of hooksEntries) {
			const toRun = hooks[model]?.delete?.after;
			if (toRun) {
				await afterHooks.add(
					hooks[model]?.delete?.independentAfter,
					async () => {
						await withSpan(
							`db delete.after ${model}`,
							{
								[ATTR_HOOK_TYPE]: "delete.after",
								[ATTR_DB_COLLECTION_NAME]: model,
								[ATTR_CONTEXT]: source,
							},
							() =>
								// @ts-expect-error context type mismatch
								toRun(consumed as any, context),
						);
					},
				);
			}
		}

		afterHooks.finish();
		return consumed;
	}

	return {
		createWithHooks,
		updateWithHooks,
		updateManyWithHooks,
		deleteWithHooks,
		deleteManyWithHooks,
		consumeOneWithHooks,
	};
}

import type {
	AuthContext,
	EntroAuthOptions,
	GenericEndpointContext,
	InternalAdapter,
	UserProvisioningSource,
	ValidateUserInfoSource,
} from "@entro-auth/core";
import {
	getCurrentAdapter,
	getCurrentAuthEndpointContext,
	getCurrentDBAdapterAsyncLocalStorage,
	queueAfterTransactionHook,
	runWithTransaction,
	tryGetCurrentAuthEndpointContext,
} from "@entro-auth/core/context";
import type { DBAdapter, Where } from "@entro-auth/core/db/adapter";
import {
	encodeDeterministicIdCandidates,
	findAllPages,
	isUniqueViolation,
	isValueTooLong,
} from "@entro-auth/core/db/internal";
import type { InternalLogger } from "@entro-auth/core/env";
import { isWorkerd } from "@entro-auth/core/env";
import {
	APIError,
	BASE_ERROR_CODES,
	EntroAuthError,
} from "@entro-auth/core/error";
import { createHash } from "@entro-auth/core/utils/hash";
import { generateId } from "@entro-auth/core/utils/id";
import { getIP } from "@entro-auth/core/utils/ip";
import { safeJSONParse } from "@entro-auth/core/utils/json";
import type { Account, Session, User, Verification } from "../types";
import { getActor } from "../utils/actor-session";
import { credentialAccountsOf } from "../utils/credential-account";
import { capSessionExpiresAt, getDate } from "../utils/date";
import {
	assertValidUserInfo,
	assertValidUserInfoSource,
} from "../utils/validate-user-info";
import {
	getSessionDefaultFields,
	parseSessionOutput,
	parseUserOutput,
} from "./schema";
import { assertUserImage } from "./user-image";
import {
	getStorageOption,
	processIdentifier,
} from "./verification-token-storage";
import type { AskedOf, DatabaseHooksEntry } from "./with-hooks";
import { getWithHooks } from "./with-hooks";

function getTTLSeconds(expiresAt: Date | number, now = Date.now()): number {
	const expiresMs =
		typeof expiresAt === "number" ? expiresAt : expiresAt.getTime();
	return Math.max(Math.floor((expiresMs - now) / 1000), 0);
}

type ActiveSessionReference = {
	readonly token: string;
	readonly expiresAt: number;
};

const VERIFICATION_CLEANUP_INTERVAL_MS = 60_000;

type UpdateGuard = { where: Where[]; missed: () => unknown };

export const createInternalAdapter = (
	adapter: DBAdapter<EntroAuthOptions>,
	ctx: {
		options: Omit<EntroAuthOptions, "logger">;
		logger: InternalLogger;
		hooks: DatabaseHooksEntry[];
		generateId: AuthContext["generateId"];
	},
): InternalAdapter => {
	const logger = ctx.logger;
	const options = ctx.options;
	const secondaryStorage = options.secondaryStorage;
	// `findMany` alone stops at this many rows. A list that has to be whole is
	// read a page of this size at a time.
	const pageSize = {
		defaultPageSize: options.advanced?.database?.defaultFindManyLimit,
	};
	const verificationConsumeLocks = new Map<string, Promise<void>>();

	/**
	 * Every session a query matches, oldest first.
	 *
	 * The rows are read a page at a time, by id, which is the one order that
	 * is the same from page to page. A list of sessions is shown to people,
	 * though, and they expect it in the order the sessions were made, which an
	 * unpaged query gave them: the whole list is put back in that order here.
	 */
	async function findEverySession(where: Where[]): Promise<Session[]> {
		const sessions = await findAllPages<Session>(
			await getCurrentAdapter(adapter),
			{ model: "session", where },
			pageSize,
		);
		return sessions.sort(
			(a, b) =>
				new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
		);
	}

	/**
	 * The one account with exactly this provider and account id.
	 *
	 * A provider's account id is an opaque, case-sensitive string, and a
	 * database may call two of them equal when they differ in case, accents or
	 * trailing spaces (MySQL and SQL Server do by default). Every row the
	 * database returns is therefore compared again here, and only an exact
	 * match is the account. Two exact matches are refused, as before.
	 */
	async function findAccountByExactKey<T extends Account>(
		key: { providerId: string; accountId: string },
		join?: { user: true },
	): Promise<T | null> {
		const candidates = await findAllPages<T>(
			await getCurrentAdapter(adapter),
			{
				model: "account",
				where: [
					{ field: "providerId", value: key.providerId },
					{ field: "accountId", value: key.accountId },
				],
				...(join ? { join } : {}),
			},
			pageSize,
		);
		const exact = candidates.filter(
			(account) =>
				account.providerId === key.providerId &&
				account.accountId === key.accountId,
		);
		if (exact.length > 1) {
			throw new EntroAuthError(
				`Multiple accounts match the same accountId for provider ${JSON.stringify(key.providerId)}. Resolve duplicate account identities before continuing.`,
			);
		}
		return exact[0] ?? null;
	}
	let nextVerificationCleanupAt = 0;
	const sessionExpiration = options.session?.expiresIn || 60 * 60 * 24 * 7; // 7 days
	// With secondary storage, the database is the authoritative session store
	// only when sessions are written to it and revoked rows are deleted.
	const databaseSessionFallbackEnabled =
		!!secondaryStorage &&
		options.session?.storeSessionInDatabase === true &&
		options.session?.preserveSessionInDatabase !== true;
	const {
		createWithHooks,
		updateWithHooks,
		updateManyWithHooks,
		deleteWithHooks,
		deleteManyWithHooks,
		consumeOneWithHooks,
	} = getWithHooks(adapter, ctx);

	/**
	 * Ends the live session rows matched by `where` without physically deleting
	 * them.
	 *
	 * Used for `secondaryStorage` + `preserveSessionInDatabase`, where the row is
	 * kept for audit. The session-delete hooks still run (so OAuth token
	 * revocation and back-channel logout fire on session end), and the preserved
	 * row's `expiresAt` is set to now so every liveness check that keys off the
	 * session row (introspection, `/userinfo`) treats it as ended.
	 *
	 * Matching is restricted to still-live rows. The preserved row outlives the
	 * session, so without this a later delete call (a repeated `deleteSession`,
	 * or `deleteUserSessions` sweeping a user's accumulated preserved rows) would
	 * re-match it and re-fire the hooks, re-dispatching back-channel logout.
	 */
	const endPreservedSessions = (
		where: Where[],
		afterEnd?: (sessions: AskedOf<Session>) => Promise<void>,
	) => {
		const liveSessions: Where[] = [
			...where,
			{ field: "expiresAt", value: new Date(), operator: "gt" },
		];
		return deleteManyWithHooks<Session>(liveSessions, "session", {
			fn: async (liveSessions, sessions) => {
				await (
					await getCurrentAdapter(adapter)
				).updateMany({
					model: "session",
					where: liveSessions,
					update: { expiresAt: new Date() },
				});
				await afterEnd?.(sessions);
			},
			executeMainFn: false,
		});
	};

	async function refreshUserSessions(user: User) {
		if (!secondaryStorage) return;

		const listRaw = await secondaryStorage.get(`active-sessions-${user.id}`);
		if (!listRaw) return;

		const now = Date.now();
		const list =
			safeJSONParse<{ token: string; expiresAt: number }[]>(listRaw) || [];
		const validSessions = list.filter((s) => s.expiresAt > now);

		await Promise.all(
			validSessions.map(async ({ token }) => {
				const cached = await secondaryStorage.get(token);
				if (!cached) return;
				const parsed = safeJSONParse<{ session: Session; user: User }>(cached);
				if (!parsed) return;

				const sessionTTL = Math.floor(
					getTTLSeconds(parsed.session.expiresAt, now),
				);
				// Secondary storage reads a zero ttl as no expiry, so a session in
				// its last second is dropped, not stored for good.
				if (sessionTTL <= 0) {
					await secondaryStorage.delete(token);
					return;
				}

				await secondaryStorage.set(
					token,
					JSON.stringify({
						session: parsed.session,
						user,
					}),
					sessionTTL,
				);
			}),
		);
	}

	async function getActiveSessionReferences(userId: string) {
		if (!secondaryStorage) return [];
		const activeSessions = await secondaryStorage.get(
			`active-sessions-${userId}`,
		);
		return activeSessions
			? safeJSONParse<ActiveSessionReference[]>(activeSessions) || []
			: [];
	}

	async function setActiveSessionReferences(
		userId: string,
		sessionReferences: readonly ActiveSessionReference[],
		now: number,
	) {
		if (!secondaryStorage) return;
		const sorted = [...sessionReferences].sort(
			(a, b) => a.expiresAt - b.expiresAt,
		);
		// Secondary storage reads a zero ttl as no expiry, so drop the list instead.
		const ttl = getTTLSeconds(sorted.at(-1)?.expiresAt ?? 0, now);
		if (ttl > 0) {
			await secondaryStorage.set(
				`active-sessions-${userId}`,
				JSON.stringify(sorted),
				ttl,
			);
			return;
		}
		await secondaryStorage.delete(`active-sessions-${userId}`);
	}

	// The session index is a read-modify-write list, so concurrent writers can
	// drop a token from it. Bulk revocation also records a cutoff, and sessions
	// created before it count as revoked even when the index missed them.
	const revokedBeforeKey = (userId: string) =>
		`revoked-sessions-before-${userId}`;
	// The cutoff must outlive every session created before it, including the
	// one-day sessions of `dontRememberMe` and admin impersonation sessions,
	// which can be longer than `session.expiresIn`.
	const revokedBeforeTTL = Math.max(
		sessionExpiration,
		60 * 60 * 24,
		Number(
			options.plugins?.find((plugin) => plugin.id === "admin")?.options
				?.impersonationSessionDuration,
		) || 0,
	);

	async function isRevokedSession(
		session: Pick<Session, "userId" | "createdAt">,
		revokedBeforeByUser?: Map<string, number>,
	) {
		if (!secondaryStorage) return false;
		const revokedBefore =
			revokedBeforeByUser?.get(session.userId) ??
			Number(await secondaryStorage.get(revokedBeforeKey(session.userId)));
		revokedBeforeByUser?.set(session.userId, revokedBefore);
		return new Date(session.createdAt).getTime() < revokedBefore;
	}

	async function deleteCachedUserSessions(
		userId: string,
		sessionReferences: readonly ActiveSessionReference[],
		revokedAt: number,
		kept: readonly string[],
	) {
		if (!secondaryStorage) return;

		// The cutoff ends every session from before it, and would end one that a
		// hook kept as well. The others are ended by their tokens then.
		if (!kept.length) {
			const previousRevokedBefore = Number(
				await secondaryStorage.get(revokedBeforeKey(userId)),
			);
			await secondaryStorage.set(
				revokedBeforeKey(userId),
				String(Math.max(revokedAt, previousRevokedBefore || 0)),
				revokedBeforeTTL,
			);
		}

		const deletedTokens = new Set(
			sessionReferences
				.map((session) => session.token)
				.filter((token) => !kept.includes(token)),
		);
		for (const token of deletedTokens) {
			await secondaryStorage.delete(token);
		}

		const currentSessionReferences = await getActiveSessionReferences(userId);
		const now = Date.now();
		const remainingSessionReferences = currentSessionReferences.filter(
			(session) => session.expiresAt > now && !deletedTokens.has(session.token),
		);
		await setActiveSessionReferences(userId, remainingSessionReferences, now);
	}

	async function queueCachedUserSessionDeletion(
		userId: string,
		sessionReferences?: readonly ActiveSessionReference[],
		kept: readonly string[] = [],
	) {
		if (!secondaryStorage) return;

		// Callers may capture the revocation set before destructive work because a
		// replacement session created by a later hook must remain active.
		const references =
			sessionReferences ?? (await getActiveSessionReferences(userId));
		const revokedAt = Date.now();
		await queueAfterTransactionHook(
			() => deleteCachedUserSessions(userId, references, revokedAt, kept),
			{
				// Queued with onError so it runs after another hook fails, then rethrown.
				onError(error) {
					throw error;
				},
			},
		);
	}

	async function findUser(userId: string) {
		const currentAdapter = await getCurrentAdapter(adapter);
		return currentAdapter.findOne<User>({
			model: "user",
			where: [
				{
					field: "id",
					value: userId,
				},
			],
		});
	}

	async function revokeCachedUserSessions(
		userId: string,
		sessionReferences: readonly ActiveSessionReference[],
		asked?: AskedOf<Session>,
	) {
		const currentSessionReferences = await getActiveSessionReferences(userId);
		await queueCachedUserSessionDeletion(
			userId,
			[
				...sessionReferences,
				...currentSessionReferences,
				// The list can have missed one, which the rows did not.
				...(asked?.others ?? []).map(({ token, expiresAt }) => ({
					token,
					expiresAt: new Date(expiresAt).getTime(),
				})),
			],
			asked?.kept.map(({ token }) => token),
		);
	}

	// Revoke before the delete.after hooks, which can throw.
	async function deleteSessionRows(
		userId: string,
		onRowsDeleted: (sessions: AskedOf<Session>) => Promise<void>,
	) {
		await deleteManyWithHooks<Session>(
			[{ field: "userId", value: userId }],
			"session",
			{
				fn: async (where, sessions) => {
					const currentAdapter = await getCurrentAdapter(adapter);
					const deleted = await currentAdapter.deleteMany({
						model: "session",
						where,
					});
					await onRowsDeleted(sessions);
					return deleted;
				},
				executeMainFn: false,
			},
		);
	}

	async function withVerificationConsumeLock<T>(
		key: string,
		fn: () => Promise<T>,
	): Promise<T> {
		// Workers never settle I/O of a request that has ended, so a lock held
		// by that request would never be released. Callers race at the database
		// instead, so a `delete.before` hook can run for one that loses.
		if (isWorkerd()) return fn();
		// Waiting here while holding a transaction's connection can deadlock.
		const store = await getCurrentDBAdapterAsyncLocalStorage()
			.then((als) => als.getStore())
			.catch(() => undefined);
		const holdsConnection =
			store?.isTransactionActive &&
			adapter.options?.adapterConfig.transaction !== false;
		if (holdsConnection) return fn();
		const previous = verificationConsumeLocks.get(key) ?? Promise.resolve();
		let release!: () => void;
		const current = new Promise<void>((resolve) => {
			release = resolve;
		});
		const next = previous.catch(() => {}).then(() => current);
		verificationConsumeLocks.set(key, next);
		await previous.catch(() => {});
		try {
			return await fn();
		} finally {
			release();
			if (verificationConsumeLocks.get(key) === next) {
				verificationConsumeLocks.delete(key);
			}
		}
	}

	// Best-effort maintenance: a failed sweep must not fail the request it rides on.
	// Deferred past the caller's transaction so its rows' after-delete hooks run
	// here, inside the catch, not after the caller's commit. Readers either
	// check `expiresAt` or, like revocation markers, treat any row they find as
	// revoked, which fails closed. So the sweep only bounds table growth.
	async function deleteExpiredVerifications(found?: Verification | null) {
		if (options.verification?.disableCleanup) return;
		const now = Date.now();
		let where: Where[];
		if (now >= nextVerificationCleanupAt) {
			nextVerificationCleanupAt = now + VERIFICATION_CLEANUP_INTERVAL_MS;
			where = [{ field: "expiresAt", value: new Date(now), operator: "lt" }];
		} else if (found && new Date(found.expiresAt).getTime() < now) {
			// Not every reader checks `expiresAt`, so a lookup that finds an
			// expired row deletes every expired row of that identifier. The
			// delete runs after the caller's transaction commits, so only a
			// lookup inside that transaction can still see the row. The
			// throttled sweep only bounds table growth.
			where = [
				{ field: "identifier", value: found.identifier },
				{ field: "expiresAt", value: new Date(now), operator: "lt" },
			];
		} else {
			return;
		}
		await queueAfterTransactionHook(async () => {
			try {
				await deleteManyWithHooks(where, "verification", undefined);
			} catch (error) {
				logger.error("Failed to delete expired verification values", error);
			}
		});
	}

	/**
	 * Writes to a row only while it still holds `guard.where`. The guard and
	 * the write are one statement, so a write that lands after the row has
	 * moved on changes nothing. It throws from inside the write: a miss that
	 * came back empty would read as a hook's veto, and would still run the
	 * hooks that follow a write.
	 */
	const guardedUpdate = <T extends Record<string, unknown>>(
		model: "user" | "account",
		byId: Where,
		guard: UpdateGuard,
	) => ({
		async fn(actualData: Record<string, unknown>) {
			const updated = await (
				await getCurrentAdapter(adapter)
			).incrementOne<T>({
				model,
				where: [byId, ...guard.where],
				increment: {},
				set: actualData,
			});
			if (!updated) throw guard.missed();
			return updated;
		},
	});

	/**
	 * A guarded write of an account. A driver that is wrong about how many rows
	 * it changed, or a connection that breaks before the answer comes, can leave
	 * a password written and look like a miss or a failure. The row settles it:
	 * a hash is salted, so the one it holds is this write's or somebody else's.
	 */
	const guardedAccountUpdate = (byId: Where, guard: UpdateGuard) => {
		const { fn } = guardedUpdate<Account>("account", byId, {
			where: guard.where,
			missed: () => missed,
		});
		const missed = {};
		return {
			async fn(actualData: Record<string, unknown>) {
				let failure: unknown;
				try {
					return await fn(actualData);
				} catch (error) {
					failure = error;
				}
				const { password } = actualData;
				if (typeof password === "string") {
					const current = await (
						await getCurrentAdapter(adapter)
					)
						.findOne<Account>({ model: "account", where: [byId] })
						.catch((error: unknown) => {
							// Not known, so not a miss: that would read as a refusal. A
							// transaction that failed cannot be read from, and is undone.
							throw failure === missed ? error : failure;
						});
					if (current?.password === password) return current;
				}
				throw failure === missed ? guard.missed() : failure;
			},
		};
	};

	return {
		createOAuthUser: async (
			user: Omit<User, "id" | "createdAt" | "updatedAt">,
			account: Omit<Account, "userId" | "id" | "createdAt" | "updatedAt"> &
				Partial<Account>,
		) => {
			assertUserImage(options, user);
			return runWithTransaction(adapter, async () => {
				const createdUser = await createWithHooks(
					{
						// todo: we should remove auto setting createdAt and updatedAt in the next major release, since the db generators already handle that
						createdAt: new Date(),
						updatedAt: new Date(),
						...user,
						email: user.email?.toLowerCase(),
					},
					"user",
					undefined,
				);
				if (!createdUser) {
					throw new APIError("BAD_REQUEST", {
						message: "Failed to create user",
					});
				}
				const createdAccount = await createWithHooks(
					{
						...account,
						userId: createdUser.id,
						// todo: we should remove auto setting createdAt and updatedAt in the next major release, since the db generators already handle that
						createdAt: new Date(),
						updatedAt: new Date(),
					},
					"account",
					undefined,
				);
				return {
					user: createdUser,
					account: createdAccount,
				};
			});
		},
		createUser: async <T>(
			user: Omit<User, "id" | "createdAt" | "updatedAt" | "emailVerified"> &
				Partial<User> &
				Record<string, any>,
			source: UserProvisioningSource,
		) => {
			const data = {
				// todo: we should remove auto setting createdAt and updatedAt in the next major release, since the db generators already handle that
				createdAt: new Date(),
				updatedAt: new Date(),
				...user,
				email: user.email?.toLowerCase(),
			};
			assertUserImage(options, data);

			if (options.user?.validateUserInfo) {
				const validationSource: ValidateUserInfoSource = {
					...source,
					action: "create-user",
				};
				assertValidUserInfoSource(validationSource);
				let endpointContext: GenericEndpointContext;
				try {
					endpointContext =
						getCurrentAuthEndpointContext() as GenericEndpointContext;
				} catch (error) {
					logger.error(
						"Unable to run validateUserInfo: missing endpoint context",
						error,
					);
					throw new APIError("FORBIDDEN", {
						code: "validation_context_missing",
						message: "User validation requires an endpoint context",
					});
				}
				await assertValidUserInfo(endpointContext, {
					user: data,
					source: validationSource,
				});
			}

			const createdUser = await createWithHooks(data, "user", undefined);

			return createdUser as T & User;
		},
		createAccount: async <T extends Record<string, any>>(
			account: Omit<Account, "id" | "createdAt" | "updatedAt"> &
				Partial<Account> &
				T,
		) => {
			const createdAccount = await createWithHooks(
				{
					// todo: we should remove auto setting createdAt and updatedAt in the next major release, since the db generators already handle that
					createdAt: new Date(),
					updatedAt: new Date(),
					...account,
				},
				"account",
				undefined,
			);
			return createdAccount as T & Account;
		},
		listSessions: async (
			userId: string,
			options?: { onlyActiveSessions?: boolean | undefined } | undefined,
		) => {
			if (databaseSessionFallbackEnabled) {
				// The database holds every session, including ones whose cached copy
				// failed to write, so list from it. Expired rows are skipped, as the
				// cached list does.
				const sessions = await findEverySession([
					{ field: "userId", value: userId },
					{ field: "expiresAt", value: new Date(), operator: "gt" },
				]);
				return sessions.map((session) =>
					parseSessionOutput(ctx.options, session),
				);
			}
			if (secondaryStorage) {
				const currentList = await secondaryStorage.get(
					`active-sessions-${userId}`,
				);
				if (!currentList) return [];

				const list: { token: string; expiresAt: number }[] =
					safeJSONParse(currentList) || [];
				const now = Date.now();

				const seenTokens = new Set<string>();
				const sessions: Session[] = [];
				const revokedBeforeByUser = new Map<string, number>();

				for (const { token, expiresAt } of list) {
					if (expiresAt <= now || seenTokens.has(token)) continue;
					seenTokens.add(token);

					const data = await secondaryStorage.get(token);
					if (!data) continue;

					try {
						const parsed = (
							typeof data === "string" ? JSON.parse(data) : data
						) as {
							session: Session;
							user: User;
						};
						if (
							!parsed?.session ||
							(await isRevokedSession(parsed.session, revokedBeforeByUser))
						)
							continue;

						sessions.push(
							parseSessionOutput(ctx.options, {
								...parsed.session,
								expiresAt: new Date(parsed.session.expiresAt),
							}),
						);
					} catch {
						continue;
					}
				}
				return sessions;
			}

			const sessions = await findEverySession([
				{
					field: "userId",
					value: userId,
				},
				...(options?.onlyActiveSessions
					? [
							{
								field: "expiresAt",
								value: new Date(),
								operator: "gt",
							} satisfies Where,
						]
					: []),
			]);
			return sessions;
		},
		listUsers: async (
			limit?: number | undefined,
			offset?: number | undefined,
			sortBy?:
				| {
						field: string;
						direction: "asc" | "desc";
				  }
				| undefined,
			where?: Where[] | undefined,
		) => {
			const users = await (
				await getCurrentAdapter(adapter)
			).findMany<User>({
				model: "user",
				limit,
				offset,
				sortBy,
				where,
			});
			return users;
		},
		countTotalUsers: async (where?: Where[] | undefined) => {
			const total = await (
				await getCurrentAdapter(adapter)
			).count({
				model: "user",
				where,
			});
			if (typeof total === "string") {
				return parseInt(total, 10);
			}
			return total;
		},
		deleteUser: async (userId: string) => {
			const sessionReferences = await getActiveSessionReferences(userId);
			const revokeCachedSessions = () =>
				revokeCachedUserSessions(userId, sessionReferences);
			// One transaction, so a failed delete keeps the sessions and accounts.
			await runWithTransaction(adapter, async () => {
				// Revoke before the delete.after hooks, which can throw.
				await deleteWithHooks([{ field: "id", value: userId }], "user", {
					fn: async (where) => {
						if (!secondaryStorage || options.session?.storeSessionInDatabase) {
							await deleteSessionRows(userId, () => revokeCachedSessions());
						}
						await deleteManyWithHooks(
							[
								{
									field: "userId",
									value: userId,
								},
							],
							"account",
							undefined,
						);
						const currentAdapter = await getCurrentAdapter(adapter);
						await currentAdapter.deleteMany({
							model: "user",
							where,
						});
						// A row-level policy or trigger can skip the delete without an error.
						if (await findUser(userId)) {
							throw APIError.from(
								"BAD_REQUEST",
								BASE_ERROR_CODES.FAILED_TO_DELETE_USER,
							);
						}
						await revokeCachedSessions();
					},
					executeMainFn: false,
				});
			});
		},
		createSession: async (
			userId: string,
			dontRememberMe?: boolean | undefined,
			override?: (Partial<Session> & Record<string, any>) | undefined,
			overrideAll?: boolean | undefined,
			storageOptions?:
				| { deferSecondaryStorageWrites?: boolean | undefined }
				| undefined,
		) => {
			const headers: Headers | undefined = await (async () => {
				const ctx = tryGetCurrentAuthEndpointContext();
				return ctx?.headers || ctx?.request?.headers;
			})();
			const storeInDb = options.session?.storeSessionInDatabase;
			// Deferring is only safe when the database can serve the session. When
			// secondary storage is the session store, its write is the session
			// itself and must fail inside the caller's transaction.
			const deferMirror =
				storageOptions?.deferSecondaryStorageWrites === true &&
				databaseSessionFallbackEnabled;
			const {
				// always ignore override id - new sessions must have new ids
				id: _,
				...rest
			} = override || {};

			// When secondary storage is the only store, the database adapter
			// won't run, so we need to generate an id ourselves.
			let sessionId: string | undefined;
			if (secondaryStorage && !storeInDb) {
				const generatedId = ctx.generateId({ model: "session" });
				sessionId = generatedId !== false ? generatedId : generateId();
			}

			// we're parsing default values for session additional fields
			const defaultAdditionalFields = getSessionDefaultFields(options);
			const data = {
				...(sessionId ? { id: sessionId } : {}),
				ipAddress: headers ? getIP(headers, options) || "" : "",
				userAgent: headers?.get("user-agent") || "",
				...rest,
				/**
				 * If the user doesn't want to be remembered
				 * set the session to expire in 1 day.
				 * The cookie will be set to expire at the end of the session
				 */
				expiresAt: dontRememberMe
					? getDate(60 * 60 * 24, "sec") // 1 day
					: getDate(sessionExpiration, "sec"),
				userId,
				token: generateId(32),
				// todo: we should remove auto setting createdAt and updatedAt in the next major release, since the db generators already handle that
				createdAt: rest.createdAt ?? new Date(),
				updatedAt: new Date(),
				...defaultAdditionalFields,
				...(overrideAll ? rest : {}),
			} satisfies Partial<Session>;
			data.expiresAt = capSessionExpiresAt(
				options,
				data.createdAt,
				data.expiresAt,
			);
			const mirrorSessionToSecondaryStorage = async (sessionData: Session) => {
				if (!secondaryStorage) return sessionData;
				const currentList = await secondaryStorage.get(
					`active-sessions-${userId}`,
				);

				let list: { token: string; expiresAt: number }[] = [];
				const now = Date.now();
				if (currentList) {
					list = safeJSONParse(currentList) || [];
					list = list.filter(
						(session) =>
							session.expiresAt > now && session.token !== data.token,
					);
				}

				await setActiveSessionReferences(
					userId,
					[...list, { token: data.token, expiresAt: data.expiresAt.getTime() }],
					now,
				);

				const user = await (
					await getCurrentAdapter(adapter)
				).findOne<User>({
					model: "user",
					where: [{ field: "id", value: userId }],
				});
				const sessionTTL = getTTLSeconds(data.expiresAt, now);
				if (sessionTTL > 0) {
					await secondaryStorage.set(
						data.token,
						// Keep the millisecond creation time: a database column without
						// fractional seconds rounds it, and revocation cutoffs compare it.
						JSON.stringify({
							session: { ...sessionData, createdAt: data.createdAt },
							user,
						}),
						sessionTTL,
					);
				}
				return sessionData;
			};
			const res = await createWithHooks(
				data,
				"session",
				secondaryStorage
					? {
							fn: async (sessionData) => {
								if (!deferMirror) {
									return mirrorSessionToSecondaryStorage(
										sessionData as Session,
									);
								}
								// Queued here, before createWithHooks queues the session's
								// after hooks, so a hook that revokes the session runs after
								// the cached copy exists and removes it.
								await queueAfterTransactionHook(
									async () => {
										await mirrorSessionToSecondaryStorage(
											sessionData as Session,
										);
									},
									{
										onError(error: unknown) {
											logger.error(
												"Failed to mirror committed session to secondary storage",
												error,
											);
										},
									},
								);
								return sessionData;
							},
							executeMainFn: storeInDb,
						}
					: undefined,
			);
			return res as Session;
		},
		findSession: async (
			token: string,
		): Promise<{
			session: Session & Record<string, any>;
			user: User & Record<string, any>;
		} | null> => {
			// The session of a call made through `auth.api.$asUser` is not
			// stored, and exists while its call runs.
			const actor = getActor(token);
			if (actor) return actor;
			if (secondaryStorage) {
				const sessionStringified = await secondaryStorage.get(token);
				// When preserveSessionInDatabase is enabled, revoked sessions
				// remain in the database for audit purposes. Skip the database
				// fallback to prevent those revoked sessions from being restored.
				if (
					!sessionStringified &&
					(!options.session?.storeSessionInDatabase ||
						ctx.options.session?.preserveSessionInDatabase)
				) {
					return null;
				}
				if (sessionStringified) {
					const s = safeJSONParse<{
						session: Session;
						user: User | null;
					}>(sessionStringified);
					if (!s || (await isRevokedSession(s.session))) return null;
					const user = s.user ?? (await findUser(s.session.userId));
					if (!user) return null;
					const parsedSession = parseSessionOutput(ctx.options, {
						...s.session,
						expiresAt: new Date(s.session.expiresAt),
						createdAt: new Date(s.session.createdAt),
						updatedAt: new Date(s.session.updatedAt),
					});
					const parsedUser = parseUserOutput(ctx.options, {
						...user,
						createdAt: new Date(user.createdAt),
						updatedAt: new Date(user.updatedAt),
					});
					return {
						session: parsedSession,
						user: parsedUser,
					};
				}
			}

			const currentAdapter = await getCurrentAdapter(adapter);
			const result = await currentAdapter.findOne<
				Session & { user: User | null }
			>({
				model: "session",
				where: [
					{
						value: token,
						field: "token",
					},
				],
				join: {
					user: true,
				},
			});
			if (!result) return null;

			const { user, ...session } = result;
			// Bulk revocation deletes database rows, so a row read here outlived
			// it. Its `createdAt` may be rounded, so the cutoff is not compared.
			if (!user) return null;
			const parsedSession = parseSessionOutput(ctx.options, session);
			const parsedUser = parseUserOutput(ctx.options, user);
			return {
				session: parsedSession,
				user: parsedUser,
			};
		},
		findSessions: async (
			sessionTokens: string[],
			options?:
				| {
						onlyActiveSessions?: boolean | undefined;
				  }
				| undefined,
		) => {
			const uniqueTokens = [...new Set(sessionTokens)];
			const sessionsByToken = new Map<
				string,
				{ session: Session; user: User }
			>();
			const missingTokens: string[] = [];
			const cachedSessions: {
				token: string;
				session: Session;
				user: User | null;
			}[] = [];
			const revokedBeforeByUser = new Map<string, number>();
			if (secondaryStorage) {
				for (const sessionToken of uniqueTokens) {
					const sessionStringified = await secondaryStorage.get(sessionToken);
					if (sessionStringified) {
						try {
							const s = (
								typeof sessionStringified === "string"
									? JSON.parse(sessionStringified)
									: sessionStringified
							) as {
								session: Session;
								user: User | null;
							};
							if (
								!s ||
								(await isRevokedSession(s.session, revokedBeforeByUser))
							)
								continue;
							const expiresAt = new Date(s.session.expiresAt);
							if (options?.onlyActiveSessions && expiresAt <= new Date()) {
								continue;
							}
							cachedSessions.push({
								token: sessionToken,
								session: {
									...s.session,
									expiresAt,
									createdAt: new Date(s.session.createdAt),
									updatedAt: new Date(s.session.updatedAt),
								},
								user: s.user,
							});
						} catch {
							// Skip invalid/corrupt session data
							continue;
						}
					} else {
						missingTokens.push(sessionToken);
					}
				}
			}
			// Outside the try, so a failed user read is not dropped as corrupt data.
			for (const cached of cachedSessions) {
				const user = cached.user ?? (await findUser(cached.session.userId));
				if (!user) continue;
				sessionsByToken.set(cached.token, {
					session: cached.session,
					user: {
						...user,
						createdAt: new Date(user.createdAt),
						updatedAt: new Date(user.updatedAt),
					},
				});
			}

			const databaseTokens = secondaryStorage ? missingTokens : uniqueTokens;
			if (
				databaseTokens.length > 0 &&
				(!secondaryStorage || databaseSessionFallbackEnabled)
			) {
				const databaseSessions = await (
					await getCurrentAdapter(adapter)
				).findMany<Session & { user: User | null }>({
					model: "session",
					limit: databaseTokens.length,
					where: [
						{
							field: "token",
							value: databaseTokens,
							operator: "in",
						},
						...(options?.onlyActiveSessions
							? [
									{
										field: "expiresAt",
										value: new Date(),
										operator: "gt",
									} satisfies Where,
								]
							: []),
					],
					join: {
						user: true,
					},
				});

				for (const { user, ...session } of databaseSessions) {
					if (user) {
						sessionsByToken.set(session.token, { session, user });
					}
				}
			}
			return uniqueTokens.flatMap((token) => {
				const session = sessionsByToken.get(token);
				return session ? [session] : [];
			});
		},
		updateSession: async (
			sessionToken: string,
			session: Partial<Session> & Record<string, any>,
		) => {
			// The session of a call made through `auth.api.$asUser` is not
			// stored: a change to it holds for the rest of that call only.
			const actor = getActor(sessionToken);
			if (actor) {
				const { id: _id, token: _token, userId: _userId, ...changes } = session;
				Object.assign(actor.session, changes);
				return actor.session;
			}
			const updatedSession = await updateWithHooks<Session>(
				session,
				[{ field: "token", value: sessionToken }],
				"session",
				secondaryStorage
					? {
							async fn(data) {
								const currentSession = await secondaryStorage.get(sessionToken);
								if (!currentSession) {
									return null;
								}

								const parsedSession = safeJSONParse<{
									session: Session;
									user: User;
								}>(currentSession);
								if (!parsedSession) return null;

								const mergedSession = {
									...parsedSession.session,
									...data,
									expiresAt: new Date(
										data.expiresAt ?? parsedSession.session.expiresAt,
									),
									createdAt: new Date(parsedSession.session.createdAt),
									updatedAt: new Date(
										data.updatedAt ?? parsedSession.session.updatedAt,
									),
								};

								const updatedSession = parseSessionOutput(
									ctx.options,
									mergedSession,
								);

								const now = Date.now();
								const expiresMs = new Date(updatedSession.expiresAt).getTime();
								const sessionTTL = getTTLSeconds(expiresMs, now);

								if (sessionTTL > 0) {
									await secondaryStorage.set(
										sessionToken,
										JSON.stringify({
											session: updatedSession,
											user: parsedSession.user,
										}),
										sessionTTL,
									);

									const listKey = `active-sessions-${updatedSession.userId}`;
									const listRaw = await secondaryStorage.get(listKey);
									const list: { token: string; expiresAt: number }[] = listRaw
										? safeJSONParse(listRaw) || []
										: [];

									const filtered = list
										.filter(
											(s) => s.token !== sessionToken && s.expiresAt > now,
										)
										.concat([{ token: sessionToken, expiresAt: expiresMs }]);

									await setActiveSessionReferences(
										updatedSession.userId,
										filtered,
										now,
									);
								}

								return updatedSession;
							},
							executeMainFn: options.session?.storeSessionInDatabase,
						}
					: undefined,
			);
			return updatedSession;
		},
		renewSession: async (token: string) => {
			const now = new Date();
			const renewal = {
				token: generateId(32),
				createdAt: now,
				updatedAt: now,
			};
			// Matching on the old token is what lets one of two renewals win: the
			// second finds no row with it. An expired row is not renewed.
			const live: Where[] = [
				{ field: "token", value: token },
				{ field: "expiresAt", value: now, operator: "gt" },
			];
			if (!secondaryStorage) {
				return updateWithHooks<Session>(renewal, live, "session");
			}

			// The cached copy is taken out first, for the same reason: a second
			// renewal finds none. It is put back if this one does not happen.
			const claimed = await secondaryStorage.getAndDelete(token);
			const copy = claimed
				? typeof claimed === "string"
					? safeJSONParse<{ session: Session; user: User | null }>(claimed)
					: (claimed as { session: Session; user: User | null })
				: null;
			const restore = async () => {
				if (!copy) return;
				const ttl = getTTLSeconds(
					new Date(copy.session.expiresAt).getTime(),
					Date.now(),
				);
				if (ttl > 0) {
					await secondaryStorage.set(token, JSON.stringify(copy), ttl);
				}
			};
			// A copy that expired, or that a sign-out of every device left
			// behind, is not a session any more: renewing it would bring it back.
			const cached =
				copy &&
				new Date(copy.session.expiresAt) > now &&
				!(await isRevokedSession(copy.session))
					? copy
					: null;
			// Without a copy, only a database that is the session store can
			// still hold the session.
			if (!cached && !databaseSessionFallbackEnabled) {
				return null;
			}

			let renewed: Session | null;
			try {
				renewed = await updateWithHooks<Session>(renewal, live, "session", {
					fn: async (data) => (cached ? { ...cached.session, ...data } : null),
					executeMainFn: options.session?.storeSessionInDatabase,
				});
				if (!renewed) {
					// A hook refused, or the database no longer has the row. The
					// copy goes back only if the session is still there: with a
					// database, that is for its row to say.
					const stillThere =
						!options.session?.storeSessionInDatabase ||
						!!(await (
							await getCurrentAdapter(adapter)
						).findOne<Session>({ model: "session", where: live }));
					if (stillThere) await restore();
					return null;
				}
				if (cached) {
					const session = parseSessionOutput(ctx.options, {
						...cached.session,
						...renewed,
						// Keep the millisecond creation time: a database column
						// without fractional seconds rounds it.
						createdAt: renewal.createdAt,
						expiresAt: new Date(cached.session.expiresAt),
					});
					const expiresAt = session.expiresAt.getTime();
					const ttl = getTTLSeconds(expiresAt, now.getTime());
					if (ttl > 0) {
						await secondaryStorage.set(
							session.token,
							JSON.stringify({ session, user: cached.user }),
							ttl,
						);
					}
					const references = await getActiveSessionReferences(session.userId);
					await setActiveSessionReferences(
						session.userId,
						[
							...references.filter(
								(reference) =>
									reference.token !== token &&
									reference.token !== session.token,
							),
							{ token: session.token, expiresAt },
						],
						now.getTime(),
					);
					return session;
				}
				return renewed;
			} catch (error) {
				await restore();
				throw error;
			}
		},
		deleteSession: async (token: string) => {
			if (secondaryStorage) {
				// remove the session from the active sessions list
				const data = await secondaryStorage.get(token);
				if (data) {
					const { session } =
						safeJSONParse<{
							session: Session;
							user: User;
						}>(data) ?? {};
					if (!session) {
						logger.error("Session not found in secondary storage");
						return;
					}
					const userId = session.userId;

					const currentList = await secondaryStorage.get(
						`active-sessions-${userId}`,
					);
					if (currentList) {
						const list: { token: string; expiresAt: number }[] =
							safeJSONParse(currentList) || [];
						const now = Date.now();

						const filtered = list.filter(
							(session) => session.expiresAt > now && session.token !== token,
						);
						await setActiveSessionReferences(userId, filtered, now);
					} else {
						logger.error("Active sessions list not found in secondary storage");
					}
				}

				await secondaryStorage.delete(token);

				if (!options.session?.storeSessionInDatabase) {
					return;
				}
				if (ctx.options.session?.preserveSessionInDatabase) {
					await endPreservedSessions([{ field: "token", value: token }]);
					return;
				}
			}

			await deleteWithHooks(
				[{ field: "token", value: token }],
				"session",
				undefined,
			);
		},
		deleteAccounts: async (userId: string) => {
			await deleteManyWithHooks(
				[
					{
						field: "userId",
						value: userId,
					},
				],
				"account",
				undefined,
			);
		},
		/**
		 * Delete an account by its primary key.
		 *
		 * @param id - The account row's primary key, not its accountId.
		 */
		deleteAccount: async (id: string) => {
			await deleteWithHooks(
				[
					{
						field: "id",
						value: id,
					},
				],
				"account",
				undefined,
			);
		},
		deleteUserSessions: async (userId: string) => {
			const sessionReferences = await getActiveSessionReferences(userId);
			if (!secondaryStorage) {
				await deleteManyWithHooks(
					[{ field: "userId", value: userId }],
					"session",
					undefined,
				);
				return;
			}
			if (!options.session?.storeSessionInDatabase) {
				await queueCachedUserSessionDeletion(userId, sessionReferences);
				return;
			}
			// Revoke the cached copies as soon as the rows end, before delete.after
			// hooks are queued, so replacement sessions those hooks create stay
			// active. The session index is read again at that point: a session
			// created while delete.before hooks ran is missing from the first read,
			// and its creation time can equal the cutoff.
			const revokeCachedSessions = (sessions: AskedOf<Session>) =>
				revokeCachedUserSessions(userId, sessionReferences, sessions);
			if (ctx.options.session?.preserveSessionInDatabase) {
				await endPreservedSessions(
					[{ field: "userId", value: userId }],
					revokeCachedSessions,
				);
				return;
			}
			await deleteSessionRows(userId, revokeCachedSessions);
		},
		deleteSessions: async (sessionTokens: string[]) => {
			if (secondaryStorage) {
				await Promise.all(
					sessionTokens.map((token) => secondaryStorage.delete(token)),
				);

				if (!options.session?.storeSessionInDatabase) {
					return;
				}
				if (ctx.options.session?.preserveSessionInDatabase) {
					await endPreservedSessions([
						{ field: "token", value: sessionTokens, operator: "in" },
					]);
					return;
				}
			}
			await deleteManyWithHooks(
				[
					{
						field: "token",
						value: sessionTokens,
						operator: "in",
					},
				],
				"session",
				undefined,
			);
		},
		findAccountOwnerByKey: async ({ providerId, accountId }) => {
			const accountWithUser = await findAccountByExactKey<
				Account & { user: User | null }
			>({ providerId, accountId }, { user: true });
			if (!accountWithUser) return null;
			const { user, ...account } = accountWithUser;
			return user
				? { kind: "owned" as const, user, account }
				: { kind: "orphaned" as const, account };
		},
		findUserByEmail: async (
			email: string,
			options?: { includeAccounts: boolean } | undefined,
		) => {
			const currentAdapter = await getCurrentAdapter(adapter);
			const result = await currentAdapter.findOne<
				User & { account: Account[] | undefined }
			>({
				model: "user",
				where: [
					{
						value: email.toLowerCase(),
						field: "email",
					},
				],
				join: options?.includeAccounts ? { account: true } : {},
			});
			if (!result) return null;
			// The database's equality may be looser than ours: accent-insensitive
			// collations match look-alike addresses to this row. Only hand back a
			// row whose stored address is the one that was asked for.
			const normalize = (value: string) => value.normalize("NFC").toLowerCase();
			if (normalize(result.email) !== normalize(email)) {
				return null;
			}
			const { account: accounts, ...user } = result;
			return {
				user,
				accounts: accounts ?? [],
			};
		},
		findUserById: async (userId: string) => {
			if (!userId) return null;
			return findUser(userId);
		},
		linkAccount: async (
			account: Omit<Account, "id" | "createdAt" | "updatedAt"> &
				Partial<Account>,
		) => {
			const _account = await createWithHooks(
				{
					// todo: we should remove auto setting createdAt and updatedAt in the next major release, since the db generators already handle that
					createdAt: new Date(),
					updatedAt: new Date(),
					...account,
				},
				"account",
				undefined,
			);
			return _account;
		},
		updateUser: async (
			userId: string,
			data: Partial<User> & Record<string, any>,
			guard?: UpdateGuard,
		) => {
			assertUserImage(options, data);
			const byId: Where = { field: "id", value: userId };
			const user = await updateWithHooks<User>(
				{
					...data,
					...(data.email ? { email: data.email.toLowerCase() } : {}),
				},
				// The conditions the write uses, guard included, as hooks see them.
				guard ? [byId, ...guard.where] : [byId],
				"user",
				guard ? guardedUpdate<User>("user", byId, guard) : undefined,
			);
			await queueAfterTransactionHook(() => refreshUserSessions(user), {
				onError(error) {
					logger.error(
						"Failed to refresh committed user sessions in secondary storage",
						error,
					);
				},
			});
			return user;
		},
		updateUserByEmail: async (
			email: string,
			data: Partial<User & Record<string, any>>,
		) => {
			assertUserImage(options, data);
			const user = await updateWithHooks<User>(
				{
					...data,
					...(data.email ? { email: data.email.toLowerCase() } : {}),
				},
				[
					{
						field: "email",
						value: email.toLowerCase(),
					},
				],
				"user",
				undefined,
			);
			await queueAfterTransactionHook(() => refreshUserSessions(user), {
				onError(error) {
					logger.error(
						"Failed to refresh committed user sessions in secondary storage",
						error,
					);
				},
			});
			return user;
		},
		updatePassword: async (userId: string, password: string) => {
			await updateManyWithHooks(
				{
					password,
				},
				[
					{
						field: "userId",
						value: userId,
					},
					{
						field: "providerId",
						value: "credential",
					},
					{
						field: "accountId",
						value: userId,
					},
				],
				"account",
				undefined,
			);
		},
		/**
		 * Every account of the user, oldest first. Read a page at a time: the
		 * callers decide from this list whether the user has a password, which
		 * providers are linked and whether an account is the last one, and a
		 * plain `findMany` stops at `defaultFindManyLimit` rows.
		 */
		findAccounts: async (userId: string) => {
			const accounts = await findAllPages<Account>(
				await getCurrentAdapter(adapter),
				{ model: "account", where: [{ field: "userId", value: userId }] },
				pageSize,
			);
			return accounts.sort(
				(a, b) =>
					new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
			);
		},
		findCredentialAccount: async (userId: string) => {
			const accounts = await (
				await getCurrentAdapter(adapter)
			).findMany<Account>({
				model: "account",
				where: [
					{ field: "userId", value: userId },
					{ field: "providerId", value: "credential" },
					{ field: "accountId", value: userId },
				],
			});
			return credentialAccountsOf(accounts, userId)[0] ?? null;
		},
		findAccountByKey: async ({ providerId, accountId }) => {
			return findAccountByExactKey<Account>({ providerId, accountId });
		},
		findAccountByUserId: async (userId: string) => {
			const account = await (
				await getCurrentAdapter(adapter)
			).findMany<Account>({
				model: "account",
				where: [
					{
						field: "userId",
						value: userId,
					},
				],
			});
			return account;
		},
		updateAccount: async (
			id: string,
			data: Partial<Account>,
			guard?: UpdateGuard,
		) => {
			const byId: Where = { field: "id", value: id };
			const account = await updateWithHooks<Account>(
				data,
				// Without the guard: it holds the password that is replaced, which
				// is not for hooks to see.
				[byId],
				"account",
				guard ? guardedAccountUpdate(byId, guard) : undefined,
			);
			return account;
		},
		createVerificationValue: async (
			data: Omit<Verification, "createdAt" | "id" | "updatedAt"> &
				Partial<Verification>,
		) => {
			const storageOption = getStorageOption(
				data.identifier,
				options.verification?.storeIdentifier,
			);
			const storedIdentifier = await processIdentifier(
				data.identifier,
				storageOption,
			);

			const verification = await createWithHooks(
				{
					// todo: we should remove auto setting createdAt and updatedAt in the next major release, since the db generators already handle that
					createdAt: new Date(),
					updatedAt: new Date(),
					...data,
					identifier: storedIdentifier,
				},
				"verification",
				secondaryStorage
					? {
							async fn(verificationData) {
								const ttl = getTTLSeconds(verificationData.expiresAt);
								if (ttl > 0) {
									await secondaryStorage.set(
										`verification:${storedIdentifier}`,
										JSON.stringify(verificationData),
										ttl,
									);
								}
								return verificationData;
							},
							executeMainFn: options.verification?.storeInDatabase,
						}
					: undefined,
			);
			return verification as Verification | null;
		},
		findVerificationValue: async (identifier: string) => {
			const storageOption = getStorageOption(
				identifier,
				options.verification?.storeIdentifier,
			);
			const storedIdentifier = await processIdentifier(
				identifier,
				storageOption,
			);

			if (secondaryStorage) {
				const cached = await secondaryStorage.get(
					`verification:${storedIdentifier}`,
				);
				if (cached) {
					const parsed = safeJSONParse<Verification>(cached);
					if (parsed) {
						return parsed;
					}
				}
				if (storageOption && storageOption !== "plain") {
					const plainCached = await secondaryStorage.get(
						`verification:${identifier}`,
					);
					if (plainCached) {
						const parsed = safeJSONParse<Verification>(plainCached);
						if (parsed) {
							return parsed;
						}
					}
				}
				if (!options.verification?.storeInDatabase) {
					return null;
				}
			}

			const currentAdapter = await getCurrentAdapter(adapter);

			async function findByIdentifier(id: string) {
				return currentAdapter.findMany<Verification>({
					model: "verification",
					where: [{ field: "identifier", value: id }],
					sortBy: { field: "createdAt", direction: "desc" },
					limit: 1,
				});
			}

			let verification = await findByIdentifier(storedIdentifier);

			if (!verification.length && storageOption && storageOption !== "plain") {
				verification = await findByIdentifier(identifier);
			}

			const found = (verification[0] as Verification | undefined) ?? null;
			await deleteExpiredVerifications(found);

			return found;
		},
		deleteVerificationByIdentifier: async (identifier: string) => {
			const storageOption = getStorageOption(
				identifier,
				options.verification?.storeIdentifier,
			);
			const storedIdentifier = await processIdentifier(
				identifier,
				storageOption,
			);

			if (secondaryStorage) {
				await secondaryStorage.delete(`verification:${storedIdentifier}`);
			}

			if (!secondaryStorage || options.verification?.storeInDatabase) {
				await deleteWithHooks(
					[{ field: "identifier", value: storedIdentifier }],
					"verification",
					undefined,
				);
			}
		},
		/**
		 * Atomically consume a single-use verification row by `identifier` and
		 * return it. The first concurrent caller receives the latest row for the
		 * identifier; every other caller racing against it receives `null`.
		 *
		 * Race-safe replacement for the `findVerificationValue` then
		 * `deleteVerificationByIdentifier` pair. Callers MUST gate any state
		 * change (issue session, mint token, change password) on a non-null
		 * return value, because consuming one row invalidates the whole
		 * identifier and stale rows cannot be replayed.
		 *
		 * Rows past their `expiresAt` are treated as already invalid: the row
		 * is still deleted (so it cannot be replayed later) but `null` is
		 * returned. Callers do not need their own `expiresAt` gate.
		 *
		 * The secondary-storage-only path (`storeInDatabase: false`) consumes
		 * through `getAndDelete`, which is required on `SecondaryStorage` so
		 * single-use values are not read and deleted as separate operations.
		 */
		consumeVerificationValue: async (
			identifier: string,
		): Promise<Verification | null> => {
			const storageOption = getStorageOption(
				identifier,
				options.verification?.storeIdentifier,
			);
			const storedIdentifier = await processIdentifier(
				identifier,
				storageOption,
			);
			const identifiersToTry =
				storageOption && storageOption !== "plain"
					? [storedIdentifier, identifier]
					: [storedIdentifier];

			// Dates arrive as strings, also from a client that parses the JSON
			// itself. They are made dates again, as the DB adapter returns them.
			const hydrateCachedVerification = (raw: unknown): Verification | null => {
				const candidate = safeJSONParse<Verification>(raw);
				if (!candidate || typeof candidate !== "object") return null;
				const expiresAt = new Date(candidate.expiresAt);
				if (!Number.isFinite(expiresAt.getTime())) return null;
				return { ...candidate, expiresAt };
			};

			let consumed: Verification | null = null;

			if (secondaryStorage && !options.verification?.storeInDatabase) {
				const consumeCacheKey = async (key: string) => {
					return hydrateCachedVerification(
						await secondaryStorage.getAndDelete(key),
					);
				};

				for (const stored of identifiersToTry) {
					const cacheKey = `verification:${stored}`;
					const cached = await consumeCacheKey(cacheKey);
					if (!cached) continue;
					await Promise.all(
						identifiersToTry
							.filter((candidate) => candidate !== stored)
							.map((candidate) =>
								secondaryStorage.delete(`verification:${candidate}`),
							),
					);
					consumed = cached;
					break;
				}
			} else {
				const consumeByIdentifier = async (
					id: string,
				): Promise<Verification | null> =>
					withVerificationConsumeLock(`verification:${id}`, () =>
						runWithTransaction(adapter, async () => {
							const txAdapter = await getCurrentAdapter(adapter);
							const where = [{ field: "identifier", value: id }];
							const rows = await txAdapter.findMany<Verification>({
								model: "verification",
								where,
								sortBy: { field: "createdAt", direction: "desc" },
								limit: 1,
							});
							const latest = rows[0] ?? null;
							if (!latest) return null;

							// FIXME(consume-identifier-atomic): add an adapter primitive that
							// deletes all rows for an identifier and returns the latest row in
							// one operation. Until then, invalidate stale rows first and consume
							// the latest row as the race gate, so no stale row is left to consume
							// when neither a transaction nor the local lock orders the callers.
							return consumeOneWithHooks<Verification>(
								"verification",
								[{ field: "id", value: latest.id }],
								async () => {
									await txAdapter.deleteMany({
										model: "verification",
										where: [
											...where,
											{ field: "id", operator: "ne", value: latest.id },
											// A row created after this read is not stale.
											{
												field: "createdAt",
												operator: "lte",
												value: latest.createdAt,
											},
										],
									});
									return txAdapter.consumeOne<Verification>({
										model: "verification",
										where: [{ field: "id", value: latest.id }],
									});
								},
								latest,
							);
						}),
					);

				for (const stored of identifiersToTry) {
					consumed = await consumeByIdentifier(stored);
					if (consumed) break;
				}

				if (consumed && secondaryStorage) {
					await Promise.all(
						identifiersToTry.map((stored) =>
							secondaryStorage.delete(`verification:${stored}`),
						),
					);
				}
				// Consume-only flows never call findVerificationValue, so sweep here too.
				if (consumed) await deleteExpiredVerifications();
			}

			// Single expiry gate. A row past its `expiresAt` is treated as already
			// invalid, so callers can rely on a non-null return meaning "valid".
			if (!consumed || consumed.expiresAt < new Date()) return null;
			return consumed;
		},
		/**
		 * First-writer-wins create keyed by a deterministic primary key derived
		 * from `identifier`. Returns `true` when this caller created the row and
		 * `false` when a row for the same identifier already existed.
		 *
		 * The dual of `consumeVerificationValue`: where consume races to delete a
		 * marker exactly once, reserve races to create a marker exactly once. Use
		 * it for replay tombstones (a SAML assertion id, a JWT `jti`) where the
		 * first caller wins and every later caller must observe that the marker is
		 * already taken.
		 *
		 * The `verification.identifier` column is non-unique, so uniqueness comes
		 * from a deterministic primary key (`SHA-256` of `reserve:<identifier>`,
		 * encoded by `encodeDeterministicId` so the configured id strategy keeps
		 * it; see its note on `generateId: "serial"`).
		 * The database path is atomic: the primary key turns the INSERT into the
		 * first-writer-wins gate. A failed insert reports a duplicate only when
		 * re-reading finds the row. When a key conflict leaves no row, because
		 * its holder already released it, the insert is retried up to three times.
		 * The full id is tried first so markers keep colliding with releases that
		 * store it. The 36-character id is checked before and inserted only when
		 * the id column rejects the full id as too long, as a CLI-generated
		 * `varchar(36)` column does on MySQL and SQL Server.
		 * Secondary-storage-only verification cannot enforce the deterministic
		 * primary-key gate, so this operation fails closed unless verification is
		 * backed by the database.
		 *
		 * The atomic guarantee requires the configured adapter to reject a
		 * duplicate primary key on insert, which every real database enforces. The
		 * in-memory adapter does not enforce primary-key uniqueness, so reservation
		 * is best-effort there (it is intended for development and tests).
		 *
		 * The marker is written through the base adapter, outside any transaction
		 * opened with `runWithTransaction`, so it commits on its own and survives
		 * a rollback of the caller's work. Reserve before opening a transaction:
		 * on a store with a single connection, a reservation inside a transaction
		 * waits for the connection that transaction holds.
		 */
		reserveVerificationValue: async (data: {
			identifier: string;
			value: string;
			expiresAt: Date;
		}): Promise<boolean> => {
			if (secondaryStorage && !options.verification?.storeInDatabase) {
				throw new EntroAuthError(
					"reserveVerificationValue requires database-backed verification storage. Set verification.storeInDatabase to true for flows that reserve verification values.",
				);
			}

			const [fullId, shortId] = encodeDeterministicIdCandidates(
				new Uint8Array(
					await createHash("SHA-256").digest(
						new TextEncoder().encode("reserve:" + data.identifier),
					),
				),
				options,
				{ adapter, model: "verification" },
			);
			const storageOption = getStorageOption(
				data.identifier,
				options.verification?.storeIdentifier,
			);
			const storedIdentifier = await processIdentifier(
				data.identifier,
				storageOption,
			);
			const findMarker = (id: string) =>
				adapter.findOne<Verification>({
					model: "verification",
					where: [{ field: "id", value: id }],
				});

			const createMarker = (id: string) =>
				adapter.create({
					model: "verification",
					data: {
						id,
						identifier: storedIdentifier,
						value: data.value,
						expiresAt: data.expiresAt,
						createdAt: new Date(),
						updatedAt: new Date(),
					},
					forceAllowId: true,
				});

			// A column widened while short-id markers are still valid would
			// otherwise accept the full id beside them.
			if (shortId && (await findMarker(shortId))) return false;

			let reservationId = fullId;
			const recordCreated = (
				created: Awaited<ReturnType<typeof createMarker>> | null,
			) => {
				if (created) {
					reservationId = created.id;
				} else if (shortId) {
					// MySQL without strict mode stores the full id truncated to the
					// short id, so its read-back by the full id finds no row.
					reservationId = shortId;
				}
			};
			// A create error is ambiguous across adapters: report "lost" only when
			// one of `markerIds` exists. Holders may delete their markers between
			// a key conflict and the lookup, so a unique violation with no marker
			// left inserts again. The bound keeps a conflict on another unique
			// index, which no lookup can explain, surfacing the original error.
			const createAfterFailure = async (
				id: string,
				error: unknown,
				markerIds: string[],
			) => {
				const isTaken = async () => {
					for (const markerId of markerIds) {
						if (await findMarker(markerId).catch(() => null)) return true;
					}
					return false;
				};
				let lastError = error;
				for (let attempt = 0; attempt < 3; attempt++) {
					if (await isTaken()) return false;
					if (!isUniqueViolation(lastError)) throw error;
					try {
						recordCreated(await createMarker(id));
						return true;
					} catch (retryError) {
						lastError = retryError;
					}
				}
				if (await isTaken()) return false;
				throw error;
			};
			try {
				recordCreated(await createMarker(fullId));
			} catch (error) {
				// Only a column too narrow for the full id moves to the short id.
				// No copy can have stored the full id there. After any other
				// failure, such as a busy database, a concurrent copy may hold the
				// full id, so reserving the short id could let both copies win.
				if (shortId && isValueTooLong(error)) {
					reservationId = shortId;
					try {
						await createMarker(shortId);
					} catch (shortError) {
						if (!(await createAfterFailure(shortId, shortError, [shortId]))) {
							return false;
						}
					}
				} else if (
					// MySQL without strict mode collides on the truncated short id.
					!(await createAfterFailure(
						fullId,
						error,
						shortId ? [fullId, shortId] : [fullId],
					))
				) {
					return false;
				}
			}

			if (secondaryStorage) {
				const ttl = getTTLSeconds(data.expiresAt);
				if (ttl > 0) {
					await secondaryStorage.set(
						`verification:${storedIdentifier}`,
						JSON.stringify({
							id: reservationId,
							identifier: storedIdentifier,
							value: data.value,
							expiresAt: data.expiresAt,
						}),
						ttl,
					);
				}
			}

			return true;
		},
		updateVerificationByIdentifier: async (
			identifier: string,
			data: Partial<Verification>,
		) => {
			const storageOption = getStorageOption(
				identifier,
				options.verification?.storeIdentifier,
			);
			const storedIdentifier = await processIdentifier(
				identifier,
				storageOption,
			);

			const cacheKey = `verification:${storedIdentifier}`;
			const writeCache = async (update: Partial<Verification>) => {
				const cached = secondaryStorage
					? await secondaryStorage.get(cacheKey)
					: null;
				const parsed = cached ? safeJSONParse<Verification>(cached) : null;
				if (!secondaryStorage || !parsed) return null;
				const updated = { ...parsed, ...update };
				const expiresAt = updated.expiresAt ?? parsed.expiresAt;
				const ttl = getTTLSeconds(
					expiresAt instanceof Date ? expiresAt : new Date(expiresAt),
				);
				if (ttl > 0) {
					await secondaryStorage.set(cacheKey, JSON.stringify(updated), ttl);
				}
				return updated;
			};

			if (secondaryStorage && !options.verification?.storeInDatabase) {
				return updateWithHooks<Verification>(
					data,
					[{ field: "identifier", value: storedIdentifier }],
					"verification",
					{ fn: writeCache },
				);
			}
			// The database decides whether the update happened, so the cached copy
			// changes only after it does, and before after hooks read it.
			return updateWithHooks<Verification>(
				data,
				[{ field: "identifier", value: storedIdentifier }],
				"verification",
				secondaryStorage
					? {
							executeMainFn: true,
							async onUpdated(written) {
								await writeCache(written);
							},
						}
					: undefined,
			);
		},
		refreshUserSessions,
	};
};

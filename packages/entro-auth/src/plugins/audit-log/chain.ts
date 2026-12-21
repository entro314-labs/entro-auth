/**
 * The audit log's hash chain.
 *
 * Each entry has a `sequence`, its place from 1, and a `hash`: SHA-256 (hex)
 * of the JSON array
 *
 *     ["entro-auth.audit-log.v1", sequence, previousHash, type,
 *      occurredAt (ISO 8601, milliseconds), actorId, impersonatorId, agentId,
 *      userId, organizationId, sessionId, ipAddress, userAgent, payload]
 *
 * with `null` for every absent value and `payload` as the stored JSON string.
 * `previousHash` is the hash of the entry at `sequence - 1`, or `null` for the
 * first. Every value is hashed as the table holds it, so checking reads the
 * rows and computes the same array again.
 *
 * Order: a writer reads the last entry, takes the next place and inserts. The
 * place is unique in the table, so of two writers that read the same last
 * entry one insert fails and that writer reads again. Places are taken in the
 * order inserts succeed, with no gap and no two entries in one place, on every
 * database that enforces the unique index. The memory adapter and a MongoDB
 * collection without the index do not: two writers can then both take a place,
 * which `verify` reports as a broken link. The time of an entry is when its
 * event happened, so it can run a few milliseconds out of the order of places.
 *
 * Removing old entries breaks the first link that is left, since the entry it
 * named is gone. Before removing, `prune` writes an entry of its own
 * (`audit_log.pruned`) that names the last entry removed and its hash, in the
 * chain, so `verify` accepts a first entry that follows it and still reports
 * one removed beyond it.
 *
 * What it does not do: the hash has no key, so someone who can write the table
 * can write a new chain over it; and entries removed from the end leave a
 * shorter chain that still checks. Keep the head `verify` answers somewhere
 * else (a log, another system) to notice either.
 */
import type { AuthContext } from "@entro-auth/core";
import { isUniqueViolation } from "@entro-auth/core/db/internal";
import { EntroAuthError } from "@entro-auth/core/error";
import { createHash } from "@entro-auth/core/utils/hash";
import { isRecord } from "@entro-auth/core/utils/is-record";
import type { AuditLogRow } from "./schema";
import { PRUNED_TYPE } from "./schema";

export const MODEL = "auditLog";
const CHAIN_VERSION = "entro-auth.audit-log.v1";
/** Tries at a place before the write is given up and logged. */
const MAX_ATTEMPTS = 25;
/** Entries read at a time while checking. */
const VERIFY_PAGE = 500;

export type AuditLogEntryInput = Omit<
	AuditLogRow,
	"id" | "sequence" | "previousHash" | "hash"
>;

type Hashed = Omit<AuditLogRow, "id" | "hash">;

export function hashEntry(entry: Hashed): Promise<string> {
	return createHash("SHA-256", "hex").digest(
		JSON.stringify([
			CHAIN_VERSION,
			Number(entry.sequence),
			entry.previousHash ?? null,
			entry.type,
			new Date(entry.occurredAt).toISOString(),
			entry.actorId ?? null,
			entry.impersonatorId ?? null,
			entry.agentId ?? null,
			entry.userId ?? null,
			entry.organizationId ?? null,
			entry.sessionId ?? null,
			entry.ipAddress ?? null,
			entry.userAgent ?? null,
			entry.payload,
		]),
	);
}

async function lastEntry(ctx: AuthContext) {
	const [last] = await ctx.adapter.findMany<AuditLogRow>({
		model: MODEL,
		sortBy: { field: "sequence", direction: "desc" },
		limit: 1,
	});
	return last ?? null;
}

/** Adds an entry at the end of the chain. */
export async function append(
	ctx: AuthContext,
	entry: AuditLogEntryInput,
): Promise<AuditLogRow> {
	for (let attempt = 1; ; attempt++) {
		const last = await lastEntry(ctx);
		const chained: Hashed = {
			...entry,
			sequence: last ? Number(last.sequence) + 1 : 1,
			previousHash: last?.hash ?? null,
		};
		const hash = await hashEntry(chained);
		try {
			return await ctx.adapter.create<Omit<AuditLogRow, "id">, AuditLogRow>({
				model: MODEL,
				data: { ...chained, hash },
			});
		} catch (error) {
			if (!isUniqueViolation(error)) throw error;
			if (attempt >= MAX_ATTEMPTS) {
				throw new EntroAuthError(
					`auditLog: ${entry.type} found no free place in the chain after ${MAX_ATTEMPTS} tries`,
					{ cause: error },
				);
			}
			// Another writer took the place: wait a moment, so the two do not
			// keep meeting, and read the end again.
			await new Promise((resolve) =>
				setTimeout(resolve, Math.random() * 5 * attempt),
			);
		}
	}
}

/** Why `verify` stopped at an entry. */
export type BrokenLinkReason =
	/** The first entry is neither the first ever nor follows a recorded removal. */
	| "start"
	/** The entry before this one is not there. */
	| "missing"
	/** It names another entry as the one before it. */
	| "link"
	/** Its contents are not what its hash was made of. */
	| "hash"
	/** A recorded removal names this entry with another hash. */
	| "anchor";

export type VerifyResult =
	| {
			valid: true;
			checked: number;
			/** The last entry: keep it elsewhere to notice a chain cut short or rewritten. */
			head: { sequence: number; hash: string } | null;
	  }
	| {
			valid: false;
			checked: number;
			broken: { sequence: number; reason: BrokenLinkReason };
	  };

function prunedThrough(row: AuditLogRow) {
	try {
		const payload: unknown = JSON.parse(row.payload);
		if (
			isRecord(payload) &&
			typeof payload.throughSequence === "number" &&
			typeof payload.throughHash === "string"
		) {
			return { sequence: payload.throughSequence, hash: payload.throughHash };
		}
	} catch {
		// An entry whose payload is not ours names nothing; its own hash
		// says whether it was changed.
	}
	return null;
}

/** Walks the chain from its first entry and reports the first broken link. */
export async function verify(ctx: AuthContext): Promise<VerifyResult> {
	// Where the chain may start: at 1, or right after a recorded removal.
	// Read in pages: a read without a limit answers only
	// `advanced.database.defaultFindManyLimit` rows.
	const removals = new Map<number, string>();
	let after = 0;
	for (;;) {
		const recorded: AuditLogRow[] = await ctx.adapter.findMany<AuditLogRow>({
			model: MODEL,
			where: [
				{ field: "type", value: PRUNED_TYPE },
				{ field: "sequence", operator: "gt", value: after },
			],
			sortBy: { field: "sequence", direction: "asc" },
			limit: VERIFY_PAGE,
		});
		for (const row of recorded) {
			after = Number(row.sequence);
			if (row.type !== PRUNED_TYPE) continue;
			const through = prunedThrough(row);
			if (through) removals.set(through.sequence, through.hash);
		}
		if (recorded.length < VERIFY_PAGE) break;
	}

	let previous: { sequence: number; hash: string } | null = null;
	let checked = 0;
	const broken = (
		sequence: number,
		reason: BrokenLinkReason,
	): VerifyResult => ({
		valid: false,
		checked,
		broken: { sequence, reason },
	});
	for (;;) {
		const page: AuditLogRow[] = await ctx.adapter.findMany<AuditLogRow>({
			model: MODEL,
			where: previous
				? [{ field: "sequence", operator: "gt", value: previous.sequence }]
				: [],
			sortBy: { field: "sequence", direction: "asc" },
			limit: VERIFY_PAGE,
		});
		for (const row of page) {
			const sequence = Number(row.sequence);
			const previousHash = row.previousHash ?? null;
			if (!previous) {
				const first =
					sequence === 1
						? previousHash === null
						: removals.get(sequence - 1) === previousHash;
				if (!first) return broken(sequence, "start");
			} else if (sequence !== previous.sequence + 1) {
				return broken(sequence, "missing");
			} else if (previousHash !== previous.hash) {
				return broken(sequence, "link");
			}
			if ((await hashEntry(row)) !== row.hash) return broken(sequence, "hash");
			const named = removals.get(sequence);
			if (named !== undefined && named !== row.hash) {
				return broken(sequence, "anchor");
			}
			previous = { sequence, hash: row.hash };
			checked += 1;
		}
		if (page.length < VERIFY_PAGE) break;
	}
	return { valid: true, checked, head: previous };
}

/**
 * Removes entries older than `before`, at most `limit` of them, from the start
 * of the chain, and records the removal first. Stops at the first entry that is
 * not old enough, so only a run from the start is removed.
 */
export async function prune(
	ctx: AuthContext,
	before: Date,
	limit: number,
): Promise<number> {
	const oldest = await ctx.adapter.findMany<AuditLogRow>({
		model: MODEL,
		sortBy: { field: "sequence", direction: "asc" },
		limit,
	});
	let through: AuditLogRow | undefined;
	for (const row of oldest) {
		if (new Date(row.occurredAt) >= before) break;
		through = row;
	}
	if (!through) return 0;
	const throughSequence = Number(through.sequence);
	await append(ctx, {
		type: PRUNED_TYPE,
		occurredAt: new Date(),
		payload: JSON.stringify({
			throughSequence,
			throughHash: through.hash,
			before: before.toISOString(),
		}),
	});
	return ctx.adapter.deleteMany({
		model: MODEL,
		where: [{ field: "sequence", operator: "lte", value: throughSequence }],
	});
}

/**
 * The audit log's hash chain.
 *
 * Each entry has a `sequence`, its place from 1, and a `record`: one line of
 * ASCII JSON (every character past `~` written as `\uXXXX`) of
 *
 *     ["entro-auth.audit-log.v2", mode, sequence (decimal string),
 *      previousHash, type, occurredAt (ISO 8601, milliseconds), actorId,
 *      impersonatorId, agentId, userId, organizationId, sessionId, ipAddress,
 *      userAgent, payload]
 *
 * with `null` for every absent value. `previousHash` is the hash of the entry
 * at `sequence - 1`, or `null` for the first. `hash` is, in hex, SHA-256 of
 * `record` (mode `sha256`), or HMAC-SHA256 of it (mode `hmac-sha256`) under a
 * key derived from the plugin's `secret` option.
 *
 * Checking hashes the stored `record` text, then compares the row's columns
 * with it: the time within a second, everything else exactly. So a database
 * that keeps the time with less precision, or a column type that rounds it,
 * still checks, and the hash never depends on how a driver returns a value.
 *
 * Order: a writer reads the last entry, takes the next place and inserts. The
 * place is unique, so of two writers that read the same last entry one insert
 * fails, and that writer reads again until its time runs out (`budget`), when
 * the entry is dropped and counted. On a database that enforces the unique
 * index no two entries share a place and a place is left empty only by an
 * entry that is later removed. The memory adapter does not enforce it, and
 * MongoDB needs the index created.
 *
 * Old entries are removed from the start of the chain only, after a removal
 * record (`audit_log.pruned`) is added at its end naming the last entry
 * removed, its hash, the cut-off and how many go. Checking accepts a first
 * entry that follows such a record, if the record's cut-off is at least
 * `retentionDays` before its own time; with no retention configured, it
 * accepts none.
 *
 * What it does not do: see the plugin's documentation, which says what each
 * mode detects. In short: without a key, anyone who can write the table can
 * write a new chain, or a removal record, that checks; with a key, only
 * someone who has it can. In neither mode are entries cut from the end found,
 * unless the head `verify` answers is kept somewhere else.
 */
import type { AuthContext } from "@entro-auth/core";
import { isUniqueViolation } from "@entro-auth/core/db/internal";
import { EntroAuthError } from "@entro-auth/core/error";
import { createHash } from "@entro-auth/core/utils/hash";
import { createHMAC } from "@entro-auth/core/utils/hmac";
import { isRecord } from "@entro-auth/core/utils/is-record";
import { deriveEncryptionKey } from "../../crypto/purpose";
import type { AuditLogRow } from "./schema";
import { PRUNED_TYPE } from "./schema";

export const MODEL = "auditLog";
const CHAIN_VERSION = "entro-auth.audit-log.v2";
/** Entries read at a time while checking. */
const VERIFY_PAGE = 500;
/** How long writing one entry may take, awaited in the request. */
const BUDGET_IN_REQUEST = 250;
/** How long writing one entry may take, after the response. */
const BUDGET_IN_BACKGROUND = 5000;
/** A column's time may differ from the record's by less than this. */
const TIME_TOLERANCE = 1000;

export type ChainMode = "sha256" | "hmac-sha256";

export type AuditLogEntryInput = Pick<
	AuditLogRow,
	"type" | "occurredAt" | "payload"
> &
	Partial<
		Pick<
			AuditLogRow,
			| "actorId"
			| "impersonatorId"
			| "agentId"
			| "userId"
			| "organizationId"
			| "sessionId"
			| "ipAddress"
			| "userAgent"
		>
	>;

/** The place as the record holds it: a decimal string, whatever the driver answered. */
export function canonicalSequence(value: number | string | bigint): string {
	const text =
		typeof value === "number" ? String(Math.trunc(value)) : String(value);
	if (!/^\d+$/.test(text)) {
		throw new EntroAuthError(`auditLog: ${text} is not a place in the chain`);
	}
	return text.replace(/^0+(?=\d)/, "");
}

/**
 * Text with every character past `~` written as `\uXXXX`, so a column that is
 * not Unicode (MSSQL's `varchar`, a MySQL table in latin1) stores it whole.
 * Inside JSON it is the JSON escape, so the value parses back unchanged.
 */
export function asciiText(text: string) {
	return text.replace(
		/[\u007f-\uffff]/g,
		(character) =>
			`\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
	);
}

function asciiJSON(value: unknown) {
	return asciiText(JSON.stringify(value));
}

const COLUMNS = [
	"actorId",
	"impersonatorId",
	"agentId",
	"userId",
	"organizationId",
	"sessionId",
	"ipAddress",
	"userAgent",
] as const;

/** The columns a record holds, from index 6 on, then the payload. */
function recordOf(
	entry: AuditLogEntryInput,
	mode: ChainMode,
	sequence: string,
	previousHash: string | null,
) {
	return asciiJSON([
		CHAIN_VERSION,
		mode,
		sequence,
		previousHash,
		entry.type,
		new Date(entry.occurredAt).toISOString(),
		...COLUMNS.map((column) => entry[column] ?? null),
		entry.payload,
	]);
}

async function hashOf(record: string, key: CryptoKey | null) {
	if (!key) return createHash("SHA-256", "hex").digest(record);
	return createHMAC("SHA-256", "hex").sign(key, record);
}

/** The row an entry becomes at a place: its record and hash. */
export async function sealEntry(
	entry: AuditLogEntryInput,
	place: {
		sequence: number | string;
		previousHash: string | null;
		key: CryptoKey | null;
	},
): Promise<Omit<AuditLogRow, "id">> {
	const sequence = canonicalSequence(place.sequence);
	const mode: ChainMode = place.key ? "hmac-sha256" : "sha256";
	const record = recordOf(entry, mode, sequence, place.previousHash);
	return {
		...entry,
		sequence: Number(sequence),
		previousHash: place.previousHash,
		record,
		hash: await hashOf(record, place.key),
	};
}

/** Why `verify` stopped at an entry. */
export type BrokenLinkReason =
	/** The first entry is neither the first ever nor follows an accepted removal. */
	| "start"
	/** The entry before this one is not there. */
	| "missing"
	/** It names another entry as the one before it. */
	| "link"
	/** Its record is not what its hash was made of. */
	| "hash"
	/** Its record is not one this plugin writes. */
	| "record"
	/** A column says something other than the record. */
	| "column"
	/** It was written with a key and none is configured, so it cannot be checked. */
	| "key"
	/** It was written without a key after an entry written with one. */
	| "downgraded"
	/** A removal record the retention does not allow. */
	| "removal";

export interface AcceptedRemoval {
	/** The place of the removal record. */
	sequence: number;
	/** The last entry it removed, and that entry's hash. */
	throughSequence: number;
	throughHash: string;
	/** Entries older than this were removed. */
	before: string;
	/** How many entries it removed. */
	removed: number;
}

interface Checked {
	checked: number;
	/** Entries written without a key, and with one. */
	modes: { plain: number; keyed: number; firstKeyed: number | null };
	/** Entries this process could not write since it started. */
	dropped: number;
}

export type VerifyResult =
	| (Checked & {
			valid: true;
			/** The first place in the table, or `null` when it is empty. */
			first: number | null;
			/** The last entry: keep it elsewhere with `first` and `removals`. */
			head: { sequence: number; hash: string } | null;
			/** The removals the chain records and `verify` accepted. */
			removals: AcceptedRemoval[];
	  })
	| (Checked & {
			valid: false;
			broken: { sequence: number; reason: BrokenLinkReason };
	  });

function parseRecord(text: string) {
	let value: unknown;
	try {
		value = JSON.parse(text);
	} catch {
		return null;
	}
	if (
		!Array.isArray(value) ||
		value.length !== 7 + COLUMNS.length ||
		value[0] !== CHAIN_VERSION ||
		(value[1] !== "sha256" && value[1] !== "hmac-sha256") ||
		typeof value[2] !== "string" ||
		(value[3] !== null && typeof value[3] !== "string") ||
		typeof value[4] !== "string" ||
		typeof value[5] !== "string" ||
		typeof value.at(-1) !== "string" ||
		!value
			.slice(6, 6 + COLUMNS.length)
			.every((item) => item === null || typeof item === "string")
	) {
		return null;
	}
	const columns: (string | null)[] = value.slice(6, 6 + COLUMNS.length);
	return {
		mode: value[1] as ChainMode,
		sequence: value[2] as string,
		previousHash: value[3] as string | null,
		type: value[4] as string,
		occurredAt: value[5] as string,
		columns,
		payload: value.at(-1) as string,
	};
}

function removalOf(
	sequence: number,
	record: NonNullable<ReturnType<typeof parseRecord>>,
	retentionDays: number | undefined,
): AcceptedRemoval | null {
	if (retentionDays === undefined) return null;
	let payload: unknown;
	try {
		payload = JSON.parse(record.payload);
	} catch {
		return null;
	}
	if (
		!isRecord(payload) ||
		typeof payload.throughSequence !== "number" ||
		typeof payload.throughHash !== "string" ||
		typeof payload.before !== "string" ||
		typeof payload.removed !== "number"
	) {
		return null;
	}
	const before = Date.parse(payload.before);
	const at = Date.parse(record.occurredAt);
	// The cut-off can be no newer than the retention allows at that moment.
	if (
		!Number.isFinite(before) ||
		!Number.isFinite(at) ||
		before > at - retentionDays * 86_400_000
	) {
		return null;
	}
	return {
		sequence,
		throughSequence: payload.throughSequence,
		throughHash: payload.throughHash,
		before: payload.before,
		removed: payload.removed,
	};
}

/**
 * The chain of one plugin instance. `secret` turns on keyed hashes; the count
 * of dropped entries lives here, for this process only.
 */
export function createChain(options: {
	secret?: string | undefined;
	retentionDays?: number | undefined;
}) {
	let dropped = 0;
	// The key, imported once per instance: deriving and importing it is work
	// every entry would repeat. It is the same for every request.
	let key: Promise<CryptoKey> | null = null;
	const keyOf = () => {
		const secret = options.secret;
		if (secret === undefined) return null;
		key ??= createHMAC("SHA-256").importKey(
			String(deriveEncryptionKey(secret, "audit-log:chain")),
			"sign",
		);
		return key;
	};

	async function lastEntry(ctx: AuthContext) {
		const [last] = await ctx.adapter.findMany<AuditLogRow>({
			model: MODEL,
			sortBy: { field: "sequence", direction: "desc" },
			limit: 1,
		});
		return last ?? null;
	}

	/**
	 * Adds an entry at the end of the chain, trying again while another writer
	 * takes the place, for as long as `budget` allows.
	 */
	async function append(ctx: AuthContext, entry: AuditLogEntryInput) {
		const budget = ctx.options.advanced?.backgroundTasks?.handler
			? BUDGET_IN_BACKGROUND
			: BUDGET_IN_REQUEST;
		const deadline = Date.now() + budget;
		const signingKey = await keyOf();
		for (let attempt = 1; ; attempt++) {
			const last = await lastEntry(ctx);
			const row = await sealEntry(entry, {
				sequence: last ? Number(canonicalSequence(last.sequence)) + 1 : 1,
				previousHash: last?.hash ?? null,
				key: signingKey,
			});
			try {
				return await ctx.adapter.create<Omit<AuditLogRow, "id">, AuditLogRow>({
					model: MODEL,
					data: row,
				});
			} catch (error) {
				const left = deadline - Date.now();
				if (!isUniqueViolation(error) || left <= 0) {
					dropped += 1;
					throw new EntroAuthError(
						`auditLog: ${entry.type} was dropped after ${attempt} ${attempt === 1 ? "try" : "tries"}`,
						{ cause: error },
					);
				}
				// Another writer took the place: wait a moment, so the two do
				// not keep meeting, and read the end again.
				await new Promise((resolve) =>
					setTimeout(resolve, Math.min(left, Math.random() * 5 * attempt)),
				);
			}
		}
	}

	/** One walk from the first entry; see `verify`. */
	async function walk(ctx: AuthContext): Promise<VerifyResult> {
		const signingKey = await keyOf();
		const modes: Checked["modes"] = { plain: 0, keyed: 0, firstKeyed: null };
		const removals: AcceptedRemoval[] = [];
		let first: { sequence: number; previousHash: string | null } | null = null;
		let previous: { sequence: number; hash: string } | null = null;
		let checked = 0;
		const broken = (
			sequence: number,
			reason: BrokenLinkReason,
		): VerifyResult => ({
			valid: false,
			checked,
			modes,
			dropped,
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
				const sequence = Number(canonicalSequence(row.sequence));
				const record = parseRecord(row.record);
				if (!record) return broken(sequence, "record");
				if (record.mode === "hmac-sha256") {
					if (!signingKey) return broken(sequence, "key");
					modes.keyed += 1;
					modes.firstKeyed ??= sequence;
				} else {
					if (modes.keyed) return broken(sequence, "downgraded");
					modes.plain += 1;
				}
				const key = record.mode === "hmac-sha256" ? signingKey : null;
				if ((await hashOf(row.record, key)) !== row.hash) {
					return broken(sequence, "hash");
				}
				const at = new Date(row.occurredAt).getTime();
				if (
					record.sequence !== canonicalSequence(row.sequence) ||
					record.previousHash !== (row.previousHash ?? null) ||
					record.type !== row.type ||
					record.payload !== row.payload ||
					COLUMNS.some(
						(column, index) => (row[column] ?? null) !== record.columns[index],
					) ||
					!(Math.abs(at - Date.parse(record.occurredAt)) < TIME_TOLERANCE)
				) {
					return broken(sequence, "column");
				}
				if (!previous) {
					first = { sequence, previousHash: record.previousHash };
				} else if (sequence !== previous.sequence + 1) {
					return broken(sequence, "missing");
				} else if (record.previousHash !== previous.hash) {
					return broken(sequence, "link");
				}
				if (record.type === PRUNED_TYPE) {
					const removal = removalOf(sequence, record, options.retentionDays);
					if (!removal) return broken(sequence, "removal");
					removals.push(removal);
				}
				previous = { sequence, hash: row.hash };
				checked += 1;
			}
			if (page.length < VERIFY_PAGE) break;
		}
		// Where the chain may start: at 1, or right after an accepted removal.
		// Removal records come after the entries they removed, so this is
		// decided once the whole chain was read.
		if (first) {
			const start = first;
			const genesis = start.sequence === 1 && start.previousHash === null;
			const removed = removals.some(
				(removal) =>
					removal.throughSequence === start.sequence - 1 &&
					removal.throughHash === start.previousHash,
			);
			if (!genesis && !removed) return broken(start.sequence, "start");
		}
		return {
			valid: true,
			checked,
			modes,
			dropped,
			first: first?.sequence ?? null,
			head: previous,
			removals,
		};
	}

	/**
	 * Walks the chain from its first entry and reports the first broken link.
	 * A break is read again once, so a removal that ran while it read is not
	 * reported as one.
	 */
	async function verify(ctx: AuthContext): Promise<VerifyResult> {
		const result = await walk(ctx);
		return result.valid ? result : walk(ctx);
	}

	/**
	 * Removes entries older than `retentionDays`, at most `limit` of them, from
	 * the start of the chain, after recording the removal at its end. Stops at
	 * the first entry that is not old enough, so only a run from the start is
	 * removed.
	 */
	async function prune(ctx: AuthContext, limit: number): Promise<number> {
		if (options.retentionDays === undefined) return 0;
		const now = new Date();
		const before = new Date(now.getTime() - options.retentionDays * 86_400_000);
		const oldest = await ctx.adapter.findMany<AuditLogRow>({
			model: MODEL,
			sortBy: { field: "sequence", direction: "asc" },
			limit,
		});
		const run: AuditLogRow[] = [];
		for (const row of oldest) {
			if (new Date(row.occurredAt) >= before) break;
			run.push(row);
		}
		const through = run.at(-1);
		if (!through) return 0;
		const throughSequence = Number(canonicalSequence(through.sequence));
		await append(ctx, {
			type: PRUNED_TYPE,
			occurredAt: now,
			payload: JSON.stringify({
				throughSequence,
				throughHash: through.hash,
				before: before.toISOString(),
				removed: run.length,
			}),
		});
		return ctx.adapter.deleteMany({
			model: MODEL,
			where: [{ field: "sequence", operator: "lte", value: throughSequence }],
		});
	}

	return { append, verify, prune };
}

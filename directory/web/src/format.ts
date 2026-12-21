const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * A time relative to `now` in plain words: "just now", "4 minutes ago",
 * "in 2 hours". `null` for a value that is not a date.
 */
export function relativeTime(iso: string, now: number): string | null {
	const at = Date.parse(iso);
	if (Number.isNaN(at)) return null;
	const delta = at - now;
	const span = Math.abs(delta);
	if (span < MINUTE) return "just now";
	const [amount, unit] =
		span < HOUR
			? [Math.round(span / MINUTE), "minute"]
			: span < DAY
				? [Math.round(span / HOUR), "hour"]
				: [Math.round(span / DAY), "day"];
	const words = `${amount} ${unit}${amount === 1 ? "" : "s"}`;
	return delta < 0 ? `${words} ago` : `in ${words}`;
}

/** A date and time in UTC, the same for every reader: "21 Dec 2026, 14:03 UTC". */
export function absoluteTime(iso: string): string {
	const at = Date.parse(iso);
	if (Number.isNaN(at)) return iso;
	const formatted = new Intl.DateTimeFormat("en-GB", {
		day: "numeric",
		month: "short",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
		timeZone: "UTC",
		hour12: false,
	}).format(at);
	return `${formatted} UTC`;
}

/**
 * A value as a link target, only when it is an absolute https URL. Listing
 * fields are untrusted text: anything else is shown, never linked.
 */
export function httpsHref(value: string): string | null {
	try {
		const url = new URL(value);
		return url.protocol === "https:" ? url.href : null;
	} catch {
		return null;
	}
}

function stringList(value: unknown): string[] {
	return Array.isArray(value)
		? value.filter((item): item is string => typeof item === "string")
		: [];
}

function field(detail: unknown, name: string): unknown {
	if (typeof detail !== "object" || detail === null) return undefined;
	const record: Record<string, unknown> = { ...detail };
	return record[name];
}

/**
 * How often a merged event happened and since when ("3 times since 20 Dec
 * 2026, 06:00 UTC"), from its `repeats` and `first_at`; `undefined` for an
 * event that happened once.
 */
function repetition(detail: unknown): string | undefined {
	const repeats = field(detail, "repeats");
	const firstAt = field(detail, "first_at");
	if (typeof repeats !== "number" || repeats < 2) return undefined;
	return typeof firstAt === "string"
		? `${repeats} times since ${absoluteTime(firstAt)}`
		: `${repeats} times`;
}

/** A history event in words, for the timeline. */
export function describeEvent(
	kind: string,
	detail: unknown,
): { title: string; meta?: string; tone: "neutral" | "success" | "danger" } {
	const described = describeKind(kind, detail);
	const meta = [described.meta, repetition(detail)]
		.filter((part) => part !== undefined)
		.join(" · ");
	return meta === "" ? described : { ...described, meta };
}

function describeKind(
	kind: string,
	detail: unknown,
): { title: string; meta?: string; tone: "neutral" | "success" | "danger" } {
	switch (kind) {
		case "listed":
			return { title: "Listed after its document verified", tone: "success" };
		case "restored":
			return { title: "Verified again and back in search", tone: "success" };
		case "document_changed": {
			const fields = stringList(field(detail, "fields"));
			return {
				title: "Discovery document changed",
				meta: fields.length > 0 ? fields.join(", ") : undefined,
				tone: "neutral",
			};
		}
		case "keys_changed": {
			const before = stringList(field(detail, "before")).length;
			const after = stringList(field(detail, "after")).length;
			return {
				title: "Signing keys changed",
				meta: `${before} key${before === 1 ? "" : "s"} before, ${after} after`,
				tone: "neutral",
			};
		}
		case "stale": {
			const error = field(detail, "error");
			return {
				title: "Check failed; out of search until it passes",
				meta: typeof error === "string" ? error : undefined,
				tone: "danger",
			};
		}
		case "removed":
			return {
				title: "Removed after seven days of failed checks",
				tone: "danger",
			};
		case "opted_out":
			return {
				title: "Removed: the origin opted out with X-Robots-Tag",
				tone: "danger",
			};
		default:
			return { title: kind, tone: "neutral" };
	}
}

/** The verification steps the submit page shows, in order. */
export const VERIFICATION_STEPS = [
	{ id: "fetch", label: "Fetching the document" },
	{ id: "validate", label: "Validating it" },
	{ id: "keys", label: "Checking keys" },
	{ id: "listed", label: "Listed" },
] as const;

/**
 * Which verification step a failed submission stopped at, from the API's
 * error code and message: fetching (nothing served, redirects, timeouts,
 * size), validating (the document's fields), checking keys (`jwks_uri`), or
 * listing (limits on new listings).
 */
export function failedStep(error: string, message: string): number {
	if (
		error === "domain_limit" ||
		error === "not_accepting" ||
		error === "rate_limited"
	) {
		return 3;
	}
	if (error === "opted_out") return 0;
	if (/jwks|JWK|key material|public key/.test(message)) return 2;
	if (
		/No discovery document found|redirect|No complete answer|larger than|not valid UTF-8|request failed|Reading the body failed|not a JSON object|content type/.test(
			message,
		)
	) {
		return 0;
	}
	return 1;
}

/**
 * Whether a submission's answer is the listing as it was rather than a new
 * check: the directory returns a listing verified in the last ten minutes
 * without fetching again, so its check time is older than the request.
 */
export function answeredFromRecentCheck(
	checkedAt: string,
	requestedAt: number,
): boolean {
	const at = Date.parse(checkedAt);
	return !Number.isNaN(at) && at < requestedAt - 5_000;
}

/**
 * How long the front end shows that a listing's keys or connection details
 * changed: a week, several refresh cycles and a weekly review, long enough
 * for someone who connected before the change to see it.
 */
const CHANGE_NOTICE_MS = 7 * 24 * 60 * 60 * 1000;

/** The changes to point out on a listing now: keys first, then connection details. */
export function recentChanges(
	directory: {
		keys_changed_at: string | null;
		document_changed_at: string | null;
	},
	now: number,
): { label: string; at: string }[] {
	const changes: { label: string; at: string }[] = [];
	for (const [label, at] of [
		["Keys changed", directory.keys_changed_at],
		["Connection details changed", directory.document_changed_at],
	] as const) {
		if (at === null) continue;
		const time = Date.parse(at);
		if (!Number.isNaN(time) && now - time < CHANGE_NOTICE_MS)
			changes.push({ label, at });
	}
	return changes;
}

/** "1 public key", "2 public keys". */
export function countOf(
	count: number,
	singular: string,
	plural: string,
): string {
	return `${count} ${count === 1 ? singular : plural}`;
}

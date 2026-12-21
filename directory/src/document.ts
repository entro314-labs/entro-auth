import type { JsonObject } from "./fetch";
import { mixesScripts, readsAsAddress } from "./hosts";
import { wordsOf } from "./words";

/**
 * A provider as the directory stores and returns it: the fields of the Agent
 * Auth discovery document that the agent SDK reads from a search result
 * (`searchDirectoryFull` in `packages/agent/src/discovery.ts`), after
 * validation. Every string is plain text, never markup.
 */
export interface ProviderDocument {
	version: string;
	provider_name: string;
	description: string;
	issuer: string;
	algorithms: string[];
	modes: string[];
	approval_methods: string[];
	/** Endpoint name to absolute URL; names vary by implementation. */
	endpoints: Record<string, string>;
	jwks_uri?: string;
}

/** One entry of the provider's public capability list, kept for search. */
export interface CapabilitySummary {
	name: string;
	description: string;
}

export type Checked<T> =
	| { ok: true; value: T }
	| { ok: false; message: string };

/*
 * What one listing may hold. Every field is stored, searched and returned
 * on every read and refresh, so the caps keep a maximal row near 23 KB
 * (a test holds it under 32 KB). Each is generous for the protocol:
 * an Entro Auth server publishes 12 endpoints of about 60 characters, two
 * or three modes, algorithms and approval methods, and one to three keys.
 */
const MAX_NAME = 100;
const MAX_DESCRIPTION = 500;
/** Capabilities kept for search; more are ignored, not refused. */
const MAX_CAPABILITIES = 30;
const MAX_CAPABILITY_NAME = 64;
const MAX_CAPABILITY_DESCRIPTION = 160;
/** Algorithms, modes and approval methods: at most this many, each this long. */
const MAX_LIST = 8;
const MAX_LIST_ITEM = 32;
const MAX_ENDPOINTS = 24;
/** Endpoints and `jwks_uri`. */
const MAX_ENDPOINT_URL = 256;
const MAX_URL = 2048;
const MAX_ISSUER_PATH = 256;
/** Keys in the JWK Set: enough for a current key and a few being rotated in or out. */
const MAX_KEYS = 10;

/** Short protocol identifiers: versions, algorithm, mode and approval method names. */
const TOKEN = /^[A-Za-z0-9][A-Za-z0-9._:+/-]{0,63}$/;
/** Endpoint names are snake_case (`register`, `describe_capability`); this also rules out `__proto__`. */
const ENDPOINT_NAME = /^[a-z][a-z0-9_]{0,63}$/;

// C0 and C1 control characters.
// oxlint-disable-next-line no-control-regex -- matching control characters is the point
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/g;
/**
 * Characters that render as nothing or can disguise text: the whole format
 * category (bidirectional controls, zero-width characters, the soft hyphen,
 * tag characters U+E0000–E007F), every default-ignorable code point
 * (variation selectors, the combining grapheme joiner, the Hangul fillers
 * U+115F, U+1160, U+3164 and U+FFA0), and the blank Braille pattern U+2800.
 */
const INVISIBLE = /[\p{Cf}\p{Default_Ignorable_Code_Point}\u2800]/gu;

/**
 * Untrusted text as one plain line: Unicode-normalized (NFC), control
 * characters turned into spaces, invisible and disguising characters
 * removed, whitespace collapsed, and cut to `max` code points. Used for
 * every human-readable string the directory stores or returns, error
 * messages included.
 */
export function cleanText(value: string, max: number): string {
	const text = value
		.toWellFormed()
		.normalize("NFC")
		.replace(CONTROL, " ")
		.replace(INVISIBLE, "")
		.replace(/\s+/g, " ")
		.trim();
	const chars = Array.from(text);
	return chars.length > max ? chars.slice(0, max).join("").trimEnd() : text;
}

function tokenList(
	value: unknown,
	field: string,
	required: boolean,
): Checked<string[]> {
	if (
		!Array.isArray(value) ||
		value.length > MAX_LIST ||
		(required && value.length === 0) ||
		!value.every(
			(item) =>
				typeof item === "string" &&
				item.length <= MAX_LIST_ITEM &&
				TOKEN.test(item),
		)
	) {
		return {
			ok: false,
			message: `"${field}" must be an array of ${required ? "1" : "0"} to ${MAX_LIST} identifiers of at most ${MAX_LIST_ITEM} characters.`,
		};
	}
	return { ok: true, value: value.map(String) };
}

/**
 * A URL string parsed and normalized, or `null` when it does not parse or
 * when its raw form differs from the parser's normalized `href` in anything
 * but letter case, an explicit default port (`:443`) or the trailing slash
 * the parser adds to an empty path. So nothing the parser strips (tabs,
 * newlines, surrounding spaces), rewrites (`\\` to `/`) or percent-encodes
 * (spaces, U+202E in a path) gets through: what is stored is what was
 * checked. The result keeps the raw form's trailing-slash choice, so an
 * issuer such as `https://host` stays `https://host`.
 */
function normalizedUrl(raw: string): string | null {
	if (raw.length > MAX_URL) return null;
	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		return null;
	}
	const href = url.href;
	const lowerRaw = raw
		.toLowerCase()
		.replace(/^(https:\/\/[^/?#]*):443(?=[/?#]|$)/, "$1");
	const lowerHref = href.toLowerCase();
	if (lowerRaw === lowerHref) return href;
	if (`${lowerRaw}/` === lowerHref) return href.slice(0, -1);
	return null;
}

/**
 * An absolute https URL on `host` or one of its subdomains, without
 * credentials, port or fragment, in its normalized form; `null` otherwise.
 */
function scopedUrl(value: unknown, host: string): string | null {
	if (typeof value !== "string" || value.length > MAX_ENDPOINT_URL) return null;
	const normalized = normalizedUrl(value);
	if (normalized === null) return null;
	const url = new URL(normalized);
	if (
		url.protocol !== "https:" ||
		url.username !== "" ||
		url.password !== "" ||
		url.port !== "" ||
		url.hash !== ""
	) {
		return null;
	}
	if (url.hostname !== host && !url.hostname.endsWith(`.${host}`)) return null;
	return normalized;
}

/**
 * Punctuation a name may hold besides letters, marks, digits and spaces,
 * each from real product names and none able to read as the dot of a
 * domain name: "&" (AT&T), "-" (Coca-Cola), "'" and "’" (McDonald's), "+"
 * (Disney+), "!" (Yahoo!), "," (lists), "(" and ")" (an environment), "/"
 * (AC/DC). A full stop is allowed only at the end of a word, and dropped
 * ("Acme Inc." is kept as "Acme Inc").
 */
const NAME_PUNCTUATION = new Set([
	"&",
	"-",
	"'",
	"\u2019",
	"+",
	"!",
	",",
	"(",
	")",
	"/",
]);

/**
 * Letters drawn as a dot or a colon, refused although they are letters:
 * modifier colons (U+02D0, U+02D1, U+10781, U+10782), modifier dots
 * (U+A717 to U+A719), a Latin letter drawn as a raised dot (U+A78F) and the Canadian
 * syllabics final middle dot (U+1427). Found by checking every letter,
 * mark and digit whose Unicode name has a dot, a stop, a point or a colon.
 */
const DOT_LETTERS =
	/[\u02D0\u02D1\u1427\uA717-\uA719\uA78F\u{10781}\u{10782}]/u;

function codePoint(char: string): string {
	return `U+${(char.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, "0")}`;
}

/**
 * A `provider_name` as stored and shown, or why it is refused.
 *
 * Names are words: after NFKC, only letters, marks, digits, spaces and
 * {@link NAME_PUNCTUATION} are allowed (a refusal names the character), and
 * a full stop only at the end of a word, where it is dropped. So no
 * character can stand in for the dot of a domain name, whatever it looks
 * like. Then the name is refused when a word mixes scripts as look-alike
 * names do ("PаyPal" with a Cyrillic "а"; see `mixesScripts`), or when its
 * words read as an address (see `readsAsAddress`: "stripe com").
 */
function checkName(raw: string): Checked<string> {
	const fail = (message: string): Checked<string> => ({ ok: false, message });
	// NFKC first: it can lengthen text, and the cap applies to what is kept.
	const cleaned = cleanText(raw.normalize("NFKC"), MAX_NAME).normalize("NFKC");
	for (const char of cleaned) {
		if (
			(/[\p{L}\p{M}\p{N} .]/u.test(char) && !DOT_LETTERS.test(char)) ||
			NAME_PUNCTUATION.has(char)
		) {
			continue;
		}
		return fail(
			`"provider_name" contains "${char}" (${codePoint(char)}), which a name may not contain: use letters, digits, spaces and & - ' \u2019 + ! , ( ) /.`,
		);
	}
	const words: string[] = [];
	for (const word of cleaned.split(" ")) {
		const kept = word.replace(/\.+$/, "");
		if (kept.includes(".")) {
			return fail(
				`"provider_name" has "." inside the word "${word}"; a full stop may only end a word, so a name cannot read as a domain name.`,
			);
		}
		if (kept !== "") words.push(kept);
	}
	const name = words.join(" ");
	if (name === "") return fail('"provider_name" is empty.');
	if (words.some((word) => mixesScripts(word))) {
		return fail(
			'"provider_name" mixes scripts within one word, as look-alike names do; write each word in one script.',
		);
	}
	if (readsAsAddress(wordsOf(name))) {
		return fail(
			`"provider_name" "${name}" reads as the address of a website; give the service's name, not an address.`,
		);
	}
	return { ok: true, value: name };
}

/**
 * Checks a fetched discovery document against the origin it was fetched
 * from. The `issuer` must be an https URL on exactly that origin; it may
 * carry a path, because an Entro Auth server's issuer is its `baseURL`
 * (`https://host/api/auth` by default). Every endpoint, and `jwks_uri`, must
 * be an https URL on the issuer's host or a subdomain of it. Members the
 * directory does not use are ignored and not stored.
 */
export function validateDocument(
	json: JsonObject,
	origin: string,
): Checked<ProviderDocument> {
	const fail = (message: string): Checked<ProviderDocument> => ({
		ok: false,
		message,
	});
	const host = new URL(origin).hostname;

	if (typeof json.version !== "string" || !TOKEN.test(json.version)) {
		return fail('"version" must be a short identifier such as "1.0-draft".');
	}

	const issuerHref =
		typeof json.issuer === "string" ? normalizedUrl(json.issuer) : null;
	if (issuerHref === null) {
		return fail(
			'"issuer" must be a URL written in its normal form (no spaces, control characters, backslashes or characters that need percent-encoding).',
		);
	}
	const issuer = new URL(issuerHref);
	if (issuer.origin !== origin) {
		return fail(
			`"issuer" is on ${issuer.origin}, not on ${origin}: a listing must be served by its issuer's own origin.`,
		);
	}
	if (
		issuer.username !== "" ||
		issuer.password !== "" ||
		issuer.search !== "" ||
		issuer.hash !== "" ||
		issuer.pathname.length > MAX_ISSUER_PATH
	) {
		return fail(
			'"issuer" must be an https URL without credentials, query or fragment.',
		);
	}

	if (typeof json.provider_name !== "string") {
		return fail('"provider_name" must be a string.');
	}
	const checkedName = checkName(json.provider_name);
	if (!checkedName.ok) return checkedName;
	const providerName = checkedName.value;

	const rawDescription = json.description;
	if (rawDescription !== undefined && typeof rawDescription !== "string") {
		return fail('"description" must be a string.');
	}
	const description = cleanText(rawDescription ?? "", MAX_DESCRIPTION);

	// An agent needs at least one key algorithm and one registration mode
	// it can use; a provider may list no approval method (autonomous agents
	// need none).
	const algorithms = tokenList(json.algorithms, "algorithms", true);
	if (!algorithms.ok) return algorithms;
	const modes = tokenList(json.modes, "modes", true);
	if (!modes.ok) return modes;
	const approvalMethods = tokenList(
		json.approval_methods,
		"approval_methods",
		false,
	);
	if (!approvalMethods.ok) return approvalMethods;

	const rawEndpoints = json.endpoints;
	if (
		typeof rawEndpoints !== "object" ||
		rawEndpoints === null ||
		Array.isArray(rawEndpoints)
	) {
		return fail('"endpoints" must be an object.');
	}
	const entries = Object.entries(rawEndpoints);
	if (entries.length === 0 || entries.length > MAX_ENDPOINTS) {
		return fail(
			`"endpoints" must name between 1 and ${MAX_ENDPOINTS} endpoints.`,
		);
	}
	const endpoints: Record<string, string> = {};
	for (const [name, value] of entries) {
		if (!ENDPOINT_NAME.test(name)) {
			return fail(
				`Endpoint name "${cleanText(name, 64)}" is not a snake_case identifier.`,
			);
		}
		const url = scopedUrl(value, host);
		if (url === null) {
			return fail(
				`Endpoint "${name}" must be an https URL of at most ${MAX_ENDPOINT_URL} characters on ${host} or a subdomain of it.`,
			);
		}
		endpoints[name] = url;
	}

	const document: ProviderDocument = {
		version: json.version,
		provider_name: providerName,
		description,
		issuer: issuerHref,
		algorithms: algorithms.value,
		modes: modes.value,
		approval_methods: approvalMethods.value,
		endpoints,
	};
	if (json.jwks_uri !== undefined) {
		const jwksUri = scopedUrl(json.jwks_uri, host);
		if (jwksUri === null) {
			return fail(
				`"jwks_uri" must be an https URL of at most ${MAX_ENDPOINT_URL} characters on ${host} or a subdomain of it.`,
			);
		}
		document.jwks_uri = jwksUri;
	}
	return { ok: true, value: document };
}

/** JWK members that carry private or symmetric key material (RFC 7518 §6). */
const PRIVATE_MEMBERS = ["d", "p", "q", "dp", "dq", "qi", "oth", "k"];

/** The required members of each public key type, in lexicographic order (RFC 7638 §3.2). */
const THUMBPRINT_MEMBERS: Record<string, readonly string[]> = {
	EC: ["crv", "kty", "x", "y"],
	OKP: ["crv", "kty", "x"],
	RSA: ["e", "kty", "n"],
};

const BASE64URL = /^[A-Za-z0-9_-]+$/;

function base64url(bytes: ArrayBuffer): string {
	let binary = "";
	for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
	return btoa(binary)
		.replace(/\+/g, "-")
		.replace(/\//g, "_")
		.replace(/=+$/, "");
}

/**
 * Validates a JWK Set and returns the RFC 7638 SHA-256 thumbprints of its
 * public keys, sorted. The set is refused if any key carries private or
 * symmetric material, or if it holds no RSA, EC or OKP public key; keys of
 * other types are skipped, as RFC 7517 §5 asks.
 */
export async function jwkThumbprints(
	set: JsonObject,
): Promise<Checked<string[]>> {
	const keys = set.keys;
	if (!Array.isArray(keys) || keys.length === 0 || keys.length > MAX_KEYS) {
		return {
			ok: false,
			message: `The JWK Set must have a "keys" array of 1 to ${MAX_KEYS} keys.`,
		};
	}
	const thumbprints = new Set<string>();
	for (const key of keys) {
		if (typeof key !== "object" || key === null || Array.isArray(key)) {
			return { ok: false, message: "Every JWK must be an object." };
		}
		const jwk: JsonObject = { ...key };
		if (PRIVATE_MEMBERS.some((member) => member in jwk) || jwk.kty === "oct") {
			return {
				ok: false,
				message: "The JWK Set contains private or symmetric key material.",
			};
		}
		const members =
			typeof jwk.kty === "string" ? THUMBPRINT_MEMBERS[jwk.kty] : undefined;
		if (!members) continue;
		const canonical: Record<string, string> = {};
		for (const member of members) {
			const value = jwk[member];
			const valid =
				typeof value === "string" &&
				value.length <= 2048 &&
				(member === "kty" || member === "crv"
					? TOKEN.test(value)
					: BASE64URL.test(value));
			if (!valid) {
				return {
					ok: false,
					message: `A ${String(jwk.kty)} key has a missing or malformed "${member}".`,
				};
			}
			canonical[member] = value;
		}
		const digest = await crypto.subtle.digest(
			"SHA-256",
			new TextEncoder().encode(JSON.stringify(canonical)),
		);
		thumbprints.add(base64url(digest));
	}
	if (thumbprints.size === 0) {
		return {
			ok: false,
			message: "The JWK Set holds no RSA, EC or OKP public key.",
		};
	}
	return { ok: true, value: [...thumbprints].sort() };
}

/**
 * The first page of a provider's public capability list
 * (`{ capabilities: [{ name, description }] }`), cleaned and capped for
 * search. Entries that are not shaped like capabilities are skipped.
 */
export function capabilitySummaries(json: JsonObject): CapabilitySummary[] {
	if (!Array.isArray(json.capabilities)) return [];
	const summaries: CapabilitySummary[] = [];
	for (const entry of json.capabilities) {
		if (summaries.length >= MAX_CAPABILITIES) break;
		if (typeof entry !== "object" || entry === null) continue;
		const fields: JsonObject = { ...entry };
		const { name, description } = fields;
		if (typeof name !== "string") continue;
		const cleanName = cleanText(name, MAX_CAPABILITY_NAME);
		if (cleanName === "") continue;
		summaries.push({
			name: cleanName,
			description:
				typeof description === "string"
					? cleanText(description, MAX_CAPABILITY_DESCRIPTION)
					: "",
		});
	}
	return summaries;
}

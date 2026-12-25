const SLASH = 0x2f;
const BACKSLASH = 0x5c;

/** Character classes. Values from 0 up are literal UTF-16 code units. */
const SEPARATOR = -1;
const NON_SEPARATOR = -2;
const ANY = -3;

interface Token {
	/** A literal code unit, or one of the character classes above. */
	matcher: number;
	/** The token may consume any number of further characters. */
	repeat: boolean;
	/** How many tokens, this one included, may be passed over without input. */
	skip: number;
}

function accepts(matcher: number, code: number): boolean {
	switch (matcher) {
		case SEPARATOR:
			return code === SLASH || code === BACKSLASH;
		case NON_SEPARATOR:
			return code !== SLASH && code !== BACKSLASH;
		case ANY:
			return true;
		default:
			return matcher === code;
	}
}

/**
 * Compiles a glob into a flat list of tokens. The syntax is that of the
 * `wildcard-match` package:
 *
 * - The pattern is split on `/`, and empty segments after the first are
 *   dropped. A `/` or `\` in the sample is a separator, and a separator in the
 *   pattern matches one or more of them. A sample may end with extra ones.
 * - `?` matches one character that is not a separator, `*` zero or more.
 * - `**` as a whole segment matches zero or more segments. As the last segment
 *   it matches anything, the rest of the segment before it included, so
 *   `/sign-in/**` matches `/sign-in-email`.
 * - `\` escapes the next character.
 *
 * @see https://github.com/axtgr/wildcard-match
 */
function compile(pattern: string): Token[] {
	const tokens: Token[] = [];
	const push = (matcher: number, repeat: boolean, skip: number) => {
		tokens.push({ matcher, repeat, skip });
	};
	const segments = pattern.split("/");

	for (let s = 0; s < segments.length; s++) {
		const segment = segments[s]!;
		if (!segment && s > 0) {
			continue;
		}
		const isLast = s === segments.length - 1;
		const beforeGlobstar = !isLast && segments[s + 1] === "**";

		if (segment === "**") {
			if (beforeGlobstar) {
				continue;
			}
			if (isLast) {
				push(ANY, true, 1);
				continue;
			}
			// Between segments, `**` spans one or more separators, then
			// optionally anything up to another separator. A leading `**` may
			// also span nothing, so `**/b` matches both `b` and `/b`.
			push(SEPARATOR, true, s > 0 ? 0 : 1);
			push(ANY, true, 2);
			push(SEPARATOR, false, 0);
			continue;
		}

		for (let c = 0; c < segment.length; c++) {
			const char = segment[c]!;
			if (char === "\\") {
				if (c < segment.length - 1) {
					push(segment.charCodeAt(c + 1), false, 0);
					c++;
				}
			} else if (char === "?") {
				push(NON_SEPARATOR, false, 0);
			} else if (char === "*") {
				push(NON_SEPARATOR, true, 1);
			} else {
				push(segment.charCodeAt(c), false, 0);
			}
		}

		if (isLast) {
			push(SEPARATOR, true, 1);
		} else if (!beforeGlobstar) {
			push(SEPARATOR, true, 0);
		}
	}

	return tokens;
}

/** Marks `index` and every state reachable from it without input. */
function enter(tokens: Token[], states: Uint8Array, index: number) {
	while (states[index] === 0) {
		states[index] = 1;
		const skip = tokens[index]?.skip ?? 0;
		if (skip === 0) {
			return;
		}
		index += skip;
	}
}

/**
 * Runs the tokens over the sample, keeping every state it can be in at once
 * instead of trying one and going back. A match takes at most
 * `tokens × sample length` steps, whatever the input.
 */
function run(tokens: Token[], sample: string): boolean {
	const accept = tokens.length;
	let current = new Uint8Array(accept + 1);
	let next = new Uint8Array(accept + 1);
	enter(tokens, current, 0);

	for (let i = 0; i < sample.length; i++) {
		const code = sample.charCodeAt(i);
		let alive = false;
		next.fill(0);
		for (let t = 0; t < accept; t++) {
			const token = tokens[t]!;
			if (current[t] === 0 || !accepts(token.matcher, code)) {
				continue;
			}
			alive = true;
			if (token.repeat) {
				// Stay on the token without following its skip again: a `**`
				// between segments that has consumed text must still end at a
				// separator. Any other way into `t` comes from a lower state,
				// which this pass has already visited, skip included.
				next[t] = 1;
			}
			enter(tokens, next, t + 1);
		}
		if (!alive) {
			return false;
		}
		[current, next] = [next, current];
	}

	return current[accept] === 1;
}

/**
 * Compiles a glob pattern and returns a function that tells whether a sample
 * matches the whole pattern. See {@link compile} for the syntax.
 *
 * @example
 * ```ts
 * wildcardMatch("*.example.com")("api.example.com"); //=> true
 * wildcardMatch("/sign-in/**")("/sign-in/email"); //=> true
 * ```
 */
export function wildcardMatch(pattern: string): (sample: string) => boolean {
	const tokens = compile(pattern);
	return (sample) => run(tokens, sample);
}

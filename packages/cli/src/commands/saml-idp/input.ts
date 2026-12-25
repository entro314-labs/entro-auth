import { createReadStream, existsSync } from "node:fs";
import { base64 } from "@entro-auth/core/utils/base64";

/** The project a command is about: where the shell is, unless the command takes another. */
export const project = { dir: process.cwd() };

const inputErrors = new WeakSet<Error>();

/** An option, a file or an answer the command cannot work with: it says so and exits with 2. */
export function inputError(message: string): Error {
	const error = new Error(message);
	inputErrors.add(error);
	return error;
}

export const isInputError = (e: unknown): e is Error =>
	e instanceof Error && inputErrors.has(e);

/** What went wrong, for errors that leave their message empty (a refused connection does). */
export function reasonOf(e: unknown): string {
	if (!(e instanceof Error)) return String(e);
	if (e.message) return e.message;
	return "code" in e ? String(e.code) : e.name;
}

export function concat(parts: Uint8Array[]): Uint8Array {
	const all = new Uint8Array(
		parts.reduce((total, part) => total + part.byteLength, 0),
	);
	let at = 0;
	for (const part of parts) {
		all.set(part, at);
		at += part.byteLength;
	}
	return all;
}

/** Text that is UTF-8 throughout, or an input error. */
export function decodeUtf8(bytes: Uint8Array, what: string): string {
	try {
		return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
	} catch {
		throw inputError(`${what} is not UTF-8 text`);
	}
}

/** Base64 as it is pasted: line breaks and spaces do not matter. */
export function decodeBase64(input: string, what: string): Uint8Array {
	try {
		return base64.decode(input.replace(/\s+/g, ""));
	} catch {
		throw inputError(`${what} is not base64`);
	}
}

/** The most a file or standard input may hold: metadata documents are limited to this too. */
const MAX_INPUT_BYTES = 1024 * 1024;

async function readAll(
	stream: AsyncIterable<Uint8Array>,
	what: string,
): Promise<string> {
	const chunks: Uint8Array[] = [];
	let total = 0;
	try {
		for await (const chunk of stream) {
			total += chunk.byteLength;
			// Leaving the loop closes the stream.
			if (total > MAX_INPUT_BYTES) break;
			chunks.push(chunk);
		}
	} catch (e) {
		throw inputError(`cannot read ${what}: ${reasonOf(e)}`);
	}
	if (total > MAX_INPUT_BYTES)
		throw inputError(`${what} is larger than ${MAX_INPUT_BYTES} bytes`);
	return decodeUtf8(concat(chunks), what);
}

export const readFileInput = (path: string, what: string): Promise<string> =>
	readAll(createReadStream(path), `${what} ${path}`);

/** The input itself, a file that holds it, or `-` (and nothing at all) for standard input. */
export async function readInput(input: string | undefined): Promise<string> {
	if (input === undefined || input === "-") {
		if (process.stdin.isTTY)
			throw inputError(
				"no input: pass it as an argument, as a file, or on standard input",
			);
		return readAll(process.stdin, "standard input");
	}
	if (input.length < 4096 && !input.includes("\n") && existsSync(input))
		return readFileInput(input, "the file");
	return input;
}

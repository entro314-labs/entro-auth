import { lookup } from "node:dns";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import type { LookupFunction } from "node:net";
import {
	classifyHost,
	isPublicRoutableHost,
} from "@entro-auth/core/utils/host";
import { fetchMetadata } from "@entro-auth/saml-idp/tools";
import { inputError, isInputError, reasonOf } from "./input";

const refusal = (host: string, address?: string) =>
	inputError(
		`${host} is ${address ? `at ${address}, ` : ""}a private or local address: pass --allow-private to connect to it`,
	);

/**
 * Resolves a name for the connection being made and refuses it when any of its addresses is
 * not public. The connection uses these very addresses, so a second, different answer from
 * the name server has nothing to change.
 */
const publicLookup: LookupFunction = (hostname, options, callback) => {
	lookup(hostname, { ...options, all: true }, (error, addresses) => {
		const [first] = addresses ?? [];
		if (error || !first) {
			callback(error ?? new Error(`${hostname} has no address`), "");
			return;
		}
		const inside = addresses.find((a) => !isPublicRoutableHost(a.address));
		if (inside) callback(refusal(hostname, inside.address), "");
		else if (options.all) callback(null, addresses);
		else callback(null, first.address, first.family);
	});
};

/** Checks a URL given on the command line or named by a server's answer. */
export function checkUrl(input: string, allowPrivate: boolean): URL {
	if (!URL.canParse(input)) throw inputError(`not a URL: ${input}`);
	const url = new URL(input);
	if (url.protocol !== "https:" && !(allowPrivate && url.protocol === "http:"))
		throw inputError(
			`${input}: use https (or pass --allow-private for a server on your own network)`,
		);
	if (!allowPrivate && classifyHost(url.hostname).kind !== "public")
		throw refusal(url.hostname);
	return url;
}

/** Statuses whose `Response` may not have a body. */
const WITHOUT_BODY = new Set([204, 205, 304]);

/**
 * `fetch` for the commands: redirects are returned, never followed, and unless `allowPrivate`
 * only https URLs at public addresses are contacted.
 */
export const createFetch =
	(allowPrivate: boolean) =>
	(input: string, init: RequestInit = {}): Promise<Response> =>
		new Promise((resolve, reject) => {
			const url = checkUrl(input, allowPrivate);
			const send = url.protocol === "https:" ? httpsRequest : httpRequest;
			const request = send(
				url,
				{
					agent: false,
					method: init.method ?? "GET",
					headers: Object.fromEntries(new Headers(init.headers)),
					...(init.signal ? { signal: init.signal } : {}),
					...(allowPrivate ? {} : { lookup: publicLookup }),
				},
				(message) => {
					const chunks: AsyncIterator<Uint8Array<ArrayBuffer>> =
						message[Symbol.asyncIterator]();
					const status = message.statusCode ?? 0;
					const headers = new Headers();
					for (const [name, values] of Object.entries(message.headersDistinct))
						for (const value of values ?? []) headers.append(name, value);
					if (WITHOUT_BODY.has(status)) message.resume();
					try {
						resolve(
							new Response(
								WITHOUT_BODY.has(status)
									? null
									: new ReadableStream<Uint8Array<ArrayBuffer>>({
											async pull(controller) {
												const { done, value } = await chunks.next();
												if (done) controller.close();
												else controller.enqueue(value);
											},
											cancel() {
												message.destroy();
											},
										}),
								{ status, headers },
							),
						);
					} catch (e) {
						// A status no `Response` may have.
						message.destroy();
						reject(e);
					}
				},
			);
			request.once("error", (e) =>
				reject(init.signal?.aborted ? new Error("no answer in time") : e),
			);
			// Also when the server hangs up, or switches protocols, without an answer.
			request.once("close", () =>
				reject(new Error("the connection closed without an answer")),
			);
			request.end(typeof init.body === "string" ? init.body : undefined);
		});

/** Fetches a metadata document. Any other answer is an input error: there is nothing to look at. */
export async function getMetadata(url: URL, allowPrivate: boolean) {
	try {
		return await fetchMetadata(url.href, createFetch(allowPrivate));
	} catch (e) {
		if (isInputError(e)) throw e;
		throw inputError(`cannot fetch ${url.href}: ${reasonOf(e)}`);
	}
}

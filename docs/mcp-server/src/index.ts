/**
 * The documentation MCP server at https://mcp.entroauth.com/mcp.
 *
 * A stateless MCP server over Streamable HTTP: every request is one JSON-RPC
 * message answered with JSON, with no session and no server-sent events. It
 * reads the documentation from the docs Worker through a service binding:
 * the per-language search indexes the site's search box uses, the
 * `llms.txt` indexes, and each page's Markdown copy.
 */

interface Env {
	/** Service binding to the `entro-auth-docs` Worker. */
	DOCS: { fetch(request: Request): Promise<Response> };
}

const SITE = "https://entroauth.com";
/** The site's host before 2026-12-21; its page URLs are still accepted. */
const FORMER_HOST = "auth.entro314.com";
const SERVER_INFO = { name: "entro-auth-docs", version: "1.0.0" };
const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];
const LANGUAGES = ["en", "el", "pl"] as const;
type Language = (typeof LANGUAGES)[number];
const INDEX_TTL_MS = 10 * 60 * 1000;

const INSTRUCTIONS =
	"Entro Auth documentation. Use search_docs to find pages for a question, then get_doc to read a page as Markdown. Cite the page URL search_docs returns. list_docs returns every page with its description.";

const TOOLS = [
	{
		name: "search_docs",
		title: "Search the documentation",
		description:
			"Full-text search of the Entro Auth documentation (titles, headings and text). Returns the best matching pages with the matching section's link and a snippet.",
		inputSchema: {
			type: "object",
			properties: {
				query: {
					type: "string",
					description: "Words to search for, e.g. 'passkey sign in'.",
				},
				language: {
					type: "string",
					enum: LANGUAGES,
					description: "Documentation language. Defaults to en.",
				},
				limit: {
					type: "integer",
					minimum: 1,
					maximum: 20,
					description: "Number of pages to return. Defaults to 8.",
				},
			},
			required: ["query"],
		},
		annotations: { readOnlyHint: true, openWorldHint: false },
	},
	{
		name: "get_doc",
		title: "Read a documentation page",
		description:
			"Returns one documentation page as Markdown. Pass the page URL or path, e.g. 'https://entroauth.com/docs/plugins/passkey' or '/docs/plugins/passkey'.",
		inputSchema: {
			type: "object",
			properties: {
				path: {
					type: "string",
					description: "Page URL or path under /docs (or /el/docs, /pl/docs).",
				},
			},
			required: ["path"],
		},
		annotations: { readOnlyHint: true, openWorldHint: false },
	},
	{
		name: "list_docs",
		title: "List the documentation pages",
		description:
			"Returns the llms.txt index: every documentation page with its URL and description.",
		inputSchema: {
			type: "object",
			properties: {
				language: {
					type: "string",
					enum: LANGUAGES,
					description:
						"Documentation language. Other languages list only their translated pages. Defaults to en.",
				},
			},
		},
		annotations: { readOnlyHint: true, openWorldHint: false },
	},
];

interface JsonRpcRequest {
	jsonrpc: "2.0";
	id?: string | number | null;
	method: string;
	params?: unknown;
}

/** Thrown for a request the server refuses; becomes a JSON-RPC error. */
interface RpcFailure {
	rpcError: { code: number; message: string };
}

function rpcFailure(code: number, message: string): RpcFailure {
	return { rpcError: { code, message } };
}

function isRpcFailure(value: unknown): value is RpcFailure {
	return typeof value === "object" && value !== null && "rpcError" in value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

const CORS_HEADERS = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "POST, OPTIONS",
	"Access-Control-Allow-Headers":
		"Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id, Last-Event-ID",
};

function json(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { "Content-Type": "application/json", ...CORS_HEADERS },
	});
}

// ---------------------------------------------------------------------------
// Search index

/** One entry of the search index: a page title, a heading or a paragraph. */
interface SearchRecord {
	pageId: string;
	type: "page" | "heading" | "text";
	url: string;
	content: string;
	lower: string;
}

interface PageInfo {
	title: string;
	url: string;
	breadcrumbs: string[];
}

interface LoadedIndex {
	records: SearchRecord[];
	pages: Map<string, PageInfo>;
	loadedAt: number;
}

const indexes = new Map<Language, Promise<LoadedIndex>>();

async function fetchFromDocs(env: Env, path: string): Promise<Response> {
	return env.DOCS.fetch(new Request(new URL(path, SITE)));
}

/**
 * Reads the document store of the serialized search index the site exports
 * per language (`/_next/static/search-index.<lang>.json`). Each document is a
 * page title, a heading or a paragraph, with the page it belongs to.
 */
async function loadIndex(env: Env, language: Language): Promise<LoadedIndex> {
	const response = await fetchFromDocs(
		env,
		`/_next/static/search-index.${language}.json`,
	);
	if (!response.ok) {
		throw new Error(`search index for ${language} answered ${response.status}`);
	}
	const data: unknown = await response.json();
	const store =
		isRecord(data) && isRecord(data.docs) && isRecord(data.docs.docs)
			? data.docs.docs
			: undefined;
	if (!store) {
		throw new Error(`search index for ${language} has no document store`);
	}
	const records: SearchRecord[] = [];
	const pages = new Map<string, PageInfo>();
	for (const entry of Object.values(store)) {
		if (!isRecord(entry)) continue;
		const { page_id, type, url, content, breadcrumbs } = entry;
		if (
			typeof page_id !== "string" ||
			typeof url !== "string" ||
			typeof content !== "string" ||
			(type !== "page" && type !== "heading" && type !== "text")
		) {
			continue;
		}
		records.push({
			pageId: page_id,
			type,
			url,
			content,
			lower: content.toLowerCase(),
		});
		if (type === "page") {
			pages.set(page_id, {
				title: content,
				url,
				breadcrumbs: Array.isArray(breadcrumbs)
					? breadcrumbs.filter((b): b is string => typeof b === "string")
					: [],
			});
		}
	}
	return { records, pages, loadedAt: Date.now() };
}

async function getIndex(env: Env, language: Language): Promise<LoadedIndex> {
	const cached = indexes.get(language);
	if (cached) {
		const index = await cached.catch(() => undefined);
		if (index && Date.now() - index.loadedAt < INDEX_TTL_MS) return index;
	}
	const loading = loadIndex(env, language);
	indexes.set(language, loading);
	// A failed load is not kept, so the next call tries again.
	loading.catch(() => indexes.delete(language));
	return loading;
}

const TYPE_WEIGHT = { page: 6, heading: 3, text: 1 } as const;

function tokenize(text: string): string[] {
	return [
		...new Set(
			text
				.toLowerCase()
				.split(/[^\p{L}\p{N}]+/u)
				.filter((token) => token.length >= 2),
		),
	];
}

interface PageHit {
	pageId: string;
	score: number;
	best: SearchRecord;
	bestScore: number;
	snippet?: SearchRecord;
	snippetScore: number;
	matched: Set<string>;
}

/**
 * Scores every record by the query words it contains, weighted by where they
 * appear (title, heading, text), with a bonus for the whole phrase. A page
 * scores its best record plus a share of its others, and pages that contain
 * more of the query words rank first.
 */
function search(index: LoadedIndex, query: string, limit: number) {
	const tokens = tokenize(query);
	if (tokens.length === 0) return [];
	const phrase = query.trim().toLowerCase();
	// A word matches at the start of a word, so "ui" does not match "build".
	const matchers = tokens.map(
		(token) =>
			[
				token,
				new RegExp(
					`(?<![\\p{L}\\p{N}])${token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`,
					"u",
				),
			] as const,
	);
	const hits = new Map<string, PageHit>();
	for (const record of index.records) {
		let matches = 0;
		const found: string[] = [];
		for (const [token, matcher] of matchers) {
			if (matcher.test(record.lower)) {
				matches++;
				found.push(token);
			}
		}
		if (matches === 0) continue;
		const weight = TYPE_WEIGHT[record.type];
		let score = weight * matches;
		if (tokens.length > 1 && record.lower.includes(phrase)) score += weight * 3;
		let hit = hits.get(record.pageId);
		if (!hit) {
			hit = {
				pageId: record.pageId,
				score: 0,
				best: record,
				bestScore: 0,
				snippetScore: 0,
				matched: new Set(),
			};
			hits.set(record.pageId, hit);
		}
		for (const token of found) hit.matched.add(token);
		hit.score += score * 0.25;
		if (score > hit.bestScore) {
			hit.best = record;
			hit.bestScore = score;
		}
		if (record.type === "text" && score > hit.snippetScore) {
			hit.snippet = record;
			hit.snippetScore = score;
		}
	}
	return [...hits.values()]
		.map((hit) => ({
			...hit,
			score: hit.bestScore + Math.min(hit.score, 20) + hit.matched.size * 10,
		}))
		.sort((a, b) => b.score - a.score)
		.slice(0, limit)
		.map((hit) => {
			const page = index.pages.get(hit.pageId);
			const url =
				hit.best.type === "heading"
					? hit.best.url
					: (page?.url ?? hit.best.url);
			const snippet = hit.snippet?.content ?? "";
			return {
				title: page?.title ?? hit.best.content,
				section: hit.best.type === "heading" ? hit.best.content : undefined,
				url: new URL(url, SITE).toString(),
				breadcrumbs: page?.breadcrumbs ?? [],
				snippet: snippet.length > 280 ? `${snippet.slice(0, 277)}...` : snippet,
			};
		});
}

// ---------------------------------------------------------------------------
// Tools

function isLanguage(value: unknown): value is Language {
	return (LANGUAGES as readonly unknown[]).includes(value);
}

function readLanguage(value: unknown): Language {
	if (value === undefined) return "en";
	if (isLanguage(value)) return value;
	throw rpcFailure(-32602, `language must be one of ${LANGUAGES.join(", ")}`);
}

function textResult(text: string, isError = false) {
	return { content: [{ type: "text", text }], ...(isError ? { isError } : {}) };
}

/**
 * Turns a page URL or path into the path of its Markdown copy, or undefined
 * when it does not name a documentation page on the site.
 */
function markdownPath(input: string): string | undefined {
	let path = input.trim();
	if (/^https?:\/\//i.test(path)) {
		const url = new URL(path);
		if (url.host !== new URL(SITE).host && url.host !== FORMER_HOST)
			return undefined;
		path = url.pathname;
	}
	path = path
		.replace(/[#?].*$/, "")
		.replace(/\/+$/, "")
		.replace(/\.mdx?$/, "");
	if (!path.startsWith("/")) path = `/${path}`;
	if (!/^\/((el|pl)\/)?docs(\/|$)/.test(path)) path = `/docs${path}`;
	if (path.includes("..")) return undefined;
	return `${path}.md`;
}

async function callTool(env: Env, params: unknown) {
	if (!isRecord(params) || typeof params.name !== "string") {
		throw rpcFailure(-32602, "tools/call needs a tool name");
	}
	const args = isRecord(params.arguments) ? params.arguments : {};
	switch (params.name) {
		case "search_docs": {
			if (typeof args.query !== "string" || args.query.trim() === "") {
				throw rpcFailure(-32602, "query must be a non-empty string");
			}
			const language = readLanguage(args.language);
			const limit =
				typeof args.limit === "number" && Number.isInteger(args.limit)
					? Math.min(Math.max(args.limit, 1), 20)
					: 8;
			const results = search(await getIndex(env, language), args.query, limit);
			if (results.length === 0) {
				return textResult(
					`No documentation page matches "${args.query}". Try other words, or list_docs for every page.`,
				);
			}
			const lines = results.map((result, i) => {
				const where = [...result.breadcrumbs, result.title]
					.concat(result.section ? [result.section] : [])
					.join(" › ");
				return [
					`${i + 1}. ${where}`,
					`   ${result.url}`,
					result.snippet ? `   ${result.snippet}` : "",
				]
					.filter(Boolean)
					.join("\n");
			});
			return textResult(lines.join("\n\n"));
		}
		case "get_doc": {
			if (typeof args.path !== "string" || args.path.trim() === "") {
				throw rpcFailure(-32602, "path must be a non-empty string");
			}
			const path = markdownPath(args.path);
			if (!path) {
				return textResult(
					`${args.path} is not a documentation page on ${SITE}.`,
					true,
				);
			}
			const response = await fetchFromDocs(env, path);
			if (response.status === 404) {
				return textResult(
					`No documentation page at ${new URL(path.replace(/\.md$/, ""), SITE)}. Use search_docs to find the page.`,
					true,
				);
			}
			if (!response.ok) {
				throw new Error(`${path} answered ${response.status}`);
			}
			return textResult(await response.text());
		}
		case "list_docs": {
			const language = readLanguage(args.language);
			const prefix = language === "en" ? "" : `/${language}`;
			const response = await fetchFromDocs(env, `${prefix}/docs/llms.txt`);
			if (!response.ok) {
				throw new Error(`the ${language} index answered ${response.status}`);
			}
			return textResult(await response.text());
		}
		default:
			throw rpcFailure(-32602, `unknown tool: ${params.name}`);
	}
}

// ---------------------------------------------------------------------------
// JSON-RPC

async function handleMessage(env: Env, message: JsonRpcRequest) {
	switch (message.method) {
		case "initialize": {
			const requested = isRecord(message.params)
				? message.params.protocolVersion
				: undefined;
			const protocolVersion =
				typeof requested === "string" && PROTOCOL_VERSIONS.includes(requested)
					? requested
					: PROTOCOL_VERSIONS[0];
			return {
				protocolVersion,
				capabilities: { tools: { listChanged: false } },
				serverInfo: SERVER_INFO,
				instructions: INSTRUCTIONS,
			};
		}
		case "ping":
			return {};
		case "tools/list":
			return { tools: TOOLS };
		case "tools/call":
			try {
				return await callTool(env, message.params);
			} catch (error) {
				if (isRpcFailure(error)) throw error;
				// A failure reading the docs is a tool error the model can see.
				console.error("tool call failed", error);
				return textResult(
					`The documentation could not be read: ${error instanceof Error ? error.message : String(error)}`,
					true,
				);
			}
		default:
			throw rpcFailure(-32601, `method not found: ${message.method}`);
	}
}

function isJsonRpcRequest(value: unknown): value is JsonRpcRequest {
	return (
		isRecord(value) &&
		value.jsonrpc === "2.0" &&
		typeof value.method === "string"
	);
}

async function handleMcp(request: Request, env: Env): Promise<Response> {
	if (request.method === "OPTIONS") {
		return new Response(null, { status: 204, headers: CORS_HEADERS });
	}
	if (request.method !== "POST") {
		// No server-sent event stream: this server never sends requests or
		// notifications of its own.
		return new Response("Method Not Allowed", {
			status: 405,
			headers: { Allow: "POST, OPTIONS", ...CORS_HEADERS },
		});
	}
	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json(
			{
				jsonrpc: "2.0",
				id: null,
				error: { code: -32700, message: "parse error" },
			},
			400,
		);
	}
	if (!isJsonRpcRequest(body)) {
		// Responses and anything else a client may post need no answer.
		if (
			isRecord(body) &&
			body.jsonrpc === "2.0" &&
			("result" in body || "error" in body)
		) {
			return new Response(null, { status: 202, headers: CORS_HEADERS });
		}
		return json(
			{
				jsonrpc: "2.0",
				id: null,
				error: { code: -32600, message: "invalid request" },
			},
			400,
		);
	}
	// A notification has no id and gets no answer.
	if (body.id === undefined) {
		return new Response(null, { status: 202, headers: CORS_HEADERS });
	}
	try {
		const result = await handleMessage(env, body);
		return json({ jsonrpc: "2.0", id: body.id, result });
	} catch (error) {
		if (isRpcFailure(error)) {
			return json({ jsonrpc: "2.0", id: body.id, error: error.rpcError });
		}
		console.error("request failed", error);
		return json({
			jsonrpc: "2.0",
			id: body.id,
			error: { code: -32603, message: "internal error" },
		});
	}
}

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const { pathname } = new URL(request.url);
		if (pathname === "/mcp") return handleMcp(request, env);
		if (pathname === "/") {
			return new Response(
				`Entro Auth documentation MCP server.\n\nEndpoint: https://mcp.entroauth.com/mcp (Streamable HTTP)\nSetup: ${SITE}/docs/ai-resources/mcp\n`,
				{ headers: { "Content-Type": "text/plain; charset=utf-8" } },
			);
		}
		return new Response("Not Found", { status: 404 });
	},
};

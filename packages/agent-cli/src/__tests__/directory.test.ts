import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildCli } from "../cli";

/**
 * `entro-auth-agent directory`: search and show listings (unverified
 * pointers, the host always beside the name), and check an origin the way
 * the agent directory would, submitting it only with `--submit`.
 */

const DIRECTORY = "https://directory.test";
const ORIGIN = "https://app.example.com";

function documentFor(origin: string, overrides: Record<string, unknown> = {}) {
	const issuer = `${origin}/api/auth`;
	return {
		version: "1.0-draft",
		provider_name: "Acme",
		description: "Acme for agents",
		issuer,
		algorithms: ["Ed25519"],
		modes: ["delegated"],
		approval_methods: ["device_authorization"],
		endpoints: { register: `${issuer}/agent/register` },
		...overrides,
	};
}

interface Sent {
	method: string;
	url: string;
	body: string | null;
}

/** A fake network: the origin's document, and a directory that answers `submit`. */
function network(opts: {
	document?: unknown;
	documentHeaders?: Record<string, string>;
	documentBody?: () => Response;
	submit?: () => Response;
	identify?: () => Response;
}) {
	const sent: Sent[] = [];
	const fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
		const request = new Request(input, init);
		const body = request.method === "GET" ? null : await request.text();
		sent.push({ method: request.method, url: request.url, body });
		const url = new URL(request.url);
		if (
			url.origin === ORIGIN &&
			url.pathname === "/.well-known/agent-configuration"
		) {
			if (opts.documentBody) return opts.documentBody();
			return Response.json(opts.document ?? documentFor(ORIGIN), {
				headers: opts.documentHeaders,
			});
		}
		if (
			url.origin === DIRECTORY &&
			url.pathname === "/api/providers" &&
			request.method === "GET"
		) {
			return opts.identify?.() ?? Response.json({ providers: [] });
		}
		if (url.origin === DIRECTORY && url.pathname === "/api/providers") {
			return (
				opts.submit?.() ??
				Response.json(
					{
						host: "app.example.com",
						url: ORIGIN,
						state: "verified",
						listed_at: "2026-12-22T00:00:00.000Z",
						provider: {},
					},
					{ status: 201 },
				)
			);
		}
		return new Response("not found", { status: 404 });
	};
	return { fetch, sent };
}

async function cli(
	args: string[],
	fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>,
) {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "agent-auth-dir-"));
	vi.stubGlobal("fetch", fetch);
	const printed: string[] = [];
	const log = vi.spyOn(console, "log").mockImplementation((line: string) => {
		printed.push(line);
	});
	const errors: string[] = [];
	const error = vi
		.spyOn(console, "error")
		.mockImplementation((line: string) => {
			errors.push(line);
		});
	process.exitCode = undefined;
	try {
		await buildCli().parseAsync([
			"node",
			"cli",
			"--storage-dir",
			dir,
			"--directory-url",
			DIRECTORY,
			...args,
		]);
		const exitCode = process.exitCode;
		return {
			out: JSON.parse(printed.join("\n")) as Record<string, unknown>,
			errors: errors.join("\n"),
			exitCode,
		};
	} finally {
		process.exitCode = undefined;
		log.mockRestore();
		error.mockRestore();
		vi.unstubAllGlobals();
		fs.rmSync(dir, { recursive: true, force: true });
	}
}

describe("directory check", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("checks the origin's well-known document and submits nothing without --submit", async () => {
		const net = network({});
		const { out, exitCode } = await cli(
			["directory", "check", ORIGIN],
			net.fetch,
		);
		expect(out).toMatchObject({ origin: ORIGIN, ok: true, problems: [] });
		expect(exitCode).toBeUndefined();
		expect(net.sent.map((s) => `${s.method} ${s.url}`)).toEqual([
			`GET ${ORIGIN}/.well-known/agent-configuration`,
		]);
	});

	it("says what the directory would refuse", async () => {
		const net = network({
			document: documentFor(ORIGIN, {
				issuer: "https://other.example.com/api/auth",
				endpoints: { register: "https://elsewhere.example.net/register" },
				modes: [],
			}),
			documentHeaders: { "x-robots-tag": "entro-auth-directory: noindex" },
		});
		const { out, exitCode } = await cli(
			["directory", "check", ORIGIN, "--submit"],
			net.fetch,
		);
		expect(out.ok).toBe(false);
		const problems = (out.problems as string[]).join("\n");
		expect(problems).toMatch(/issuer/);
		expect(problems).toMatch(/endpoints\.register/);
		expect(problems).toMatch(/modes/);
		expect(problems).toMatch(/X-Robots-Tag/);
		expect(exitCode).toBe(1);
		// Not submitted: the local check failed.
		expect(net.sent.some((s) => s.method === "POST")).toBe(false);
	});

	it("submits with --submit, once, and prints the directory's listing", async () => {
		const net = network({});
		const { out, exitCode } = await cli(
			["directory", "check", ORIGIN, "--submit"],
			net.fetch,
		);
		const posts = net.sent.filter((s) => s.method === "POST");
		expect(posts).toEqual([
			{
				method: "POST",
				url: `${DIRECTORY}/api/providers`,
				body: JSON.stringify({ url: ORIGIN }),
			},
		]);
		expect(out).toMatchObject({
			ok: true,
			submitted: {
				status: 201,
				listed: true,
				host: "app.example.com",
				state: "verified",
			},
		});
		expect(exitCode).toBeUndefined();
	});

	it("does not report a listing when the directory answers something else", async () => {
		const net = network({
			submit: () =>
				new Response("<html>parked</html>", {
					headers: { "content-type": "text/html" },
				}),
		});
		const { out, exitCode } = await cli(
			["directory", "check", ORIGIN, "--submit"],
			net.fetch,
		);
		expect(out).toMatchObject({ submitted: { listed: false } });
		expect(String((out.submitted as { message: string }).message)).toMatch(
			/did not answer as an agent directory/,
		);
		expect(exitCode).toBe(1);
	});

	it("prints the directory's refusal", async () => {
		const net = network({
			submit: () =>
				Response.json(
					{
						error: "verification_failed",
						message: "The document is not valid.",
					},
					{ status: 422 },
				),
		});
		const { out, exitCode } = await cli(
			["directory", "check", ORIGIN, "--submit"],
			net.fetch,
		);
		expect(out).toMatchObject({
			submitted: {
				status: 422,
				listed: false,
				error: "verification_failed",
				message: "The document is not valid.",
			},
		});
		expect(exitCode).toBe(1);
	});
});

describe("directory check, more", () => {
	it("refuses origins the directory never lists, without fetching them", async () => {
		for (const origin of [
			"https://127.0.0.1",
			"https://localhost",
			"https://app.example.com:8443",
			"https://app.example.com.",
		]) {
			const net = network({});
			const { out, exitCode } = await cli(
				["directory", "check", origin],
				net.fetch,
			);
			expect(out.ok, origin).toBe(false);
			expect(exitCode).toBe(1);
			expect(net.sent, origin).toEqual([]);
		}
	});

	it("stops reading an endless document near 256 KiB", async () => {
		let pulled = 0;
		const net = network({
			documentBody: () =>
				new Response(
					new ReadableStream<Uint8Array>({
						pull(controller) {
							pulled += 64 * 1024;
							controller.enqueue(new Uint8Array(64 * 1024).fill(32));
						},
					}),
					{ headers: { "content-type": "application/json" } },
				),
		});
		const { out } = await cli(["directory", "check", ORIGIN], net.fetch);
		expect((out.problems as string[]).join("\n")).toMatch(/256 KiB/);
		expect(pulled).toBeLessThan(1024 * 1024);
	});

	it("submits nothing to a host that does not answer as an agent directory", async () => {
		const net = network({
			identify: () =>
				new Response("<html>coming soon</html>", {
					headers: { "content-type": "text/html" },
				}),
		});
		const { out, exitCode } = await cli(
			["directory", "check", ORIGIN, "--submit"],
			net.fetch,
		);
		expect(out).toMatchObject({ ok: true, submitted: { listed: false } });
		expect(String((out.submitted as { message: string }).message)).toMatch(
			/not answering as an agent directory/,
		);
		expect(net.sent.some((s) => s.method === "POST")).toBe(false);
		expect(exitCode).toBe(1);
	});
});

describe("directory search and show", () => {
	it("labels each listing with its host and says names are self-declared", async () => {
		const listing = {
			...documentFor("https://flights.example"),
			provider_name: "Skyways",
			url: "https://flights.example",
			directory: {
				host: "flights.example",
				state: "verified",
				listed_at: "2026-11-01T00:00:00.000Z",
				verified_at: "2026-12-21T00:00:00.000Z",
				checked_at: "2026-12-21T00:00:00.000Z",
				keys_changed_at: null,
				document_changed_at: null,
			},
		};
		const fetch = async (input: RequestInfo | URL) => {
			const url = new URL(String(input instanceof Request ? input.url : input));
			if (url.pathname === "/api/search") {
				return Response.json({ providers: [listing] });
			}
			if (url.pathname === "/api/providers/flights.example") {
				return Response.json({
					host: "flights.example",
					url: listing.url,
					state: "verified",
					provider: listing,
				});
			}
			return Response.json({ error: "not_found" }, { status: 404 });
		};
		const found = await cli(["directory", "search", "book a flight"], fetch);
		expect(found.out.notice).toMatch(/self-declared/);
		expect(found.out.candidates).toMatchObject([
			{ host: "flights.example", self_declared: { name: "Skyways" } },
		]);
		const shown = await cli(["directory", "show", "flights.example"], fetch);
		expect(shown.out).toMatchObject({
			found: true,
			host: "flights.example",
			self_declared: { name: "Skyways" },
		});
	});
});

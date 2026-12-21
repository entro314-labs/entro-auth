import { describe, expect, it } from "vitest";
import { createAgentAuthClient } from "../client";
import { getAgentAuthTools } from "../tools";
import type { FetchFn } from "../types";

/**
 * Each tool's MCP annotations say what it does: whether it changes state
 * (`readOnlyHint`), whether that can destroy or act irreversibly
 * (`destructiveHint`), whether calling it again with the same arguments
 * changes nothing more (`idempotentHint`), and whether it reaches services
 * outside this process (`openWorldHint`). Clients decide which calls need
 * the user's confirmation from them.
 */

type Hints = [
	readOnly: boolean,
	destructive: boolean,
	idempotent: boolean,
	openWorld: boolean,
];

const EXPECTED: Record<string, Hints> = {
	search: [true, false, true, true],
	list_providers: [true, false, true, false],
	search_providers: [true, false, true, true],
	get_directory_listing: [true, false, true, true],
	discover_provider: [true, false, true, true],
	list_capabilities: [true, false, true, true],
	describe_capability: [true, false, true, true],
	connect_agent: [false, false, false, true],
	execute_capability: [false, true, false, true],
	batch_execute_capabilities: [false, true, false, true],
	agent_status: [true, false, true, true],
	sign_jwt: [true, false, false, false],
	request_capability: [false, false, false, true],
	disconnect_agent: [false, true, true, true],
	reactivate_agent: [false, false, true, true],
	enroll_host: [false, false, false, true],
	claim_agent: [false, false, false, true],
	rotate_agent_key: [false, true, false, true],
	rotate_host_key: [false, true, false, true],
};

describe("tool annotations", () => {
	it("say truthfully what each tool does", () => {
		const tools = getAgentAuthTools(
			createAgentAuthClient({ directoryUrl: null }),
		);
		const actual = Object.fromEntries(
			tools.map((tool) => [
				tool.name,
				[
					tool.annotations?.readOnlyHint,
					tool.annotations?.destructiveHint,
					tool.annotations?.idempotentHint,
					tool.annotations?.openWorldHint,
				],
			]),
		);
		expect(actual).toEqual(EXPECTED);
	});
});

describe("the directory tools", () => {
	const DIRECTORY = "https://directory.test";
	const listing = (
		host: string,
		name: string,
		documentChangedAt: string | null,
	) => ({
		version: "1.0-draft",
		provider_name: name,
		description: `${name} does things`,
		issuer: `https://${host}/api/auth`,
		algorithms: ["Ed25519"],
		modes: ["delegated"],
		approval_methods: [],
		endpoints: { register: `https://${host}/api/auth/agent/register` },
		url: `https://${host}`,
		directory: {
			host,
			state: "verified",
			listed_at: "2026-11-01T00:00:00.000Z",
			verified_at: "2026-12-21T00:00:00.000Z",
			checked_at: "2026-12-21T00:00:00.000Z",
			keys_changed_at: null,
			document_changed_at: documentChangedAt,
		},
	});
	const recent = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
	const fetch: FetchFn = async (input) => {
		const url = new URL(String(input instanceof Request ? input.url : input));
		if (url.pathname === "/api/search") {
			return Response.json({
				providers: [
					listing("github.com", "GitHub", null),
					listing("github-tools.example", "GitHub", recent),
				],
			});
		}
		if (url.pathname === "/api/providers/github-tools.example") {
			const provider = listing("github-tools.example", "GitHub", recent);
			return Response.json({
				host: "github-tools.example",
				url: provider.url,
				state: "verified",
				provider,
			});
		}
		return Response.json({ error: "not_found" }, { status: 404 });
	};
	const tools = getAgentAuthTools(
		createAgentAuthClient({ directoryUrl: DIRECTORY, fetch }),
	);
	const tool = (name: string) => {
		const found = tools.find((t) => t.name === name);
		if (!found) throw new Error(`no tool ${name}`);
		return found;
	};

	it("search_providers lists unverified pointers, each with its host beside its name and any change warning", async () => {
		const out = (await tool("search_providers").execute({
			intent: "github",
		})) as {
			notice: string;
			candidates: Array<{ label: string; host: string; warnings: string[] }>;
		};
		expect(out.notice).toMatch(/self-declared/);
		expect(out.notice).toMatch(/confirm/i);
		expect(out.candidates.map((c) => c.label)).toEqual([
			"GitHub (github.com)",
			"GitHub (github-tools.example)",
		]);
		expect(out.candidates[0]!.warnings).toEqual([]);
		expect(out.candidates[1]!.warnings).toHaveLength(1);
	});

	it("get_directory_listing shows one listing by exact host, or says there is none", async () => {
		const out = (await tool("get_directory_listing").execute({
			host: "github-tools.example",
		})) as { label: string; warnings: string[]; notice: string };
		expect(out.label).toBe("GitHub (github-tools.example)");
		expect(out.warnings).toHaveLength(1);
		expect(out.notice).toMatch(/unverified/i);
		expect(
			await tool("get_directory_listing").execute({ host: "www.github.com" }),
		).toMatchObject({ found: false, host: "www.github.com" });
	});
});

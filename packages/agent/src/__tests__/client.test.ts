import { describe, expect, it } from "vitest";
import { createAgentAuthClient } from "../client";
import { createMemoryStorage } from "../storage";
import type { FetchFn, ProviderConfig } from "../types";
import { AgentAuthSDKError } from "../types";

const provider: ProviderConfig = {
	version: "1.0",
	provider_name: "example",
	description: "Example provider",
	issuer: "https://provider.example",
	algorithms: ["Ed25519"],
	modes: ["delegated"],
	approval_methods: [],
	endpoints: {},
};

describe("createAgentAuthClient", () => {
	it("stores pre-configured providers in the given storage", async () => {
		const storage = createMemoryStorage();
		const client = createAgentAuthClient({ storage, providers: [provider] });
		expect(await storage.getProviderConfig(provider.issuer)).toEqual(provider);
		expect(await client.listProviders()).toEqual([
			{
				name: "example",
				description: "Example provider",
				issuer: provider.issuer,
			},
		]);
	});

	it("reports URL mode from the urls option", () => {
		expect(createAgentAuthClient().isUrlMode).toBe(false);
		expect(createAgentAuthClient({ urls: [] }).isUrlMode).toBe(false);
		expect(
			createAgentAuthClient({ urls: ["https://provider.example"] }).isUrlMode,
		).toBe(true);
	});

	it("keeps working when its methods are destructured", async () => {
		const requested: string[] = [];
		const fetch: FetchFn = async (input) => {
			requested.push(String(input));
			return Response.json({ ...provider, issuer: "https://other.example" });
		};
		const { init, listProviders, getProviderConfig } = createAgentAuthClient({
			urls: ["https://other.example"],
			fetch,
		});

		const configs = await init();
		expect(requested).toEqual([
			"https://other.example/.well-known/agent-configuration",
		]);
		expect(configs.map((c) => c.issuer)).toEqual(["https://other.example"]);
		expect((await listProviders()).map((p) => p.issuer)).toEqual([
			"https://other.example",
		]);
		expect((await getProviderConfig("https://other.example")).issuer).toBe(
			"https://other.example",
		);
	});

	it("leaves providers that fail discovery out of init()", async () => {
		const client = createAgentAuthClient({
			urls: ["https://down.example"],
			fetch: async () => new Response("unavailable", { status: 503 }),
		});
		expect(await client.init()).toEqual([]);
	});

	it("refuses searchProviders with the directory turned off", async () => {
		const { searchProviders } = createAgentAuthClient({ directoryUrl: null });
		const error = await searchProviders("email").catch((e: unknown) => e);
		expect(error).toBeInstanceOf(AgentAuthSDKError);
		expect(error).toMatchObject({
			code: "no_directory",
			message:
				"No directory URL configured. Set directoryUrl in client options.",
		});
	});

	it("refuses discovery of an unlisted origin when only listed origins are allowed", async () => {
		// What the directory answers for a host it has no listing for.
		const fetch: FetchFn = async () =>
			Response.json({ error: "not_found" }, { status: 404 });
		const client = createAgentAuthClient({
			directoryUrl: "https://directory.example",
			allowDirectDiscovery: false,
			fetch,
		});
		await expect(
			client.discoverProvider("https://provider.example"),
		).rejects.toMatchObject({ code: "provider_not_in_directory" });
	});
});

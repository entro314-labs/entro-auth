import { getTestInstance } from "entro-auth/test";
import { describe, expect, it } from "vitest";
import { agentConfigurationHandler } from "../index";
import { agentAuth, API, BASE } from "./helpers";

/**
 * An app serves its discovery document at the origin root,
 * `/.well-known/agent-configuration`, where agents and the agent directory
 * read it, with `agentConfigurationHandler(auth)` mounted at that path.
 */

async function setup() {
	const t = await getTestInstance({
		plugins: [agentAuth({ providerName: "Acme", modes: ["delegated"] })],
	});
	const pluginAnswer = async () => {
		const res = await t.auth.handler(
			new Request(`${API}/agent-configuration`, { method: "GET" }),
		);
		expect(res.status).toBe(200);
		return res.json();
	};
	return { t, pluginAnswer };
}

describe("agentConfigurationHandler", () => {
	it("serves exactly the plugin's document as JSON, with caching", async () => {
		const { t, pluginAnswer } = await setup();
		const handler = agentConfigurationHandler(t.auth);
		const res = await handler(
			new Request(`${BASE}/.well-known/agent-configuration`),
		);
		expect(res.status).toBe(200);
		expect(res.headers.get("content-type")).toMatch(/^application\/json/);
		expect(res.headers.get("cache-control")).toMatch(/max-age=\d+/);
		expect(res.headers.get("x-robots-tag")).toBeNull();
		expect(await res.json()).toEqual(await pluginAnswer());
	});

	it("asks the agent directory not to list the origin when told so", async () => {
		const { t } = await setup();
		const res = await agentConfigurationHandler(t.auth, {
			listInDirectory: false,
		})(new Request(`${BASE}/.well-known/agent-configuration`));
		expect(res.status).toBe(200);
		expect(res.headers.get("x-robots-tag")).toBe(
			"entro-auth-directory: noindex",
		);
	});

	it("answers GET and HEAD only, and HEAD without a body", async () => {
		const { t } = await setup();
		const handler = agentConfigurationHandler(t.auth);
		const url = `${BASE}/.well-known/agent-configuration`;
		const head = await handler(new Request(url, { method: "HEAD" }));
		expect(head.status).toBe(200);
		expect(head.headers.get("content-type")).toMatch(/^application\/json/);
		expect(await head.text()).toBe("");
		for (const method of ["POST", "PUT", "DELETE"]) {
			const res = await handler(new Request(url, { method, body: "{}" }));
			expect(res.status, method).toBe(405);
			expect(res.headers.get("allow")).toBe("GET, HEAD");
		}
	});

	it("adds the opt-out to the app's own X-Robots-Tag instead of replacing it", async () => {
		const { t } = await setup();
		const res = await agentConfigurationHandler(t.auth, {
			headers: { "X-Robots-Tag": "noarchive" },
			listInDirectory: false,
		})(new Request(`${BASE}/.well-known/agent-configuration`));
		expect(res.headers.get("x-robots-tag")).toBe(
			"noarchive, entro-auth-directory: noindex",
		);
	});

	it("resolves the issuer from the request under baseURL.allowedHosts", async () => {
		const t = await getTestInstance({
			baseURL: {
				allowedHosts: ["a.example.com", "b.example.com"],
				protocol: "https",
			},
			plugins: [agentAuth()],
		});
		const handler = agentConfigurationHandler(t.auth);
		for (const host of ["a.example.com", "b.example.com"]) {
			const res = await handler(
				new Request(`https://${host}/.well-known/agent-configuration`, {
					headers: { host },
				}),
			);
			expect(((await res.json()) as { issuer: string }).issuer).toBe(
				`https://${host}/api/auth`,
			);
		}
	});
});

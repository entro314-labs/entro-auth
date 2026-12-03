import { Code } from "@/components/docs/highlight";

const agentConfig = `agentAuth({
  providerName: "Acme",
  modes: ["delegated", "autonomous"],
  capabilities: [
    { name: "list_projects", description: "List the user's projects." },
    {
      name: "deploy_project",
      description: "Deploy a project to production.",
      input: {
        type: "object",
        properties: { projectId: { type: "string" } },
        required: ["projectId"],
      },
    },
  ],
  async onExecute({ capability, arguments: args, agentSession }) {
    // runs only for capabilities the user granted this agent
  },
})`;

const mcpConfig = `mcp({
  loginPage: "/sign-in",
  consentPage: "/consent",
  resource: "https://api.example.com/mcp",
})`;

/** The agents band: the plugin configs straight from the agent auth and MCP docs pages. */
export function AgentsBand() {
	return (
		<section className="mx-auto grid max-w-[1120px] grid-cols-[1fr_1.1fr] gap-14 px-8 pb-24 max-[900px]:grid-cols-1 max-[900px]:gap-8 max-[900px]:px-5">
			<div className="grid content-start gap-6">
				<p className="voice text-micro tracking-[0.1em] text-record uppercase">
					02 · Agents and MCP
				</p>
				<h2 className="display text-[48px] max-[900px]:text-[34px]">
					Give agents scoped, approved access.
				</h2>
				<p className="max-w-[46ch] text-[16px] leading-[1.6] text-ink-2">
					Describe what your service can do. An agent asks for a capability, a
					person approves it, and your handler runs only inside that grant. For
					MCP clients, your app is the authorization server.
				</p>
				<ul className="grid gap-2 text-sm text-ink-2">
					{[
						"Delegated and autonomous modes",
						"Approval on another device through CIBA",
						"MCP clients identified by their metadata document",
					].map((line) => (
						<li key={line} className="flex gap-3">
							<span className="text-record" aria-hidden="true">
								●
							</span>
							{line}
						</li>
					))}
				</ul>
			</div>
			<div className="grid gap-4">
				<Code code={agentConfig} lang="ts" title="auth.ts · agent auth" />
				<Code code={mcpConfig} lang="ts" title="auth.ts · MCP" />
			</div>
		</section>
	);
}

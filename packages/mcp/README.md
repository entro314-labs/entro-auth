# @entro314labs/entro-auth-mcp

Model Context Protocol (MCP) plugin for [Entro Auth](https://www.better-auth.com).

`mcp()` turns your Entro Auth app into an OAuth 2.1 authorization server and
protected resource for MCP clients, built on
[`@entro314labs/entro-auth-oauth-provider`](https://www.better-auth.com/docs/plugins/oauth-provider).
It serves RFC 9728 protected resource metadata and binds issued tokens to the
configured resource. Compose it with `cimd()` for the MCP 2026-07-28 Client ID
Metadata Document flow, which pins CIMD draft-00 through an explicit metadata
profile. Dynamic Client Registration is disabled unless explicitly enabled.

`@entro314labs/entro-auth-mcp` owns authorization, not MCP protocol transport. Serve MCP
2026-07-28 requests with version 2 of the official
[`@modelcontextprotocol/server`](https://www.npmjs.com/package/@modelcontextprotocol/server)
package, configure `createMcpHandler` with `legacy: "reject"`, mount it behind
`requireMcpAuth`, and expose only the HTTP `POST` route. The modern protocol
handles each request independently and does not need a Redis-backed MCP
session store. Multi-instance `subscriptions/listen` deployments can supply a
shared SDK event bus without introducing protocol-level sessions.

```ts
import { entroAuth } from "@entro314labs/entro-auth";
import { jwt } from "@entro314labs/entro-auth/plugins";
import { cimd } from "@entro314labs/entro-auth-cimd";
import { fetchClientMetadataResource } from "@entro314labs/entro-auth-cimd/node";
import { mcp } from "@entro314labs/entro-auth-mcp";

export const auth = entroAuth({
  plugins: [
    jwt(),
    mcp({
      loginPage: "/login",
      consentPage: "/consent",
      resource: "https://api.example.com/mcp",
    }),
    cimd({
      fetchClientMetadataResource,
      metadataProfile: "mcp-2026-07-28",
    }),
  ],
});
```

See the [MCP plugin documentation](https://www.better-auth.com/docs/plugins/mcp).

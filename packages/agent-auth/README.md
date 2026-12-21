# Agent Auth Plugin

The client SDK is `@entro-auth/agent` and the CLI is `@entro-auth/agent-cli` (command `entro-auth-agent`); they talk to this plugin over HTTP.

Entro Auth plugin implementing the [Agent Auth Protocol](https://github.com/nicepkg/agent-auth-protocol) for agent-based authentication and capability authorization.

## Installation

```bash
npm install @entro-auth/agent-auth
```

Then migrate the database (`npx @entro-auth/cli@latest migrate`, or `generate`), and configure a base URL (`baseURL`, `ENTRO_AUTH_URL` or `baseURL.allowedHosts`): without one the plugin starts only when `NODE_ENV` is `development`, `dev` or `test`, and then serves loopback hosts only.

## Upgrading to 2.3.0

Clients older than 2.3.0 cannot use a server on 2.3.0: every host and agent JWT must now name the request it is sent with (`htu`, `htm`, `ath`, `htq`), and `@entro-auth/agent` and `@entro-auth/agent-cli` 2.2.0 and earlier send JWTs that do not, which get `401 request_binding_mismatch`. Upgrade the server, the SDK and the CLI together, and migrate the database on every deployment: hosts get an `audience` column the plugin writes on every host. On Node, mount body parsers after the auth handler, or a body rebuilt from its parsed value can fail the body digest. The [documentation](https://entroauth.com/docs/plugins/agent-auth#upgrading-to-230) lists every step.

## Quick Start

```ts
import { entroAuth } from "entro-auth";
import { agentAuth } from "@entro-auth/agent-auth";

const auth = entroAuth({
  plugins: [
    agentAuth({
      providerName: "my-service",
      providerDescription: "My API service",
      capabilities: [
        {
          name: "read_data",
          description: "Read user data",
          input: {
            type: "object",
            properties: { id: { type: "string" } },
          },
        },
        {
          name: "transfer_money",
          description: "Transfer funds",
          input: {
            type: "object",
            required: ["amount", "to"],
            properties: {
              amount: { type: "number" },
              to: { type: "string" },
              currency: { type: "string" },
            },
          },
        },
      ],
      onExecute: async ({ capability, arguments: args, agentSession }) => {
        // Handle capability execution
        return { success: true };
      },
    }),
  ],
});
```

**Important:** Expose the discovery document at `/.well-known/agent-configuration` on your origin, where agents and the agent directory read it. Mount `agentConfigurationHandler(auth)` there; for example, in Next.js:

```ts
// app/.well-known/agent-configuration/route.ts
import { agentConfigurationHandler } from "@entro-auth/agent-auth";
import { auth } from "@/lib/auth";

export const GET = agentConfigurationHandler(auth);
```

`agentConfigurationHandler(auth, { listInDirectory: false })` asks the agent directory not to list the origin (`X-Robots-Tag: entro-auth-directory: noindex`). To check what the directory would read, and to submit the origin, run `npx @entro-auth/agent-cli directory check https://your-app.example` (add `--submit` to submit).

## Constraints (Section 2.13)

Capabilities can be granted with scoped constraints that restrict the allowed input values:

```ts
// During registration or request-capability, clients can pass:
{
  "capabilities": [
    "read_data",
    {
      "name": "transfer_money",
      "constraints": {
        "amount": { "max": 1000 },
        "currency": { "in": ["USD", "EUR"] }
      }
    }
  ]
}
```

Supported constraint operators:

| Operator | Description                                        | Example                           |
| -------- | -------------------------------------------------- | --------------------------------- |
| `eq`     | Exact value match (also shorthand: bare primitive) | `{ "eq": "USD" }` or just `"USD"` |
| `min`    | Inclusive lower bound (numeric)                    | `{ "min": 0 }`                    |
| `max`    | Inclusive upper bound (numeric)                    | `{ "max": 1000 }`                 |
| `in`     | Value must be in list                              | `{ "in": ["USD", "EUR"] }`        |
| `not_in` | Value must NOT be in list                          | `{ "not_in": ["BTC"] }`           |

Constraints are validated at execution time. If an argument violates a constraint, the server returns `403 constraint_violated`. Unknown operators return `400 unknown_constraint_operator`.

## Proof of Presence / WebAuthn (Section 8.11)

Capabilities can require biometric verification (fingerprint, face scan, hardware key) to prevent AI agents with browser access from auto-approving sensitive operations.

```ts
agentAuth({
  capabilities: [
    {
      name: "read_data",
      description: "Read user data",
      approvalStrength: "session", // default — normal approval
    },
    {
      name: "delete_project",
      description: "Delete a project",
      approvalStrength: "webauthn", // requires physical presence
    },
  ],
  proofOfPresence: {
    enabled: true,
    // rpId and origin default to the configured baseURL; without one
    // configured base URL (none, or baseURL.allowedHosts), set both
  },
  onExecute: async ({ capability, arguments: args }) => {
    return { success: true };
  },
});
```

When using `createFromOpenAPI`, set `approvalStrength` by HTTP method:

```ts
createFromOpenAPI(spec, {
  baseUrl: "https://api.example.com",
  approvalStrength: {
    GET: "session",
    POST: "webauthn",
    PUT: "webauthn",
    DELETE: "webauthn",
  },
});
```

Approval strength levels:

| Level        | Description                                                     |
| ------------ | --------------------------------------------------------------- |
| `"none"`     | Auto-grant, no user interaction                                 |
| `"session"`  | Standard session-based approval (default)                       |
| `"webauthn"` | Requires WebAuthn assertion with `userVerification: "required"` |

The approval endpoint answers `403` with `error: "webauthn_required"` and `webauthn_options` when a capability requires it (`403 webauthn_not_enrolled` when the user has no passkey). The client completes the WebAuthn ceremony and retries with the assertion.

Requires the Entro Auth passkey plugin for passkey registration.

## Configuration

| Option                       | Type           | Default                            | Description                         |
| ---------------------------- | -------------- | ---------------------------------- | ----------------------------------- |
| `providerName`               | `string`       | -                                  | Provider name for discovery         |
| `providerDescription`        | `string`       | -                                  | Human-readable description          |
| `modes`                      | `AgentMode[]`  | `["delegated", "autonomous"]`      | Supported registration modes        |
| `capabilities`               | `Capability[]` | -                                  | Capability definitions              |
| `onExecute`                  | `function`     | -                                  | Capability execution handler        |
| `approvalMethods`            | `string[]`     | `["ciba", "device_authorization"]` | Supported approval methods          |
| `allowedKeyAlgorithms`       | `string[]`     | `["Ed25519"]`                      | Allowed key algorithms              |
| `agentSessionTTL`            | `number`       | `3600`                             | Session TTL in seconds              |
| `agentMaxLifetime`           | `number`       | `86400`                            | Max lifetime in seconds             |
| `maxAgentsPerUser`           | `number`       | `25`                               | Max active agents per user          |
| `blockedCapabilities`        | `string[]`     | `[]`                               | Capabilities that cannot be granted |
| `requireAuthForCapabilities` | `boolean`      | `false`                            | Require auth to list capabilities   |
| `deviceAuthorizationPage`    | `string`       | `"/device/capabilities"`           | Device auth approval page URL       |
| `proofOfPresence`            | `object`       | `{ enabled: false }`               | WebAuthn proof-of-presence config   |
| `requireHostKeyProof`        | `boolean`      | `true`                             | Require a proof for host keys       |
| `trustProxy`                 | `boolean`      | -                                  | No effect; logs a warning when set  |

## Agent session outside `onExecute`

Capabilities with a custom **`location`** are invoked on your own HTTP routes. The agent sends **`Authorization: Bearer`** with a JWT bound to that request. Pass the **`Request`** your route received, before reading its body, to **`verifyAgentRequest(request, auth)`**: it checks the JWT against that request (its `htu` is the base URL's origin plus the route's path, its `ath` and `htq` the digests of the body and query) and returns the agent session or `null`. `auth.api.getAgentSession({ headers })` has no request to check against and refuses every JWT. A service at a `location` on another origin checks the token with `POST /agent/introspect` and compares the returned `aud`, `htu`, `htm`, `ath` and `htq` with the request it received.

Then check **`agentSession.agent.capabilityGrants`** for an active grant for your capability. If the grant has **`constraints`**, enforce them in your handler (constraint validation is not run automatically on arbitrary URLs).

## Endpoints

| Method | Path                        | Description                                                  |
| ------ | --------------------------- | ------------------------------------------------------------ |
| GET    | `/agent/session`            | The agent session for a JWT bound to this endpoint           |
| GET    | `/agent-configuration`      | Discovery document (Section 5.1)                             |
| GET    | `/capability/list`          | List capabilities (Section 5.2)                              |
| GET    | `/capability/describe`      | Describe a capability (Section 5.2.1)                        |
| POST   | `/agent/register`           | Register an agent (Section 6.3)                              |
| POST   | `/agent/request-capability` | Request capabilities (Section 6.4)                           |
| GET    | `/agent/status`             | Agent status (Section 6.5)                                   |
| POST   | `/capability/execute`       | Execute a capability (Section 6.11)                          |
| POST   | `/agent/introspect`         | Introspect a token                                           |
| POST   | `/agent/revoke`             | Revoke an agent                                              |
| POST   | `/agent/rotate-key`         | Rotate agent key (Section 6.8)                               |
| POST   | `/agent/reactivate`         | Reactivate expired agent                                     |
| POST   | `/agent/approve-capability` | Approve/deny pending capabilities                            |
| POST   | `/agent/grant-capability`   | Directly grant capabilities                                  |
| POST   | `/host/create`              | Create a host                                                |
| POST   | `/host/enroll`              | Enroll host with token                                       |
| POST   | `/host/revoke`              | Revoke a host                                                |

## License

MIT

# @entro-auth/agent-cli

The `entro-auth-agent` command: discover Agent Auth providers, connect an agent, ask for capabilities and run them from a terminal, or serve them to an MCP client with `entro-auth-agent mcp`.

```bash
npx @entro-auth/agent-cli --help
```

Use 2.3.0 or later with a server on `@entro-auth/agent-auth` 2.3.0: it refuses requests from earlier versions of the CLI. `entro-auth-agent disconnect <agent-id>` keeps the agent, and prints the error, when the server does not revoke it; `--local-only` forgets it on this machine only.

`entro-auth-agent directory search <intent>` and `directory show <host>` list providers from the agent directory as unverified pointers (each name with its host and any change warning). `directory check <origin>` checks your own origin's `/.well-known/agent-configuration` the way the directory reads it; `--submit` then asks the directory to list it, and nothing is submitted without the flag.

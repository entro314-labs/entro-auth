---
"@entro-auth/agent-cli": minor
---

`entro-auth-agent directory` finds providers in the agent directory and checks your own origin before you submit it. `directory search <intent>` and `directory show <host>` print listings as unverified pointers, each name with its host and any change warning (`search <intent>` prints the same). `directory check <origin>` fetches the origin's `/.well-known/agent-configuration` the way the directory does and prints what it would refuse; `--submit` then asks the directory to list the origin, and nothing is submitted without the flag. The CLI reads `https://directory.entroauth.com` by default; `--directory-url` or `AGENT_AUTH_DIRECTORY_URL` points it elsewhere.

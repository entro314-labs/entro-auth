---
"@entro-auth/agent-cli": minor
---

`entro-auth-agent host-key-proof --provider <url> --user-id <id>` prints a proof of this machine's host key, valid for 60 seconds, to paste where a provider's dashboard registers the host. `enroll-host` and `rotate-host-key` now send such a proof, which `@entro-auth/agent-auth` requires.

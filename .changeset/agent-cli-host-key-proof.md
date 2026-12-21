---
"@entro-auth/agent-cli": minor
---

`entro-auth-agent host-key-proof --provider <url> --user-id <id>` prints a proof of this machine's host key, valid for 60 seconds, to paste where a provider's own dashboard registers the host. Before the proof it says which server and which user it is for, and to paste it only into that provider's dashboard. `enroll-host`, `rotate-host-key` and `rotate-agent-key` send what `@entro-auth/agent-auth` now requires.

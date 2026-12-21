---
"@entro-auth/agent-auth": patch
---

Proof of presence no longer fails when the request that issues the WebAuthn challenge and the request that answers it reach different instances (Cloudflare Workers isolates, serverless functions, several processes): the answer was refused with "WebAuthn challenge expired or not found". Challenges were kept in one process's memory; they are now stored as verification values, bound to the user and the agent, valid for two minutes and usable once, also when two instances receive the answer at the same time. Approvals that need proof of presence now write verification rows with identifiers starting `agent-auth:webauthn:`; if a `databaseHooks.verification.create.before` hook refuses them, the approval request fails instead of offering a challenge that could never be answered.

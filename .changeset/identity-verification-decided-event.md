---
"entro-auth": minor
"@entro-auth/opsisid": minor
"@entro-auth/iris": minor
---

A decided identity verification is now an account event, `identity.verification_decided`. The OpsisID plugin reports it when it stores a decision, from the person's return or from a reviewer's later webhook, once for each decision however often the webhook is delivered. `accountEvents` sends it to a receiver that subscribes to it, `auditLog` records it, and the `AuditLog` block's filter offers it. It carries the user's ID, the provider, its ID of the verification, the purpose, the outcome and the level, and nothing from the person's documents. Plugins report it with `reportAccountEvent` from `entro-auth/plugins`.

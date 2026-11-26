---
"@entro314labs/entro-auth-passkey": minor
---

The passkey client says when a prompt was closed, as opposed to failing. The errors of `addPasskey`, `signIn.passkey` and `verifySecondFactor` carry a `reason` of `"cancelled"` or `"already-registered"` when the browser's prompt ended that way, and `getPasskeyCeremonyEnd(error)` reads it. Their `code` is unchanged.

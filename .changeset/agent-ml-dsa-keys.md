---
"@entro-auth/agent": minor
---

The agent SDK can generate and sign with ML-DSA keys: `generateKeypair({ algorithm: "ML-DSA-65" })` (also `"ML-DSA-44"` and `"ML-DSA-87"`), or `createAgentAuthClient({ keyAlgorithm: "ML-DSA-65" })` for every host and agent key the client generates. Ed25519 stays the default, and keys already in storage are kept. On a runtime whose Web Crypto API has no ML-DSA, generating such a key throws an `AgentAuthSDKError` with the code `unsupported_algorithm`. Signing with a key whose type names no algorithm the SDK signs with now throws the same error instead of trying EdDSA.

---
"@entro-auth/agent": minor
---

The SDK refuses a discovery document whose issuer or endpoints are on another origin than the one it was fetched from (`untrusted_discovery`), and leaves out directory entries whose endpoints are not on their issuer's origin. Every host JWT it signs names its endpoint (`htu`) and method (`htm`). It proves it holds its host key when it registers it: `enrollHost` and `rotateHostKey` send a host key proof, `signHostKeyProof` signs one, and `createHostKeyProof({ provider, userId })` returns one with the server, endpoint and user it is bound to, for an app's dashboard. `rotateHostKey` sends the rotation `@entro-auth/agent-auth` now requires, and `rotateAgentKey` now sends the host JWT and `agent_id` the endpoint takes (it did not work before). `claimAgent` for an agent on another host is refused with `404`. Upgrade together with the server: the server refuses enrollment and key rotation from earlier versions.

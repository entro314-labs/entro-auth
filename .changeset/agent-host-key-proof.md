---
"@entro-auth/agent": minor
---

The SDK proves it holds its host key when it registers it: `enrollHost` and `rotateHostKey` send a host key proof, which `@entro-auth/agent-auth` now requires. `signHostKeyProof` signs one, and `createHostKeyProof({ provider, userId })` produces one for an app's dashboard to send to `/host/create`. Upgrade the SDK together with the server: earlier versions send no proof and are refused unless the server sets `requireHostKeyProof: false`. `claimAgent` for an agent that runs on another host is now refused with `403`.

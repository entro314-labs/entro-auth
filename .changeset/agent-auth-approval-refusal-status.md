---
"@entro-auth/agent-auth": minor
---

`/agent/approve-capability` and `/agent/grant-capability` now answer `fresh_session_required`, `webauthn_not_enrolled` and `webauthn_required` with HTTP `403` instead of `200`; the body is unchanged. An approval page that looked for `webauthn_options` in a successful response must read it from the `403` response instead.

---
"@entro-auth/oauth-provider": minor
---

A client can exchange a refresh token for an ID-JAG, so it gets a new one after its ID token has expired without signing the user in again. Turn it on with `idJag.subjectTokenTypes: ["id_token", "refresh_token"]`; it is off by default. The refresh token passes the refresh grant's checks, a DPoP-bound one needs a proof with its key, it is not rotated, and presenting one that was already rotated revokes the grant as reuse. A pairwise client's ID token can now be exchanged too when it names its session (`sid`), which clients with logout or end session configured receive.

`allowIssuance` receives a new `subject` field: `{ type: "id_token", claims }` or `{ type: "refresh_token", grantId, scopes, sessionId }`. `request.idToken` is now optional and deprecated: it is absent for a refresh-token subject. TypeScript flags code that reads `request.idToken.<claim>` without `?.`; read `request.subject.claims` after checking `request.subject.type === "id_token"` instead. Nothing changes at runtime unless you turn refresh tokens on.

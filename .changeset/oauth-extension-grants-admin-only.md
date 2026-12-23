---
"@entro-auth/oauth-provider": minor
"@entro-auth/ciba": patch
---

A client can no longer register itself for a grant an extension adds, unless that extension allows it. Dynamic client registration (`/oauth2/register`), client ID metadata documents, and the owner's `createOAuthClient` and `updateOAuthClient` now refuse such a grant with `invalid_client_metadata`; `adminCreateOAuthClient` and `adminUpdateOAuthClient` still give it. This matters most for token exchange, with which a client asks for tokens on behalf of someone else, and which also issues identity assertion grants: where registration is open, any client could claim it.

**What to do:** if clients of yours registered themselves for token exchange or the identity assertion grant, create or update them as an administrator. Clients that already hold a grant keep it. The device code and CIBA grants stay open to self-registration.

For your own extension, an entry of `grants` may now be `{ handler, allowDynamicClientRegistration: true }` in place of the handler alone, to let clients register for it themselves.

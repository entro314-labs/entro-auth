---
"@entro-auth/sso": patch
---

Signing out of one SAML session no longer removes the logout records of other browsers signed in with the same `NameID`, so the IdP's later logout still ends them. Local sign-out completes even if that cleanup fails, and SP-initiated logout sends the browser's own `SessionIndex`.

An IdP logout request with a `SessionIndex` ends the matching sessions, including an older browser's, and the only stored session when it has no index. An explicitly empty index ends none. Without a `SessionIndex`, the most recent stored session ends, together with the current browser's session when it belongs to the same provider and `NameID`; with `saml.wantLogoutRequestSigned`, every stored session for that provider and `NameID` ends. A session that fails to end keeps its records, so a repeated request can end it.

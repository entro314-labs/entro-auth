---
"@entro314labs/entro-auth": minor
---

A `sessionHint` plugin keeps a cookie a page's script can read beside the session cookie, and `sessionHintClient` adds `authClient.hasSessionHint()`. A page that is the same for every visitor can ask for the session only where a browser was signed in, so a visitor who never signed in costs no `/get-session` request.

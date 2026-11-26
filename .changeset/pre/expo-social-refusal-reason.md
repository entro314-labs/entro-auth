---
"@entro314labs/entro-auth-expo": patch
---

The Expo client hands back why a provider sign-in or a link was refused. When the system browser returns to the app with `error` on the address, `signIn.social` and `linkSocial` resolve with it as `error` in their data, and `errorDescription` when the server gave one. Before, the app only saw that no session came back.

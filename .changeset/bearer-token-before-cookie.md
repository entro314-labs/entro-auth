---
"entro-auth": patch
"@entro-auth/core": patch
---

A request with a bearer token and the cookie of another session is now handled as the bearer token's throughout. When a plugin's before hook read the session first, it got the cookie's, and the endpoint went on with that one: `updateUser`, for example, changed the cookie's user. Hooks of plugins listed after `bearer()` now read the token's session, and the endpoint always does.

A hook that runs earlier still reads the cookie's session: `hooks.before` in your options, and the hooks of plugins listed before `bearer()`. List `bearer()` first if other plugins read the session in a before hook.

---
"@entro314labs/entro-auth": minor
---

Server code can now call `auth.api` as a user without request headers, through `auth.api.$asUser(userId)`, for agents, queue workers and scheduled jobs that act for a user who is not making the request.

This is an explicit opt-in to a call without headers: a session endpoint called without headers and without `$asUser` is still refused, with `Headers is required` as before. Only the methods `$asUser` returns take `headers` as optional, in their types too.

Each call gets a session for the user that lives in memory for that call only. Nothing is written, no session hook runs, none of the user's own sessions is used or changed, and no session cookie is ever set for it; a change an endpoint makes to that session holds for that call only. The endpoint's own checks (membership, roles, ownership) still run against the user. Endpoints that need a person to be present, those that ask for a fresh session or read the session again before a sensitive change (password, email, revoking sessions, deleting the user, two-factor), refuse with `SESSION_NOT_FRESH`. Before the call runs, its session goes through every plugin's `validateSession`, so a user whose sessions a plugin rejects, such as one banned with the admin plugin, is refused with `UNAUTHORIZED`. There is no HTTP route for it, and an unknown user is refused with `USER_NOT_FOUND`. `$asUser` is not enumerable on `auth.api`.

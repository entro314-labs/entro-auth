---
"@entro-auth/ciba": minor
---

BREAKING: `validate` in `ciba({ authorizationDetailsTypes })` returns the detail to grant, or nothing to refuse it, instead of `true` or `false`. Only what it returns is shown to the user, stored and issued; until now the client's own object was. One that still returns a boolean fails every request with its type with `server_error`, and the server logs what to change. Requests are also refused with `invalid_authorization_details` when `validate` leaves out something the client sent, at any depth, when a detail has a number JSON cannot carry exactly, such as `1e999` or an integer beyond 2^53 - 1, or a field named `__proto__`, `constructor` or `prototype`, and when there are more than 64 details or `validate` makes them longer than 4096 characters once URL-encoded. The details passed to `completeCibaRequest` are held to the same rules. Each of these new refusals is logged with its reason.

**What to do:** return the detail from each `validate`. With zod, that is `schema.safeParse(detail).data` in place of `schema.safeParse(detail).success`. Use `z.strictObject`, also for nested objects: a schema that strips unknown fields now refuses the request.

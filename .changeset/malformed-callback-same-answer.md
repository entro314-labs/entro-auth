---
"entro-auth": patch
---

A password reset request with a `redirectTo` that cannot be encoded, such as one holding half of a surrogate pair, is now refused the same way whether or not the email has an account. The address was encoded only after an account had been found, so the request failed with a server error for an email with an account and succeeded for one without, which told a caller which emails are registered. Such an address is refused before the account is looked up, and the origin check no longer trusts a callback address that is not well-formed text on any route.

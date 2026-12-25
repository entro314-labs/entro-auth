---
"entro-auth": patch
---

A provider sign-in whose account identifier is a number outside JavaScript's safe integer range is now refused with `OAUTH_ACCOUNT_SUBJECT_INVALID`, and the log says what to do. Such a number has already lost digits when the provider's JSON was parsed, so two accounts at the provider could arrive with one identifier, and the second person to sign in would be let into the first one's account.

A provider with identifiers that large has to hand them over as strings: set `accountSubject` to return the string form. An identifier that is neither a string nor a number is refused as well.

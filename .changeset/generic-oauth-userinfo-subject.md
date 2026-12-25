---
"entro-auth": patch
"@entro-auth/i18n": patch
---

BREAKING: Generic OAuth refuses a sign-in when the provider's ID token and its UserInfo response name different subjects (`sub`). This was checked only for a provider whose discovery document has a `jwks_uri`. It now also covers a provider with `authorizationUrl`, `tokenUrl` and `userInfoUrl` set by hand, and a profile with a `sub` returned by your own `getUserInfo`. The person is sent back with `error=unable_to_get_user_info`, and the server log names the provider with the new code `USER_INFO_SUBJECT_MISMATCH`. The language packs translate the new code.

**What to do:** nothing if the two values are the same, as OpenID Connect requires. If a sign-in is now refused, check that `userInfoUrl` belongs to the same provider and application as `tokenUrl`. If your `getUserInfo` puts another identifier in `sub`, return it under another name, such as `account_id`, and read it in `accountSubject`.

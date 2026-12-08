---
"@entro314labs/entro-auth-core": minor
---

`createOTP` from `@entro314labs/entro-auth-core/utils/otp` takes a `hash` option, `"SHA-1"` (the default), `"SHA-256"` or `"SHA-512"` as RFC 6238 allows, used by `hotp`, `totp`, `verify` and the `algorithm` parameter of `url`; any other name throws a `TypeError`.

Not every authenticator app honors `algorithm`, so keep SHA-1 unless you control which apps your users scan with.

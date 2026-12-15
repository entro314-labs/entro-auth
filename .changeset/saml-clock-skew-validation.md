---
"@entro-auth/sso": minor
---

`sso()` and `validateSAMLTimestamp` now throw a `TypeError` unless `clockSkew` is a finite number of milliseconds greater than or equal to zero. Omit `clockSkew` for the five-minute default, or set it to `0` for exact timestamp checks.

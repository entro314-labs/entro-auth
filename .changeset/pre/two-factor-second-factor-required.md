---
"@entro314labs/entro-auth": minor
"@entro314labs/entro-auth-i18n": patch
---

An account with two-factor on is refused by `/renew-session` and `/email-otp/renew-session` with the new code `SECOND_FACTOR_REQUIRED` (403): one factor does not renew a session that two were needed to start. It checks a code of its second step instead, which renews the session as well. Every locale pack translates the new code.

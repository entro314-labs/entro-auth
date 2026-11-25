---
"@entro314labs/entro-auth": patch
"@entro314labs/entro-auth-i18n": patch
---

Every refusal of the email OTP plugin now carries a code. Eight were raised with a message alone, so a client could not tell them apart and the i18n plugin could not translate them: `SEND_VERIFICATION_NOT_IMPLEMENTED`, `INVALID_OTP_TYPE`, `OTP_IS_HASHED`, `CHANGE_EMAIL_WITH_OTP_DISABLED`, `EMAIL_IS_THE_SAME`, `CURRENT_EMAIL_OTP_REQUIRED`, `EMAIL_ALREADY_IN_USE` and `OTP_VERIFICATION_FAILED`. Their messages and statuses are unchanged, and every locale pack translates them.

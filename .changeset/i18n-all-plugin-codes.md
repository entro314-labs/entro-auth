---
"@entro314labs/entro-auth-i18n": minor
"@entro314labs/entro-auth-sso": patch
---

The 23 locale packs translate every code the core and its plugins declare: the plugins in the main package, and passkey, API key and CIBA. That is 294 messages a language. They held the core's first 36 codes and those of two-factor and email OTP, so an organization, admin, phone number, username, passkey or API key error was answered in English. The SSO plugin's seven single-logout codes are in, and `SAML_ERROR_CODES` is exported from that package; its other errors carry no declared code and stay in English. The translations were not reviewed by native speakers.

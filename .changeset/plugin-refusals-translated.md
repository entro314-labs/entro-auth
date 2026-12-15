---
"entro-auth": patch
---

A refusal a plugin answers before the endpoint runs, such as the captcha's `MISSING_RESPONSE`, now goes through the plugins' `onResponse` like the rate limiter's, so the i18n plugin translates it. It came back in English whatever the request's language.

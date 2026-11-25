---
"@entro314labs/entro-auth": minor
"@entro314labs/entro-auth-core": minor
"@entro314labs/entro-auth-i18n": patch
---

The i18n plugin translates a refusal given before any endpoint ran: the rate limiter's 429 and the origin check's errors. The rate limiter's answer now carries the code `TOO_MANY_REQUESTS` beside its message. A plugin's `onResponse` is called with the request as a third argument, and is now called for the rate limiter's answer as well. For these refusals the i18n plugin can tell the language from the `header` and `cookie` strategies only.

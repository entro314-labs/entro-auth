---
"@entro314labs/entro-auth": patch
---

The Captcha plugin's client side has a Turnstile widget for a page of your own. `createTurnstileWidget(element, { siteKey })` from `client/plugins` loads Cloudflare's script once, renders the widget out of sight unless the visitor has to do something, and `take()` gives a fresh token as the request's headers, asking for the next one straight away. A failure rejects with a `code` (`CAPTCHA_WIDGET_FAILED`, `CAPTCHA_WIDGET_TIMEOUT`, `CAPTCHA_WIDGET_REMOVED`) for the form to put in its own words.

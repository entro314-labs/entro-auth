---
"@entro314labs/entro-auth-i18n": minor
---

The page's language reaches the server and the mail with one setting. `i18nClient({ locale })` sends the language the page is in with every request as `Accept-Language`, so the default `"header"` strategy follows the page where it followed the browser. `currentLocale()` returns the locale the plugin resolved for the request being handled, for a mail callback to write in the same language without working it out again.

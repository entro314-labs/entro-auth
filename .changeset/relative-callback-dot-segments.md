---
"entro-auth": patch
"@entro-auth/core": patch
"@entro-auth/sso": patch
---

A relative callback address whose dot segments leave a path starting with two slashes, such as `/..//other.example/`, is now refused. It was accepted as a path on your own site, and the redirect that followed went to `//other.example/`, which a browser opens on another site. This closes an open redirect on e-mail verification and on every other route that takes a relative `callbackURL`; `appendQueryParams` throws for such an address, and SAML error redirects keep it on your origin.

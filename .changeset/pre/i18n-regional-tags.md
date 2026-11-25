---
"@entro314labs/entro-auth-i18n": minor
---

Locale detection matches a tag with a region the same way in every strategy: the dictionary for the exact tag when there is one (`pt-BR`), otherwise the one for its language (`fr-CA` or `fr_CA` uses `fr`). The cookie, session and callback strategies used to match only an exact key, so a cookie holding `el-GR` found nothing, and the header strategy could never reach a dictionary keyed by a full tag.

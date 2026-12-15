---
"entro-auth": minor
---

Entro Auth now refuses to start in production (`NODE_ENV=production`) when `ENTRO_AUTH_SECRET`, or the current key in `secrets`, is shorter than 32 characters. It used to log a warning only. Outside production it still warns. Older `secrets` keys are not refused, so data they encrypted stays readable.

**Check before upgrading:** if your production secret is shorter than 32 characters, generate a new one (`npx @entro-auth/cli secret` or `openssl rand -base64 32`) and add it as the current key in `secrets`, keeping the old one as an older version so existing sessions and encrypted data still work.

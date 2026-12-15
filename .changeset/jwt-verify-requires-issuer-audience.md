---
"entro-auth": minor
---

`auth.api.verifyJWT` now refuses every token (`{ payload: null }`, with a warning) when the expected issuer or audience cannot be worked out, instead of verifying without those checks. Configure `baseURL`, or set both `jwt.issuer` and `jwt.audience` in the JWT plugin. With a dynamic `baseURL`, pass `headers: request.headers` or `request` to direct calls, or configure `baseURL.fallback`. Signing is unchanged.

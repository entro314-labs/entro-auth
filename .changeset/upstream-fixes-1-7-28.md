---
"@entro314labs/entro-auth": patch
"@entro314labs/entro-auth-core": patch
"@entro314labs/entro-auth-oauth-provider": patch
"@entro314labs/entro-auth-sso": patch
"@entro314labs/entro-auth-cimd": patch
"@entro314labs/entro-auth-passkey": patch
"@entro314labs/entro-auth-api-key": patch
---

Bring in the fixes Better Auth released in 1.7.28 and merged to its `next` branch through 2026-11-25.

- Email OTP and phone number keep one code per identifier, a resent code survives a wrong guess written back at the same moment, and no code is handed out when a `verification` database hook kept it from being stored. The same holds for password reset, email change, magic link, one-time token, SIWE, passkey and SSO domain-verification records.
- Session tokens no longer appear in errors logged for a failing secondary storage.
- Organization: a dynamic role name that is not a single role (one with a comma, for example) is refused with `INVALID_ROLE_NAME`.
- One Tap accepts the documented `disableSignUp` option.
- A function default of a field marked `input: false` is resolved even when the request sends a value for it.
- A unique violation is read from the driver's own code, not from the text of another driver error, and after-commit hooks work across two copies of core.
- SSO counts a user's providers when it enforces the registration cap.
- OAuth provider: a realm on the Basic challenge, `invalid_client` for a client ID with characters RFC 6749 does not allow, wrapped unique violations on resources, and overlapping JWKS and client-metadata refreshes that keep the newer result.

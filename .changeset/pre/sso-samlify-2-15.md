---
"@entro314labs/entro-auth-sso": minor
---

SAML now runs on samlify 2.15, which tightens the checks on signatures, logout messages and IdP metadata.

- Login responses also go through samlify's new signature-placement, bearer subject-confirmation and session-lifetime checks. Entro Auth still checks `Audience`, `Destination` and `Recipient` itself, so `samlConfig.audience` and the default ACS URL keep working.
- A LogoutRequest or LogoutResponse must name one of the SP metadata's `SingleLogoutService` locations as its `Destination`. Otherwise the SLO endpoint answers 400.
- IdP signing certificates must be base64, optionally PEM-wrapped. A provider stored with any other `cert` value fails when Entro Auth builds its IdP.

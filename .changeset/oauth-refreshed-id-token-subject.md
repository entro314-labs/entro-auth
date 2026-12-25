---
"entro-auth": patch
---

Refreshed provider tokens are now refused when the ID token that comes with them names someone other than the stored one does: another `sub` or `iss`, or another Entra ID `oid` or `tid`. `getAccessToken` then answers `FAILED_TO_GET_ACCESS_TOKEN` and `refreshToken` answers `FAILED_TO_REFRESH_ACCESS_TOKEN`, and the stored tokens are left as they were. A provider that answered a refresh with another person's tokens had them stored on the account and returned to its owner.

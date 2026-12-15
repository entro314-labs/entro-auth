---
"@entro-auth/sso": patch
---

A SAML assertion without an `ID` is now refused with `invalid_saml_response` ("SAML assertion is missing an ID") instead of being accepted without replay protection. The SAML library already refuses such responses in the supported version; the plugin no longer relies on it.

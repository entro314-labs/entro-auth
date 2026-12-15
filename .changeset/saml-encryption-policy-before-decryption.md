---
"@entro-auth/sso": patch
---

The SAML encryption algorithm policy (`onDeprecated`, `allowedKeyEncryptionAlgorithms`, `allowedDataEncryptionAlgorithms`) now applies to signed responses, and runs before decryption. It checked the content samlify returned after parsing, which for a signed response no longer holds the encrypted assertion, so the policy was skipped. Every encryption method of every encrypted assertion is checked, whatever its namespace prefix, and a malformed response is refused with `SAML_INVALID_XML`.

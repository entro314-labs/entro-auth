---
"@entro-auth/passkey": minor
"entro-auth": minor
---

Add `passkey({ secondFactor: true })`: a passkey of the account, such as a security key, can take the two-factor plugin's second step after a password. `authClient.passkey.verifySecondFactor()` takes it, and `twoFactor.enable({ method: "passkey" })` turns two-factor on for an account whose only second step is a passkey.

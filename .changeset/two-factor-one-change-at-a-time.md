---
"entro-auth": minor
"@entro-auth/passkey": patch
---

Make changes to one account's two-factor one at a time. `twoFactor.enable`, `twoFactor.disable`, `generateBackupCodes`, and `verifyTotp` and `verifyOtp` when they finish a setup or turn two-factor on, claim the account first, as removing a passkey and finishing a passkey setup do. A second request that arrives meanwhile answers `SECOND_FACTOR_CHANGE_IN_PROGRESS` (409) and can be sent again. Two requests of the same person could otherwise start a setup over between another's proof and its turn-on, or finish one while two-factor was being turned off, and leave two-factor on over an app nobody proved. Signing in is not claimed. The error code moves from the passkey plugin to the two-factor plugin, with `withTwoFactorClaim`. A claim lasts 30 seconds; a change stops writing 10 seconds before its own runs out and never releases one that has. With `generateId: "serial"` and no secondary storage the claim keeps nobody out, and the guarded writes are what is left.

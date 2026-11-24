---
"@entro-auth/passkey": minor
"entro-auth": minor
---

Add `passkey({ secondFactor: true })`: a passkey of the account, such as a security key, can take the two-factor plugin's second step after a password. `authClient.passkey.verifySecondFactor()` takes it, and an account whose only second step is a passkey turns two-factor on in two calls: `twoFactor.enable({ method: "passkey" })` answers backup codes, and using the passkey while signed in is what turns it on. The sign-in answer carries `twoFactorBackupCodes`, so a client knows whether to offer a backup code. The last passkey of such an account cannot be deleted while nothing else can take the step. `passkey({ disableSignIn: true })` refuses sign in by passkey alone, for keys that are a second step and nothing else. With `secondFactor` on, a passkey sign in to an account that has two-factor on and a password must have verified its user (a PIN, a fingerprint or a face); a key that was only touched answers `USER_VERIFICATION_REQUIRED`. Two setups started at the same moment do not both stand: the call whose setup is not the stored one answers `SETUP_ALREADY_STARTED`.

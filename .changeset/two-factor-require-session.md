---
"entro-auth": minor
"@entro-auth/passkey": minor
---

Add `requireSession` to the endpoints that check a second step: `verifyTOTP`, `verifyTwoFactorOTP`, `sendTwoFactorOTP`, `verifyBackupCode`, `verifyPasskeySecondFactor` and the passkey options. With it, the code is checked for the signed-in account only. A pending sign-in in the same request is ignored, and a request without a session is refused. Use it wherever your server code asks the signed-in person to prove it is them.

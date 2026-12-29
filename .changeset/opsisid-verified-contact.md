---
"@entro-auth/opsisid": minor
---

BREAKING: `/opsisid/verify` no longer passes `subject.email_verified` or `subject.phone_verified` on as the request states them. They reach OpsisID as `true` only for the address and the number this server has verified for the signed-in person (`emailVerified` on the user, and `phoneNumberVerified` with the phone number plugin), and as `false` for any other.

The request is the person's own, and it reaches OpsisID under the app's credentials, where these two are taken as the app's word: anybody signed in could have a contact level approved for an address nobody checked. An app that verified an address elsewhere has to mark it verified on the user before it starts the verification.

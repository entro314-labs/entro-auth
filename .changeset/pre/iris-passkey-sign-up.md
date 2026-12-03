---
"@entro314labs/entro-auth-iris": minor
---

`signUpHandlers` takes `credential: "passkey"`, for an account that has a passkey and no password. The form's details send a sign-in code, the code signs in, which creates the account, and the new `onCreatePasskey` adds a passkey from the last step of the Iris UI `SignupForm` block (its `credential="passkey"`). It needs `emailOTPClient` and `passkeyClient`. An address that already has an account is signed into it, and where that account has two-factor on, the code step says to sign in.

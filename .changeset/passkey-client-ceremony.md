---
"@entro314labs/entro-auth-passkey": minor
---

`passkeyClient({ ceremony })` runs the passkey ceremonies in a sheet of the app's own, so the client works where there is no `navigator.credentials`: a React Native app hands in the calls of its passkey module and uses `addPasskey`, `signIn.passkey` and `verifySecondFactor` as on the web. `passkeyCeremonyEnded` is what such a ceremony throws to say its sheet was closed. Tested against the server with a software authenticator; not run on a device.

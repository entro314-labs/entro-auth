---
"@entro314labs/entro-auth": patch
---

A closed waitlist lets `auth.api.findOrCreateUser` make an account. The call has no HTTP route, so it is the application's own provisioning, as an administrator's `createUser` is, and it was refused for every new address. The account stays unverified. A sign-up made through `auth.api` is still held to the invitation. The endpoint carries `operationId: "findOrCreateUser"` for a hook of your own to tell it by.

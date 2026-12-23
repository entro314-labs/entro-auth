---
"entro-auth": minor
"@entro-auth/core": minor
"@entro-auth/passkey": minor
---

`context.data` in the `onSuccess` of a client method now has the type the method resolves to, instead of `any`. It is `unknown` in the `fetchOptions` of `createAuthClient`, whose hooks see every response, in options typed `ClientFetchOption` and in Google One Tap. This changes types only, and code that reads a field the type does not have stops compiling. For the two-factor step, replace `context.data.twoFactorRedirect` with `"twoFactorMethods" in context.data`.

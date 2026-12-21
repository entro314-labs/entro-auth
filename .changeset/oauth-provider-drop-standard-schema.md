---
"@entro-auth/oauth-provider": patch
---

The OAuth provider no longer installs `@standard-schema/spec`. Its type declarations name the validation issue type through `entro-auth`, a peer dependency, so nothing in the package uses it any more.

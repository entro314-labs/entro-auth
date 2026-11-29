---
"@entro314labs/entro-auth": minor
---

The `additionalEmails` plugin lets an account hold more verified addresses than the one it signs in with. An application that decided a claim by any address a person had proven could only check the one. An address is added by a code sent to it, belongs to one account at most, and is never read by sign-in, password reset or provider linking. `auth.api.listVerifiedEmails` returns an account's proven addresses for server code. When an account's sign-in address is verified, that address is taken off any other account that held it as an additional one.

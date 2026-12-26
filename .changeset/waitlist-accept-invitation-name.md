---
"entro-auth": minor
---

BREAKING: On the server, the waitlist plugin's `auth.api.acceptInvitation` is now `auth.api.acceptWaitlistInvitation`. The organization plugin has an `acceptInvitation` too, and with both installed only the one listed last was there: the other plugin's invitations could not be accepted, over HTTP either (404).

**What to do:** rename the call where your server code opens a waitlist invitation. `auth.api.acceptInvitation` is the organization plugin's alone. Nothing changes for clients: the path is still `/waitlist/accept-invitation`, and the method `authClient.waitlist.acceptInvitation`.

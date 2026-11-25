---
"@entro314labs/entro-auth": minor
---

Add the `waitlist` plugin: invitation-only sign-up with a list of the people who asked. `authClient.waitlist.join({ email })` adds an address to the list and answers the same for any address. `auth.api.inviteToWaitlist({ body: { email } })` invites one, on the list or not, through your `sendInvitation`. `authClient.waitlist.acceptInvitation({ token })` opens the invitation in the browser, which may then create an account for the invited address in any way your application offers. Every other request that would create an account is refused with `INVITATION_REQUIRED`; the rule is held where a user is created, so it covers every way in. `listWaitlist` and `removeFromWaitlist` are server-only, as inviting is. It adds a `waitlist` table: run the migration or regenerate your schema.

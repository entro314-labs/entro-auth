---
"entro-auth": patch
---

Values signed before a new secret was added to `secrets` keep working while the earlier secret stays configured: email verification and password reset links, the state of a provider sign-in, bearer tokens, two-factor sign-ins waiting for their second step and trusted devices, multi-session's device sessions, admin impersonation, OAuth popup sign-ins, waitlist invitations and the proof of a phone number sign-in. Account events name who acted, and the organization and email OTP plugins keep a session that is not to be remembered that way, with a session cookie from before the change too.

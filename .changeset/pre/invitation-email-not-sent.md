---
"@entro314labs/entro-auth": patch
"@entro314labs/entro-auth-i18n": patch
---

An invitation whose email cannot be sent fails and stores nothing. A `sendInvitationEmail` that threw was logged and the inviter was answered as if the email had left, with a pending invitation holding a seat that nobody could accept. `inviteMember` now answers 500 `INVITATION_EMAIL_NOT_SENT`, removes the invitation it made (a failed resend keeps the earlier one and its date) and does not run `afterCreateInvitation`. With a background task handler the request is answered before the send ends, as before.

---
"@entro314labs/entro-auth": minor
---

An invitation that ran out is listed as `"expired"`. `listInvitations` reported it as `"pending"` for ever, and `listUserInvitations` offered the invited person one they could no longer accept; that list now leaves it out. The status is worked out when the list is read and the stored status stays `"pending"`. `getFullOrganization` reports it the same way. `InvitationStatus` gains `"expired"`, so a `switch` over an invitation's status that had to be exhaustive needs the new case.

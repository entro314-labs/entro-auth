---
"entro-auth": minor
---

BREAKING: the Have I Been Pwned lookup now gives the service 10 seconds for its whole answer. It had no deadline, so a service that stopped answering held a sign-up, a password change or a reset open for as long as the platform let the request run. A lookup that takes longer than 10 seconds now fails as an unreachable service already did: the request is answered `500` with "Failed to check password. Please try again later.", and `isPasswordCompromised` throws. Nothing to change in your code; a lookup normally takes well under a second.

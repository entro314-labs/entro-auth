---
"@entro-auth/scim": minor
---

SCIM collection filters accept `or` between equality expressions, as well as `and`: `userName eq "a@example.com" or emails.value eq "b@example.com"`. Some directories look a person up that way and were answered `invalidFilter`. One filter uses `and` or `or`, not both, and parentheses are still refused.

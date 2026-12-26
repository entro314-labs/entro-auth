---
"entro-auth": minor
---

BREAKING: When a user has several credential accounts, the oldest one counts, everywhere: signing in by email, username or phone number, changing and resetting the password. Which one was read depended on the database and on the way of signing in. A user has several if two requests each made one at the same moment, which `/set-password` allowed.

A password change now gives the new password to all of them, as a password reset did.

**What to do:** nothing for most applications. To find users with several, look for rows in `account` with the `providerId` `credential` and the same `userId`. One who can no longer sign in resets the password.

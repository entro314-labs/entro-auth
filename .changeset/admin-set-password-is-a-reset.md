---
"entro-auth": minor
---

BREAKING: `/admin/set-user-password` (`auth.api.setUserPassword`) now ends the user's sessions, as a password reset does. It used to leave every session made with the old password signed in.

A password an administrator sets counts as a reset in every respect: the sessions are revoked before the password is saved and again after it, each plugin's `onPasswordReset` runs (the OAuth provider revokes the tokens it issued for the user), and `emailAndPassword.onPasswordReset` runs after them. An administrator who sets their own password is signed out too.

The call can now fail where it could not: before anything is saved when the sessions cannot be ended (a session store that is down), and after the password is saved when the second revocation or an `onPasswordReset` fails. In the second case the answer is an error and the password is changed all the same, so read the account before trying again. An administrator who sets their own password loses the session, and a session kept in a cookie cache lasts until that cache runs out.

To keep the sessions, set `emailAndPassword.revokeSessionsOnPasswordReset: false`, which applies to every kind of reset. An application whose `onPasswordReset` assumes the request came from the user whose password changed should check that: the request is the administrator's.

---
"entro-auth": patch
---

A sign-in made with the old password while a password reset, or a password change that revokes the other sessions, is being saved no longer keeps its session. The sessions were revoked just before the new password was written, so one that was created in between stayed. They are revoked again once the new password is saved. The session that a password change gives its caller stays.

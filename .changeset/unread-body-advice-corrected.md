---
"entro-auth": patch
"@entro-auth/scim": patch
---

The warning for a `hooks.before` that reads the body of a SCIM write no longer says to move the check to a plugin registered after `scim()`. That advice, also given in the 2.4.0 notes and the SCIM reference, was wrong: the body is read after every before hook has run, so a plugin's before hook sees no body either, wherever the plugin is listed. The warning, the notes and the reference (in English, Greek and Polish) now say what works: refuse or shape a write in the SCIM plugin's own callbacks (`identity.resolveUser`, `identity.reconcileUser`, `projection`), or read the body in an after hook.

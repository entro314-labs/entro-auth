---
"@entro314labs/entro-auth-dbsc": minor
---

New `@entro314labs/entro-auth-dbsc` plugin binds sessions to the device that signed in, using Device Bound Session Credentials, so a session cookie copied to another machine, for example by cookie-stealing malware, no longer authenticates there or signs the user out.

In Chrome on Windows (Chrome 145 and later) and macOS (Chrome 147 and later, turned on gradually by Google), the browser keeps a private key in the device's secure hardware, and Entro Auth then accepts the session only with a short-lived cookie that the browser renews by signing with that key. Other browsers, including Chrome on Linux and mobile, Firefox and Safari, keep ordinary sessions. A copied bound cookie still works until it expires, within 10 minutes by default. A session renewed in place, such as when two-factor is turned on or by `/renew-session`, keeps its binding.

Adding the plugin requires a migration for the new `session.dbscPublicKey` field.

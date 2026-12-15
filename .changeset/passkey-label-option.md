---
"@entro-auth/passkey": patch
---

`addPasskey({ label })` names a passkey in your app without changing the account name in the user's password manager. `addPasskey({ name })` still sets both; with both options, `name` sets the account name and `label` the stored label.

---
"@entro-auth/infra": minor
---

New package that connects an app keeping Entro Auth embedded to Entro Auth Infrastructure, the hosted add-on now in invite-only preview. With the `dash()` plugin, sign-ups, sign-ins, failed sign-ins, sign-outs, account changes, password resets, revoked sessions and organization membership are recorded as audit events after each response, never delaying or failing a request; `getAuditLogs` reads them back. The `sentinel()` plugin asks the service before an e-mail/password, e-mail code, magic link or social sign-up or sign-in and refuses the ones it blocks, letting requests through when the service cannot answer unless `failOpen` is false. `sendEmail`, `sendSMS` and the `infraEmail()` callbacks send the service's own templates for verification, sign-in codes, password resets, magic links and invitations. Keys are made in the dashboard under "Connected apps".

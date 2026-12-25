# @entro-auth/infra

## 2.3.0

No changes in this release.

## 2.2.0

### Minor Changes

- 35deee5: New package that connects an app keeping Entro Auth embedded to Entro Auth Infrastructure, the hosted add-on now in invite-only preview. With the `dash()` plugin, sign-ups, sign-ins, failed sign-ins, sign-outs, account changes, password resets, revoked sessions and organization membership are recorded as audit events after each response, never delaying or failing a request; `getAuditLogs` reads them back. `dash()` also serves a signed endpoint through which the dashboard lists users, bans them or lifts their bans, ends their sessions and deletes them; a command runs only with the service's Ed25519 signature for this app's own address and id, and `commands: false` turns it off. The `sentinel()` plugin asks the service before an e-mail/password, e-mail code or magic link sign-up or sign-in, and for a social, generic OAuth or ID-token sign-in once the provider has named the address, and refuses the ones it blocks (a refused provider callback lands on the app's error page with `error=SENTINEL_BLOCKED`), letting requests through when the service cannot answer unless `failOpen` is false. `sendEmail`, `sendSMS` and the `infraEmail()` callbacks send the service's own templates for verification, sign-in codes, password resets, magic links and invitations. Keys are made in the dashboard under "Connected apps".

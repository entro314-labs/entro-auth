# @entro-auth/infra

## 2.5.0

### Patch Changes

- cd68bc1: The `user.signed_out` event names the user and session that were signed out when a request carries both a bearer token and the cookie of another session. It named the cookie's.
- a74d00d: What these plugins signed before a new secret was added to `secrets` keeps working while the earlier secret stays configured: device-bound sessions, which were signed out, passkey challenges, authorization requests waiting at the login or consent page of the OAuth provider and its logout confirmation, and SAML sign-ins waiting for their user. `dash()` still names the person in the sign-out event of such a session.

## 2.4.0

### Breaking Changes

- dab9749: Password reset tokens are now stored as a hash. The token in the reset email no longer appears in the verification table or in secondary storage, so reading that data does not give anyone a working reset link. The emailed link, the `token` your `sendResetPassword` receives and the reset endpoints are unchanged.
  
  A link sent before the upgrade keeps working until it expires. Upgrade every server that shares the verification storage together: a server on an earlier version cannot redeem a token issued by this one. If your own code looks reset tokens up by `reset-password:<token>`, use `findResetPasswordVerification` from `@entro-auth/core/utils/reset-password-token`, as the infrastructure plugin now does.

### Minor Changes

- 6f5cda2: `sentinel()` checks Google One Tap, single sign-on (OpenID Connect and SAML, from `@entro-auth/sso`) and wallet sign-ins. They are checked like the other provider sign-ins: before the user is created or before the session is created, with the provider's address. A wallet has no address, so its check carries the one the request gave, or none. A blocked single sign-on redirects to the sign-in's `errorCallbackURL` or `callbackURL` with `error=SENTINEL_BLOCKED`; a blocked One Tap or wallet sign-in answers `403`.

### Patch Changes

- f881899: A dashboard command is taken once. `dash()` records the id of each command it accepted in the app's `verification` table until the command's timestamp runs out, and answers a second request with the same id `409 replayed` without running it, a read included. Before, a copy of a signed request could be sent again for five minutes. The record needs verification values in the database: with secondary storage and without `verification.storeInDatabase`, commands are answered `503`.

## 2.3.0

No changes in this release.

## 2.2.0

### Minor Changes

- 35deee5: New package that connects an app keeping Entro Auth embedded to Entro Auth Infrastructure, the hosted add-on now in invite-only preview. With the `dash()` plugin, sign-ups, sign-ins, failed sign-ins, sign-outs, account changes, password resets, revoked sessions and organization membership are recorded as audit events after each response, never delaying or failing a request; `getAuditLogs` reads them back. `dash()` also serves a signed endpoint through which the dashboard lists users, bans them or lifts their bans, ends their sessions and deletes them; a command runs only with the service's Ed25519 signature for this app's own address and id, and `commands: false` turns it off. The `sentinel()` plugin asks the service before an e-mail/password, e-mail code or magic link sign-up or sign-in, and for a social, generic OAuth or ID-token sign-in once the provider has named the address, and refuses the ones it blocks (a refused provider callback lands on the app's error page with `error=SENTINEL_BLOCKED`), letting requests through when the service cannot answer unless `failOpen` is false. `sendEmail`, `sendSMS` and the `infraEmail()` callbacks send the service's own templates for verification, sign-in codes, password resets, magic links and invitations. Keys are made in the dashboard under "Connected apps".

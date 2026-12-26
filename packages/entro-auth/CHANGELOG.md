# better-auth

## 2.5.0

### Breaking Changes

- d403e03: Without a database, an account cookie (`account.storeAccountCookie`) that names another user than the session is refused. `getAccessToken`, `refreshToken` and `accountInfo` answer `ACCOUNT_NOT_FOUND`, `listAccounts` and the provider's sign-out URL leave it out, and the cookie is cleared with a warning in the log that names the provider. It was accepted, because server instances without a database each give the same person an id of their own. A sign-in sets the session and the account together, so the two differ only when they come from different sign-ins, and the tokens could be another person's.
  
  **What to do:** have the person sign in with the provider again when `ACCOUNT_NOT_FOUND` comes back. To keep provider accounts apart from the browser's cookies, use a database.

- 6f8204d: When the session store fails and the server cannot tell whether a bearer token's session is live, the request answers 500. Two kinds of request are affected:
  
  - Signing out with a bearer token, when the session could not be looked up, checked by a plugin or deleted. It answered success while the token went on working.
  - Any request with a bearer token beside the cookie of another session, on every endpoint, when the token's session could not be looked up or checked by a plugin.
  
  No session is ended in the store and no cookie is set, so the request can be sent again as it was. Signing out with a session cookie still clears the browser's cookies and answers success.
  
  **What to do:** in a client that sends a bearer token, retry a request that answers 500. Treat a sign-out as done only when its answer is a success, and keep the token until then.

- 3ef4bbc: A request that brings its session as a bearer token no longer gets that session in a cookie. When the session is refreshed, changed (`updateUser`, switching the active organization) given a new token, or replaced by a password change that revokes the other sessions, the response carries it in the `set-auth-token` header only. Before, such a request was handed a cookie as well, and a session signed in without "remember me" got one that lasts 7 days at its first read.
  
  - Whatever starts or switches to another session sets both the cookie and the header, as before: a sign-in, impersonating a user, `multiSession.setActive`.
  - Stopping an impersonation with a bearer token gives the administrator's session back in the header only. It used to replace the session cookie as well.
  - A request that also carries the cookie of the same session has it refreshed, as before.
  - The cookies of another session are left as they are. Signing out ends the bearer token's session and no other; with the multi-session plugin it used to end every session of the browser.
  - A bearer token whose session has ended, or that never was one, does not count beside a session cookie. The request is answered as the cookie's, and signing out ends the cookie's session. It used to be answered as signed out.
  
  Impersonating a user is the one place where a bearer token's session is still written to a cookie on purpose. The signed `admin_session` cookie holds the administrator's session while the impersonation lasts, because it is the only way back to it for `stopImpersonating`.
  
  The account cookie (`account.storeAccountCookie`) is still kept up for such a request, since it holds the provider's tokens and not the session. Beside the cookie of another session it is left as it is, and gets new provider tokens only if it holds the account they were refreshed for.
  
  **What to do:** in a client that sends a bearer token, store the value of `set-auth-token` from every response that has it, not only from the sign-in. If a browser client sent a bearer token once and counted on the cookie from then on, let it sign in with cookies, or send the token with each request. If a server forwards a person's cookies and adds a bearer token of its own, stop forwarding the cookies where it means to act as itself: once its token no longer stands for a live session, the request acts as the person the cookies belong to, where it used to fail.

- 895f126: Reading a session with `disableRefresh: true` never sets a cookie. Without a database and with `session.cookieCache.refreshCache` on, which is the default there, such a read still refreshed the cookies when they were due, and any read could clear cookies that were no longer valid, as the device-bound sessions plugin did with a cached copy from before the session was bound, and with the cookie of an offer to bind one.
  
  **What to do:** nothing, unless a client passes `disableRefresh` on every read of a session that is kept in cookies only. Its cookies are then never renewed, and the person is signed out when they expire. Read the session without the flag somewhere that can set cookies, such as a route handler or the auth client in the browser.

- 6ab71ca: The `onPasswordReset` callbacks also run after a password reset that was saved when its second revocation of the sessions failed, for example because the store that keeps them is down. That goes for every plugin's, for your own `emailAndPassword.onPasswordReset` and, for a reset by email code, for marking the address as verified. They were skipped, although the password was changed. The request still answers 500, whatever the callbacks do.
  
  Sessions in secondary storage are removed there after the save by the first revocation too. If only that fails, the callbacks are skipped as before.
  
  **What to do:** if your callback assumes that every session of the user is gone, check that before you rely on it.

- b536bb8: Signing in with a password, by email, username or phone number, reads the account from the database again once the session exists. If the password was replaced in the meantime, the session is deleted and the sign-in refused like one with a wrong password. Such a sign-in could end in a session that outlasted a password reset.
  
  - If the second read comes from a replica that lags behind, a sign-in with the right password can be refused with 401. If the read fails, the sign-in answers 500.
  - The session of a refused sign-in is made and then deleted, so it goes through your `session.create` and `session.delete` hooks. If a `session.delete.before` hook keeps it, a warning is logged. Its token is given to nobody.
  - If your application upgrades a password's hash as somebody signs in, the password is verified a second time, against the new hash.
  
  **What to do:** read accounts from the primary database when people sign in, or keep the lag of your replicas shorter than a sign-in takes. Expect session hooks to run for a sign-in that is refused.

- eaa4946: A request that carries the two-factor cookie of a pending sign-in is the second step of that sign-in, whatever session comes with it, by cookie or as a bearer token. The session was used before. With another session of the same person, a right code renewed that session, whose token stopped working, and the sign-in was not completed. With somebody else's, the code was checked against their account: it was refused, counted toward their lockout, and a code to be sent went to them. The other session is now left as it is.
  
  Checking a code while signed in works as before when no sign-in is pending. If a browser gets a session in another way, a sign-in that waited for its second step is given up. A code sent with a challenge that has run out is refused with `INVALID_TWO_FACTOR_COOKIE`, also when a session comes with it, and the refusal clears the cookie.
  
  **What to do:** if your server code calls `auth.api.verifyTOTP`, `verifyTwoFactorOTP`, `verifyBackupCode` or `verifyPasskeySecondFactor` to have the signed-in person prove it is them, pass `requireSession: true`. Without it, the call can complete a sign-in to another account and return that account's user. In a client that checks a code while signed in, send the code again when `INVALID_TWO_FACTOR_COOKIE` comes back.

- 6c009d8: On the server, the waitlist plugin's `auth.api.acceptInvitation` is now `auth.api.acceptWaitlistInvitation`. The organization plugin has an `acceptInvitation` too, and with both installed only the one listed last was there: the other plugin's invitations could not be accepted, over HTTP either (404).
  
  **What to do:** rename the call where your server code opens a waitlist invitation. `auth.api.acceptInvitation` is the organization plugin's alone. Nothing changes for clients: the path is still `/waitlist/accept-invitation`, and the method `authClient.waitlist.acceptInvitation`.

- 6ead3b0: Generic OAuth refuses a sign-in when the provider's ID token and its UserInfo response name different subjects (`sub`). This was checked only for a provider whose discovery document has a `jwks_uri`. It now also covers a provider with `authorizationUrl`, `tokenUrl` and `userInfoUrl` set by hand, and a profile with a `sub` returned by your own `getUserInfo`. The person is sent back with `error=unable_to_get_user_info`, and the server log names the provider with the new code `USER_INFO_SUBJECT_MISMATCH`. The language packs translate the new code.
  
  **What to do:** nothing if the two values are the same, as OpenID Connect requires. If a sign-in is now refused, check that `userInfoUrl` belongs to the same provider and application as `tokenUrl`. If your `getUserInfo` puts another identifier in `sub`, return it under another name, such as `account_id`, and read it in `accountSubject`.

- 564f35c: A plugin's before hook now gets an object with no fields as `ctx.body` on a SCIM User or Group write, where it got `undefined`, and its first read from it logs a warning that names the plugin and the route. In 2.4.0 only `options.hooks.before` was given this stand-in, so a plugin that checked the body of a SCIM write checked nothing and nobody was told. The hooks of the plugin that owns the route are given the request as it is, and a hook's `matcher` still sees `undefined`.
  
  **What to do:** a plugin of yours whose before hook tests `ctx.body === undefined` or `!ctx.body` on SCIM routes now finds an empty object there. Do not look for the body in a before hook on those routes: use the SCIM plugin's callbacks or an after hook.

### Minor Changes

- 6984e0d: Add `requireSession` to the endpoints that check a second step: `verifyTOTP`, `verifyTwoFactorOTP`, `sendTwoFactorOTP`, `verifyBackupCode`, `verifyPasskeySecondFactor` and the passkey options. With it, the code is checked for the signed-in account only. A pending sign-in in the same request is ignored, and a request without a session is refused. Use it wherever your server code asks the signed-in person to prove it is them.

### Patch Changes

- bfb2d3d: The account cookie (`account.storeAccountCookie`), which holds a provider's tokens, no longer outlives its session: each time it is written, it ends with the session at the latest, also with one that a `session.create.before` hook made shorter.

- 0fb87a8: A request with a bearer token and the cookie of another session is now handled as the bearer token's throughout. When a plugin's before hook read the session first, it got the cookie's, and the endpoint went on with that one: `updateUser`, for example, changed the cookie's user. Hooks of plugins listed after `bearer()` now read the token's session, and the endpoint always does.
  
  A hook that runs earlier still reads the cookie's session: `hooks.before` in your options, and the hooks of plugins listed before `bearer()`. List `bearer()` first if other plugins read the session in a before hook.

- a2e8bfc: A bearer token that the session cookie could not hold, with a part too many or a signature without its padding, no longer hides the session cookie sent beside it. Such a request was refused, and a sign-out answered success without ending any session.

- c109be5: A verification value that is used up is handed back with its creation and update times as dates when verification values are kept in secondary storage alone and the storage client parses the JSON itself. They came back as text, so a comparison with a date, such as the one that ties a reset link to the password it was issued for, could not be made.

- 04f8874: Refreshing the cookie cache (`session.cookieCache.refreshCache`) of a session signed in with `rememberMe: false` no longer turns the cache into a cookie that outlives the browser session.

- ebf826a: The "Endpoint path conflicts detected!" error is logged only for routes your server answers. It was also logged for a server-only endpoint, which has no route, and for an endpoint that a later plugin replaces under the same key, which is how one plugin overrides another. The message now names only the plugins whose HTTP methods clash, not every plugin that uses the path.

- 04f8874: `getCookieCache` accepts a `secrets` option and reads `ENTRO_AUTH_SECRETS`. With only `ENTRO_AUTH_SECRETS` set it threw an error, and with `ENTRO_AUTH_SECRET` beside it, it rejected every cache. Like `entroAuth()`, it also falls back to `AUTH_SECRET`. It trusts a cache made with any secret it is given, so remove a secret that has leaked from the list.

- a74d00d: A request that carries an authorization request and only has its session refreshed on the way is no longer taken for a sign-in. Declining on the consent page always tells the client, where the page was shown again, and an endpoint such as `/link-social` gives its own answer.

- b7470a3: An OAuth sign-in that waits in the browser is no longer used up by something else the signed-in person does. After a sign-in with a provider was called off, or held to a second step, the next `updateUser`, `changePassword` or `organization.setActive` in that browser answered with the consent page's address instead of its own result. The waiting request now stays until somebody signs in. A request that carries `oauth_query` itself continues the authorization as before.

- 8b04705: A password reset, and a password change that revokes the other sessions, revoke them a second time once the new password is saved. A session made with the old password between the first revocation and the save stayed.
  
  Not covered, with sessions in secondary storage: a session that a simultaneous sign-in dropped from the user's list there. A password change does not find it the second time, and a reset misses it only if it was made in the very millisecond of the second revocation.
  
  A `session.delete.before` hook that keeps a session by returning `false` is asked about it twice in such a request, once for each revocation.

- e0cad51: `@types/react` is declared as an optional peer dependency. `entro-auth/react` uses React's types, and with a strict package layout (pnpm with `hoist: false` or its global virtual store, Yarn PnP) TypeScript could not find them, although your app had them installed. An app without React gets no warning when it installs the package.

- 04f8874: Adding a new secret to `secrets` (or `ENTRO_AUTH_SECRETS`) no longer signs everyone out. The session cookie, the marker of a session that is not to be remembered and the cookie cache are accepted when any configured secret signed them, and are signed again with the newest one the next time the session is read, for no longer than they had left. Where a database or secondary storage keeps the sessions, it has to confirm the session first. An app without a database keeps the provider's account too, and a bearer client gets its new token in `set-auth-token`. Signing out ends such a session as well. A secret you remove stops being accepted, and an app with a single `secret` works as before.
  
  **An earlier secret now vouches for cookies.** It used to decrypt only. This holds for as long as it is configured, in `secrets` or as `secret`, `ENTRO_AUTH_SECRET` or `AUTH_SECRET` beside it, so a secret that has leaked has to be removed, not kept for decryption. One shorter than 32 characters is named in a warning at startup.
  
  **After a leak, a stateless app has more to do.** Without a database or secondary storage, removing a secret does not revoke a cookie that was already signed again with the newer one. Also replace the newest secret, or wait out the session lifetime (`session.expiresIn`).
  
  Plugins and hooks can read their own signed cookies the same way, with `getSignedCookie(ctx, name)` from `entro-auth/cookies`.

- efdfdd1: Values signed before a new secret was added to `secrets` keep working while the earlier secret stays configured: email verification and password reset links, the state of a provider sign-in, bearer tokens, two-factor sign-ins waiting for their second step and trusted devices, multi-session's device sessions, admin impersonation, OAuth popup sign-ins, waitlist invitations and the proof of a phone number sign-in. Account events name who acted, and the organization and email OTP plugins keep a session that is not to be remembered that way, with a session cookie from before the change too.

- 33e1bd5: A new password ends the sign-ins that wait for their second step. Somebody who knew the old password and had got that far could still complete the sign-in, for as long as the challenge lasted, after a password reset, a password change or an administrator setting a new password. They are refused as well while two-factor is off.
  
  A challenge that has ended is cleared from the browser with the refusal. It is also cleared by a sign-in that your server makes without the request's headers, so the next person in the same browser is not asked for the earlier one's code.

- 24ea789: Turning two-factor off forgets the browser as a trusted device only for the person who turned it off. If somebody else had trusted the same browser, that person lost it too and had to enter a second step at the next sign-in.

- 126d743: When the server fails after a right second step and before the session is made and the password looked at a last time, such as a database write that did not go through, the sign-in can be tried again with another code or the passkey. It had to be started over with the password.
  
  A failure after that, such as a trusted device that could not be stored, cannot be tried again, and leaves the session. A sign-in also has to be started over when a `session.create.before` hook returns `false`, or when it or a `session.create.after` hook answers with a 4xx error.

- 564f35c: The warning for a `hooks.before` that reads the body of a SCIM write no longer says to move the check to a plugin registered after `scim()`. That advice, also given in the 2.4.0 notes and the SCIM reference, was wrong: the body is read after every before hook has run, so a plugin's before hook sees no body either, wherever the plugin is listed. The warning, the notes and the reference (in English, Greek and Polish) now say what works: refuse or shape a write in the SCIM plugin's own callbacks (`identity.resolveUser`, `identity.reconcileUser`, `projection`), or read the body in an after hook.

- 9362e6d: A crafted `Origin` header, host or path can no longer make a wildcard check slow. Patterns in `trustedOrigins`, `baseURL.allowedHosts`, rate-limit `customRules` and CAPTCHA `endpoints` were turned into regular expressions that backtrack, and two short crafted inputs ran for more than 30 seconds each, so one request could keep the server busy. They now match in time proportional to the length of the input. What a pattern matches has not changed.

- Updated dependencies [d403e03]

- Updated dependencies [3ef4bbc]

- Updated dependencies [0fb87a8]

- Updated dependencies [a2e8bfc]

- Updated dependencies [642de57]

- Updated dependencies [04f8874]
  - @entro-auth/core@2.5.0
  - @entro-auth/call@2.5.0
  - @entro-auth/drizzle-adapter@2.5.0
  - @entro-auth/kysely-adapter@2.5.0
  - @entro-auth/memory-adapter@2.5.0
  - @entro-auth/fetch@2.5.0

## 2.4.0

### Breaking Changes

- 07bd70c: With `enableSessionForAPIKeys` on, a request authenticated by an API key no longer gets session cookies. Routes that write the request's session back, such as `/update-user` and e-mail verification, answered such a request with a session cookie whose token is the API key itself, and with a cookie cache that kept working after the key was revoked. The session an API key stands for is now marked as one without a row in the session store, and no cookie is written for it.

- eae2809: In production, a link that carries a credential is no longer sent on a base URL that was only inferred from the request. Without `baseURL`, `ENTRO_AUTH_URL` or `baseURL.allowedHosts`, the base URL is whatever host the request names, and whoever sends the request chooses it: a password reset requested with a forged `Host` header was emailed with a link to that host, which then received the token.
  
  **What to do:** set `baseURL` (or `ENTRO_AUTH_URL`), or `baseURL.allowedHosts` for an app served on several hosts. Until then, with `NODE_ENV=production`, these answer with a server error and the message "Configure baseURL or allowedHosts to send credential links in production": password reset requests, email verification (on sign-up, on sign-in, when asked for, and when changing an email), account deletion confirmation and magic links. A sign-up that would send a verification email is refused before the user is created. Loopback hosts such as `localhost` keep working, and so does everything outside production.

- 61d669e: `POST /organization/leave` now runs the `beforeRemoveMember` and `afterRemoveMember` hooks. Leaving deletes the membership but skipped both, so a rule in `beforeRemoveMember` that refuses a removal could be got around by leaving, and work done in `afterRemoveMember`, such as freeing a seat, did not happen for someone who left.
  
  A `beforeRemoveMember` that throws now refuses the leave and keeps the membership.

- 5756e2b: A provider sign-in whose account identifier is a number outside JavaScript's safe integer range is now refused with `OAUTH_ACCOUNT_SUBJECT_INVALID`, and the log says what to do. Such a number has already lost digits when the provider's JSON was parsed, so two accounts at the provider could arrive with one identifier, and the second person to sign in would be let into the first one's account.
  
  A provider with identifiers that large has to hand them over as strings: set `accountSubject` to return the string form. An identifier that is neither a string nor a number is refused as well.

- 5756e2b: Refreshed provider tokens are now refused when the ID token that comes with them names someone other than the stored one does: another `sub` or `iss`, or another Entra ID `oid` or `tid`. `getAccessToken` then answers `FAILED_TO_GET_ACCESS_TOKEN` and `refreshToken` answers `FAILED_TO_REFRESH_ACCESS_TOKEN`, and the stored tokens are left as they were. A provider that answered a refresh with another person's tokens had them stored on the account and returned to its owner.

- 663e73e: `addMember` in the organization plugin holds the member limit and its hook more tightly. The limit is counted again after the member is written, so two requests for the last place can no longer both get it; the one that takes the organization over the limit is removed and refused. What `beforeAddMember` returns can no longer change which organization or user the member belongs to, a role it returns is normalized, the hook is not handed `teamId`, and required additional fields may come from the hook where the request leaves them out; a member that still lacks one is refused with `VALIDATION_ERROR`.
  
  A role list is stored without repeats: `"admin, member, admin"` is stored as `"admin,member"`. A required additional field that has a `defaultValue` may be left out of a request.

- d59089c: An organization permission check now has limits, and refuses a request over them before it reads the organization's dynamic roles: 64 distinct roles for a member, 64 resources and 256 distinct actions in one check. A check over a limit answers `400` with `TOO_MANY_MEMBER_ROLES` or `PERMISSION_CHECK_LIMIT_EXCEEDED`, and `checkRolePermission` returns `false`. A signed-in member could send a check with a list of any length, which the server walked for every role.
  
  A resource or role named like a property of `Object.prototype`, such as `constructor`, is an unknown resource and no longer an error, and `/organization/has-permission` accepts the older `permission` key beside `permissions`. The three new codes are in every language pack.

- dab9749: Password reset tokens are now stored as a hash. The token in the reset email no longer appears in the verification table or in secondary storage, so reading that data does not give anyone a working reset link. The emailed link, the `token` your `sendResetPassword` receives and the reset endpoints are unchanged.
  
  A link sent before the upgrade keeps working until it expires. Upgrade every server that shares the verification storage together: a server on an earlier version cannot redeem a token issued by this one. If your own code looks reset tokens up by `reset-password:<token>`, use `findResetPasswordVerification` from `@entro-auth/core/utils/reset-password-token`, as the infrastructure plugin now does.

- 5756e2b: A secret version in `secrets` or `ENTRO_AUTH_SECRETS` has to be written as a plain non-negative integer. `1x:secret` was read as version 1, and a version past JavaScript's safe integer range was accepted; both are refused at startup now, and a stored value whose envelope carries such a version is not taken for ciphertext.

### Minor Changes

- ef7933e: The new `session.absoluteExpiresIn` ends a session a fixed number of seconds after it was made, however active it is. `expiresIn` and `updateAge` still decide when an idle session ends, but a refresh no longer extends a session, or its cookie, past the absolute limit. The option is off by default.
  
  A session that exists when you turn it on is no longer refreshed and ends at its stored expiry.

### Patch Changes

- 7dfd19c: An account is now found by its provider and account id only when both match exactly. The lookup trusted the database's comparison, and MySQL and SQL Server compare text without regard to case by default: an account id that differed from someone else's only in case, accents or trailing spaces resolved to their account, so a sign-in through a provider that issues such ids could land in the wrong user. Rows the database returns are now compared again, character for character. Two stored accounts whose ids differ only in case no longer make each other's sign-in fail with "Multiple accounts match".

- 0873280: Someone with more linked accounts than `advanced.database.defaultFindManyLimit` (100 by default) now has all of them read. `listUserAccounts`, unlinking, and every check that looks through a person's accounts stopped at the first page.

- ab1faae: The admin plugin now treats `adminRoles` written in another letter case, or as a comma-separated string with spaces, as the roles they name. Start-up accepted `adminRoles: ["Admin"]` for a role called `admin`, but the rule that an admin cannot be impersonated compared the names exactly, so it never applied and one admin could impersonate another. A string such as `"admin, superAdmin"` was refused at start-up because of the space. Each entry is now resolved once to the configured role name.

- 4617748: An IPv4 range pattern in `baseURL.allowedHosts`, such as `192.168.*.*`, now accepts IPv4 addresses only. It also accepted host names that start the same way, such as `192.168.other.test`, so a request naming such a host could set the base URL. `trustedOrigins` already applied this rule, and now applies it to a range pattern with a path too.

- 8fb63c2: The OpenAPI document for `/delete-anonymous-user` now lists the required `message` inside the schema of its 400 response. It sat beside the schema, where the specification does not allow it, and strict OpenAPI tools refused the document.

- f17d5cb: Signing in with a backup code no longer spends the code when the sign-in challenge has run out or been revoked. The code was removed and the failed-attempt count cleared before the challenge was checked, so a sign-in that ended in `INVALID_TWO_FACTOR_COOKIE`, for instance after a password reset ended the challenge, still cost the person a backup code.
  
  Two different backup codes used for the same account at the same moment now both succeed, where one was refused with `409`. When storing the remaining codes fails on the server, nothing is spent and the same sign-in can be tried again.

- 0a88b96: The startup warning for a missing base URL now says, in production, that emails carrying a link are refused until one is set. Password reset, email verification, account deletion and magic link emails answer a server error without `baseURL`, `ENTRO_AUTH_URL` or `baseURL.allowedHosts`, and until now the log said so only when the first such request arrived.

- 04303cc: A `hooks.before` that reads the body of a SCIM User or Group write is now told so in the log. The body of those requests is read after the bearer token is checked, which is after the hook runs, so a hook that checked the body checked nothing and let the request through without a word. On those routes `ctx.body` is now an object with no fields in place of `undefined`, and the first read from it logs a warning that names the route and says where to move the check. A hook that never reads the body logs nothing, and the request itself is handled as before.
  
  A route says that it reads its own body after the hooks with `metadata.bodyReadAfterHooks: true`; the SCIM plugin sets it on its eight write routes.

- c0bf6bd: With secondary storage, updating a user in the last second of one of their sessions no longer stores that session without an expiry. The remaining time rounded down to zero, which storage reads as "keep for good"; the entry is now removed.

- bde65d6: A provider sign-in whose profile lookup throws now sends the person back to the application with `error=unable_to_get_user_info`. A `getUserInfo` that rejected, such as a custom one whose request timed out, went through the callback as a 500, so the person was left on an error page of the auth server. A lookup that returned nothing was already handled this way.

- a67daac: The client keeps notifying its other listeners after a successful call when one listener names a store that is not there. One missing store stopped every listener after it, so a session could stay stale after sign-in or sign-out when plugins were only partly set up.

- 3377feb: A cookie cache value that is not base64url, or whose signature is not, is now ignored and the session is read from the database. Reading it threw, so a browser holding a mangled `session_data` cookie got a server error from every session request until the cookie was cleared.

- 4cda0b5: An application compiled with `exactOptionalPropertyTypes` can now list `agentAuth()`, `accountEvents()`, `auditLog()`, `samlIdp()` and `scimProvisioning()` in its plugins. Each declared a member that is present or absent as "this or `undefined`" (a hook's `matcher` parameter, hooks returned from `init`, the endpoints and tables of features that are off), which that compiler option refuses. `@entro-auth/core` exports the `DefinedProperties` type used for it.

- 651408d: The JWT plugin keeps signing with its newest key, and `/jwks` keeps publishing it, however many keys the table holds. Keys were read with a plain `findMany`, which returns 100 rows in no particular order: a deployment that rotates its key could, past 100 keys, stop finding the live one, and then signed with an older key or made a new one on each request. Keys are now read newest first, the newest 1000 of them.

- aa98816: The last login method plugin now records sign-ins by username and by phone number, as `"username"` and `"phone-number"`. Both left the previous method in place.

- c1a0a58: A password reset request with a `redirectTo` that cannot be encoded, such as one holding half of a surrogate pair, is now refused the same way whether or not the email has an account. The address was encoded only after an account had been found, so the request failed with a server error for an email with an account and succeeded for one without, which told a caller which emails are registered. Such an address is refused before the account is looked up, and the origin check no longer trusts a callback address that is not well-formed text on any route.

- 446a077: On MySQL, `migrate` and `generate` now create a field with a list of allowed values as a bounded `varchar` when it is unique or indexed, as they do for a string field. It was always `text`, which MySQL cannot put a key on, so the migration failed with "BLOB/TEXT column used in key specification without a key length". A field with neither stays `text`.

- 901fd1d: `toNodeHandler` now answers `413 Payload Too Large` without stalling a client that is still uploading. It reads and throws away what is left of the body for up to a second, so the connection can be used again, and closes the connection when the body is locked, the upload stalls or the read fails.

- efd6902: When someone is removed from an organization, leaves it, or the organization is deleted, `activeOrganizationId` (and `activeTeamId` with teams) is now cleared on every stored session that named it. It was cleared only on the session that made the change, and only when that person removed themselves, so a member an administrator removed kept the organization as active on all their devices. An application that scopes data by `session.activeOrganizationId` went on treating them as inside.
  
  The caller's cookie cache is rewritten at once, without extending the session cookie. A cached session on another device follows when `cookieCache.maxAge` runs out, so an application that must act on a removal at once reads the session with `disableCookieCache`, or checks membership.

- 1d46ed6: The organization plugin's limits and checks now hold in large organizations. Several read their rows with a plain `findMany`, which stops at `advanced.database.defaultFindManyLimit` (100 by default), and then counted or searched that partial list:
  
  - `invitationLimit`, `teams.maximumTeams` and `organizationLimit` above 100 were never reached.
  - An owner could not leave, or change their own role, when another owner's membership lay past the first 100 members: the answer was "you cannot leave the organization as the only owner".
  - Removing a member took them out of the first 100 teams only, and they stayed a member of the rest.
  - Custom roles past the first 100 of an organization granted nothing.
  - Lists of teams, team members, a user's teams and invitations stopped at 100 rows.
  
  These now read every row, a page at a time.

- 6ae9524: A permission check refused because the member holds more than 64 distinct roles is now logged with the organization's ID. The caller reads `TOO_MANY_MEMBER_ROLES` and the member cannot fix it, so the log tells whoever runs the server where to remove roles.

- 4617748: A wildcard pattern in `trustedOrigins` that ends in a path, such as `https://example.com/**`, now trusts only `https://example.com`. The pattern was matched against the whole origin, so it also trusted look-alike hosts such as `https://example.com.other.test` and other ports. For `http://` and `https://` the scheme and the host are now matched separately and the pattern's path is ignored, as the URL's path already was; `https://*.example.com/*` therefore matches `https://api.example.com`. If you list such a pattern, nothing needs changing.

- 44a8921: Concurrent `getAccessToken` and `refreshToken` calls for an account whose access token has run out no longer fail with `FAILED_TO_GET_ACCESS_TOKEN` or `FAILED_TO_REFRESH_ACCESS_TOKEN` on a provider that rotates refresh tokens. Each call used the stored refresh token on its own: the provider accepted the first and refused the rest, and some providers revoke every token of the grant when a refresh token is used twice.
  
  One call now refreshes with the provider and the others take its result, across server instances that share a database too. This needs verification values in the database. A setup that keeps them in secondary storage only behaves as before, and the in-memory adapter coordinates calls within one process.

- 21abae0: The warning that rate limiting could not find a client IP is no longer spent on a path a custom rule exempts. It is logged once, so a request to an exempt path used it up and the first limited path went without it.

- de7c772: A relative callback address whose dot segments leave a path starting with two slashes, such as `/..//other.example/`, is now refused. It was accepted as a path on your own site, and the redirect that followed went to `//other.example/`, which a browser opens on another site. This closes an open redirect on e-mail verification and on every other route that takes a relative `callbackURL`; `appendQueryParams` throws for such an address, and SAML error redirects keep it on your origin.

- 71bd169: Listing a user's sessions, "sign out everywhere else", revoking a session by its id and the `delete` database hooks of a bulk delete now cover every row. Each read the rows with a plain `findMany`, which stops at `advanced.database.defaultFindManyLimit` (100 by default): an account with more sessions than that kept the rest signed in after `revokeOtherSessions`, `/revoke-session` answered `status: true` for a session past the limit without revoking it, and rows past the limit were deleted without their hooks running. A bulk delete on a model without `delete` hooks no longer reads the rows first.

- c271ed9: A sign-in whose state cannot be written now answers with the error meant for it: `Unable to create verification` for social and OAuth sign-in, `SSO_STATE_NOT_CREATED` for SAML. The failure escaped the handler that reports it, so the database's own error went out instead.

- a86f3b0: A two-factor one-time code stored through your own `storeOTP.encrypt` now verifies when the stored value contains a colon, as many ciphertext formats do (`iv:ciphertext`). The stored value was cut at its first colon to separate the attempt counter, so `decrypt` received half of it and every code was refused. It is now cut at the last one.

- facce0e: `/two-factor/get-totp-uri` now names the `issuer` set on the two-factor plugin, as enrollment does. It named the app instead, so the address read again did not match the one first shown and an authenticator app could list the account twice.

- Updated dependencies [4bf4d98]

- Updated dependencies [4bf4d98]

- Updated dependencies [4bf4d98]

- Updated dependencies [4bf4d98]

- Updated dependencies [4bf4d98]

- Updated dependencies [4bf4d98]

- Updated dependencies [4bf4d98]

- Updated dependencies [4bf4d98]

- Updated dependencies [4bf4d98]

- Updated dependencies [4bf4d98]

- Updated dependencies [4bf4d98]
  - @entro-auth/core@2.4.0
  - @entro-auth/kysely-adapter@2.4.0
  - @entro-auth/drizzle-adapter@2.4.0
  - @entro-auth/memory-adapter@2.4.0
  - @entro-auth/call@2.4.0
  - @entro-auth/fetch@2.4.0

## 2.3.0

### Minor Changes

- bc919fd: `accountEvents` can now report sign-ups, account changes, verified addresses, password changes, bans, two-factor changes, new sessions and organization membership, besides ended sessions and deleted accounts. Choose them with the new `events` option; the default is still `session.ended` and `user.deleted`, so an upgrade sends nothing new, and hooks are only registered for the events chosen. Each event is observed where the library writes, so changes made through `auth.api`, the admin plugin or other plugins are reported like those made over HTTP. Each event is derived from what the write itself set, so it is about the account that write changed, also when one transaction writes an account several times, as an SSO sign-in does, and when server code writes outside any request. `user.updated` names the fields that changed; apart from the account's current email and name, which events made from the account row carry, their values are not sent. No event carries a password, token or two-factor secret, free text is cleaned of control characters and capped. `AccountEvent` takes the subscribed event names as a type argument and defaults to the two original events.
- 6e4abb0: The new `auditLog` plugin (`entro-auth/plugins/audit-log`) records what happens to accounts in the app's own `auditLog` table: the same events as `accountEvents`, each with the acting user, the impersonating administrator or agent where there is one, and the address and user agent as the app resolves them, never a secret. Each event is one insert after the change it records is committed; a request waits for it at most one second, then lets it finish in the background, and an insert the database refuses is logged with the event type and cause and never fails the request. `listAuditLog` (and `authClient.auditLog.list` with `auditLogClient()`) lets users read their own entries, organization owners and administrators their organization's, and administrators and server code every entry, with filters and a cursor that stays stable when many entries share a millisecond. Users do not see who else acted on their account, or from where, and organizations do not see members' addresses, unless the `privacy` options allow it; an act done while impersonating is shown as someone else's. With `retentionDays`, `auth.api.pruneAuditLog` deletes older entries. The log is not tamper-evident; restrict the database rights on the table if that matters. Run `npx @entro-auth/cli@latest migrate` to add the table.
- 1fe3eb7: A database `after` hook can now run for every write that committed, whatever another hook does: set `independentAfter: true` (or `{ onError }`) next to it on `create`, `update` or `delete`. Such a hook still runs when an earlier `after` hook threw, for the same write and, in a transaction, for every later write, while the caller still gets that error; its own failure goes to `onError` or the log and never fails the request. Hooks without the option behave as before.
- 7388c3a: An update's `after` database hook is now told what the update asked for: a third argument, `{ data, where }`, holds the data handed to the adapter after every `before` hook's changes (a field the schema does not have is in it but is not stored) and the conditions the write used. Existing two-argument hooks run as before. It is the change, not the previous row, and it holds values as written (a password hash included), so do not log it as it is. After an update of several rows (`updateMany`), `where` names them.
- 739a77b: A decided identity verification is now an account event, `identity.verification_decided`. The OpsisID plugin reports it when it stores a decision, from the person's return or from a reviewer's later webhook, once for each decision however often the webhook is delivered. `accountEvents` sends it to a receiver that subscribes to it, `auditLog` records it, and the `AuditLog` block's filter offers it. It carries the user's ID, the provider, its ID of the verification, the purpose, the outcome and the level, and nothing from the person's documents. Plugins report it with `reportAccountEvent` from `entro-auth/plugins`.
- 8a8e508: The outbox plugin can now show its events and try failed ones again. `auth.api.listOutboxEvents` lists them by status and topic, a page at a time, and `auth.api.retryOutboxEvents` makes failed events pending again, by id, by topic or all of them, with their attempts counted from the start. Both are for server code only. Before, an event that ran out of attempts could be read and reset only in the database.
- 2cfc9f1: `context.data` in the `onSuccess` of a client method now has the type the method resolves to, instead of `any`. It is `unknown` in the `fetchOptions` of `createAuthClient`, whose hooks see every response, in options typed `ClientFetchOption` and in Google One Tap. This changes types only, and code that reads a field the type does not have stops compiling. For the two-factor step, replace `context.data.twoFactorRedirect` with `"twoFactorMethods" in context.data`.
- 2cfc9f1: Requests no schema describes are typed `unknown` in the places that still had `any`. This changes types only: check a value with a schema or with `isRecord` from `@entro-auth/core/utils/is-record` before you read a field.
  
  - `GenericEndpointContext` and `HookEndpointContext` (a hook's `matcher`, an `originCheck`, a database hook): `ctx.body` is `unknown` and `ctx.query` is `Record<string, unknown> | undefined`.
  - `@entro-auth/fetch`: `request.body` in every hook and the extra fields of `ErrorContext.error` are `unknown`, `request.query` and `request.params` are `object`, and `jsonParser` returns `unknown`.
  - `@entro-auth/call`: an endpoint's own `metadata` keys, the result of a `StrictEndpoint` without a type argument, and what the router's `onRequest` and `onResponse` return are `unknown`.
  - `@entro-auth/oauth-provider`: `OAuthAuthorizationQuery` is a type alias instead of an interface, so it can no longer be extended by declaration merging.

### Patch Changes

- d5ebc83: On Microsoft SQL Server, tables created by `migrate` now allow several rows without a value in an optional unique column. SQL Server's unique constraint counts NULLs as equal, so the inline `UNIQUE` that `migrate` used to put on such a column allowed only one row without a value, and the next insert without one failed. A new table now gets a unique index on that column that skips rows without a value (`<table>_<column>_uidx ... WHERE <column> IS NOT NULL`), the same index `migrate` already created for columns added to existing tables. Required unique columns, and other databases, are unchanged.
  
  `migrate` does not change tables created by an earlier version: their inline constraint stays. To allow several rows without a value in such a column, look up the system-generated name of the constraint on that column, then replace the constraint with a filtered unique index:
  
  ```sql
  SELECT key_constraints.name
  FROM sys.key_constraints AS key_constraints
  INNER JOIN sys.index_columns AS index_columns
  	ON index_columns.object_id = key_constraints.parent_object_id
  	AND index_columns.index_id = key_constraints.unique_index_id
  INNER JOIN sys.columns AS columns
  	ON columns.object_id = index_columns.object_id
  	AND columns.column_id = index_columns.column_id
  WHERE key_constraints.type = 'UQ'
  	AND key_constraints.parent_object_id = OBJECT_ID('<table>')
  	AND columns.name = '<column>';
  
  ALTER TABLE <table> DROP CONSTRAINT <constraint_name>;
  CREATE UNIQUE INDEX <table>_<column>_uidx ON <table> (<column>) WHERE <column> IS NOT NULL;
  ```
  
  SQL Server requires `QUOTED_IDENTIFIER` on to create a filtered index and to insert, update or delete rows in a table that has one. Most drivers turn it on; the ODBC `sqlcmd` leaves it off unless you pass `-I`.
- 7205eed: Generic OAuth discovery and userinfo requests now give up at the provider's `timeout` (10 seconds by default). A provider whose discovery endpoint never answered used to hang startup, and a userinfo endpoint that never answered hung the sign-in callback; now discovery that reaches the deadline skips the provider, which is retried on the next request that names it, and a stalled userinfo request fails the sign-in with `unable_to_get_user_info`. The profile requests of the built-in provider helpers (Gumroad, HubSpot, LINE, Microsoft Entra ID, Patreon, Slack, Yandex) end after 10 seconds too. An existing `timeout` now covers discovery and userinfo as well as the code exchange, refresh and pushed authorization request: a short value set for the token endpoint also bounds discovery, `0` now leaves discovery retries during a request without a deadline (they used to stop at 10 seconds), and with `discoveryHeaders` set each followed redirect gets its own deadline.
- 81e3421: Generic OAuth providers configured with `discoveryUrl` now verify ID tokens only with asymmetric algorithms on Entro Auth's allow-list (`RS256`, `RS384`, `RS512`, `PS256`, `PS384`, `PS512`, `ES256`, `ES384`, `ES512`, `EdDSA`, `Ed25519` and ML-DSA). The discovery document's `id_token_signing_alg_values_supported` used to be passed to verification as it was; now only the listed algorithms it names are used, and the whole list applies when it names none of them or omits the field. `none` and `HS*` were already refused and still are. Compatibility: only a token signed with an algorithm outside the list is refused, and no algorithm a current provider is known to sign ID tokens with is outside it.
- e24ebaf: On SQL Server, `migrate` now creates the OAuth provider, CIBA, agent auth and SCIM tables instead of failing with "may cause cycles or multiple cascade paths". SQL Server refuses a foreign key that would let one delete reach a table along two paths, so the migration keeps the declared delete rule on the first path to each table and gives the other keys `ON DELETE NO ACTION`, judged against the keys the database already holds. Existing foreign keys are not changed.
- d8c8a3a: On SQL Server, `migrate` now gives a column that references a field other than `id` the same type and length as the column it references. Before, it created such a column as `varchar(36)`, and SQL Server refused the foreign key whenever the referenced column was longer, such as a unique `varchar(255)` string. When the referenced table already exists, the new column copies the column the database holds.
- a92fbe3: On SQL Server, `migrate` and `generate` now create string columns as `nvarchar`, so names, emails and other text keep characters outside the database's code page; before, `varchar` columns under the default collation stored Greek, Cyrillic, CJK and emoji as `?`. Strings that are unique, sortable or indexed become `nvarchar(255)` (an indexed column such as `verification.identifier` was `varchar(8000)` and is now bounded to 255 characters, as on MySQL), other text, JSON, arrays and enum fields become `nvarchar(max)`, and ids stay `varchar(36)`. Existing columns are left as they are and the schema check accepts them; text already stored as `?` cannot be recovered. To store Unicode in an existing database, convert its columns as the [SQL Server adapter page](https://entroauth.com/docs/adapters/mssql#databases-created-by-earlier-versions) describes.
- b0ef075: The organization plugin's declared schema type matches the schema it uses. It listed an `updatedAt` the organization table does not have, left out `metadata`, and had an invitation's `role` as required and its `expiresAt` as optional, where it is the other way round. The tables themselves are unchanged.
- a469ad2: `originCheck` refuses a URL that is not a string with `403 INVALID_CALLBACK_URL` instead of failing with a server error. The function you pass it may now return any value, so it can read an unchecked body.
- 883945c: A sign-in through a provider with `overrideUserInfo` on no longer writes `emailVerified` when it has not changed, so hooks and account events no longer see the address verified again at every sign-in; and an administrator's unban of a user who is not banned now leaves the user untouched.
- Updated dependencies [3ebc64f]
- Updated dependencies [1fe3eb7]
- Updated dependencies [7388c3a]
- Updated dependencies [a4bf143]
- Updated dependencies [36e1659]
- Updated dependencies [fc68beb]
- Updated dependencies [cdcb71d]
- Updated dependencies [476bc14]
- Updated dependencies [2a65e81]
- Updated dependencies [a92fbe3]
- Updated dependencies [2cc4e92]
- Updated dependencies [2cfc9f1]
- Updated dependencies [2cfc9f1]
  - @entro-auth/core@2.3.0
  - @entro-auth/drizzle-adapter@2.3.0
  - @entro-auth/kysely-adapter@2.3.0
  - @entro-auth/call@2.3.0
  - @entro-auth/fetch@2.3.0
  - @entro-auth/memory-adapter@2.3.0

## 2.2.0

### Patch Changes

- 5f94ece: Under TypeScript 7.1, an app that exports an auth client created in another workspace package stops with TS2883 (`The inferred type of 'authClient' cannot be named without a reference to 'ReactAuthClient'`) unless the app lists `entro-auth` among its own dependencies. TypeScript 7.1 now refuses what earlier versions wrote out as an import the app could not resolve. The TypeScript page of the docs describes the setup, and nothing changes for apps that already depend on `entro-auth` directly.
- 00a7326: Links in error messages, the error page, type documentation and the package READMEs go to `https://entroauth.com`, the site's new address. Links to `https://auth.entro314.com` from earlier versions redirect to the same page.
- Updated dependencies [00a7326]
  - @entro-auth/core@2.2.0
  - @entro-auth/drizzle-adapter@2.2.0
  - @entro-auth/kysely-adapter@2.2.0
  - @entro-auth/memory-adapter@2.2.0
  - @entro-auth/call@2.2.0
  - @entro-auth/fetch@2.2.0

## 2.1.0

### Patch Changes

- @entro-auth/call@2.1.0
  - @entro-auth/core@2.1.0
  - @entro-auth/drizzle-adapter@2.1.0
  - @entro-auth/fetch@2.1.0
  - @entro-auth/kysely-adapter@2.1.0
  - @entro-auth/memory-adapter@2.1.0

## 2.0.0

### Major Changes

- 2f6503b: Request bodies, queries and response data that no schema describes are now typed `unknown` instead of `any`, so TypeScript makes you check them before you read a field.
  
  What changed:
  
  * `ctx.body` of an endpoint or middleware without a `body` schema is `unknown`, and `ctx.query` without a `query` schema is `Record<string, unknown> | undefined`. This covers the `ctx` of every `createAuthMiddleware` handler, so `hooks.before` and `hooks.after` in your config and in plugins. `ctx.returned` is `unknown`, and `MiddlewareResponse` allows `Record<string, unknown>`.
  * In `@entro-auth/fetch`, `EntroFetchOption` defaults `Body` and `Res` to `unknown` and `Query` and `Params` to `object`. `SuccessContext` and `FetchHooks` default to `unknown`, so `context.data` in an `onSuccess` hook is `unknown` unless the call declares its response type (`$fetch<User>(...)`). The `fetchOptions` of `createAuthClient` and its methods are typed as before. `EntroFetchError.error` is `unknown`. A `createSchema` route without an `input` schema takes a body of type `unknown`.
  * `parseStandardSchema` accepts an input of any type.
  * `@entro-auth/core/utils/is-record` exports `isRecord(value)`, which narrows an `unknown` to `Record<string, unknown>` (not `null`, not an array).
  
  What to change: narrow the value before you read it, with a schema, `isRecord` or a `typeof` check. Endpoints with a `body` or `query` schema, and calls with a declared response type, are typed as before.
  
  ```ts
  // Before
  before: createAuthMiddleware(async (ctx) => {
  	if (!ctx.body?.email.endsWith("@example.com")) {
  		throw new APIError("BAD_REQUEST");
  	}
  });
  
  // After
  before: createAuthMiddleware(async (ctx) => {
  	const email = isRecord(ctx.body) ? ctx.body.email : undefined;
  	if (typeof email !== "string" || !email.endsWith("@example.com")) {
  		throw new APIError("BAD_REQUEST");
  	}
  });
  ```
  
  `requireResourceOwnership` and `requireOrgRole` now treat a resource or organization id that is neither a string nor a number as missing, and answer `400 BAD_REQUEST`.
  
  A middleware or endpoint context passed whole to another endpoint without a `body` schema no longer type-checks, because that endpoint takes no body: pass `{ ...ctx, body: undefined }`. See the 2.0 upgrade guide for the fetch hooks and `EntroFetchError`.

### Minor Changes

- 1e17dce: `auth.api.*({ asResponse: true })` now answers an `APIError` thrown by a before hook with a `Response`, carrying its status, body and any cookie the hook set, as it already did for an error the endpoint throws. It used to reject. Calls without `asResponse` still throw, and requests through `auth.handler` still reach `onAPIError`.
  
  If you wrapped `asResponse: true` calls in `try`/`catch` for hook refusals, check the response's status instead.
- 582ed60: The organization plugin has a new server-only `auth.api.checkMemberPermission({ userId, organizationId, permissions })` that checks a member's permissions without their session, for example for an API key or a background job. It includes dynamic roles, returns `success: false` for a user who isn't a member, and has no HTTP route. It answers for whichever `userId` it is given, so pass one from data you trust.
- 9ab5fe6: `auth.api.verifyJWT` now refuses every token (`{ payload: null }`, with a warning) when the expected issuer or audience cannot be worked out, instead of verifying without those checks. Configure `baseURL`, or set both `jwt.issuer` and `jwt.audience` in the JWT plugin. With a dynamic `baseURL`, pass `headers: request.headers` or `request` to direct calls, or configure `baseURL.fallback`. Signing is unchanged.
- e97398a: Server-side requests to an OAuth or OpenID provider now stop after 10 seconds by default. Before, they had no limit, so a provider that accepted the connection and never answered held the sign-in open indefinitely. This covers the code exchange, token refresh, client credentials, pushed authorization requests, profile and userinfo requests, signing-key fetches and remote token introspection, for social providers and generic OAuth, and the SSO plugin's OIDC token and userinfo requests.
  
  **If your provider can take longer than 10 seconds, sign-ins and refreshes through it will now fail.** Raise the limit with the new `timeout` option, in milliseconds (`0` for no limit), on that social provider or generic OAuth provider:
  
  ```ts
  socialProviders: {
    microsoft: { clientId, clientSecret, timeout: 30_000 },
  }
  ```
  
  `timeout` applies to the code exchange, token refresh, client credentials, pushed authorization requests and profile requests, and to the token checks Facebook and LINE make. Signing-key fetches always use 10 seconds.
- cf67965: `advanced.useSecureCookies` now also takes `"auto"` or a function `(request) => boolean`, which decide `Secure` and the `__Secure-` prefix for each request instead of once from `baseURL`. An instance reachable over `https` and a plain `http` address at the same time (a LAN or VPN address beside a TLS proxy) used to set `__Secure-` cookies on `http`, which browsers refuse, so sign-in never stuck there. It applies to the HTTP handler and to `auth.api` calls that pass `request` or `headers`; unset or a boolean behaves as before.
- dd576a9: Entro Auth now refuses to start in production (`NODE_ENV=production`) when `ENTRO_AUTH_SECRET`, or the current key in `secrets`, is shorter than 32 characters. It used to log a warning only. Outside production it still warns. Older `secrets` keys are not refused, so data they encrypted stays readable.
  
  **Check before upgrading:** if your production secret is shorter than 32 characters, generate a new one (`npx @entro-auth/cli secret` or `openssl rand -base64 32`) and add it as the current key in `secrets`, keeping the old one as an older version so existing sessions and encrypted data still work.

### Patch Changes

- bdeaed4: A throwing plugin hook, a failing rate-limit storage, or a database schema mismatch no longer ends a plain Node server. Such errors now go through `onAPIError` and answer with an error response instead of rejecting `auth.handler`: an `APIError` keeps its status and JSON body, anything else returns an empty 500. With `onAPIError.throw: true` the handler still rejects. Unexpected errors are also reported once, through `onAPIError.onError` when it is set and through the logger otherwise, instead of a second time with `console.error`; with `logger.disabled: true` and no `onAPIError.onError` they are not printed at all.
- 4cbb4f9: CAPTCHA now protects configured endpoints under the resolved auth base path, including custom paths in `baseURL` or `ENTRO_AUTH_URL`. Existing endpoint paths and wildcard patterns that include the mount path continue to work.
- 453495d: The browser client now reads `navigator.onLine` again when it mounts after every client unmounted, so connectivity changes made while nothing was mounted are no longer missed. Before, a client remounted after going offline could keep refetching the session as if online, and a client remounted after coming back online could skip refetches. Mounting does not trigger a session fetch, and runtimes without `navigator.onLine` keep the last known state.
- 4eff481: The compact cookie cache is now read only when its text is exactly what the server signed.
- 060ad56: Cookie cache payloads for `rememberMe: false` sessions now expire after `session.cookieCache.maxAge`, like remembered sessions, instead of a fixed 60 seconds (`compact`) or 5 minutes (`jwt` and `jwe`).
- 229b868: `/device/approve` and `/device/deny` now have the same rate limit as `/device`: each allows 5 requests per IP address over the device code lifetime, so a signed-in attacker can no longer try user codes against them without limit.
- a45b968: JWT signing with an explicit key ID now stops at the key's expiration instant, matching the JWKS endpoint when the grace period is zero.
- 2d6fa00: RSA keys saved before the JWT plugin stored each key's algorithm now keep signing and verifying with RS256 when `keyPairConfig.alg` is set to a non-RSA algorithm, instead of being published under that algorithm and failing.
- 71576d0: Enabling `rotationInterval` on a deployment that already has a signing key for an algorithm the plugin can create now rotates that key at the next signature once it is older than the interval, keeping the retired key published for the grace period. Previously, keys created without an expiry were reused indefinitely. With a custom `adapter`, keys without an expiry are not retired. If an OAuth resource pins the old key with `signingKeyId`, pin it to the new key after rotation.
- 45758f2: Fix magic-link verification URL construction when `basePath` is `"/"` or includes trailing slashes.
- bd6794a: Run `getAccountFields` when a sign-in or account link goes through `oAuthProxy`. Before, the proxied flow skipped it, so its fields were not stored on the account and its rejections did not stop the sign-in.
- bd6794a: Keep the user fields from `mapProfileToUser` when a sign-in or account link goes through `oAuthProxy`. Before, the preview server dropped them, so optional fields stayed empty, defaulted fields got their default, and required fields made the sign-up fail. Upgrade preview deployments together with production, because an older preview can fail the sign-up when a mapped string field looks like a date.
- bd6794a: Apply `overrideUserInfoOnSignIn` when a returning user signs in through `oAuthProxy`. Before, the proxied sign-in left the stored user unchanged.
- a118d10: Use the resolved preview auth mount path for OAuth proxy completion callbacks when the preview server uses an embedded path, environment URL, root mount, or trailing slash.
- e831c36: A social sign-in with `requireEmailVerification` now gets a session on the sign-in where the provider first reports an existing user's email as verified. That sign-in used to fail with `email_not_verified`, even though it marked the email verified, and only the next sign-in worked.
- ce78fc7: The OpenAPI document from the `openAPI()` plugin now describes enum fields (`type: ["free", "pro"]`) under `components.schemas` as `{ "type": "string", "enum": [...] }`. They were written with the list of values as their `type`, which is not valid OpenAPI.
- 59445af: The OpenAPI document from the `openAPI()` plugin now describes `json` fields under `components.schemas` with an empty schema, which accepts any JSON value. They were written as `"type": "json"`, which is not an OpenAPI type, so schema validators and client generators refused the document.
- 2086ab7: Accepting an invitation checks the membership limit again after creating the member, so two acceptances can no longer both take the last place. A refused acceptance removes only the membership and the team memberships it added, and returns the invitation to pending. A `membershipLimit` of `0` is now honoured by acceptance and `addMember` instead of falling back to 100, an invitation is refused for someone who is already a member, and an invitation that lists the same team twice still selects that team.
- 2d95d50: When you pass a `teamId` to `addMember`, Entro Auth checks the team limit before creating the organization membership. If you use a `maximumMembersPerTeam` callback, Entro Auth rechecks membership and organization capacity after it returns.
  
  If the team fills between the initial check and final admission, Entro Auth still rolls back the new membership.
- a7cf91d: Two `/organization/invite-member` requests for the same address and organization at the same moment no longer both create a pending invitation and send two emails. The request that stored its invitation second removes it and answers `USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION` before any email is sent.
- 026934a: `/organization/create` now answers 400 `ORGANIZATION_ALREADY_EXISTS` when a concurrent request takes the same slug between the slug check and the insert. It used to answer 500 with the database's unique constraint error.
- 1121070: `getFullOrganization` without `membersLimit` now returns up to `membershipLimit` members (100 by default), as documented. It used to stop at the database adapter's page size, so raising `membershipLimit` did not show more members. A `membersLimit` above `membershipLimit` no longer fails with "User not found for member", and `membersLimit: 0` returns no members. An app that raised `advanced.database.defaultFindManyLimit` above 100 without setting `membershipLimit` now gets 100 members here, not the page size; set `membershipLimit` or pass `membersLimit` for more.
- b4b6b8c: `listMembers` and `getFullOrganization` now read members' users in lookups of at most 90 ids. With more than about 100 members, `listMembers` sent every id in one query, which goes over Cloudflare D1's limit of 100 bound parameters.
- 1b45c56: With `resendStrategy: "reuse"`, an email OTP resend no longer repeats a code that another send replaced before the resend could extend its expiry. It sends a new code instead.
- 806354c: A passkey whose removal the database has not confirmed (on a database without transactions, or when the commit's outcome is unknown) can no longer sign in or answer a second step. It used to keep working until a retried removal went through. Retrying the removal still clears it.
- b758948: The built-in default secret is now refused in production wherever it appears: as `secret` when a `secrets` list is set, as a version in `secrets` or `ENTRO_AUTH_SECRETS`, and when the process also sets `TEST`. Before, those cases started with a secret anyone can read in the source.
- 6653cc7: Email OTP and magic link sign-in for unverified users, SIWE nonces, and the SAML and DPoP replay checks no longer fail on MySQL or SQL Server tables whose `id` column is `varchar(36)`, as the CLI generates them. A single-use marker whose full id the column rejects as too long is stored under its first 36 characters instead.
- 6653cc7: Verifying a magic link or email OTP no longer fails with a server error when another verification for the same unverified user finishes at the same moment. A single-use marker that its holder has already released is taken over instead of reported as a failure, and when an insert fails for another reason, the original database error is reported.
- f1dc9c2: Password reset links issued before the password was reset or changed now answer `INVALID_TOKEN` instead of setting a new password. A link now records a keyed digest of the password it replaces. Upgrade servers that share verification storage together: a server on an older version cannot read links issued by this one.
- a7b78a1: `getMigrations()` no longer warns that `string[]` and `number[]` fields have a different type in the database on SQLite and MSSQL, where Entro Auth stores these arrays in text columns.
- 8f9f705: Fix SvelteKit auth route matching when `baseURL` includes an embedded auth path, ends in a slash, or comes from environment variables, while preserving app routing when `basePath` is empty and matching dynamic fallback mounts.
- ac4ba35: Verifying a two-factor backup code with `disableSession: true` during sign-in now consumes the two-factor challenge and clears its cookie instead of leaving the challenge open to OTP reuse. Previously, the backup code was removed while the challenge record and cookie remained active.
- 45b49f8: A two-factor sign-in can now be retried after backup-code verification returns 409 because another request changed the user's backup codes at the same time. Before, the retry failed with `INVALID_TWO_FACTOR_COOKIE` and the user had to sign in with their password again. The same now applies when saving the remaining backup codes throws, for example from a custom `storeBackupCodes.encrypt`.
- 9cb20c1: A TOTP code now verifies only once. Before, a code accepted by `verifyTOTP` or `verifyTwoFactorCode` was accepted again within its time window, on the step-up path and on a new sign-in challenge. A reused code now fails with `INVALID_CODE`, so apps that verified the same code twice must keep the first result or ask for the next code. Two requests sent with the same code at the same moment can both succeed when `advanced.database.generateId` is `"serial"`, `false`, or a function.
- 040f00a: A trusted-device cookie now lets only one sign-in skip the second factor before it is rotated. Before, several sign-ins sent at the same moment with the same cookie could all skip the challenge and each receive a new trusted-device cookie.
- ef255c6: With secondary storage and `verification.storeInDatabase`, updating a verification value no longer overwrites a value another request stored meanwhile, so lookups no longer return a replaced code.
- 3a38c32: Fixed a deadlock in email and phone number OTP password resets on single-connection databases such as SQLite.
- ceae3de: Fix the session endpoint URL passed to Nuxt's `useFetch` when the Vue client's configured `baseURL` or `basePath` ends in a trailing slash.
- Updated dependencies [7fa80a2]
- Updated dependencies [1255749]
- Updated dependencies [ef59598]
- Updated dependencies [b758948]
- Updated dependencies [2ebbd8c]
- Updated dependencies [fdc7a80]
- Updated dependencies [1762cc3]
- Updated dependencies [2976640]
- Updated dependencies [e24c357]
- Updated dependencies [d7b0a34]
- Updated dependencies [3ae34a2]
- Updated dependencies [e97398a]
- Updated dependencies [cf67965]
- Updated dependencies [6653cc7]
- Updated dependencies [5259950]
- Updated dependencies [2ebbd8c]
- Updated dependencies [2f6503b]
  - @entro-auth/call@2.0.0
  - @entro-auth/core@2.0.0
  - @entro-auth/drizzle-adapter@2.0.0
  - @entro-auth/fetch@2.0.0
  - @entro-auth/kysely-adapter@2.0.0
  - @entro-auth/memory-adapter@2.0.0

## 1.10.5

### Patch Changes

- @entro-auth/call@1.10.5
  - @entro-auth/core@1.10.5
  - @entro-auth/drizzle-adapter@1.10.5
  - @entro-auth/fetch@1.10.5
  - @entro-auth/kysely-adapter@1.10.5
  - @entro-auth/memory-adapter@1.10.5

## 1.10.4

### Patch Changes

- 643b95c: The plugins' types are back again: 1.10.3 was built by the publish workflow, whose build had the same problem as 1.10.1, and typed the plugins as the bare `EntroAuthPlugin`. Every build now produces the full types. Upgrade from 1.10.3 to 1.10.4.
- @entro-auth/call@1.10.4
  - @entro-auth/core@1.10.4
  - @entro-auth/drizzle-adapter@1.10.4
  - @entro-auth/fetch@1.10.4
  - @entro-auth/kysely-adapter@1.10.4
  - @entro-auth/memory-adapter@1.10.4

## 1.10.3

### Patch Changes

- 6228dd9: A refusal a plugin answers before the endpoint runs, such as the captcha's `MISSING_RESPONSE`, now goes through the plugins' `onResponse` like the rate limiter's, so the i18n plugin translates it. It came back in English whatever the request's language.
- Updated dependencies [99e248e]
  - @entro-auth/drizzle-adapter@1.10.3
  - @entro-auth/call@1.10.3
  - @entro-auth/core@1.10.3
  - @entro-auth/fetch@1.10.3
  - @entro-auth/kysely-adapter@1.10.3
  - @entro-auth/memory-adapter@1.10.3

## 1.10.2

### Patch Changes

- 8e99a52: The plugins' types are back: in 1.10.1 the published declarations typed `bearer`, `jwt`, `emailOTP`, `twoFactor`, `admin` and the other plugins as the bare `EntroAuthPlugin`, so `auth.api` lost their endpoints and applications failed to type-check. The code is unchanged; upgrade from 1.10.1 to 1.10.2.
- @entro-auth/call@1.10.2
  - @entro-auth/core@1.10.2
  - @entro-auth/drizzle-adapter@1.10.2
  - @entro-auth/fetch@1.10.2
  - @entro-auth/kysely-adapter@1.10.2
  - @entro-auth/memory-adapter@1.10.2

## 1.10.1

### Patch Changes

- Updated dependencies [c76f0cd]
- Updated dependencies [c76f0cd]
- Updated dependencies [da53a7e]
  - @entro-auth/drizzle-adapter@1.10.1
  - @entro-auth/core@1.10.1
  - @entro-auth/kysely-adapter@1.10.1
  - @entro-auth/memory-adapter@1.10.1
  - @entro-auth/call@1.10.1
  - @entro-auth/fetch@1.10.1

## 1.10.0

### Minor Changes

- 0fd5388: `npx @entro-auth/cli@latest migrate` and `runMigrations()` now work with the Drizzle adapter on PostgreSQL. With `drizzle-kit` installed, they create the auth tables, columns and indexes the database is missing, in one transaction, and keep the built-in migrations' rules: only additions run, a required column without a default is not added to a table with rows, what the auth tables no longer have stays in the database, and other tables are left alone. `runMigrations()` now also works in `entro-auth/minimal` with such an adapter. On MySQL and SQLite, apply the schema with drizzle-kit as before.

### Patch Changes

- Updated dependencies [0fd5388]
- Updated dependencies [5577632]
- Updated dependencies [375a739]
- Updated dependencies [0fd5388]
  - @entro-auth/core@1.10.0
  - @entro-auth/drizzle-adapter@1.10.0
  - @entro-auth/kysely-adapter@1.10.0
  - @entro-auth/memory-adapter@1.10.0
  - @entro-auth/call@1.10.0
  - @entro-auth/fetch@1.10.0

## 1.9.0

### Minor Changes

- 53d8120: The packages are published under new names: the main package is `entro-auth`, and every other package moves from `@entro314labs/entro-auth-<name>` to `@entro-auth/<name>`, for example `@entro-auth/passkey` and `@entro-auth/cli`. The code is unchanged; only the names you install and import change, and the old packages are deprecated.
  
  - `npx @entro-auth/cli@latest upgrade` moves a project: it installs the packages under their new names at the CLI's version, removes the old names from `package.json` (putting it back if the install fails), and rewrites import paths in the project's source files.
  - Subpaths keep their names: `@entro314labs/entro-auth/client` becomes `entro-auth/client`.
  - Commands, `ENTRO_AUTH_*` variables, cookie names and the database schema are unchanged.
  - The minimal entry (`entro-auth/minimal`) also re-exports the error-code types, so an application that imports only that entry can export its auth instance with `declaration: true`.
  
  See the [1.9 upgrade guide](https://auth.entro314.com/docs/guides/1-9-upgrade-guide).

### Patch Changes

- Updated dependencies [691ec24]
- Updated dependencies [53d8120]
  - @entro-auth/core@1.9.0
  - @entro-auth/call@1.9.0
  - @entro-auth/drizzle-adapter@1.9.0
  - @entro-auth/fetch@1.9.0
  - @entro-auth/kysely-adapter@1.9.0
  - @entro-auth/memory-adapter@1.9.0

## 1.8.0

### Minor Changes

- ef9ab63: Server code can now call `auth.api` as a user without request headers, through `auth.api.$asUser(userId)`, for agents, queue workers and scheduled jobs that act for a user who is not making the request.
  
  This is an explicit opt-in to a call without headers: a session endpoint called without headers and without `$asUser` is still refused, with `Headers is required` as before. Only the methods `$asUser` returns take `headers` as optional, in their types too.
  
  Each call gets a session for the user that lives in memory for that call only. Nothing is written, no session hook runs, none of the user's own sessions is used or changed, and no session cookie is ever set for it; a change an endpoint makes to that session holds for that call only. The endpoint's own checks (membership, roles, ownership) still run against the user. Endpoints that need a person to be present, those that ask for a fresh session or read the session again before a sensitive change (password, email, revoking sessions, deleting the user, two-factor), refuse with `SESSION_NOT_FRESH`. Before the call runs, its session goes through every plugin's `validateSession`, so a user whose sessions a plugin rejects, such as one banned with the admin plugin, is refused with `UNAUTHORIZED`. There is no HTTP route for it, and an unknown user is refused with `USER_NOT_FOUND`. `$asUser` is not enumerable on `auth.api`.
- e758954: OAuth access, refresh and ID tokens are encrypted at rest by default: `account.encryptOAuthTokens` now defaults to `true`.
  
  Tokens stored in plain text before the upgrade are still read. Set `encryptOAuthTokens: false` if you encrypt tokens yourself in `databaseHooks`.
- ecae410: The JWT plugin signs with ML-DSA-65, a post-quantum signature, by default on runtimes whose Web Crypto API supports it (Node.js 24.7.0+, Deno 2.8.2+, Cloudflare Workers with `webcrypto_modern_algorithms`), and falls back to EdDSA with a start-up warning elsewhere.
  
  A `keyPairConfig` you set is used as before. A deployment that already holds an EdDSA key keeps signing with it until that key expires; the upgrade guide shows how to move it. The OAuth provider's discovery document lists `EdDSA` beside `ML-DSA-65` in `id_token_signing_alg_values_supported`. To keep EdDSA, set `jwt({ jwks: { keyPairConfig: { alg: "EdDSA" } } })`.
- ba241cd: `auth.api.signJWT` can now set the token's `typ` and `cty` header and choose the signing key with `signingKeyId` or `signingAlgorithm`. The plugin still sets `alg` and `kid` from the selected key, and a `header` with any other member is rejected with a 400 error. `signingAlgorithm` accepts every algorithm the plugin signs with, ML-DSA included. With a custom `jwt.sign` function, the header and the key selection are passed to that function.
- 2ea4915: Plugin authors can now reject a resolved session with the new `validateSession` plugin option. Entro Auth calls it on every session lookup, including cookie-cache hits and endpoints that require a session, and before the multi-session, admin, one-time-token, and OAuth provider plugins reuse a stored session. A plugin that looks up a session itself can call `isSessionAccepted` from `@entro314labs/entro-auth/api` before issuing that session's cookies.
  
  A rejected session counts as signed out: it is not refreshed, and its cookies are not re-issued. Signing out with a rejected session, or with one that could not be checked because its lookup failed, clears that browser's cookies and keeps the session stored, where sign-out used to delete it. The multi-session plugin skips rejected sessions when it lists, switches to, revokes, or signs out sessions, and a confirmed OAuth provider logout that finds only a rejected session clears the browser's cookies and keeps the session.
  
  Apps without a plugin that sets `validateSession` keep the current behavior, except that redeeming a one-time token for an expired session no longer sets that session's cookie before failing, and a confirmed OAuth provider logout with no current session now clears the browser's session cookies.
- e758954: A password reset revokes all of the user's sessions by default: `emailAndPassword.revokeSessionsOnPasswordReset` now defaults to `true`.
  
  With the OAuth provider plugin, the reset also revokes the user's OAuth tokens unless `revokeGrantsOnPasswordReset` is `false`. Set `revokeSessionsOnPasswordReset: false` to keep other sessions.
- 0a507c4: The two-factor plugin adds `auth.api.verifyTwoFactorCode`, a server-only check of a code from the authenticator app or a backup code, for a sign-in your server runs for a native app or a CLI, which has no session and no two-factor cookie.
  
  Check the user's first factor before you call it. It creates no session and sets no cookie. It follows the second step of a browser sign-in: two-factor has to be on for the account, read from the database; an authenticator app counts once its setup was finished; wrong codes count toward the account's lockout, which the browser sign-in shares, and a right one clears the count; an accepted backup code is spent. An unknown user and one without two-factor are both answered with `TWO_FACTOR_NOT_ENABLED`. The per-sign-in attempt cap of the browser flow belongs to its cookie, so a flow of your own caps its attempts itself.
- 815d5e7: An `accountEvents` plugin tells another service when a session ends or an account is deleted. Each event is one signed POST (Standard Webhooks: `webhook-id`, `webhook-timestamp`, `webhook-signature`), so a backend that exchanged a token from here for a session of its own can end that session too. A delivery the receiver does not take is logged and never fails the request that caused it.
- fc4cead: The `additionalEmails` plugin lets an account hold more verified addresses than the one it signs in with. An application that decided a claim by any address a person had proven could only check the one. An address is added by a code sent to it, belongs to one account at most, and is never read by sign-in, password reset or provider linking. `auth.api.listVerifiedEmails` returns an account's proven addresses for server code. When an account's sign-in address is verified, that address is taken off any other account that held it as an additional one.
- 5fd850f: On every database adapter, the verification email for an email sign-up, or for a new social or SSO account, is now sent only after the account is saved, and `onExistingUserSignUp` runs after the sign-up request's database work completes. A sign-up that rolls back, or that MongoDB runs again after a write conflict, no longer sends an extra email or an email for an account that doesn't exist.
  
  Check your setup for two changes:
  
  - If `sendVerificationEmail` or `onExistingUserSignUp` throws during a sign-up, the sign-up now succeeds and the error is logged. Before, a callback that threw synchronously failed the sign-up and rolled it back. To reject a sign-up, use a `databaseHooks.user.create.before` hook.
  - If a `databaseHooks` `user` or `account` `after` hook throws during a sign-up, the request still fails, but the verification email is no longer sent. The user can request a new one.
  
  With `secondaryStorage` and `session.storeSessionInDatabase: true`, social, SSO, one-tap and oauth-proxy sign-ins now cache their session after the commit, as email sign-up already did. A failed cache write is logged instead of failing the sign-in. This doesn't apply when `session.preserveSessionInDatabase` is `true`, where a failed cache write still fails the sign-in.
- 5cbccf3: The Apple provider signs its own client secret. Pass `signingKey: { teamId, keyId, privateKey }` (the contents of the `.p8` file) in place of `clientSecret`, and the secret Apple asks for is signed when a token request needs one, reused for a day, and signed again before it ends. An application no longer has to sign the JWT itself with `jose`, or replace it before Apple's six-month limit. A `clientSecret` passed in is still sent as it is.
- c37eea6: With a server-side session store, generating two-factor backup codes now requires a session that is still active in the store, like the other sensitive routes, so sessions created from API keys with `enableSessionForAPIKeys` are refused.
- 3e4a13c: The Captcha plugin can serve a hosted challenge page for native apps. With `challengePage: { siteKey }` on a Cloudflare Turnstile configuration, `GET /captcha/challenge` answers a page that runs the widget and hands its token to the web view showing it; `readCaptchaChallengeMessage`, `CAPTCHA_CHALLENGE_PATH`, `CAPTCHA_CHALLENGE_RESET_SCRIPT` and `CAPTCHA_RESPONSE_HEADER` are exported from `client/plugins` for the app's side. Until now an app without a browser had no way to answer a captcha the server asked for.
- 2f5049b: Changing an account's email now needs a fresh session unless the current address confirms the change. `/change-email` without `sendChangeEmailConfirmation`, and `/email-otp/request-email-change` without `changeEmail.verifyCurrentEmail`, proved the change from the new address alone, so any live session, however old, could move the account to an address of its holder's choosing and reset the password from there. Those requests are now refused with `SESSION_NOT_FRESH` (403) when the session signed in longer ago than `session.freshAge`. Where the current address confirms, by link or by code, nothing changes.
- f3e2877: `createPrivateKeyJwtClientAssertionGetter` now signs client assertions for the authorization server's issuer by default when it knows the issuer, as RFC 10070 §4 requires. Generic OAuth passes the issuer from the provider's discovery document, and also passes it to custom `getClientAssertion` functions as `issuer`. The `okta` and `microsoftEntraId` helpers withhold it, so they keep signing for the token endpoint URL that those providers document.
  
  Without a known issuer, the getter still signs for the token endpoint URL. For a server that accepts only its token endpoint URL, set `audience: "token_endpoint"`. With `audience: "issuer"`, a request without a known issuer fails instead of falling back to the token endpoint.
  
  An assertion now carries the JOSE header `typ: "client-authentication+jwt"` only when its audience is the known issuer. Every other assertion, such as one signed for a token endpoint URL that is not the issuer or one signed without a known issuer, keeps `typ: "JWT"`, because the explicit type signals the issuer-only audience and some authorization servers enforce that audience when they see it. `signPrivateKeyJwtClientAssertion` takes a new `issuer` option, the known issuer, for this choice.
- d3b8f2a: Add `session.cookieCache.claims`: derived claims, such as the person's role in their active organization, carried in the cookie cache and read without a database by `getCookieCache`.
- d268e42: Plugins can now derive a separate encryption key for each value they encrypt with `deriveEncryptionKey(secret, purpose)` from `@entro314labs/entro-auth/crypto`, so a ciphertext made for one purpose cannot be decrypted as another. Pass the result as `key` to `symmetricEncrypt` and `symmetricDecrypt`. Rotated secret versions are kept.
- 7404879: If you render the Sign in with Google button with `authClient.oneTap({ button })`, you can now set `button: { container, fedCM: true }` to open the browser's account chooser over the page instead of Google's popup window. With `autoSelect: true`, a returning user who is signed in to Google skips the chooser. This uses Google's FedCM button flow on Chrome 125+ on desktop and Chrome 128+ on Android; other browsers keep the popup. Existing prompt and button setups are unchanged.
- 0ee5d4c: `/delete-user` now answers 403 `SESSION_NOT_FRESH` when no password is given and the session is not fresh. It answered 400 `SESSION_EXPIRED`, a code no other endpoint used for the same condition, so a client could not handle "sign in again first" in one place. A client that matched `SESSION_EXPIRED` on delete should match `SESSION_NOT_FRESH`. The `SESSION_EXPIRED` code stays defined, with its translations, but nothing in the library returns it any more.
- ec0afde: When the same device code is approved and denied at the same time, for example from two open approval pages, only the first decision now takes effect, and the other request fails with `invalid_request` and "Device code already processed". Previously, both requests reported success and the later one replaced the first, so a denied device could still receive tokens.
  
  The `/device/approve` error type no longer lists `device_code_already_processed`. The server never returned that code; an already decided code has always returned `invalid_request`. TypeScript code that compares against `device_code_already_processed` must check `invalid_request` instead.
- 034da07: If you wrote a custom `DeviceAuthorizationGrant`, rename `assertSessionRedemption` to `assertStandaloneUse`. It now also runs for `/device`, `/device/approve`, and `/device/deny`, and receives `use: "redeem"` or `use: "approve"`. `getVerificationContext`, `verificationOpenAPIProperties`, and the interface's second type parameter were removed, because `/device` no longer returns grant details. A grant that approves codes on its own pages can use the newly exported `findDeviceCodeByUserCode`, `assertDeviceCodePending`, `decideDeviceCode`, and `buildVerificationUris`. Apps that use `deviceAuthorization()` or `oauthDeviceAuthorization()` without a custom grant are unaffected.
- 08dba6c: A custom device code issuer can now run its own last check before the code is spent, with the newly exported `prepareDeviceCodeRedemption`.
  
  It runs everything `redeemDeviceCode` does that can refuse a poll, then returns a `claim` function instead of claiming the code. Call `claim` once, after your check and before you issue anything. `redeemDeviceCode` behaves as before.
- e2bcd77: Client apps can now send DPoP-bound requests with `createDpopFetch` from `@entro314labs/entro-auth/oauth2/dpop-client`. It signs a proof for each request, keeps server nonces per origin, and retries once on `use_dpop_nonce`. The subpath uses only Web Crypto and Fetch, so it adds no server code to a browser or edge bundle.
- de9fb2b: Electron desktop sign-in now completes only after required two-factor verification and the other sign-in after-hooks, regardless of plugin order, and authorization codes require the issuing browser session to remain valid until exchange. Plugin after-hooks on credential sign-in routes now run after the built-in two-factor challenge and must handle a null new session while verification is pending.
- ea3f984: `generate --if-not-exists` writes SQL that can be run again: `CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS` and `CREATE INDEX IF NOT EXISTS`. It suits a project that keeps one schema file and applies it on every deploy. The flag is for the built-in Kysely adapter on PostgreSQL; other databases, which cannot add a column only when it is missing, and other adapters are refused with a message. `getMigrations` takes the same choice as `ifNotExists`.
- 8309b1d: Generic OAuth now checks the discovery document's `issuer` before using it, as RFC 8414 §3.3 requires. Without the new `issuer` option, `discoveryUrl` must be a well-known URL and the discovered issuer must be the one the URL is built from. Otherwise the provider is skipped and an error is logged.
  
  If your provider publishes discovery at another path, or under another name for the same issuer such as a tenant domain instead of the tenant ID, set `issuer` to the issuer identifier the provider documents. The discovered issuer must then equal it exactly. A discovery document without `issuer` now skips the provider even when `issuer` is set, so configure `authorizationUrl`, `tokenUrl`, and `userInfoUrl` for that provider instead of `discoveryUrl`.
- 78666e1: Generic OAuth providers can request DPoP-bound tokens (RFC 9449) with the new `dpop: { keyPair }` option. Entro Auth then sends `dpop_jkt` with the authorization request, signs DPoP proofs for the code exchange, token refresh, pushed authorization requests, and userinfo request, and retries once when the provider asks for a nonce. For a stored token, such as in `/account-info`, the userinfo request uses DPoP first and retries once with `Bearer` if the provider answers `401`.
- fa54cfd: Generic OAuth providers can now sign in through pushed authorization requests (RFC 9126). The new `pushedAuthorizationRequest` option defaults to `"auto"`, which pushes the request when discovery reports `require_pushed_authorization_requests`. Set it to `true` to always push, or to `false` to never push. The pushed request authenticates the client with the provider's token endpoint authentication, and the browser is sent to the authorization endpoint with only `client_id` and `request_uri` added. Set `pushedAuthorizationRequestUrl` for providers configured without discovery.
- e16087e: Let `internalAdapter.updateUser` take a guard: `updateUser(userId, data, { where, missed })` makes the update conditional on the row, checked by the write itself in one statement, and throws what `missed` returns when the row no longer holds it. Nothing is written then and no database hook runs after. A plugin that decided on the row's state can so make a write that lands late change nothing.
- b460b45: The Gumroad OAuth helper now returns `undefined` for accounts without a name, matching its declared profile type. Profile mappings should handle a missing name.
- d083bf2: The i18n plugin translates an error that a before hook throws, such as the two-factor plugin's refusal of `/renew-session`. Such an error ended the request before any after hook ran, and translation is an after hook, so it stayed in English over HTTP and for `auth.api` calls alike. `alsoOnRefusal`, exported from `@entro314labs/entro-auth/api`, marks an after hook to run for a request that a before hook refused; other after hooks keep out of it, as before.
- 21caea7: The i18n plugin translates a refusal given before any endpoint ran: the rate limiter's 429 and the origin check's errors. The rate limiter's answer now carries the code `TOO_MANY_REQUESTS` beside its message. A plugin's `onResponse` is called with the request as a third argument, and is now called for the rate limiter's answer as well. For these refusals the i18n plugin can tell the language from the `header` and `cookie` strategies only.
- ba26532: `internalAdapter.renewSession(token)` gives a live session a new token and makes it fresh, keeping its id and expiry. A plugin that has just had the person prove who they are can use it in place of creating a session and deleting the old one, which ends everything issued in the old session. It resolves null, and changes nothing, for a session that is unknown, expired or revoked, when another call renewed it first, or when a `session.update.before` hook refuses.
- 47f8dd8: An invitation that ran out is listed as `"expired"`. `listInvitations` reported it as `"pending"` for ever, and `listUserInvitations` offered the invited person one they could no longer accept; that list now leaves it out. The status is worked out when the list is read and the stored status stays `"pending"`. `getFullOrganization` reports it the same way. `InvitationStatus` gains `"expired"`, so a `switch` over an invitation's status that had to be exhaustive needs the new case.
- 6da60b5: Apps where clients sign in or link accounts with a provider ID token (for example from a native Google or Apple SDK) can now bind each token to one request. Set `requireIssuedIdTokenNonce: true` on a social provider. Clients then fetch a single-use nonce with `authClient.idToken.nonce({ provider })`, pass it to the provider's SDK, and send it with the ID token to `signIn.social` or `linkSocial`. A request without an issued nonce, or reusing one, is rejected with `400 INVALID_ID_TOKEN_NONCE`. The option is off by default, and providers without it behave as before.
  
  One change applies to every provider that uses built-in verification: an opaque (non-JWT) token, such as a Facebook Graph access token, is now rejected when the request also sends a `nonce`, because the token cannot carry one. A custom `verifyIdToken` must compare the nonce to the token's claim itself. Opaque tokens sent without a nonce are still accepted.
  
  Expired verification rows are now also deleted when a single-use value, such as a magic link, an OTP, or an issued nonce, is used. Before, cleanup ran only when a value was looked up. `verification.disableCleanup` turns off both.
- 0fd3417: The JWT plugin signs with ML-DSA (`ML-DSA-44`, `ML-DSA-65`, `ML-DSA-87`, RFC 9964), a post-quantum signature, in `keyPairConfig` or `keyPairConfigs`. Its keys are published in the JWKS with `kty: "AKP"`, and an OAuth provider resource can pin its tokens to one with `signingAlgorithm`. It needs a runtime whose Web Crypto API supports ML-DSA (Node.js 24.7.0 or later, Deno 2.8.2 or later, or Cloudflare Workers with the `webcrypto_modern_algorithms` compatibility flag); on any other the plugin refuses to start.
- 4e13e16: `SlackProfile` email and profile claims are now optional, and custom claims are `unknown`; update profile mappings accordingly. The built-in provider and Generic OAuth helper use POST for userinfo and reject Slack errors returned with HTTP 200.
- 4d4196f: `database: { db | dialect, type, datesAsStrings: true }` lets Entro Auth share a database client that hands timestamps over as strings and takes them as strings, such as a postgres-js client with a pass-through `timestamptz` type. Until now such a client had to be kept apart from Entro Auth's: a `Date` parameter made it throw, which surfaced as `FAILED_TO_CREATE_USER`. With the option, values and conditions are sent as ISO 8601 strings and the strings read back become dates, including PostgreSQL's own text form (`2026-11-25 10:00:00.123456+00`).
- 1c2aca3: `/link-social` now needs a fresh session. Linking a provider adds a way of signing in to the account, and until now any live session could start it, however long ago it signed in, while unlinking already wanted a fresh one. A session older than `session.freshAge` (one day by default) is refused with `SESSION_NOT_FRESH` (403); sign the user in again and retry. This includes a re-link that only asks an already linked provider for more scopes. `assertFreshSession` is exported from `@entro314labs/entro-auth/api` for endpoints that want the same check only some of the time.
- b21625b: An account screen can now list where the account is signed in, and sign one of those places out, without handling session tokens. `GET /list-devices` (`authClient.listDevices()`) returns the account's active sessions by id, with `current`, `userAgent`, `ipAddress` and their dates, and no token, so it takes any live session where `/list-sessions` needs a fresh one. `/revoke-session` now takes `{ id }` as well as `{ token }`; an id is looked up among the caller's own sessions, so another account's id does nothing.
- 9442e53: Every package now requires Node.js 24.7.0 or later on Node.js, the first release whose Web Crypto API has ML-DSA; Node.js 22 is no longer supported or tested. The CLI required 22.12. Bun, Deno and Cloudflare Workers are unaffected.
- 6da60b5: **Breaking for custom One Tap callers:** `/one-tap/callback` now requires a single-use nonce from the new `POST /one-tap/nonce` endpoint, so each Google ID token signs in only once.
  
  If you sign in with `authClient.oneTap()`, there's nothing to change. The client fetches a nonce before each prompt and button render, passes it to Google, and sends it with the ID token. Button mode fetches a new nonce after each sign-in attempt and before the current one expires five minutes after it was issued.
  
  If you call `/one-tap/callback` or `auth.api.oneTapCallback` yourself, call `POST /one-tap/nonce` first, pass the returned `nonce` to `google.accounts.id.initialize({ nonce })`, and send it back as `nonce` in the callback body. Callbacks are now rejected in three cases, all of which were accepted before:
  
  - Without a `nonce`, with `400`.
  - With a nonce that is unknown, expired, or already used, with `400 INVALID_ID_TOKEN_NONCE`.
  - With a token whose `nonce` claim differs from the nonce, as an invalid ID token.
  
  The client's `nonce` option is now ignored and logs a warning, and a `nonce` in `additionalOptions` is no longer passed to Google. Remove both.
- 2561853: `organization({ confirmSoleOwnerDeletion: true })` holds the deletion of an account that is an organization's only owner. Leaving, removal and demotion were refused for the last holder of the creator role, and deleting the account went round all three. With the option, `deleteUser` and its emailed link answer 409 `YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION` with the organizations, until the person accepts each through `organization.acknowledgeSoleOwnerDeletion`. Off by default.
- 6a172c4: The `outbox` plugin keeps work that follows something the library did until it is done. A hook that failed after the library's write left the two sides apart, and could not say so without failing a request that had succeeded. `auth.api.enqueueOutboxEvent` records an event under an idempotency key, a handler does the work after the response, a failure is retried with a growing wait, and `auth.api.deliverOutbox` runs the retries from a schedule. With it, `accountEvents` sends a refused delivery again under the same `webhook-id`. Events are delivered at least once and in no order; without a database a handler is called once and nothing is kept.
- d62fa0c: Add `passkey({ secondFactor: true })`: a passkey of the account, such as a security key, can take the two-factor plugin's second step after a password. `authClient.passkey.verifySecondFactor()` takes it, and an account whose only second step is a passkey turns two-factor on in two calls: `twoFactor.enable({ method: "passkey" })` answers backup codes, and using the passkey while signed in is what turns it on. The sign-in answer carries `twoFactorBackupCodes`, so a client knows whether to offer a backup code. The last passkey of such an account cannot be deleted while nothing else can take the step. `passkey({ disableSignIn: true })` refuses sign in by passkey alone, for keys that are a second step and nothing else. With `secondFactor` on, a passkey sign in to an account that has two-factor on and a password must have verified its user (a PIN, a fingerprint or a face); a key that was only touched answers `USER_VERIFICATION_REQUIRED`. Registering a passkey with `createSession` from a request that is not signed in follows the same rule. Signed in, `passkey.verifySecondFactor()` answers `SETUP_NOT_STARTED` when there is no passkey setup to finish. Two setups started at the same moment do not both stand: the call whose setup is not the stored one answers `SETUP_ALREADY_STARTED`. Removing a passkey and finishing a passkey setup claim the account for the moment they take, so one happens at a time; a call that finds the account claimed answers `SECOND_FACTOR_CHANGE_IN_PROGRESS` (409) and can be sent again. A passkey whose delete the database does not confirm answers `PASSKEY_REMOVAL_PENDING` (503): its removal stays announced, it no longer counts as a passkey of the account, and the next change tries again.
- 94c73d4: The Patreon OAuth helper now normalizes null names and images to missing values while preserving empty strings. Email can remain null or be omitted when email access is not granted.
- de9fb2b: A phone number is now set only by verifying it: sign-up and sign-in routes reject a `phoneNumber` with `PHONE_NUMBER_CANNOT_BE_SET`, a number mapped from a social profile is dropped, and verifying a number stored unverified on another account requires that account's session, or the cookie from `requireVerification` sign-in, and otherwise returns `PHONE_NUMBER_PENDING_VERIFICATION`, while `updatePhoneNumber: true` moves such a number to the signed-in user. Phone sign-in with `requireVerification` now requires `sendOTP` and returns `SEND_OTP_NOT_IMPLEMENTED` without it.
- de9fb2b: Phone password reset now works only for a phone number already verified on the account. `requestPasswordReset` no longer sends a code for an unverified number, and `resetPassword` returns `PHONE_NUMBER_PENDING_VERIFICATION` without changing the password.
- 4dcff54: A plugin can now act when a user's password is reset by declaring `onPasswordReset`. It receives the `userId` and the endpoint context after `/reset-password`, `/email-otp/reset-password`, or `/phone-number/reset-password` saves the new password. It runs after the user's sessions are revoked when `emailAndPassword.revokeSessionsOnPasswordReset` is on, and also for a user with no live session, which a session hook cannot see. When a hook throws, the other plugins' hooks still run, and the request then fails with the first error. The reset has already taken effect.
- ca2b94f: Social providers now accept `tokenEndpoint`, `userInfoEndpoint`, and `jwksEndpoint` next to `authorizationEndpoint`, so you can point a provider at a local OAuth emulator or a sandbox. WeChat also accepts `refreshTokenEndpoint`. The `tokenEndpoint` override is the audience of a `private_key_jwt` client assertion, and `jwksEndpoint` changes only where ID token signing keys come from, so the provider's own issuer is still required.
- 2326bad: Generic OAuth providers with an `Authorization` entry in `authorizationHeaders`, in any letter case, now fail at startup with an error naming the provider. Before, Entro Auth sent that header to the token endpoint, where it could conflict with the client authentication from `clientSecret` or `tokenEndpointAuth`. To send a provider-specific `Authorization` header, set it from `customizeRequest`. The custom method adds no client credentials. Your hook must also set every credential the provider requires, such as a `client_id`, a secret, or a client assertion:
  
  ```ts
  tokenEndpointAuth: {
    method: "custom",
    customizeRequest({ body, headers }) {
      body.set("client_id", providerClientId);
      headers.authorization = `Provider ${providerCredential}`;
    },
  },
  ```
  
  Direct calls to `validateAuthorizationCode`, `authorizationCodeRequest`, `refreshAccessToken`, or `refreshAccessTokenRequest` from `@entro314labs/entro-auth-core/oauth2` that pass `authorization` in `headers` now throw. Configs without an `Authorization` entry are unaffected.
- ba6e6a0: Going back to a provider that is already linked no longer needs a fresh session. Asking for more scopes goes through `linkSocial`, which wants a session that signed in recently, so a person granting one more permission was sent to sign in again. For a provider the account already has exactly one link to, the request is let through and bound to that account: if the provider comes back with another account, or the account was unlinked meanwhile, the callback refuses with the new `account_does_not_match` and changes nothing. Linking a provider that is not linked, a second account of the same provider, and linking with an `idToken` need a fresh session as before.
- d866bdd: A signed-in user can make their session fresh again without signing in a second time. `POST /renew-session` (`authClient.renewSession({ password })`) takes the account's password, and the email OTP plugin adds `POST /email-otp/renew-session` (`authClient.emailOtp.renewSession({ otp })`) for a sign-in code sent to the account's own address. Both give the session a new token and keep its id and expiry, so what was issued in it stays valid, and both are rate limited as sign-in is.
- de9fb2b: With a server-side session store, passkey registration, device-code approval, two-factor enrollment, phone number changes, social account linking, and organization invitations now require a session that is still active in the store, even with cookie caching, so sessions created from API keys with `enableSessionForAPIKeys` are refused there. Social link callbacks also require the session that started the link, so direct `linkOAuthAccount` callers must pass it in OAuth state.
- 12eaee1: A `sessionHint` plugin keeps a cookie a page's script can read beside the session cookie, and `sessionHintClient` adds `authClient.hasSessionHint()`. A page that is the same for every visitor can ask for the session only where a browser was signed in, so a visitor who never signed in costs no `/get-session` request.
- 1267a9f: `emailAndPassword.allowSetPassword` serves `POST /set-password`: a first password for an account that has none, from a fresh session. `setPassword` stays server-only, so an account screen had to go through a route of the application's own. The new route is off by default, refuses a session older than `session.freshAge` and an account that already has a password, and is held to the password length limits, the Have I Been Pwned check and the rate limit of the other password routes.
- 179f2bf: Custom token endpoint authentication hooks now receive `endpointType`, which is `"token"` for token requests and `"pushed_authorization_request"` for pushed authorization requests, so a hook can authenticate each one the way the provider expects. Hooks and client assertion getters also receive the authorization server's `issuer` when Entro Auth knows it.
- 97b231d: Turning two-factor on or off no longer ends what was issued in the session. `twoFactor.enable` when it takes effect at once, the first authenticator or sent code that finishes a setup, a passkey that finishes one, and `twoFactor.disable` now renew the session that asked: a new token, the same id and expiry. Before, they ended it and started another, which cut off OAuth access tokens issued in it. `session.update` database hooks fire there now in place of `session.create` and `session.delete`, and the session keeps its expiry. `renewSessionAfterChange` is exported from the two-factor plugin for plugins that change an account's second step.
- a7aba17: Two-factor now holds back every way of signing in, not only a password. An account with two-factor on could be signed in to with an emailed code, a magic link, a social or SSO provider, One Tap, Sign-In with Ethereum or a phone code without the second step, so control of the mailbox or of a provider account with the same verified address was enough. Those are held back by default. A method that answers in JSON answers `twoFactorRedirect`; one that answers with a redirect keeps it and adds `twoFactorRedirect=true` to the address, which the page there has to act on. `twoFactor({ enforceOn: "credentials" })` keeps the earlier scope. An application that gated those paths itself should remove its gate or set that option.
- 09e7c89: A second-factor code checked for a session that is already signed in now counts toward the account's lockout when it is wrong, and renews the session when it is right. `/two-factor/verify-totp`, `/two-factor/verify-otp` and `/two-factor/verify-backup-code` accepted such a request without counting failures, so a stolen session could guess the code with no limit but the rate limit. A right code from a signed-in session of an account with two-factor on now renews the session and answers with its new token, which gives such an account a step-up that does not need a second sign-in. It is the same session under a new token, so what was issued in it (an OAuth grant, for one) stays valid; the old token stops working, and a client that keeps the session token itself (a bearer token) must take the new one from the response.
- d49d606: Make changes to one account's two-factor one at a time. `twoFactor.enable`, `twoFactor.disable`, `generateBackupCodes`, and `verifyTotp` and `verifyOtp` when they finish a setup or turn two-factor on, claim the account first, as removing a passkey and finishing a passkey setup do. A second request that arrives meanwhile answers `SECOND_FACTOR_CHANGE_IN_PROGRESS` (409) and can be sent again. Two requests of the same person could otherwise start a setup over between another's proof and its turn-on, or finish one while two-factor was being turned off, and leave two-factor on over an app nobody proved. Signing in is not claimed. The error code moves from the passkey plugin to the two-factor plugin, with `withTwoFactorClaim`. A claim lasts 30 seconds, and a write that lands after its claim has run out changes nothing: whether two-factor is on is written with the claim checked by the write itself, writes to the two-factor row are guarded on what they were decided on, and a passkey's removal is announced in the claim so that the next holder finishes it before it counts any. A change that ran out of time answers `SECOND_FACTOR_CHANGE_TIMED_OUT` (409). A signed-in call takes the claim before it spends a sent code or a passkey challenge, so the same answer can be sent again. The claim is a new member of the user row, `twoFactorClaim`, taken by one guarded write, so it holds on every database, id strategy and storage setup. This is a schema change: run the migration, or regenerate your schema, before deploying, because every change to two-factor writes it. Taking and releasing it moves the user's `updatedAt`. An adapter without `incrementOne` gets the same through a guarded `updateMany`, which has to be one conditional write. A value in the member that is not a running claim is taken over, so nothing can hold an account for good.
- 87ebae8: With `allowPasswordless`, managing two-factor without a password now needs a fresh session. An account with no password could turn two-factor on or off, read the authenticator's key (`/two-factor/get-totp-uri`) and replace its backup codes from any live session, however long ago it signed in. Where no password is asked for, a session older than `session.freshAge` is now refused with `SESSION_NOT_FRESH` (403). An account with two-factor on gets a fresh session by checking a code (`verifyTotp`, `verifyOtp`, `verifyBackupCode`); others sign in again. Accounts that have a password are unchanged.
- 676fadf: A provider is no longer linked to an account with two-factor on by signing in with it. The link was made before the second step, so a sign-in that never passed it still left the provider on the account. Where provider sign-ins are held to the second step (the default), a first sign-in with a provider, One Tap or SSO to such an account is refused with the new code `PROVIDER_NOT_LINKED` (403) and writes nothing: a redirecting sign-in ends at the error page with `error=PROVIDER_NOT_LINKED`. The person signs in a way the account already has and links the provider with `linkSocial`. Accounts without two-factor, providers already linked, `enforceOn: "credentials"` and an SSO `resolveUser` behave as before. Every locale pack translates the new code.
- f38925b: A sign-in held back for two-factor that answers with a redirect names the steps the account can take: `twoFactorMethods=totp,otp` beside `twoFactorRedirect=true`, the same list a JSON answer carries. The Expo client's `signIn.social` passes it on as `twoFactorMethods` in its data.
- d866bdd: An account with two-factor on is refused by `/renew-session` and `/email-otp/renew-session` with the new code `SECOND_FACTOR_REQUIRED` (403): one factor does not renew a session that two were needed to start. It checks a code of its second step instead, which renews the session as well. Every locale pack translates the new code.
- fa926a3: Make `userId` unique in the `twoFactor` table: an account holds one two-factor row, so two setups started at the same moment cannot both be written. This is a schema change: a unique index named `twoFactor_userId_unique`. Run the migration (or regenerate your schema) to add it to an existing database; it fails if an account already holds two rows, which a concurrent `enable` could leave before, so delete the extra rows first. A new database no longer gets the plain `twoFactor_userId_idx` index; an existing one keeps it beside the new one. A database that has not been migrated behaves as before.
- 1881632: Server code can read the user directory and provision an account through `auth.api`: `findUserById`, `findUserByEmail`, `findUsers`, `countUsers` and `findOrCreateUser`. They have no HTTP route. An application that only needed "list my users" or "the account under this address, made if missing" had to take the admin plugin or reach into `$context.internalAdapter`. `findOrCreateUser` survives two calls at once for the same new address, never marks the address verified, and passes on a refusal from `validateUserInfo`, a `user.create.before` hook or the waitlist.
- a020f5f: `user.imageValidator` decides which addresses a profile picture may have. A signed-in person could set `image` to any address through `/update-user`, which breaks a page that renders it through an image optimizer with an allow-list. It takes a Standard Schema: a request that sets a refused picture is answered 400 `VALIDATION_ERROR`, and a refused picture from a provider is left out while the sign-in goes on. Nothing changes without the option.
- 5ee1a1b: The router, the fetch client and the crypto utilities are part of this repository now: `@entro314labs/entro-auth-call` and `@entro314labs/entro-auth-fetch` are released with the other packages, and the utilities are `@entro314labs/entro-auth-core/utils/<name>` (`hash`, `otp`, `hmac`, `hex`, `random`, `password`, `base64`, …). Their exports keep their names (`APIError`, `createEndpoint`, `createHash`, …).
  
  An application that imported `better-call`, `@better-fetch/fetch` or `@better-auth/utils` directly has to import the new packages instead: `APIError` from `better-call` is a different class from the one the library throws now, so `instanceof` and type checks against it no longer match. Remove `better-call` and `@better-fetch/fetch` from your dependencies, and `resolutions`/`overrides` that pin them, once nothing imports them.
- bf1b716: Add the `waitlist` plugin: invitation-only sign-up with a list of the people who asked. `authClient.waitlist.join({ email })` adds an address to the list and answers the same for any address. `inviteToWaitlist` invites one, on the list or not, through your `sendInvitation`; with `listWaitlist` and `removeFromWaitlist` it is callable from server code through `auth.api`, and over HTTP for the users your `canManage` lets through. `authClient.waitlist.acceptInvitation({ token })` opens the invitation in the browser, which may then create an account for the invited address in any way your application offers; a client without cookies sends the token in the `x-invitation-token` header, and a provider sign-in started from a native app carries the invitation to its callback. Every other request that would create an account is refused with `INVITATION_REQUIRED`; the rule is held where a user is created, so it covers every way in. `signUp: "open"` lets anyone sign up while the list goes on working. It adds a `waitlist` table: run the migration or regenerate your schema.

### Patch Changes

- b7ad7cc: The admin plugin now refuses the sessions of a banned user at their next lookup, through `validateSession`, instead of only stopping new sign-ins.
  
  A ban written to the user without `banUser` (which also revokes sessions), and a call made through `auth.api.$asUser`, no longer get through while the ban lasts; a ban whose `banExpires` has passed no longer counts, as at sign-in. The check reads the copy of the user that comes with the session and costs no query, so with the cookie cache on, a cached copy written before the ban is accepted until it expires (`session.cookieCache.maxAge`), as a revoked session is.
- 6eeba93: `password.hash` from `auth.$context` no longer throws "No auth context found" outside a request when `haveIBeenPwned` is enabled, such as in a seed or migration script. Those passwords are hashed without a breach check, the same as on any path the plugin does not check.
- f7b6ef1: The JWT plugin's JWKS endpoint no longer adds the configured `crv` to RSA keys.
- cb0ba98: JWT plugin EdDSA and ECDSA keys created before v1.7.0 now keep their algorithm when `jwks.keyPairConfig.alg` changes, so signing no longer fails, tokens they signed keep verifying, and the JWKS endpoint labels them correctly.
- 25b2a26: The JWT plugin can sign with ES384 (ECDSA on P-384), and OAuth provider resources accept it as `signingAlgorithm`.
  
  ID tokens signed with an ML-DSA key carry an `at_hash` computed with SHAKE256, as the OpenID Connect Token Hash Algorithms draft specifies, and ES384/PS384/RS384 use SHA-384. The `at_hash` for every other algorithm is unchanged.
  
  Custom key stores can omit the stored algorithm for P-384 and ML-DSA keys. The plugin reads it from the public key.
- 2d1c349: The JWT plugin now generates new `RS256` and `PS256` keys with a 3072-bit modulus instead of 2048-bit. Existing keys are unchanged, and `keyPairConfig.modulusLength` still sets the size.
- 2ea4915: With `secondaryStorage`, sessions listed by the multi-session plugin now have `createdAt` and `updatedAt` as dates, as single session lookups already did. Before, these two fields came back as strings.
- 2408404: Every plugin now exports its error codes as `<PLUGIN>_ERROR_CODES` from both its server and its client entry point (CIBA, which has no client entry point, from its server entry), and every client plugin that has codes carries them as `$ERROR_CODES`, so an application or the i18n plugin can import any plugin's codes the same way.
  
  - Newly exported from the server entry: `ADMIN_ERROR_CODES`, `ANONYMOUS_ERROR_CODES`, `CAPTCHA_ERROR_CODES`, `DEVICE_AUTHORIZATION_ERROR_CODES`, `EMAIL_OTP_ERROR_CODES`, `GENERIC_OAUTH_ERROR_CODES`, `HAVE_I_BEEN_PWNED_ERROR_CODES`, `MULTI_SESSION_ERROR_CODES`, `ORGANIZATION_ERROR_CODES` and `PHONE_NUMBER_ERROR_CODES`. `GENERIC_OAUTH_ERROR_CODES` and `HAVE_I_BEEN_PWNED_ERROR_CODES` are also exported from `@entro314labs/entro-auth/client/plugins`, since those plugins have no client plugin.
  - The device authorization, DBSC and SSO client plugins carry `$ERROR_CODES` and export their codes (`SSO_ERROR_CODES` and `SAML_ERROR_CODES` from `@entro314labs/entro-auth-sso/client`). The SSO server plugin carries `$ERROR_CODES` too.
  - The Sign-In With Ethereum plugin declares the codes it already answered with as `SIWE_ERROR_CODES`, from `plugins/siwe` and the client entry, and `siweClient()` carries them.
  - Codes that were answered but not declared are declared with the same message and status: `ORGANIZATION_DELETION_DISABLED` (organization), `FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE` (two-factor) and `RATE_LIMITED` (API key).
  - The multi-session plugin's `ERROR_CODES` export still works and is deprecated: import `MULTI_SESSION_ERROR_CODES`.
  - The i18n packs translate the SIWE, DBSC and OpsisID codes and the three newly declared ones in all 23 languages, 334 messages a language, which covers every exported code except the agent auth plugin's (its errors carry no `code`). The new translations were machine-translated and not reviewed by native speakers.
- f920f75: Fixed a server memory leak where each Vue SSR render that called `useSession()`, `useSession(useFetch)` or a plugin hook on a shared auth client left a store listener behind. Long-running Nuxt servers no longer grow with every page render.
- 42bf00b: `accountInfo({ query: { useAccountCookie: true } })` no longer fails with `[query] Invalid input` when called over HTTP, including from the client.
- 32b7928: Write `twoFactorEnabled` from the admin plugin's `updateUser` under the account's two-factor claim. Turning it off now deletes the account's two-factor row, as `twoFactor.disable` does, and a request that arrives while the account is being changed answers `SECOND_FACTOR_CHANGE_IN_PROGRESS` (409). Turning it on discards a setup the account left unfinished and is refused with `TWO_FACTOR_NEEDS_A_SECOND_STEP` for an account that has neither sent codes nor a passkey to take the step with, since it could not sign in again. `twoFactorEnabled` has to be `true` or `false` there. The claim itself, `twoFactorClaim`, cannot be set through the admin plugin's `updateUser` or `createUser`.
- 77f7fc3: Admin `updateUser` no longer rejects a user's unchanged username as already taken when the username plugin is enabled. Giving another user the acting admin's username now returns `USERNAME_IS_ALREADY_TAKEN` instead of a database error.
- f165c71: Revoked sessions are now removed from secondary storage even when a database `after` hook throws during password reset or user deletion. Before, they could stay valid until they expired.
- a7e4ca2: The captcha plugin sends the visitor's own address to the provider. It sent the address the rate limit uses, which for an IPv6 visitor is their /64 network, so a provider that compares `remoteip` with the address that solved the challenge refused IPv6 visitors. IPv4 visitors are unaffected.
- c410921: Protecting an endpoint with the captcha plugin now protects the older name it still answers under. `/forget-password/email-otp`, the email code plugin's earlier name for `/email-otp/request-password-reset`, mailed password codes without a token when only the current name was listed in `endpoints`.
- 4e9bc37: The Captcha plugin's client side has a Turnstile widget for a page of your own. `createTurnstileWidget(element, { siteKey })` from `client/plugins` loads Cloudflare's script once, renders the widget out of sight unless the visitor has to do something, and `take()` gives a fresh token as the request's headers, asking for the next one straight away. A failure rejects with a `code` (`CAPTCHA_WIDGET_FAILED`, `CAPTCHA_WIDGET_TIMEOUT`, `CAPTCHA_WIDGET_REMOVED`) for the form to put in its own words.
- c03518f: The `error` of `authClient.$fetch` is typed with the server's `code` and `message`. It was `unknown` beyond `status` and `statusText`, though the body carries both, so a caller had to name an error type to read them. A call that names its own error type keeps it.
- 36fa10e: The client's JSON parser prefixes its errors and warnings with `[entro-auth]` instead of `[better-json]`.
- 71f8530: Stop a password set at an unverified sign-up from being inherited by whoever later verifies the address. With `requireEmailVerification` on, a sign-up for an address that already has an unverified account now compares the two passwords: if they differ, the account's pending password is removed, so the address's owner verifies an account with no password and sets one by resetting it; if they match, nothing changes. That sign-up is also sent the verification email a new sign-up gets, where it used to get none. Before this, someone could sign up with another person's address and their own password, and that password kept working once the owner verified the address. Accounts whose address is verified are not affected, and the response is the same as before.
- 42c936c: Deleting a user no longer reports success when a database read fails, a `user.delete.before` hook vetoes the delete, or the database skips it without an error. A failed read now surfaces as an error. A veto or a skipped delete answers `FAILED_TO_DELETE_USER` and keeps the user's sessions and accounts, on databases with transactions for a skipped delete. `user.delete.before` now runs before the session and account deletes.
- ec0afde: Device clients that poll `/device/token` or `/oauth2/token` too soon after their device code expires now receive `expired_token` right away. Previously they received `slow_down` and learned that the code had expired only on a later poll.
- 3cbe44f: Fix `/device/code` returning a 500 on a user or device code collision with the Drizzle adapter. The collision is now retried with a new code, as with the other adapters.
- e28e5b3: Every refusal of the email OTP plugin now carries a code. Eight were raised with a message alone, so a client could not tell them apart and the i18n plugin could not translate them: `SEND_VERIFICATION_NOT_IMPLEMENTED`, `INVALID_OTP_TYPE`, `OTP_IS_HASHED`, `CHANGE_EMAIL_WITH_OTP_DISABLED`, `EMAIL_IS_THE_SAME`, `CURRENT_EMAIL_OTP_REQUIRED`, `EMAIL_ALREADY_IN_USE` and `OTP_VERIFICATION_FAILED`. Their messages and statuses are unchanged, and every locale pack translates them.
- 5c98756: `account.encryptOAuthTokens` now encrypts the ID token too. ID tokens stored before this change still read as plain text.
- c37eea6: The server-issued ID token nonce endpoint, which One Tap also uses, now fails with `FAILED_TO_CREATE_VERIFICATION` when a `verification.create.before` hook keeps the nonce from being stored, instead of returning a nonce that sign-in would reject.
- fb31a1d: Includes all fixes up to v1.7.19.
- aa3a30d: A package that exports its auth instance builds with `declaration: true`. Under TypeScript 7 and a strict install (pnpm), `export const auth = entroAuth(...)` failed with TS2883 or TS4023 as soon as a plugin was configured, because the type of the instance named types of `zod`, `better-call` and `@simplewebauthn/server` that our packages did not export; the way out was to add `zod` to the application or to keep the instance private. The main package now exports the `zod` types an instance names, the core package exports `SchemaCheck`, the passkey package exports the three WebAuthn JSON types its endpoints answer with, the agent-auth package exports `BatchResponseItem`, and the device authorization endpoint no longer carries a `better-call` type that cannot be named. `@entro314labs/entro-auth-opsisid` now lists `better-call` as a peer dependency, as the other plugin packages do, where it used to carry a private copy of its types.
- 116b55a: An invitation whose email cannot be sent fails and stores nothing. A `sendInvitationEmail` that threw was logged and the inviter was answered as if the email had left, with a pending invitation holding a seat that nobody could accept. `inviteMember` now answers 500 `INVITATION_EMAIL_NOT_SENT`, removes the invitation it made (a failed resend keeps the earlier one and its date) and does not run `afterCreateInvitation`. With a background task handler the request is answered before the send ends, as before.
- 41f2d59: The JWT plugin's JWKS no longer gives a key minted for `keyPairConfigs` the curve of `keyPairConfig`. With `keyPairConfig: { alg: "EdDSA", crv: "Ed25519" }`, an RSA or ML-DSA key provisioned for a pinned `signingAlgorithm` was published with `crv: "Ed25519"`; it is now published without `crv`.
- cf196d7: A token refused for its issuer or audience is logged at warn level, with the value it carries and the one the server expects. It was a debug line, so two processes given `baseURL` with and without a trailing slash refused each other's tokens with nothing in the logs. The JWT page now says that both claims are `baseURL` exactly as written.
- 2c42f5c: `getJwt` drops its kept token when the client's session changes to another person or ends. A sign-in as somebody else in another tab made no request in this one, so the token went on naming the previous person until it ran out; an application had to call `forgetJwt()` itself on a session change.
- a282ba7: The JWT client plugin keeps the token an application sends its own API. `authClient.getJwt()` answers the token asked from the session at `/token`, kept until shortly before it runs out (`renewBefore`, 30 seconds by default), with one request shared by calls made together. It answers `null` when nobody is signed in and throws when the server cannot be asked, so a failing server is not mistaken for being signed out. The kept token is dropped after any request of the client that changes something, and by `forgetJwt()`.
- 6e8782e: `verifyJWT` again accepts a valid token when no base URL is resolved and `jwt.issuer` and `jwt.audience` are unset. It skips the issuer and audience checks and logs a warning, as documented, where jose 6.2.18 had started rejecting such tokens.
- 8a56663: `listAccounts` returns the provider account in database-free mode on every server instance. Without a database the account lives in a signed cookie, and only the instance that handled the sign-in listed it; any other one, which on serverless is every later request, answered an empty list. The account comes back without its tokens, as a stored one does.
- 1bca7f6: A field declared as a list of literals takes only a value from the list. `type: ["free", "paid"]` typed the field and nothing checked it, so a request could store any string in it through `/update-user` or sign-up. Such a value is now refused with 400 `VALIDATION_ERROR`; `null` and a missing value are as before. A value from a provider's `mapProfileToUser` or `getAccountFields` is held to the list too.
- 07b5a5e: The declaration of an application that imports only `@entro314labs/entro-auth/minimal` no longer names types through the core package. Such an application built with `declaration: true`, but its declaration file read `import("@entro314labs/entro-auth-core").AuthContext` and three more, which a package that does not depend on the core cannot resolve: those types were `any` to whoever imported the declaration. The minimal entry now exports the core's types, so they are named through it.
- b9b1290: The OpenAPI reference page shows Entro Auth's padlock mark as its favicon.
- 8449373: Creating an organization runs `afterCreateOrganization` before `afterAddMember` and `afterCreateTeam`. The creator's membership, and the default team, were announced before the organization they belong to, so an application that mirrors them into its own tables had to make the organization row from the member hook. All three still run after every write, and each sees at least what it saw before.
- c37eea6: With `resendStrategy: "reuse"`, an email OTP resend no longer repeats a code that was used or removed before the resend could extend its expiry. It sends a new code instead.
- c37eea6: Email OTP and phone number OTP no longer send a code when a `verification.update.before` database hook blocks it from replacing an earlier code. Before, a send that overlapped an earlier one could deliver a code that was never stored, so it always failed with `INVALID_OTP`. The send now fails with `FAILED_TO_CREATE_VERIFICATION`, or returns the usual reply on endpoints that hide whether an account exists.
- 5ee1a1b: Error messages, the error page and the CLI link to `https://auth.entro314.com`. The CLI's `mcp` command sets up `https://mcp.auth.entro314.com/mcp`, `login` uses `https://demo.auth.entro314.com`, and `ai` installs its agent skills from `entro314-labs/entro-auth`.
- d1c8f6b: Sending a phone number or email OTP no longer fails with `Model "verification" not found in schema` when verification values are kept only in secondary storage. It failed with an adapter that looks a model up to choose the shape of an id; none of the adapters shipped here does, so this concerns an adapter of your own or a community one.
- c37eea6: Phone number sign-in for an account with an unverified number now fails with `FAILED_TO_CREATE_VERIFICATION` when a `verification.create.before` hook keeps the credential proof from being stored. Before, it sent a verification code that could not complete the sign-in.
- 9ba968e: Stop allowed requests from extending the rate-limit window on memory and database storage. Steady traffic below `max` per `window`, such as polling `/get-session` or the device flow polling `/oauth2/token`, no longer gets a 429.
- 3e24f34: The package's README shows its own version and download figures on npm. The badges named an unscoped `entro-auth`, which is not this package, and the version badge led to another package's page.
- 8ca5e3a: No change to the code. Released again so that every package of this version is published under the `latest` tag by the one-step release script.
- 4be672d: With verification kept only in secondary storage, a flow that reserves a verification value fails with the documented error that database-backed verification storage is required. An adapter that looks a model up to choose the shape of an id answered with its own error first; none of the adapters shipped here does.
- 42c936c: `/revoke-session` and `/admin/revoke-user-session` no longer report success when the session survives, such as when a `session.delete.before` hook vetoes the delete or the database read before the delete fails.
- 42c936c: Revoking all of a user's sessions now fails when `secondaryStorage` cannot clean up the cached sessions, after the remaining delete hooks have run. Previously the call reported success, and the cached sessions could keep working until they expired.
- 42c936c: A session cached in `secondaryStorage` without its user no longer breaks `getSession`. The user is now read from the database, where `getSession` previously failed for every request until the cached session expired.
- 70df0c7: The Solid client works with Solid 2 as well as Solid 1 (peer range `^1.0.0 || ^2.0.0`). Solid 2 no longer has `solid-js/store`, which the client's store hook imported, so the hook now keeps the value in a signal, which both versions have. The accessor returns the store's value as before; it is replaced as a whole on each change rather than reconciled field by field. Tested against Solid 2; `@tanstack/solid-start` with Solid 2 is not.
- 63ccba5: Without a database, `signOut()` now returns the provider logout URL with `id_token_hint` after a server restart, reading the ID token from the account cookie when `account.storeAccountCookie` is enabled.
- 46105f1: `getTestInstance` keeps the `fetchOptions` a test passes in `clientOptions`, such as default headers. It replaced them with its own fetch implementation; it now adds that to them.
- a3d96ca: Leave an account's backup codes as they are when a setup is started while two-factor is already on. `twoFactor.enable` then answers without `backupCodes`: the codes are neither replaced, so a setup that is left unfinished no longer invalidates the ones the person saved, nor shown a second time. Codes that were all used are replaced with `generateBackupCodes`. An account that holds none, such as one with only sent codes, is still given codes.
- bb4580d: Entro Auth warns at start-up when two-factor holds provider sign-ins to the second step, a social provider is configured, and `/link-social` is in `disabledPaths`. In that configuration an account with two-factor on can never add a provider: one that is not linked yet is refused at sign-in, and linking from the account is the only other way.
- fcb5f28: A signed-in client can ask which second steps its account has set up. `GET /two-factor/list-methods` (`authClient.twoFactor.listMethods()`, `auth.api.listTwoFactorMethods`) answers `{ methods }` with the list a held sign-in already carried as `twoFactorMethods`, and an empty one while two-factor is off. Until now only a sign-in was told, so a screen that asks "is it you?" had to offer every step the application offers. `loadAccountSecurity` of the Iris package uses it: `identityWays` names the authenticator app only for an account that set one up.
- 46105f1: A provider sign-in finished through the OAuth proxy is held to the second step. The proxy completes the sign-in on its own endpoints (`/callback/:id/oauth-proxy` and the deprecated `/oauth-proxy-callback`), which the two-factor plugin's list of sign-in paths left out, so with the proxy in use an account with two-factor on was signed in by the provider alone.
- abd45ee: Do not let two authenticator app setups that start at the same moment both stand. The call whose setup is not the stored one answers `SETUP_ALREADY_STARTED` (409), before two-factor is turned on. Whether two-factor is on is read from the database, not from a session that may lag behind it, wherever a setup is started, finished or discarded. While it is off a row is an unfinished setup: `enable` starts it over and does not answer `TOTP_ALREADY_ENABLED`, and `verifyTotp` does not mark a setup that was replaced meanwhile. A call that answers 409 leaves nothing of its own stored: when new backup codes are asked for while a setup is being written, the setup stands and answers without `backupCodes`. `generateBackupCodes` reads whether two-factor is on from the database as well. A setup is finished once: a row that was proved and left behind with two-factor off is not turned on again by `verifyTotp`, which answers `TOTP_NOT_ENABLED`; `enable` starts over. A setup whose row was written although the write reported a failure is taken as the call's own.
- a894a9d: Discard an authenticator app setup that was never finished when two-factor is turned on with a sent code. Its backup codes, which the account's owner may never have kept, no longer pass the second step. Whether two-factor is off is read from the database, and any row left while it is off is discarded, including rows from before they recorded whether the setup was finished.
- c37eea6: `update.after` database hooks no longer run when an update matches no record. Before, they ran with `null`, although their type promises the updated record, so hooks that read a field, such as the Stripe plugin's user hook, could throw.
- c37eea6: Fixes to verification storage, usernames and the OAuth provider.
  
  - Email OTP and phone number keep one code per identifier, a resent code survives a wrong guess written back at the same moment, and no code is handed out when a `verification` database hook kept it from being stored. The same holds for password reset, email change, magic link, one-time token, SIWE, passkey and SSO domain-verification records.
  - Session tokens no longer appear in errors logged for a failing secondary storage.
  - Organization: a dynamic role name that is not a single role (one with a comma, for example) is refused with `INVALID_ROLE_NAME`.
  - One Tap accepts the documented `disableSignUp` option.
  - A function default of a field marked `input: false` is resolved even when the request sends a value for it.
  - A unique violation is read from the driver's own code, not from the text of another driver error, and after-commit hooks work across two copies of core.
  - SSO counts a user's providers when it enforces the registration cap.
  - OAuth provider: a realm on the Basic challenge, `invalid_client` for a client ID with characters RFC 6749 does not allow, wrapped unique violations on resources, and overlapping JWKS and client-metadata refreshes that keep the newer result.
- 7c0c022: The `username` plugin now checks usernames on `/update-user` against the session the endpoint resolved, so re-sending your own username with a bearer token no longer fails as already taken. Signed-out `/update-user` calls with a taken username now return 401 like other signed-out calls.
- c37eea6: `verification.update` database hooks now run when verification values are kept in secondary storage, as `verification.create` hooks already did. With `verification.storeInDatabase`, secondary storage now changes only after the database update succeeds, so an update that a hook blocks or that finds no row leaves both stores with the same value.
- 248019b: `auth.api.verifyJWT` throws when the signing keys cannot be read, where it answered `{ payload: null }`. A database that was away gave the same answer as a forged token, so a service that trusted it signed everybody out on a database fault. `null` now means only that the token was checked and refused; catch the error and answer it as a failure of your own.
- a299121: The `verify-totp` call that finishes a two-factor setup now answers what is true afterwards. It answered the user with `twoFactorEnabled: false` and the token of the session it had just replaced, so a client that read the answer showed two-factor as off and held a token that no longer worked. The answer now carries the updated user and the new session's token.
- 46271fc: A closed waitlist lets `auth.api.findOrCreateUser` make an account. The call has no HTTP route, so it is the application's own provisioning, as an administrator's `createUser` is, and it was refused for every new address. The account stays unverified. A sign-up made through `auth.api` is still held to the invitation. The endpoint carries `operationId: "findOrCreateUser"` for a hook of your own to tell it by.
- Updated dependencies [de25385]
- Updated dependencies [0f8d7ab]
- Updated dependencies [2ccd347]
- Updated dependencies [adeaa88]
- Updated dependencies [58cdcad]
- Updated dependencies [3d49f34]
- Updated dependencies [3d49f34]
- Updated dependencies [2ea4915]
- Updated dependencies [f165c71]
- Updated dependencies [26a2c44]
- Updated dependencies [5cbccf3]
- Updated dependencies [fb7ab26]
- Updated dependencies [19850f2]
- Updated dependencies [36fa10e]
- Updated dependencies [0e3b9c6]
- Updated dependencies [6ea3872]
- Updated dependencies [0e3b9c6]
- Updated dependencies [9854901]
- Updated dependencies [2c4874c]
- Updated dependencies [f3e2877]
- Updated dependencies [d3b8f2a]
- Updated dependencies [f91ae71]
- Updated dependencies [78666e1]
- Updated dependencies [fa54cfd]
- Updated dependencies [179f2bf]
- Updated dependencies [0b21ba8]
- Updated dependencies [42c936c]
- Updated dependencies [7e635bc]
- Updated dependencies [e2bcd77]
- Updated dependencies [e69b81b]
- Updated dependencies [b91d155]
- Updated dependencies [c7a7926]
- Updated dependencies [5b5093e]
- Updated dependencies [de9fb2b]
- Updated dependencies [50dfb4a]
- Updated dependencies [36fa10e]
- Updated dependencies [36fa10e]
- Updated dependencies [1f0fd97]
- Updated dependencies [41ebe9a]
- Updated dependencies [73f87f6]
- Updated dependencies [7a3a84f]
- Updated dependencies [3e80e84]
- Updated dependencies [e16087e]
- Updated dependencies [9acad1f]
- Updated dependencies [21caea7]
- Updated dependencies [aa3a30d]
- Updated dependencies [ba26532]
- Updated dependencies [6da60b5]
- Updated dependencies [d46e6ca]
- Updated dependencies [1f46266]
- Updated dependencies [4e13e16]
- Updated dependencies [347e2d5]
- Updated dependencies [4d4196f]
- Updated dependencies [3ddca15]
- Updated dependencies [a9aa12e]
- Updated dependencies [b1a012b]
- Updated dependencies [a7d4b48]
- Updated dependencies [badd3a0]
- Updated dependencies [9442e53]
- Updated dependencies [5ee1a1b]
- Updated dependencies [8b2944c]
- Updated dependencies [cbf3a97]
- Updated dependencies [4dcff54]
- Updated dependencies [ca2b94f]
- Updated dependencies [1904e6f]
- Updated dependencies [efabf96]
- Updated dependencies [2326bad]
- Updated dependencies [42c936c]
- Updated dependencies [1267a9f]
- Updated dependencies [307a0d7]
- Updated dependencies [179f2bf]
- Updated dependencies [93dd5d1]
- Updated dependencies [959a9c6]
- Updated dependencies [676fadf]
- Updated dependencies [dd5b072]
- Updated dependencies [c37eea6]
- Updated dependencies [c37eea6]
- Updated dependencies [a020f5f]
- Updated dependencies [5ee1a1b]
- Updated dependencies [be4ca72]
- Updated dependencies [98fed80]
  - @entro314labs/entro-auth-core@1.8.0
  - @entro314labs/entro-auth-call@1.8.0
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0
  - @entro314labs/entro-auth-kysely-adapter@1.8.0
  - @entro314labs/entro-auth-fetch@1.8.0
  - @entro314labs/entro-auth-memory-adapter@1.8.0

## 1.8.0-rc.14

### Patch Changes

- 887fef2: The client's JSON parser prefixes its errors and warnings with `[entro-auth]` instead of `[better-json]`.
- 21b2cd0: The OpenAPI reference page shows Entro Auth's padlock mark as its favicon instead of Better Auth's.
- Updated dependencies [887fef2]
- Updated dependencies [67f3ab7]
- Updated dependencies [67f3ab7]
- Updated dependencies [5812277]
- Updated dependencies [887fef2]
- Updated dependencies [887fef2]
  - @entro314labs/entro-auth-call@1.8.0-rc.14
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.14
  - @entro314labs/entro-auth-fetch@1.8.0-rc.14
  - @entro314labs/entro-auth-core@1.8.0-rc.14
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-rc.14
  - @entro314labs/entro-auth-memory-adapter@1.8.0-rc.14

## 1.8.0-rc.13

### Minor Changes

- f3388cb: The JWT plugin signs with ML-DSA (`ML-DSA-44`, `ML-DSA-65`, `ML-DSA-87`, RFC 9964), a post-quantum signature, in `keyPairConfig` or `keyPairConfigs`. Its keys are published in the JWKS with `kty: "AKP"`, and an OAuth provider resource can pin its tokens to one with `signingAlgorithm`. It needs a runtime whose Web Crypto API supports ML-DSA (Node.js 24.7.0 or later, Deno 2.8.2 or later, or Cloudflare Workers with the `webcrypto_modern_algorithms` compatibility flag); on any other the plugin refuses to start.
- 4eb4700: Every package now requires Node.js 24.7.0 or later on Node.js, the first release whose Web Crypto API has ML-DSA; Node.js 22 is no longer supported or tested. The CLI required 22.12. Bun, Deno and Cloudflare Workers are unaffected.
- e57df15: Entro Auth no longer depends on `better-call`, `@better-fetch/fetch` or `@better-auth/utils`. They are part of this repository now: `@entro314labs/entro-auth-call` (from better-call 1.4.6) and `@entro314labs/entro-auth-fetch` (from @better-fetch/fetch 1.3.3) are released with the other packages, and the utilities are `@entro314labs/entro-auth-core/utils/<name>` (`hash`, `otp`, `hmac`, `hex`, `random`, `password`, `base64`, …). Their exports keep their names (`APIError`, `createEndpoint`, `betterFetch`, `createHash`, …).
  
  An application that imports one of the three packages by name has to import the new one instead: `APIError` from `better-call` is a different class from the one the library throws now, so `instanceof` and type checks against it no longer match. Remove `better-call` and `@better-fetch/fetch` from your dependencies, and `resolutions`/`overrides` that pin them, once nothing imports them.

### Patch Changes

- 4807a38: The JWT plugin's JWKS no longer gives a key minted for `keyPairConfigs` the curve of `keyPairConfig`. With `keyPairConfig: { alg: "EdDSA", crv: "Ed25519" }`, an RSA or ML-DSA key provisioned for a pinned `signingAlgorithm` was published with `crv: "Ed25519"`; it is now published without `crv`.
- e57df15: Error messages, the error page and the CLI link to this fork's site, `https://auth.entro314.com`, instead of better-auth.com. The CLI's `mcp` command sets up `https://mcp.auth.entro314.com/mcp`, `login` uses `https://demo.auth.entro314.com`, and `ai` installs its agent skills from `entro314-labs/entro-auth`.
- Updated dependencies [96a1a23]
- Updated dependencies [4eb4700]
- Updated dependencies [e57df15]
- Updated dependencies [e57df15]
  - @entro314labs/entro-auth-call@1.8.0-rc.13
  - @entro314labs/entro-auth-core@1.8.0-rc.13
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.13
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-rc.13
  - @entro314labs/entro-auth-memory-adapter@1.8.0-rc.13
  - @entro314labs/entro-auth-fetch@1.8.0-rc.13

## 1.8.0-rc.12

### Patch Changes

- 79ca663: Admin `updateUser` no longer rejects a user's unchanged username as already taken when the username plugin is enabled. Giving another user the acting admin's username now returns `USERNAME_IS_ALREADY_TAKEN` instead of a database error.
- 0abf312: Sending a phone number or email OTP no longer fails with `Model "verification" not found in schema` when verification values are kept only in secondary storage. It failed with an adapter that looks a model up to choose the shape of an id; none of the adapters shipped here does, so this concerns an adapter of your own or a community one.
- e39f5f6: The package's README shows its own version and download figures on npm. The badges named an unscoped `entro-auth`, which is not this package, and the version badge led to another package's page.
- 4df164a: With verification kept only in secondary storage, a flow that reserves a verification value fails with the documented error that database-backed verification storage is required. An adapter that looks a model up to choose the shape of an id answered with its own error first; none of the adapters shipped here does.
- @entro314labs/entro-auth-core@1.8.0-rc.12
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.12
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-rc.12
  - @entro314labs/entro-auth-memory-adapter@1.8.0-rc.12

## 1.8.0-rc.11

### Patch Changes

- 77569b5: The declaration of an application that imports only `@entro314labs/entro-auth/minimal` no longer names types through the core package. Such an application built with `declaration: true`, but its declaration file read `import("@entro314labs/entro-auth-core").AuthContext` and three more, which a package that does not depend on the core cannot resolve: those types were `any` to whoever imported the declaration. The minimal entry now exports the core's types, so they are named through it.
- @entro314labs/entro-auth-core@1.8.0-rc.11
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.11
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-rc.11
  - @entro314labs/entro-auth-memory-adapter@1.8.0-rc.11

## 1.8.0-rc.10

### Patch Changes

- cb6e12c: A package that exports its auth instance builds with `declaration: true`. Under TypeScript 7 and a strict install (pnpm), `export const auth = entroAuth(...)` failed with TS2883 or TS4023 as soon as a plugin was configured, because the type of the instance named types of `zod`, `better-call` and `@simplewebauthn/server` that our packages did not export; the way out was to add `zod` to the application or to keep the instance private. The main package now exports the `zod` types an instance names, the core package exports `SchemaCheck`, the passkey package exports the three WebAuthn JSON types its endpoints answer with, the agent-auth package exports `BatchResponseItem`, and the device authorization endpoint no longer carries a `better-call` type that cannot be named. `@entro314labs/entro-auth-opsisid` now lists `better-call` as a peer dependency, as the other plugin packages do, where it used to carry a private copy of its types.
- a138333: A field declared as a list of literals takes only a value from the list. `type: ["free", "paid"]` typed the field and nothing checked it, so a request could store any string in it through `/update-user` or sign-up. Such a value is now refused with 400 `VALIDATION_ERROR`; `null` and a missing value are as before. A value from a provider's `mapProfileToUser` or `getAccountFields` is held to the list too.
- fb871f6: A signed-in client can ask which second steps its account has set up. `GET /two-factor/list-methods` (`authClient.twoFactor.listMethods()`, `auth.api.listTwoFactorMethods`) answers `{ methods }` with the list a held sign-in already carried as `twoFactorMethods`, and an empty one while two-factor is off. Until now only a sign-in was told, so a screen that asks "is it you?" had to offer every step the application offers. `loadAccountSecurity` of the Iris package uses it: `identityWays` names the authenticator app only for an account that set one up.
- Updated dependencies [213a2be]
- Updated dependencies [cb6e12c]
  - @entro314labs/entro-auth-core@1.8.0-rc.10
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-rc.10
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.10
  - @entro314labs/entro-auth-memory-adapter@1.8.0-rc.10

## 1.8.0-rc.9

### Patch Changes

- 2817297: A closed waitlist lets `auth.api.findOrCreateUser` make an account. The call has no HTTP route, so it is the application's own provisioning, as an administrator's `createUser` is, and it was refused for every new address. The account stays unverified. A sign-up made through `auth.api` is still held to the invitation. The endpoint carries `operationId: "findOrCreateUser"` for a hook of your own to tell it by.
- @entro314labs/entro-auth-core@1.8.0-rc.9
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.9
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-rc.9
  - @entro314labs/entro-auth-memory-adapter@1.8.0-rc.9

## 1.8.0-rc.8

### Minor Changes

- ae332d0: An `accountEvents` plugin tells another service when a session ends or an account is deleted. Each event is one signed POST (Standard Webhooks: `webhook-id`, `webhook-timestamp`, `webhook-signature`), so a backend that exchanged a token from here for a session of its own can end that session too. A delivery the receiver does not take is logged and never fails the request that caused it.
- fc4de49: The `additionalEmails` plugin lets an account hold more verified addresses than the one it signs in with. An application that decided a claim by any address a person had proven could only check the one. An address is added by a code sent to it, belongs to one account at most, and is never read by sign-in, password reset or provider linking. `auth.api.listVerifiedEmails` returns an account's proven addresses for server code. When an account's sign-in address is verified, that address is taken off any other account that held it as an additional one.
- 8fe0c2c: An invitation that ran out is listed as `"expired"`. `listInvitations` reported it as `"pending"` for ever, and `listUserInvitations` offered the invited person one they could no longer accept; that list now leaves it out. The status is worked out when the list is read and the stored status stays `"pending"`. `getFullOrganization` reports it the same way. `InvitationStatus` gains `"expired"`, so a `switch` over an invitation's status that had to be exhaustive needs the new case.
- 12be881: `organization({ confirmSoleOwnerDeletion: true })` holds the deletion of an account that is an organization's only owner. Leaving, removal and demotion were refused for the last holder of the creator role, and deleting the account went round all three. With the option, `deleteUser` and its emailed link answer 409 `YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION` with the organizations, until the person accepts each through `organization.acknowledgeSoleOwnerDeletion`. Off by default.
- f7392b7: The `outbox` plugin keeps work that follows something the library did until it is done. A hook that failed after the library's write left the two sides apart, and could not say so without failing a request that had succeeded. `auth.api.enqueueOutboxEvent` records an event under an idempotency key, a handler does the work after the response, a failure is retried with a growing wait, and `auth.api.deliverOutbox` runs the retries from a schedule. With it, `accountEvents` sends a refused delivery again under the same `webhook-id`. Events are delivered at least once and in no order; without a database a handler is called once and nothing is kept.
- 3ee35de: Going back to a provider that is already linked no longer needs a fresh session. Asking for more scopes goes through `linkSocial`, which wants a session that signed in recently, so a person granting one more permission was sent to sign in again. For a provider the account already has exactly one link to, the request is let through and bound to that account: if the provider comes back with another account, or the account was unlinked meanwhile, the callback refuses with the new `account_does_not_match` and changes nothing. Linking a provider that is not linked, a second account of the same provider, and linking with an `idToken` need a fresh session as before.
- 8ae4f47: `emailAndPassword.allowSetPassword` serves `POST /set-password`: a first password for an account that has none, from a fresh session. `setPassword` stays server-only, so an account screen had to go through a route of the application's own. The new route is off by default, refuses a session older than `session.freshAge` and an account that already has a password, and is held to the password length limits, the Have I Been Pwned check and the rate limit of the other password routes.
- 3235928: Server code can read the user directory and provision an account through `auth.api`: `findUserById`, `findUserByEmail`, `findUsers`, `countUsers` and `findOrCreateUser`. They have no HTTP route. An application that only needed "list my users" or "the account under this address, made if missing" had to take the admin plugin or reach into `$context.internalAdapter`. `findOrCreateUser` survives two calls at once for the same new address, never marks the address verified, and passes on a refusal from `validateUserInfo`, a `user.create.before` hook or the waitlist.
- 7c29379: `user.imageValidator` decides which addresses a profile picture may have. A signed-in person could set `image` to any address through `/update-user`, which breaks a page that renders it through an image optimizer with an allow-list. It takes a Standard Schema: a request that sets a refused picture is answered 400 `VALIDATION_ERROR`, and a refused picture from a provider is left out while the sign-in goes on. Nothing changes without the option.

### Patch Changes

- f61fac7: An invitation whose email cannot be sent fails and stores nothing. A `sendInvitationEmail` that threw was logged and the inviter was answered as if the email had left, with a pending invitation holding a seat that nobody could accept. `inviteMember` now answers 500 `INVITATION_EMAIL_NOT_SENT`, removes the invitation it made (a failed resend keeps the earlier one and its date) and does not run `afterCreateInvitation`. With a background task handler the request is answered before the send ends, as before.
- 6dcf9ef: A token refused for its issuer or audience is logged at warn level, with the value it carries and the one the server expects. It was a debug line, so two processes given `baseURL` with and without a trailing slash refused each other's tokens with nothing in the logs. The JWT page now says that both claims are `baseURL` exactly as written.
- b518971: `getJwt` drops its kept token when the client's session changes to another person or ends. A sign-in as somebody else in another tab made no request in this one, so the token went on naming the previous person until it ran out; an application had to call `forgetJwt()` itself on a session change.
- 642ae31: `listAccounts` returns the provider account in database-free mode on every server instance. Without a database the account lives in a signed cookie, and only the instance that handled the sign-in listed it; any other one, which on serverless is every later request, answered an empty list. The account comes back without its tokens, as a stored one does.
- de82968: Creating an organization runs `afterCreateOrganization` before `afterAddMember` and `afterCreateTeam`. The creator's membership, and the default team, were announced before the organization they belong to, so an application that mirrors them into its own tables had to make the organization row from the member hook. All three still run after every write, and each sees at least what it saw before.
- 9e0a628: `auth.api.verifyJWT` throws when the signing keys cannot be read, where it answered `{ payload: null }`. A database that was away gave the same answer as a forged token, so a service that trusted it signed everybody out on a database fault. `null` now means only that the token was checked and refused; catch the error and answer it as a failure of your own.
- Updated dependencies [5c129b3]
- Updated dependencies [8ae4f47]
- Updated dependencies [7c29379]
  - @entro314labs/entro-auth-memory-adapter@1.8.0-rc.8
  - @entro314labs/entro-auth-core@1.8.0-rc.8
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.8
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-rc.8

## 1.8.0-rc.7

### Minor Changes

- 730438f: A `sessionHint` plugin keeps a cookie a page's script can read beside the session cookie, and `sessionHintClient` adds `authClient.hasSessionHint()`. A page that is the same for every visitor can ask for the session only where a browser was signed in, so a visitor who never signed in costs no `/get-session` request.

### Patch Changes

- fcc3dc7: Protecting an endpoint with the captcha plugin now protects the older name it still answers under. `/forget-password/email-otp`, the email code plugin's earlier name for `/email-otp/request-password-reset`, mailed password codes without a token when only the current name was listed in `endpoints`.
- @entro314labs/entro-auth-core@1.8.0-rc.7
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.7
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-rc.7
  - @entro314labs/entro-auth-memory-adapter@1.8.0-rc.7

## 1.8.0-rc.6

### Patch Changes

- 88941a0: The Captcha plugin's client side has a Turnstile widget for a page of your own. `createTurnstileWidget(element, { siteKey })` from `client/plugins` loads Cloudflare's script once, renders the widget out of sight unless the visitor has to do something, and `take()` gives a fresh token as the request's headers, asking for the next one straight away. A failure rejects with a `code` (`CAPTCHA_WIDGET_FAILED`, `CAPTCHA_WIDGET_TIMEOUT`, `CAPTCHA_WIDGET_REMOVED`) for the form to put in its own words.
- 826f1b9: The JWT client plugin keeps the token an application sends its own API. `authClient.getJwt()` answers the token asked from the session at `/token`, kept until shortly before it runs out (`renewBefore`, 30 seconds by default), with one request shared by calls made together. It answers `null` when nobody is signed in and throws when the server cannot be asked, so a failing server is not mistaken for being signed out. The kept token is dropped after any request of the client that changes something, and by `forgetJwt()`.
- @entro314labs/entro-auth-core@1.8.0-rc.6
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.6
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-rc.6
  - @entro314labs/entro-auth-memory-adapter@1.8.0-rc.6

## 1.8.0-rc.5

### Minor Changes

- 1d1d95a: The Captcha plugin can serve a hosted challenge page for native apps. With `challengePage: { siteKey }` on a Cloudflare Turnstile configuration, `GET /captcha/challenge` answers a page that runs the widget and hands its token to the web view showing it; `readCaptchaChallengeMessage`, `CAPTCHA_CHALLENGE_PATH`, `CAPTCHA_CHALLENGE_RESET_SCRIPT` and `CAPTCHA_RESPONSE_HEADER` are exported from `client/plugins` for the app's side. Until now an app without a browser had no way to answer a captcha the server asked for.

### Patch Changes

- @entro314labs/entro-auth-core@1.8.0-rc.5
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.5
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-rc.5
  - @entro314labs/entro-auth-memory-adapter@1.8.0-rc.5

## 1.8.0-rc.4

### Patch Changes

- 3e09550: Entro Auth warns at start-up when two-factor holds provider sign-ins to the second step, a social provider is configured, and `/link-social` is in `disabledPaths`. In that configuration an account with two-factor on can never add a provider: one that is not linked yet is refused at sign-in, and linking from the account is the only other way.
- @entro314labs/entro-auth-core@1.8.0-rc.4
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.4
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-rc.4
  - @entro314labs/entro-auth-memory-adapter@1.8.0-rc.4

## 1.8.0-rc.3

### Patch Changes

- @entro314labs/entro-auth-core@1.8.0-rc.3
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.3
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-rc.3
  - @entro314labs/entro-auth-memory-adapter@1.8.0-rc.3

## 1.8.0-rc.2

### Patch Changes

- No change to the code. Released again so that every package of this version is published under the `latest` tag by the one-step release script.
- @entro314labs/entro-auth-core@1.8.0-rc.2
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.2
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-rc.2
  - @entro314labs/entro-auth-memory-adapter@1.8.0-rc.2

## 1.8.0-rc.1

### Minor Changes

- 62ef843: With a server-side session store, generating two-factor backup codes now requires a session that is still active in the store, like the other sensitive routes, so sessions created from API keys with `enableSessionForAPIKeys` are refused.

### Patch Changes

- 62ef843: The server-issued ID token nonce endpoint, which One Tap also uses, now fails with `FAILED_TO_CREATE_VERIFICATION` when a `verification.create.before` hook keeps the nonce from being stored, instead of returning a nonce that sign-in would reject.
- 62ef843: With `resendStrategy: "reuse"`, an email OTP resend no longer repeats a code that was used or removed before the resend could extend its expiry. It sends a new code instead.
- 62ef843: Email OTP and phone number OTP no longer send a code when a `verification.update.before` database hook blocks it from replacing an earlier code. Before, a send that overlapped an earlier one could deliver a code that was never stored, so it always failed with `INVALID_OTP`. The send now fails with `FAILED_TO_CREATE_VERIFICATION`, or returns the usual reply on endpoints that hide whether an account exists.
- 62ef843: Phone number sign-in for an account with an unverified number now fails with `FAILED_TO_CREATE_VERIFICATION` when a `verification.create.before` hook keeps the credential proof from being stored. Before, it sent a verification code that could not complete the sign-in.
- 62ef843: `update.after` database hooks no longer run when an update matches no record. Before, they ran with `null`, although their type promises the updated record, so hooks that read a field, such as the Stripe plugin's user hook, could throw.
- 62ef843: Bring in the fixes Better Auth released in 1.7.28 and merged to its `next` branch through 2026-11-25.
  
  - Email OTP and phone number keep one code per identifier, a resent code survives a wrong guess written back at the same moment, and no code is handed out when a `verification` database hook kept it from being stored. The same holds for password reset, email change, magic link, one-time token, SIWE, passkey and SSO domain-verification records.
  - Session tokens no longer appear in errors logged for a failing secondary storage.
  - Organization: a dynamic role name that is not a single role (one with a comma, for example) is refused with `INVALID_ROLE_NAME`.
  - One Tap accepts the documented `disableSignUp` option.
  - A function default of a field marked `input: false` is resolved even when the request sends a value for it.
  - A unique violation is read from the driver's own code, not from the text of another driver error, and after-commit hooks work across two copies of core.
  - SSO counts a user's providers when it enforces the registration cap.
  - OAuth provider: a realm on the Basic challenge, `invalid_client` for a client ID with characters RFC 6749 does not allow, wrapped unique violations on resources, and overlapping JWKS and client-metadata refreshes that keep the newer result.
- 62ef843: `verification.update` database hooks now run when verification values are kept in secondary storage, as `verification.create` hooks already did. With `verification.storeInDatabase`, secondary storage now changes only after the database update succeeds, so an update that a hook blocks or that finds no row leaves both stores with the same value.
- Updated dependencies [62ef843]
- Updated dependencies [62ef843]
  - @entro314labs/entro-auth-core@1.8.0-rc.1
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-rc.1
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-rc.1
  - @entro314labs/entro-auth-memory-adapter@1.8.0-rc.1

## 1.8.0-beta.15

### Minor Changes

- 829cecc: The i18n plugin translates an error that a before hook throws, such as the two-factor plugin's refusal of `/renew-session`. Such an error ended the request before any after hook ran, and translation is an after hook, so it stayed in English over HTTP and for `auth.api` calls alike. `alsoOnRefusal`, exported from `@entro314labs/entro-auth/api`, marks an after hook to run for a request that a before hook refused; other after hooks keep out of it, as before.
- 4cf4177: The i18n plugin translates a refusal given before any endpoint ran: the rate limiter's 429 and the origin check's errors. The rate limiter's answer now carries the code `TOO_MANY_REQUESTS` beside its message. A plugin's `onResponse` is called with the request as a third argument, and is now called for the rate limiter's answer as well. For these refusals the i18n plugin can tell the language from the `header` and `cookie` strategies only.
- ef30781: Turning two-factor on or off no longer ends what was issued in the session. `twoFactor.enable` when it takes effect at once, the first authenticator or sent code that finishes a setup, a passkey that finishes one, and `twoFactor.disable` now renew the session that asked: a new token, the same id and expiry. Before, they ended it and started another, which cut off OAuth access tokens issued in it. `session.update` database hooks fire there now in place of `session.create` and `session.delete`, and the session keeps its expiry. `renewSessionAfterChange` is exported from the two-factor plugin for plugins that change an account's second step.
- 318e8de: A provider is no longer linked to an account with two-factor on by signing in with it. The link was made before the second step, so a sign-in that never passed it still left the provider on the account. Where provider sign-ins are held to the second step (the default), a first sign-in with a provider, One Tap or SSO to such an account is refused with the new code `PROVIDER_NOT_LINKED` (403) and writes nothing: a redirecting sign-in ends at the error page with `error=PROVIDER_NOT_LINKED`. The person signs in a way the account already has and links the provider with `linkSocial`. Accounts without two-factor, providers already linked, `enforceOn: "credentials"` and an SSO `resolveUser` behave as before. Every locale pack translates the new code.
- f3b8497: Add the `waitlist` plugin: invitation-only sign-up with a list of the people who asked. `authClient.waitlist.join({ email })` adds an address to the list and answers the same for any address. `inviteToWaitlist` invites one, on the list or not, through your `sendInvitation`; with `listWaitlist` and `removeFromWaitlist` it is callable from server code through `auth.api`, and over HTTP for the users your `canManage` lets through. `authClient.waitlist.acceptInvitation({ token })` opens the invitation in the browser, which may then create an account for the invited address in any way your application offers; a client without cookies sends the token in the `x-invitation-token` header, and a provider sign-in started from a native app carries the invitation to its callback. Every other request that would create an account is refused with `INVITATION_REQUIRED`; the rule is held where a user is created, so it covers every way in. `signUp: "open"` lets anyone sign up while the list goes on working. It adds a `waitlist` table: run the migration or regenerate your schema.

### Patch Changes

- da73cf4: The `error` of `authClient.$fetch` is typed with the server's `code` and `message`. It was `unknown` beyond `status` and `statusText`, though the body carries both, so a caller had to name an error type to read them. A call that names its own error type keeps it.
- f30ca4e: Every refusal of the email OTP plugin now carries a code. Eight were raised with a message alone, so a client could not tell them apart and the i18n plugin could not translate them: `SEND_VERIFICATION_NOT_IMPLEMENTED`, `INVALID_OTP_TYPE`, `OTP_IS_HASHED`, `CHANGE_EMAIL_WITH_OTP_DISABLED`, `EMAIL_IS_THE_SAME`, `CURRENT_EMAIL_OTP_REQUIRED`, `EMAIL_ALREADY_IN_USE` and `OTP_VERIFICATION_FAILED`. Their messages and statuses are unchanged, and every locale pack translates them.
- 4d567db: `getTestInstance` keeps the `fetchOptions` a test passes in `clientOptions`, such as default headers. It replaced them with its own fetch implementation; it now adds that to them.
- 4d567db: A provider sign-in finished through the OAuth proxy is held to the second step. The proxy completes the sign-in on its own endpoints (`/callback/:id/oauth-proxy` and the deprecated `/oauth-proxy-callback`), which the two-factor plugin's list of sign-in paths left out, so with the proxy in use an account with two-factor on was signed in by the provider alone.
- Updated dependencies [4cf4177]
- Updated dependencies [318e8de]
  - @entro314labs/entro-auth-core@1.8.0-beta.15
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-beta.15
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-beta.15
  - @entro314labs/entro-auth-memory-adapter@1.8.0-beta.15

## 1.8.0-beta.14

### Minor Changes

- b5e5e5e: The Apple provider signs its own client secret. Pass `signingKey: { teamId, keyId, privateKey }` (the contents of the `.p8` file) in place of `clientSecret`, and the secret Apple asks for is signed when a token request needs one, reused for a day, and signed again before it ends. An application no longer has to sign the JWT itself with `jose`, or replace it before Apple's six-month limit. A `clientSecret` passed in is still sent as it is.
- 5bc9bdb: Changing an account's email now needs a fresh session unless the current address confirms the change. `/change-email` without `sendChangeEmailConfirmation`, and `/email-otp/request-email-change` without `changeEmail.verifyCurrentEmail`, proved the change from the new address alone, so any live session, however old, could move the account to an address of its holder's choosing and reset the password from there. Those requests are now refused with `SESSION_NOT_FRESH` (403) when the session signed in longer ago than `session.freshAge`. Where the current address confirms, by link or by code, nothing changes.
- 9925b2b: `/delete-user` now answers 403 `SESSION_NOT_FRESH` when no password is given and the session is not fresh. It answered 400 `SESSION_EXPIRED`, a code no other endpoint used for the same condition, so a client could not handle "sign in again first" in one place. A client that matched `SESSION_EXPIRED` on delete should match `SESSION_NOT_FRESH`. The `SESSION_EXPIRED` code stays defined, with its translations, but nothing in the library returns it any more.
- 463da57: `generate --if-not-exists` writes SQL that can be run again: `CREATE TABLE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS` and `CREATE INDEX IF NOT EXISTS`. It suits a project that keeps one schema file and applies it on every deploy. The flag is for the built-in Kysely adapter on PostgreSQL; other databases, which cannot add a column only when it is missing, and other adapters are refused with a message. `getMigrations` takes the same choice as `ifNotExists`.
- daec86e: `internalAdapter.renewSession(token)` gives a live session a new token and makes it fresh, keeping its id and expiry. A plugin that has just had the person prove who they are can use it in place of creating a session and deleting the old one, which ends everything issued in the old session. It resolves null, and changes nothing, for a session that is unknown, expired or revoked, when another call renewed it first, or when a `session.update.before` hook refuses.
- a27545c: `database: { db | dialect, type, datesAsStrings: true }` lets Entro Auth share a database client that hands timestamps over as strings and takes them as strings, such as a postgres-js client with a pass-through `timestamptz` type. Until now such a client had to be kept apart from Entro Auth's: a `Date` parameter made it throw, which surfaced as `FAILED_TO_CREATE_USER`. With the option, values and conditions are sent as ISO 8601 strings and the strings read back become dates, including PostgreSQL's own text form (`2026-11-25 10:00:00.123456+00`).
- 559ba46: `/link-social` now needs a fresh session. Linking a provider adds a way of signing in to the account, and until now any live session could start it, however long ago it signed in, while unlinking already wanted a fresh one. A session older than `session.freshAge` (one day by default) is refused with `SESSION_NOT_FRESH` (403); sign the user in again and retry. This includes a re-link that only asks an already linked provider for more scopes. `assertFreshSession` is exported from `@entro314labs/entro-auth/api` for endpoints that want the same check only some of the time.
- f5ce0c0: An account screen can now list where the account is signed in, and sign one of those places out, without handling session tokens. `GET /list-devices` (`authClient.listDevices()`) returns the account's active sessions by id, with `current`, `userAgent`, `ipAddress` and their dates, and no token, so it takes any live session where `/list-sessions` needs a fresh one. `/revoke-session` now takes `{ id }` as well as `{ token }`; an id is looked up among the caller's own sessions, so another account's id does nothing.
- f565f80: A signed-in user can make their session fresh again without signing in a second time. `POST /renew-session` (`authClient.renewSession({ password })`) takes the account's password, and the email OTP plugin adds `POST /email-otp/renew-session` (`authClient.emailOtp.renewSession({ otp })`) for a sign-in code sent to the account's own address. Both give the session a new token and keep its id and expiry, so what was issued in it stays valid, and both are rate limited as sign-in is.
- 5a32f31: Two-factor now holds back every way of signing in, not only a password. An account with two-factor on could be signed in to with an emailed code, a magic link, a social or SSO provider, One Tap, Sign-In with Ethereum or a phone code without the second step, so control of the mailbox or of a provider account with the same verified address was enough. Those are held back by default. A method that answers in JSON answers `twoFactorRedirect`; one that answers with a redirect keeps it and adds `twoFactorRedirect=true` to the address, which the page there has to act on. `twoFactor({ enforceOn: "credentials" })` keeps the earlier scope. An application that gated those paths itself should remove its gate or set that option.
- cd6e5d1: A second-factor code checked for a session that is already signed in now counts toward the account's lockout when it is wrong, and renews the session when it is right. `/two-factor/verify-totp`, `/two-factor/verify-otp` and `/two-factor/verify-backup-code` accepted such a request without counting failures, so a stolen session could guess the code with no limit but the rate limit. A right code from a signed-in session of an account with two-factor on now renews the session and answers with its new token, which gives such an account a step-up that does not need a second sign-in. It is the same session under a new token, so what was issued in it (an OAuth grant, for one) stays valid; the old token stops working, and a client that keeps the session token itself (a bearer token) must take the new one from the response.
- 8e29b0b: With `allowPasswordless`, managing two-factor without a password now needs a fresh session. An account with no password could turn two-factor on or off, read the authenticator's key (`/two-factor/get-totp-uri`) and replace its backup codes from any live session, however long ago it signed in. Where no password is asked for, a session older than `session.freshAge` is now refused with `SESSION_NOT_FRESH` (403). An account with two-factor on gets a fresh session by checking a code (`verifyTotp`, `verifyOtp`, `verifyBackupCode`); others sign in again. Accounts that have a password are unchanged.
- edd7646: A sign-in held back for two-factor that answers with a redirect names the steps the account can take: `twoFactorMethods=totp,otp` beside `twoFactorRedirect=true`, the same list a JSON answer carries. The Expo client's `signIn.social` passes it on as `twoFactorMethods` in its data.
- f565f80: An account with two-factor on is refused by `/renew-session` and `/email-otp/renew-session` with the new code `SECOND_FACTOR_REQUIRED` (403): one factor does not renew a session that two were needed to start. It checks a code of its second step instead, which renews the session as well. Every locale pack translates the new code.

### Patch Changes

- b019ec9: Stop a password set at an unverified sign-up from being inherited by whoever later verifies the address. With `requireEmailVerification` on, a sign-up for an address that already has an unverified account now compares the two passwords: if they differ, the account's pending password is removed, so the address's owner verifies an account with no password and sets one by resetting it; if they match, nothing changes. That sign-up is also sent the verification email a new sign-up gets, where it used to get none. Before this, someone could sign up with another person's address and their own password, and that password kept working once the owner verified the address. Accounts whose address is verified are not affected, and the response is the same as before.
- 1b6db14: The Solid client works with Solid 2 as well as Solid 1 (peer range `^1.0.0 || ^2.0.0`). Solid 2 no longer has `solid-js/store`, which the client's store hook imported, so the hook now keeps the value in a signal, which both versions have. The accessor returns the store's value as before; it is replaced as a whole on each change rather than reconciled field by field. Tested against Solid 2; `@tanstack/solid-start` with Solid 2 is not.
- Updated dependencies [b5e5e5e]
- Updated dependencies [daec86e]
- Updated dependencies [a27545c]
  - @entro314labs/entro-auth-core@1.8.0-beta.14
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-beta.14
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-beta.14
  - @entro314labs/entro-auth-memory-adapter@1.8.0-beta.14

## 1.8.0-beta.13

### Patch Changes

- a6c978b: `verifyJWT` again accepts a valid token when no base URL is resolved and `jwt.issuer` and `jwt.audience` are unset. It skips the issuer and audience checks and logs a warning, as documented, where jose 6.2.18 had started rejecting such tokens.
- Updated dependencies [42f78cc]
- Updated dependencies [cfbea94]
  - @entro314labs/entro-auth-core@1.8.0-beta.13
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-beta.13
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-beta.13
  - @entro314labs/entro-auth-memory-adapter@1.8.0-beta.13

## 1.8.0-beta.12

### Minor Changes

- 3a4898a: Add `session.cookieCache.claims`: derived claims, such as the person's role in their active organization, carried in the cookie cache and read without a database by `getCookieCache`.
- ca0f049: Let `internalAdapter.updateUser` take a guard: `updateUser(userId, data, { where, missed })` makes the update conditional on the row, checked by the write itself in one statement, and throws what `missed` returns when the row no longer holds it. Nothing is written then and no database hook runs after. A plugin that decided on the row's state can so make a write that lands late change nothing.
- 6a63dd7: Add `passkey({ secondFactor: true })`: a passkey of the account, such as a security key, can take the two-factor plugin's second step after a password. `authClient.passkey.verifySecondFactor()` takes it, and an account whose only second step is a passkey turns two-factor on in two calls: `twoFactor.enable({ method: "passkey" })` answers backup codes, and using the passkey while signed in is what turns it on. The sign-in answer carries `twoFactorBackupCodes`, so a client knows whether to offer a backup code. The last passkey of such an account cannot be deleted while nothing else can take the step. `passkey({ disableSignIn: true })` refuses sign in by passkey alone, for keys that are a second step and nothing else. With `secondFactor` on, a passkey sign in to an account that has two-factor on and a password must have verified its user (a PIN, a fingerprint or a face); a key that was only touched answers `USER_VERIFICATION_REQUIRED`. Registering a passkey with `createSession` from a request that is not signed in follows the same rule. Signed in, `passkey.verifySecondFactor()` answers `SETUP_NOT_STARTED` when there is no passkey setup to finish. Two setups started at the same moment do not both stand: the call whose setup is not the stored one answers `SETUP_ALREADY_STARTED`. Removing a passkey and finishing a passkey setup claim the account for the moment they take, so one happens at a time; a call that finds the account claimed answers `SECOND_FACTOR_CHANGE_IN_PROGRESS` (409) and can be sent again. A passkey whose delete the database does not confirm answers `PASSKEY_REMOVAL_PENDING` (503): its removal stays announced, it no longer counts as a passkey of the account, and the next change tries again.
- 2a01305: Make changes to one account's two-factor one at a time. `twoFactor.enable`, `twoFactor.disable`, `generateBackupCodes`, and `verifyTotp` and `verifyOtp` when they finish a setup or turn two-factor on, claim the account first, as removing a passkey and finishing a passkey setup do. A second request that arrives meanwhile answers `SECOND_FACTOR_CHANGE_IN_PROGRESS` (409) and can be sent again. Two requests of the same person could otherwise start a setup over between another's proof and its turn-on, or finish one while two-factor was being turned off, and leave two-factor on over an app nobody proved. Signing in is not claimed. The error code moves from the passkey plugin to the two-factor plugin, with `withTwoFactorClaim`. A claim lasts 30 seconds, and a write that lands after its claim has run out changes nothing: whether two-factor is on is written with the claim checked by the write itself, writes to the two-factor row are guarded on what they were decided on, and a passkey's removal is announced in the claim so that the next holder finishes it before it counts any. A change that ran out of time answers `SECOND_FACTOR_CHANGE_TIMED_OUT` (409). A signed-in call takes the claim before it spends a sent code or a passkey challenge, so the same answer can be sent again. The claim is a new member of the user row, `twoFactorClaim`, taken by one guarded write, so it holds on every database, id strategy and storage setup. This is a schema change: run the migration, or regenerate your schema, before deploying, because every change to two-factor writes it. Taking and releasing it moves the user's `updatedAt`. An adapter without `incrementOne` gets the same through a guarded `updateMany`, which has to be one conditional write. A value in the member that is not a running claim is taken over, so nothing can hold an account for good.
- 163ef46: Make `userId` unique in the `twoFactor` table: an account holds one two-factor row, so two setups started at the same moment cannot both be written. This is a schema change: a unique index named `twoFactor_userId_unique`. Run the migration (or regenerate your schema) to add it to an existing database; it fails if an account already holds two rows, which a concurrent `enable` could leave before, so delete the extra rows first. A new database no longer gets the plain `twoFactor_userId_idx` index; an existing one keeps it beside the new one. A database that has not been migrated behaves as before.

### Patch Changes

- 42bf00b: `accountInfo({ query: { useAccountCookie: true } })` no longer fails with `[query] Invalid input` when called over HTTP, including from the client.
- c92ca95: Write `twoFactorEnabled` from the admin plugin's `updateUser` under the account's two-factor claim. Turning it off now deletes the account's two-factor row, as `twoFactor.disable` does, and a request that arrives while the account is being changed answers `SECOND_FACTOR_CHANGE_IN_PROGRESS` (409). Turning it on discards a setup the account left unfinished and is refused with `TWO_FACTOR_NEEDS_A_SECOND_STEP` for an account that has neither sent codes nor a passkey to take the step with, since it could not sign in again. `twoFactorEnabled` has to be `true` or `false` there. The claim itself, `twoFactorClaim`, cannot be set through the admin plugin's `updateUser` or `createUser`.
- f165c71: Revoked sessions are now removed from secondary storage even when a database `after` hook throws during password reset or user deletion. Before, they could stay valid until they expired.
- 8377545: The captcha plugin sends the visitor's own address to the provider. It sent the address the rate limit uses, which for an IPv6 visitor is their /64 network, so a provider that compares `remoteip` with the address that solved the challenge refused IPv6 visitors. IPv4 visitors are unaffected.
- 42c936c: Deleting a user no longer reports success when a database read fails, a `user.delete.before` hook vetoes the delete, or the database skips it without an error. A failed read now surfaces as an error. A veto or a skipped delete answers `FAILED_TO_DELETE_USER` and keeps the user's sessions and accounts, on databases with transactions for a skipped delete. `user.delete.before` now runs before the session and account deletes.
- 3cbe44f: Fix `/device/code` returning a 500 on a user or device code collision with the Drizzle adapter. The collision is now retried with a new code, as with the other adapters.
- 5c98756: `account.encryptOAuthTokens` now encrypts the ID token too. ID tokens stored before this change still read as plain text.
- 9ba968e: Stop allowed requests from extending the rate-limit window on memory and database storage. Steady traffic below `max` per `window`, such as polling `/get-session` or the device flow polling `/oauth2/token`, no longer gets a 429.
- 42c936c: `/revoke-session` and `/admin/revoke-user-session` no longer report success when the session survives, such as when a `session.delete.before` hook vetoes the delete or the database read before the delete fails.
- 42c936c: Revoking all of a user's sessions now fails when `secondaryStorage` cannot clean up the cached sessions, after the remaining delete hooks have run. Previously the call reported success, and the cached sessions could keep working until they expired.
- 42c936c: A session cached in `secondaryStorage` without its user no longer breaks `getSession`. The user is now read from the database, where `getSession` previously failed for every request until the cached session expired.
- 63ccba5: Without a database, `signOut()` now returns the provider logout URL with `id_token_hint` after a server restart, reading the ID token from the account cookie when `account.storeAccountCookie` is enabled.
- 9f75618: Leave an account's backup codes as they are when a setup is started while two-factor is already on. `twoFactor.enable` then answers without `backupCodes`: the codes are neither replaced, so a setup that is left unfinished no longer invalidates the ones the person saved, nor shown a second time. Codes that were all used are replaced with `generateBackupCodes`. An account that holds none, such as one with only sent codes, is still given codes.
- ce07e6b: Do not let two authenticator app setups that start at the same moment both stand. The call whose setup is not the stored one answers `SETUP_ALREADY_STARTED` (409), before two-factor is turned on. Whether two-factor is on is read from the database, not from a session that may lag behind it, wherever a setup is started, finished or discarded. While it is off a row is an unfinished setup: `enable` starts it over and does not answer `TOTP_ALREADY_ENABLED`, and `verifyTotp` does not mark a setup that was replaced meanwhile. A call that answers 409 leaves nothing of its own stored: when new backup codes are asked for while a setup is being written, the setup stands and answers without `backupCodes`. `generateBackupCodes` reads whether two-factor is on from the database as well. A setup is finished once: a row that was proved and left behind with two-factor off is not turned on again by `verifyTotp`, which answers `TOTP_NOT_ENABLED`; `enable` starts over. A setup whose row was written although the write reported a failure is taken as the call's own.
- 69ee3c9: Discard an authenticator app setup that was never finished when two-factor is turned on with a sent code. Its backup codes, which the account's owner may never have kept, no longer pass the second step. Whether two-factor is off is read from the database, and any row left while it is off is discarded, including rows from before they recorded whether the setup was finished.
- 7c0c022: The `username` plugin now checks usernames on `/update-user` against the session the endpoint resolved, so re-sending your own username with a bearer token no longer fails as already taken. Signed-out `/update-user` calls with a taken username now return 401 like other signed-out calls.
- abaab55: The `verify-totp` call that finishes a two-factor setup now answers what is true afterwards. It answered the user with `twoFactorEnabled: false` and the token of the session it had just replaced, so a client that read the answer showed two-factor as off and held a token that no longer worked. The answer now carries the updated user and the new session's token.
- Updated dependencies [f165c71]
- Updated dependencies [3a4898a]
- Updated dependencies [42c936c]
- Updated dependencies [0ed0d40]
- Updated dependencies [ca0f049]
- Updated dependencies [42c936c]
- Updated dependencies [307a0d7]
  - @entro314labs/entro-auth-core@1.8.0-beta.12
  - @entro314labs/entro-auth-drizzle-adapter@1.8.0-beta.12
  - @entro314labs/entro-auth-kysely-adapter@1.8.0-beta.12
  - @entro314labs/entro-auth-memory-adapter@1.8.0-beta.12

## 1.8.0-beta.11

### Minor Changes

- [#12663](https://github.com/better-auth/better-auth/pull/12663) [`08dba6c`](https://github.com/better-auth/better-auth/commit/08dba6c5eed1118a0aa6770c3aab1f3df5e27704) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - A custom device code issuer can now run its own last check before the code is spent, with the newly exported `prepareDeviceCodeRedemption`.

  It runs everything `redeemDeviceCode` does that can refuse a poll, then returns a `claim` function instead of claiming the code. Call `claim` once, after your check and before you issue anything. `redeemDeviceCode` behaves as before.

- [#12738](https://github.com/better-auth/better-auth/pull/12738) [`4dcff54`](https://github.com/better-auth/better-auth/commit/4dcff5447c470b7531310b41326295da6b4e9aae) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - A plugin can now act when a user's password is reset by declaring `onPasswordReset`. It receives the `userId` and the endpoint context after `/reset-password`, `/email-otp/reset-password`, or `/phone-number/reset-password` saves the new password. It runs after the user's sessions are revoked when `emailAndPassword.revokeSessionsOnPasswordReset` is on, and also for a user with no live session, which a session hook cannot see. When a hook throws, the other plugins' hooks still run, and the request then fails with the first error. The reset has already taken effect.

- [#12746](https://github.com/better-auth/better-auth/pull/12746) [`ca2b94f`](https://github.com/better-auth/better-auth/commit/ca2b94f6d55b6a2ea33dedaa3f1b1684de559713) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Social providers now accept `tokenEndpoint`, `userInfoEndpoint`, and `jwksEndpoint` next to `authorizationEndpoint`, so you can point a provider at a local OAuth emulator or a sandbox. WeChat also accepts `refreshTokenEndpoint`. The `tokenEndpoint` override is the audience of a `private_key_jwt` client assertion, and `jwksEndpoint` changes only where ID token signing keys come from, so the provider's own issuer is still required.

### Patch Changes

- Updated dependencies [[`4dcff54`](https://github.com/better-auth/better-auth/commit/4dcff5447c470b7531310b41326295da6b4e9aae), [`ca2b94f`](https://github.com/better-auth/better-auth/commit/ca2b94f6d55b6a2ea33dedaa3f1b1684de559713)]:
  - @better-auth/core@1.8.0-beta.11
  - @better-auth/drizzle-adapter@1.8.0-beta.11
  - @better-auth/kysely-adapter@1.8.0-beta.11
  - @better-auth/memory-adapter@1.8.0-beta.11
  - @better-auth/mongo-adapter@1.8.0-beta.11
  - @better-auth/prisma-adapter@1.8.0-beta.11
  - @better-auth/telemetry@1.8.0-beta.11

## 1.8.0-beta.10

### Minor Changes

- [#12599](https://github.com/better-auth/better-auth/pull/12599) [`f3e2877`](https://github.com/better-auth/better-auth/commit/f3e28778c84151015e33ecae6695b87a3cf2651e) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - `createPrivateKeyJwtClientAssertionGetter` now signs client assertions for the authorization server's issuer by default when it knows the issuer, as RFC 10070 §4 requires. Generic OAuth passes the issuer from the provider's discovery document, and also passes it to custom `getClientAssertion` functions as `issuer`. The `okta` and `microsoftEntraId` helpers withhold it, so they keep signing for the token endpoint URL that those providers document.

  Without a known issuer, the getter still signs for the token endpoint URL. For a server that accepts only its token endpoint URL, set `audience: "token_endpoint"`. With `audience: "issuer"`, a request without a known issuer fails instead of falling back to the token endpoint.

  An assertion now carries the JOSE header `typ: "client-authentication+jwt"` only when its audience is the known issuer. Every other assertion, such as one signed for a token endpoint URL that is not the issuer or one signed without a known issuer, keeps `typ: "JWT"`, because the explicit type signals the issuer-only audience and some authorization servers enforce that audience when they see it. `signPrivateKeyJwtClientAssertion` takes a new `issuer` option, the known issuer, for this choice.

- [#12577](https://github.com/better-auth/better-auth/pull/12577) [`d268e42`](https://github.com/better-auth/better-auth/commit/d268e42683214f1655c051236cb4d6f11ee5489e) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Plugins can now derive a separate encryption key for each value they encrypt with `deriveEncryptionKey(secret, purpose)` from `better-auth/crypto`, so a ciphertext made for one purpose cannot be decrypted as another. Pass the result as `key` to `symmetricEncrypt` and `symmetricDecrypt`. Rotated secret versions are kept.

- [#12506](https://github.com/better-auth/better-auth/pull/12506) [`e2bcd77`](https://github.com/better-auth/better-auth/commit/e2bcd7739c194a70b8bfb3c1dbd1cbe77d3a6bda) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Client apps can now send DPoP-bound requests with `createDpopFetch` from `better-auth/oauth2/dpop-client`. It signs a proof for each request, keeps server nonces per origin, and retries once on `use_dpop_nonce`. The subpath uses only Web Crypto and Fetch, so it adds no server code to a browser or edge bundle.

- [#12585](https://github.com/better-auth/better-auth/pull/12585) [`8309b1d`](https://github.com/better-auth/better-auth/commit/8309b1d634fb3cc6c5511e3d3785e42d0fdb3536) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Generic OAuth now checks the discovery document's `issuer` before using it, as RFC 8414 §3.3 requires. Without the new `issuer` option, `discoveryUrl` must be a well-known URL and the discovered issuer must be the one the URL is built from. Otherwise the provider is skipped and an error is logged.

  If your provider publishes discovery at another path, or under another name for the same issuer such as a tenant domain instead of the tenant ID, set `issuer` to the issuer identifier the provider documents. The discovered issuer must then equal it exactly. A discovery document without `issuer` now skips the provider even when `issuer` is set, so configure `authorizationUrl`, `tokenUrl`, and `userInfoUrl` for that provider instead of `discoveryUrl`.

- [#12596](https://github.com/better-auth/better-auth/pull/12596) [`78666e1`](https://github.com/better-auth/better-auth/commit/78666e1070db3664e8cf240f369729091bc95cd1) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Generic OAuth providers can request DPoP-bound tokens (RFC 9449) with the new `dpop: { keyPair }` option. Better Auth then sends `dpop_jkt` with the authorization request, signs DPoP proofs for the code exchange, token refresh, pushed authorization requests, and userinfo request, and retries once when the provider asks for a nonce. For a stored token, such as in `/account-info`, the userinfo request uses DPoP first and retries once with `Bearer` if the provider answers `401`.

- [#12519](https://github.com/better-auth/better-auth/pull/12519) [`fa54cfd`](https://github.com/better-auth/better-auth/commit/fa54cfd50d83c3f16b520c6ba71f7aa9d8d24569) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Generic OAuth providers can now sign in through pushed authorization requests (RFC 9126). The new `pushedAuthorizationRequest` option defaults to `"auto"`, which pushes the request when discovery reports `require_pushed_authorization_requests`. Set it to `true` to always push, or to `false` to never push. The pushed request authenticates the client with the provider's token endpoint authentication, and the browser is sent to the authorization endpoint with only `client_id` and `request_uri` added. Set `pushedAuthorizationRequestUrl` for providers configured without discovery.

- [#12580](https://github.com/better-auth/better-auth/pull/12580) [`179f2bf`](https://github.com/better-auth/better-auth/commit/179f2bfc4e639138c2682a99c947a59fe392d35a) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Custom token endpoint authentication hooks now receive `endpointType`, which is `"token"` for token requests and `"pushed_authorization_request"` for pushed authorization requests, so a hook can authenticate each one the way the provider expects. Hooks and client assertion getters also receive the authorization server's `issuer` when Better Auth knows it.

### Patch Changes

- Updated dependencies [[`f3e2877`](https://github.com/better-auth/better-auth/commit/f3e28778c84151015e33ecae6695b87a3cf2651e), [`78666e1`](https://github.com/better-auth/better-auth/commit/78666e1070db3664e8cf240f369729091bc95cd1), [`fa54cfd`](https://github.com/better-auth/better-auth/commit/fa54cfd50d83c3f16b520c6ba71f7aa9d8d24569), [`179f2bf`](https://github.com/better-auth/better-auth/commit/179f2bfc4e639138c2682a99c947a59fe392d35a), [`e2bcd77`](https://github.com/better-auth/better-auth/commit/e2bcd7739c194a70b8bfb3c1dbd1cbe77d3a6bda), [`e69b81b`](https://github.com/better-auth/better-auth/commit/e69b81b9272834091b2683d4873509fdc485f6c4), [`179f2bf`](https://github.com/better-auth/better-auth/commit/179f2bfc4e639138c2682a99c947a59fe392d35a), [`dd5b072`](https://github.com/better-auth/better-auth/commit/dd5b072bc9f3acc5b270c536d843ef5d011cdf87)]:
  - @better-auth/core@1.8.0-beta.10
  - @better-auth/drizzle-adapter@1.8.0-beta.10
  - @better-auth/kysely-adapter@1.8.0-beta.10
  - @better-auth/memory-adapter@1.8.0-beta.10
  - @better-auth/mongo-adapter@1.8.0-beta.10
  - @better-auth/prisma-adapter@1.8.0-beta.10
  - @better-auth/telemetry@1.8.0-beta.10

## 1.8.0-beta.9

### Patch Changes

- Updated dependencies []:
  - @better-auth/core@1.8.0-beta.9
  - @better-auth/drizzle-adapter@1.8.0-beta.9
  - @better-auth/kysely-adapter@1.8.0-beta.9
  - @better-auth/memory-adapter@1.8.0-beta.9
  - @better-auth/mongo-adapter@1.8.0-beta.9
  - @better-auth/prisma-adapter@1.8.0-beta.9
  - @better-auth/telemetry@1.8.0-beta.9

## 1.8.0-beta.8

### Minor Changes

- [#11823](https://github.com/better-auth/better-auth/pull/11823) [`6da60b5`](https://github.com/better-auth/better-auth/commit/6da60b5fb9bd24cc90f5aa1068f734409a21e9aa) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Apps where clients sign in or link accounts with a provider ID token (for example from a native Google or Apple SDK) can now bind each token to one request. Set `requireIssuedIdTokenNonce: true` on a social provider. Clients then fetch a single-use nonce with `authClient.idToken.nonce({ provider })`, pass it to the provider's SDK, and send it with the ID token to `signIn.social` or `linkSocial`. A request without an issued nonce, or reusing one, is rejected with `400 INVALID_ID_TOKEN_NONCE`. The option is off by default, and providers without it behave as before.

  One change applies to every provider that uses built-in verification: an opaque (non-JWT) token, such as a Facebook Graph access token, is now rejected when the request also sends a `nonce`, because the token cannot carry one. A custom `verifyIdToken` must compare the nonce to the token's claim itself. Opaque tokens sent without a nonce are still accepted.

  Expired verification rows are now also deleted when a single-use value, such as a magic link, an OTP, or an issued nonce, is used. Before, cleanup ran only when a value was looked up. `verification.disableCleanup` turns off both.

- [#11823](https://github.com/better-auth/better-auth/pull/11823) [`6da60b5`](https://github.com/better-auth/better-auth/commit/6da60b5fb9bd24cc90f5aa1068f734409a21e9aa) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - **Breaking for custom One Tap callers:** `/one-tap/callback` now requires a single-use nonce from the new `POST /one-tap/nonce` endpoint, so each Google ID token signs in only once.

  If you sign in with `authClient.oneTap()`, there's nothing to change. The client fetches a nonce before each prompt and button render, passes it to Google, and sends it with the ID token. Button mode fetches a new nonce after each sign-in attempt and before the current one expires five minutes after it was issued.

  If you call `/one-tap/callback` or `auth.api.oneTapCallback` yourself, call `POST /one-tap/nonce` first, pass the returned `nonce` to `google.accounts.id.initialize({ nonce })`, and send it back as `nonce` in the callback body. Callbacks are now rejected in three cases, all of which were accepted before:
  - Without a `nonce`, with `400`.
  - With a nonce that is unknown, expired, or already used, with `400 INVALID_ID_TOKEN_NONCE`.
  - With a token whose `nonce` claim differs from the nonce, as an invalid ID token.

  The client's `nonce` option is now ignored and logs a warning, and a `nonce` in `additionalOptions` is no longer passed to Google. Remove both.

- [#12416](https://github.com/better-auth/better-auth/pull/12416) [`2326bad`](https://github.com/better-auth/better-auth/commit/2326bad1607e2e579d366a64d821e6cbecae3be3) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Generic OAuth providers with an `Authorization` entry in `authorizationHeaders`, in any letter case, now fail at startup with an error naming the provider. Before, Better Auth sent that header to the token endpoint, where it could conflict with the client authentication from `clientSecret` or `tokenEndpointAuth`. To send a provider-specific `Authorization` header, set it from `customizeRequest`. The custom method adds no client credentials. Your hook must also set every credential the provider requires, such as a `client_id`, a secret, or a client assertion:

  ```ts
  tokenEndpointAuth: {
    method: "custom",
    customizeRequest({ body, headers }) {
      body.set("client_id", providerClientId);
      headers.authorization = `Provider ${providerCredential}`;
    },
  },
  ```

  Direct calls to `validateAuthorizationCode`, `authorizationCodeRequest`, `refreshAccessToken`, or `refreshAccessTokenRequest` from `@better-auth/core/oauth2` that pass `authorization` in `headers` now throw. Configs without an `Authorization` entry are unaffected.

### Patch Changes

- Updated dependencies [[`b91d155`](https://github.com/better-auth/better-auth/commit/b91d155bf775b43186bd2c817446c367bdfab657), [`6da60b5`](https://github.com/better-auth/better-auth/commit/6da60b5fb9bd24cc90f5aa1068f734409a21e9aa), [`2326bad`](https://github.com/better-auth/better-auth/commit/2326bad1607e2e579d366a64d821e6cbecae3be3)]:
  - @better-auth/core@1.8.0-beta.8
  - @better-auth/drizzle-adapter@1.8.0-beta.8
  - @better-auth/kysely-adapter@1.8.0-beta.8
  - @better-auth/memory-adapter@1.8.0-beta.8
  - @better-auth/mongo-adapter@1.8.0-beta.8
  - @better-auth/prisma-adapter@1.8.0-beta.8
  - @better-auth/telemetry@1.8.0-beta.8

## 1.8.0-beta.7

### Patch Changes

- [#12374](https://github.com/better-auth/better-auth/pull/12374) [`fb31a1d`](https://github.com/better-auth/better-auth/commit/fb31a1d1196f6e80fe1d8061886a89e10d2f6116) Thanks [@bytaesu](https://github.com/bytaesu)! - Includes all fixes up to v1.7.19.

- Updated dependencies []:
  - @better-auth/core@1.8.0-beta.7
  - @better-auth/drizzle-adapter@1.8.0-beta.7
  - @better-auth/kysely-adapter@1.8.0-beta.7
  - @better-auth/memory-adapter@1.8.0-beta.7
  - @better-auth/mongo-adapter@1.8.0-beta.7
  - @better-auth/prisma-adapter@1.8.0-beta.7
  - @better-auth/telemetry@1.8.0-beta.7

## 1.8.0-beta.6

### Patch Changes

- Updated dependencies []:
  - @better-auth/core@1.8.0-beta.6
  - @better-auth/drizzle-adapter@1.8.0-beta.6
  - @better-auth/kysely-adapter@1.8.0-beta.6
  - @better-auth/memory-adapter@1.8.0-beta.6
  - @better-auth/mongo-adapter@1.8.0-beta.6
  - @better-auth/prisma-adapter@1.8.0-beta.6
  - @better-auth/telemetry@1.8.0-beta.6

## 1.8.0-beta.5

### Minor Changes

- [#12202](https://github.com/better-auth/better-auth/pull/12202) [`de9fb2b`](https://github.com/better-auth/better-auth/commit/de9fb2b91d3248f844729477b050f9bd8e8dbfda) Thanks [@bytaesu](https://github.com/bytaesu)! - Electron desktop sign-in now completes only after required two-factor verification and the other sign-in after-hooks, regardless of plugin order, and authorization codes require the issuing browser session to remain valid until exchange. Plugin after-hooks on credential sign-in routes now run after the built-in two-factor challenge and must handle a null new session while verification is pending.

- [#12202](https://github.com/better-auth/better-auth/pull/12202) [`de9fb2b`](https://github.com/better-auth/better-auth/commit/de9fb2b91d3248f844729477b050f9bd8e8dbfda) Thanks [@bytaesu](https://github.com/bytaesu)! - A phone number is now set only by verifying it: sign-up and sign-in routes reject a `phoneNumber` with `PHONE_NUMBER_CANNOT_BE_SET`, a number mapped from a social profile is dropped, and verifying a number stored unverified on another account requires that account's session, or the cookie from `requireVerification` sign-in, and otherwise returns `PHONE_NUMBER_PENDING_VERIFICATION`, while `updatePhoneNumber: true` moves such a number to the signed-in user. Phone sign-in with `requireVerification` now requires `sendOTP` and returns `SEND_OTP_NOT_IMPLEMENTED` without it.

- [#12202](https://github.com/better-auth/better-auth/pull/12202) [`de9fb2b`](https://github.com/better-auth/better-auth/commit/de9fb2b91d3248f844729477b050f9bd8e8dbfda) Thanks [@bytaesu](https://github.com/bytaesu)! - Phone password reset now works only for a phone number already verified on the account. `requestPasswordReset` no longer sends a code for an unverified number, and `resetPassword` returns `PHONE_NUMBER_PENDING_VERIFICATION` without changing the password.

- [#12202](https://github.com/better-auth/better-auth/pull/12202) [`de9fb2b`](https://github.com/better-auth/better-auth/commit/de9fb2b91d3248f844729477b050f9bd8e8dbfda) Thanks [@bytaesu](https://github.com/bytaesu)! - With a server-side session store, passkey registration, device-code approval, two-factor enrollment, phone number changes, social account linking, and organization invitations now require a session that is still active in the store, even with cookie caching, so sessions created from API keys with `enableSessionForAPIKeys` are refused there. Social link callbacks also require the session that started the link, so direct `linkOAuthAccount` callers must pass it in OAuth state.

### Patch Changes

- Updated dependencies [[`de9fb2b`](https://github.com/better-auth/better-auth/commit/de9fb2b91d3248f844729477b050f9bd8e8dbfda)]:
  - @better-auth/core@1.8.0-beta.5
  - @better-auth/drizzle-adapter@1.8.0-beta.5
  - @better-auth/kysely-adapter@1.8.0-beta.5
  - @better-auth/memory-adapter@1.8.0-beta.5
  - @better-auth/mongo-adapter@1.8.0-beta.5
  - @better-auth/prisma-adapter@1.8.0-beta.5
  - @better-auth/telemetry@1.8.0-beta.5

## 1.8.0-beta.4

### Patch Changes

- Updated dependencies [[`9854901`](https://github.com/better-auth/better-auth/commit/985490110576062305b4ee2d66b3e8595c87380c), [`8b2944c`](https://github.com/better-auth/better-auth/commit/8b2944c7d75146ed2cd1c2214a6ac64e7c25de4c), [`93dd5d1`](https://github.com/better-auth/better-auth/commit/93dd5d102eb16a2c96ab808389af953ec8c7d24d)]:
  - @better-auth/core@1.8.0-beta.4
  - @better-auth/drizzle-adapter@1.8.0-beta.4
  - @better-auth/kysely-adapter@1.8.0-beta.4
  - @better-auth/memory-adapter@1.8.0-beta.4
  - @better-auth/mongo-adapter@1.8.0-beta.4
  - @better-auth/prisma-adapter@1.8.0-beta.4
  - @better-auth/telemetry@1.8.0-beta.4

## 1.8.0-beta.3

### Minor Changes

- [#11864](https://github.com/better-auth/better-auth/pull/11864) [`b460b45`](https://github.com/better-auth/better-auth/commit/b460b45d61af03e29bf7cdf6ff9cf94c1832f9ae) Thanks [@bytaesu](https://github.com/bytaesu)! - The Gumroad OAuth helper now returns `undefined` for accounts without a name, matching its declared profile type. Profile mappings should handle a missing name.

- [#11851](https://github.com/better-auth/better-auth/pull/11851) [`4e13e16`](https://github.com/better-auth/better-auth/commit/4e13e16c6d67e33baea7f769c88eed494b44be01) Thanks [@bytaesu](https://github.com/bytaesu)! - `SlackProfile` email and profile claims are now optional, and custom claims are `unknown`; update profile mappings accordingly. The built-in provider and Generic OAuth helper use POST for userinfo and reject Slack errors returned with HTTP 200.

- [#11863](https://github.com/better-auth/better-auth/pull/11863) [`94c73d4`](https://github.com/better-auth/better-auth/commit/94c73d4a8338622e3f306fb37e8f500429512226) Thanks [@bytaesu](https://github.com/bytaesu)! - The Patreon OAuth helper now normalizes null names and images to missing values while preserving empty strings. Email can remain null or be omitted when email access is not granted.

### Patch Changes

- Updated dependencies [[`26a2c44`](https://github.com/better-auth/better-auth/commit/26a2c4417413541e2f7418e1ffd6e9e895858828), [`fb7ab26`](https://github.com/better-auth/better-auth/commit/fb7ab26338442f5af2466294b24d75c1e6657233), [`7e635bc`](https://github.com/better-auth/better-auth/commit/7e635bce38e0ef7a7ece88ea9984487596f5d79d), [`5b5093e`](https://github.com/better-auth/better-auth/commit/5b5093e0123e424328b89f022b2c8fbaf4e6a737), [`50dfb4a`](https://github.com/better-auth/better-auth/commit/50dfb4af2e1a2a8fd4ebf874a705a840544e714e), [`41ebe9a`](https://github.com/better-auth/better-auth/commit/41ebe9ab6787cd96f56338bfa18e62faba0e354f), [`7a3a84f`](https://github.com/better-auth/better-auth/commit/7a3a84f3c7418292eabbf8134b20093a1e8bf281), [`3e80e84`](https://github.com/better-auth/better-auth/commit/3e80e84edba5acd7a26df8f6dd64c2575870a028), [`4e13e16`](https://github.com/better-auth/better-auth/commit/4e13e16c6d67e33baea7f769c88eed494b44be01), [`a9aa12e`](https://github.com/better-auth/better-auth/commit/a9aa12ee639cef37bfdfbe817b58c5f0d57dddf2), [`a7d4b48`](https://github.com/better-auth/better-auth/commit/a7d4b4841fe1e2159ddfbc36fd6eb82663b7a980), [`cbf3a97`](https://github.com/better-auth/better-auth/commit/cbf3a97902f8d0a2965aac284eaba3d631b88211), [`efabf96`](https://github.com/better-auth/better-auth/commit/efabf960a8dcc3fdac58492187ebbfd0f4e578f1), [`959a9c6`](https://github.com/better-auth/better-auth/commit/959a9c697ac89d4d727981272de260850c02c12d)]:
  - @better-auth/core@1.8.0-beta.3
  - @better-auth/drizzle-adapter@1.8.0-beta.3
  - @better-auth/kysely-adapter@1.8.0-beta.3
  - @better-auth/memory-adapter@1.8.0-beta.3
  - @better-auth/mongo-adapter@1.8.0-beta.3
  - @better-auth/prisma-adapter@1.8.0-beta.3
  - @better-auth/telemetry@1.8.0-beta.3

## 1.8.0-beta.2

### Patch Changes

- Updated dependencies [[`19850f2`](https://github.com/better-auth/better-auth/commit/19850f27fdbc2356ca9d4f658b184d79dc84899c), [`73f87f6`](https://github.com/better-auth/better-auth/commit/73f87f6f19173b1a9bc3946aa0591b6ca6392fd5), [`9acad1f`](https://github.com/better-auth/better-auth/commit/9acad1fb6a5a4eee85663a5adbe5f1452367532c), [`d46e6ca`](https://github.com/better-auth/better-auth/commit/d46e6cad47e957d4807d54003270400c6c16ba0b), [`1f46266`](https://github.com/better-auth/better-auth/commit/1f462662b99e0d74b3501301c0a2fe685be3ac6f), [`3ddca15`](https://github.com/better-auth/better-auth/commit/3ddca15ecc7fd8affed72d07f64e560499298a83), [`badd3a0`](https://github.com/better-auth/better-auth/commit/badd3a01ff7313dcf147cf79f3df38f2633591e9), [`1904e6f`](https://github.com/better-auth/better-auth/commit/1904e6f9bbd80a483ef8bbca4da7052b6ce4d75a), [`be4ca72`](https://github.com/better-auth/better-auth/commit/be4ca72155f4c57ca6fa81e7d0dfb42869e279bb), [`98fed80`](https://github.com/better-auth/better-auth/commit/98fed8094453b2004271a81f0df770e694279d8c)]:
  - @better-auth/core@1.8.0-beta.2
  - @better-auth/drizzle-adapter@1.8.0-beta.2
  - @better-auth/kysely-adapter@1.8.0-beta.2
  - @better-auth/memory-adapter@1.8.0-beta.2
  - @better-auth/mongo-adapter@1.8.0-beta.2
  - @better-auth/prisma-adapter@1.8.0-beta.2
  - @better-auth/telemetry@1.8.0-beta.2

## 1.8.0-beta.1

### Minor Changes

- [#11343](https://github.com/better-auth/better-auth/pull/11343) [`7404879`](https://github.com/better-auth/better-auth/commit/740487984baa0a84ab7fbdb8ac52f7f126edf3cb) Thanks [@qamarq](https://github.com/qamarq)! - If you render the Sign in with Google button with `authClient.oneTap({ button })`, you can now set `button: { container, fedCM: true }` to open the browser's account chooser over the page instead of Google's popup window. With `autoSelect: true`, a returning user who is signed in to Google skips the chooser. This uses Google's FedCM button flow on Chrome 125+ on desktop and Chrome 128+ on Android; other browsers keep the popup. Existing prompt and button setups are unchanged.

### Patch Changes

- Updated dependencies [[`c7a7926`](https://github.com/better-auth/better-auth/commit/c7a7926fd2b36c972d74d70a248da3c267b762bf)]:
  - @better-auth/drizzle-adapter@1.8.0-beta.1
  - @better-auth/core@1.8.0-beta.1
  - @better-auth/kysely-adapter@1.8.0-beta.1
  - @better-auth/memory-adapter@1.8.0-beta.1
  - @better-auth/mongo-adapter@1.8.0-beta.1
  - @better-auth/prisma-adapter@1.8.0-beta.1
  - @better-auth/telemetry@1.8.0-beta.1

## 1.8.0-beta.0

### Minor Changes

- [#11751](https://github.com/better-auth/better-auth/pull/11751) [`5fd850f`](https://github.com/better-auth/better-auth/commit/5fd850f926a9500219d14d13adc5cbd2436d105e) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - On every database adapter, the verification email for an email sign-up, or for a new social or SSO account, is now sent only after the account is saved, and `onExistingUserSignUp` runs after the sign-up request's database work completes. A sign-up that rolls back, or that MongoDB runs again after a write conflict, no longer sends an extra email or an email for an account that doesn't exist.

  Check your setup for two changes:
  - If `sendVerificationEmail` or `onExistingUserSignUp` throws during a sign-up, the sign-up now succeeds and the error is logged. Before, a callback that threw synchronously failed the sign-up and rolled it back. To reject a sign-up, use a `databaseHooks.user.create.before` hook.
  - If a `databaseHooks` `user` or `account` `after` hook throws during a sign-up, the request still fails, but the verification email is no longer sent. The user can request a new one.

  With `secondaryStorage` and `session.storeSessionInDatabase: true`, social, SSO, one-tap and oauth-proxy sign-ins now cache their session after the commit, as email sign-up already did. A failed cache write is logged instead of failing the sign-in. This doesn't apply when `session.preserveSessionInDatabase` is `true`, where a failed cache write still fails the sign-in.

- [#11772](https://github.com/better-auth/better-auth/pull/11772) [`ec0afde`](https://github.com/better-auth/better-auth/commit/ec0afdef5aa6d0dfb93b14357ae470977e28ecdf) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - When the same device code is approved and denied at the same time, for example from two open approval pages, only the first decision now takes effect, and the other request fails with `invalid_request` and "Device code already processed". Previously, both requests reported success and the later one replaced the first, so a denied device could still receive tokens.

  The `/device/approve` error type no longer lists `device_code_already_processed`. The server never returned that code; an already decided code has always returned `invalid_request`. TypeScript code that compares against `device_code_already_processed` must check `invalid_request` instead.

- [#11610](https://github.com/better-auth/better-auth/pull/11610) [`034da07`](https://github.com/better-auth/better-auth/commit/034da07dbe92a0ce0ef735f2f31baff756cc25d1) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - If you wrote a custom `DeviceAuthorizationGrant`, rename `assertSessionRedemption` to `assertStandaloneUse`. It now also runs for `/device`, `/device/approve`, and `/device/deny`, and receives `use: "redeem"` or `use: "approve"`. `getVerificationContext`, `verificationOpenAPIProperties`, and the interface's second type parameter were removed, because `/device` no longer returns grant details. A grant that approves codes on its own pages can use the newly exported `findDeviceCodeByUserCode`, `assertDeviceCodePending`, `decideDeviceCode`, and `buildVerificationUris`. Apps that use `deviceAuthorization()` or `oauthDeviceAuthorization()` without a custom grant are unaffected.

### Patch Changes

- [#11772](https://github.com/better-auth/better-auth/pull/11772) [`ec0afde`](https://github.com/better-auth/better-auth/commit/ec0afdef5aa6d0dfb93b14357ae470977e28ecdf) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Device clients that poll `/device/token` or `/oauth2/token` too soon after their device code expires now receive `expired_token` right away. Previously they received `slow_down` and learned that the code had expired only on a later poll.

- Updated dependencies []:
  - @better-auth/core@1.8.0-beta.0
  - @better-auth/drizzle-adapter@1.8.0-beta.0
  - @better-auth/kysely-adapter@1.8.0-beta.0
  - @better-auth/memory-adapter@1.8.0-beta.0
  - @better-auth/mongo-adapter@1.8.0-beta.0
  - @better-auth/prisma-adapter@1.8.0-beta.0
  - @better-auth/telemetry@1.8.0-beta.0

## 1.7.27

### Patch Changes

- [#12809](https://github.com/better-auth/better-auth/pull/12809) [`1ab8e21`](https://github.com/better-auth/better-auth/commit/1ab8e21f47f5f96913dc532c08898291092038f6) Thanks [@bytaesu](https://github.com/bytaesu)! - Validate the request origin on `/sign-in/anonymous`, the same way the other sign-in endpoints do. A browser request from an origin outside `trustedOrigins` now gets a 403.

- [#12805](https://github.com/better-auth/better-auth/pull/12805) [`c6fd56d`](https://github.com/better-auth/better-auth/commit/c6fd56d0e38d9122a65a276148c40b00cfbc845e) Thanks [@bytaesu](https://github.com/bytaesu)! - Fix `POST` requests sent without a body, such as `/sign-out` or `/revoke-sessions`, failing with 415 on Deno, Next.js, Nuxt and other servers that pass an empty stream as the request body.

- [#12655](https://github.com/better-auth/better-auth/pull/12655) [`00f5017`](https://github.com/better-auth/better-auth/commit/00f50170626a6ab501120badade36dbcf251520a) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Tokens signed without a pinned algorithm, such as ID tokens and session JWTs, now prefer a key for `jwks.keyPairConfig.alg`. Before, if the first signature on an empty key set pinned an algorithm listed in `jwks.keyPairConfigs`, later unpinned tokens reused that key instead of creating one for the primary algorithm. An existing key whose algorithm is not listed in `jwks.keyPairConfigs` is still reused.

  A deployment already in the affected state, with no key for `jwks.keyPairConfig.alg` and a newest key for another `jwks.keyPairConfigs` algorithm, creates a key for `jwks.keyPairConfig.alg` on its next unpinned signature. This includes a deployment whose old primary algorithm moved into `jwks.keyPairConfigs`. A deployment that already has a key for `jwks.keyPairConfig.alg` keeps its current `alg` and `kid`. ID tokens, `/token` JWTs, and cookie-cache JWTs of an affected deployment then change `alg` and `kid`. Earlier tokens keep verifying by `kid`, but verifiers that hard-code the old algorithm, or never refetch the JWKS for an unknown `kid`, must adapt. A custom `adapter.getJwks` keyring is unchanged: unpinned tokens keep using its newest key, and no key is created for it.

- [#12810](https://github.com/better-auth/better-auth/pull/12810) [`d0a8cab`](https://github.com/better-auth/better-auth/commit/d0a8cabc1a46d0ac6ec0a59d870f1ece1bd1d39f) Thanks [@bytaesu](https://github.com/bytaesu)! - Fix the phone number plugin answering `/update-user` with a 500 when the request has no body. It now gets the same 400 as without the plugin.

- [#12553](https://github.com/better-auth/better-auth/pull/12553) [`ac7c317`](https://github.com/better-auth/better-auth/commit/ac7c3175417601778aa2d4786babe8af6d5673fa) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - `getTestInstance` from `better-auth/test` now runs every instance cleanup when one of them fails (several failures surface as an `AggregateError`), so later instances no longer leave their database or connection open.

- [#12810](https://github.com/better-auth/better-auth/pull/12810) [`d0a8cab`](https://github.com/better-auth/better-auth/commit/d0a8cabc1a46d0ac6ec0a59d870f1ece1bd1d39f) Thanks [@bytaesu](https://github.com/bytaesu)! - Fix the username plugin answering `/sign-up/email` and `/update-user` with a 500 when the request has no body. It now gets the same 400 as without the plugin.

- Updated dependencies [[`5956cb7`](https://github.com/better-auth/better-auth/commit/5956cb7632eaf104eff9b281dcd6e058609b59ca), [`559c837`](https://github.com/better-auth/better-auth/commit/559c837ffad761dd085ef732e886a2a4d72150a3)]:
  - @better-auth/core@1.7.27
  - @better-auth/drizzle-adapter@1.7.27
  - @better-auth/kysely-adapter@1.7.27
  - @better-auth/memory-adapter@1.7.27
  - @better-auth/mongo-adapter@1.7.27
  - @better-auth/prisma-adapter@1.7.27
  - @better-auth/telemetry@1.7.27

## 1.7.26

### Patch Changes

- [#12626](https://github.com/better-auth/better-auth/pull/12626) [`d34e6b1`](https://github.com/better-auth/better-auth/commit/d34e6b130e45ed1b99ad4d49573ca875ab7f2dbf) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - A verification lookup that finds an expired value now deletes it, so later lookups no longer return it. Since 1.7.24, an expired value could be returned to repeated lookups for up to a minute.

- [#12734](https://github.com/better-auth/better-auth/pull/12734) [`ae6584c`](https://github.com/better-auth/better-auth/commit/ae6584c7da944b1bd2f103b322d82784a1f7117c) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Social providers accept a `getAccountFields` option that stores your own values on the provider account. Return values for the fields you declare in `account.additionalFields`, and Better Auth saves them when the account is created, linked, or updated at sign-in. The option does nothing when you leave it unset, and it cannot replace the provider ID, account ID, or tokens.

- [#12626](https://github.com/better-auth/better-auth/pull/12626) [`d34e6b1`](https://github.com/better-auth/better-auth/commit/d34e6b130e45ed1b99ad4d49573ca875ab7f2dbf) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Two-factor sign-in now rejects an expired challenge before it sends an OTP or counts a failed attempt.

- Updated dependencies [[`ddcb9a2`](https://github.com/better-auth/better-auth/commit/ddcb9a25e32ced7ba7528d6a2ca04e9705c51a61), [`836b13e`](https://github.com/better-auth/better-auth/commit/836b13e6d5bebf6b1fec37eab69714c0009943bb), [`54c1b69`](https://github.com/better-auth/better-auth/commit/54c1b693c64f85ba602584d2f6524fca961fb4e7), [`cbbfab2`](https://github.com/better-auth/better-auth/commit/cbbfab2ad3d331fbdc0ce82bf3ef57b691820f6d), [`cbbfab2`](https://github.com/better-auth/better-auth/commit/cbbfab2ad3d331fbdc0ce82bf3ef57b691820f6d), [`cbbfab2`](https://github.com/better-auth/better-auth/commit/cbbfab2ad3d331fbdc0ce82bf3ef57b691820f6d), [`ae6584c`](https://github.com/better-auth/better-auth/commit/ae6584c7da944b1bd2f103b322d82784a1f7117c), [`de4ccfd`](https://github.com/better-auth/better-auth/commit/de4ccfd082c9cd419fd8434444c7e3500d49c503)]:
  - @better-auth/core@1.7.26
  - @better-auth/drizzle-adapter@1.7.26
  - @better-auth/kysely-adapter@1.7.26
  - @better-auth/memory-adapter@1.7.26
  - @better-auth/mongo-adapter@1.7.26
  - @better-auth/prisma-adapter@1.7.26
  - @better-auth/telemetry@1.7.26

## 1.7.25

### Patch Changes

- [#12603](https://github.com/better-auth/better-auth/pull/12603) [`ad07edd`](https://github.com/better-auth/better-auth/commit/ad07edda1bcb4b5e40368989aa70801839a5926b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - An error thrown from an endpoint no longer drops the `Access-Control-Expose-Headers` names that a hook or the endpoint set earlier. The names from both are kept. Before, the error's value replaced the list, so a browser client on another origin could lose access to headers a hook had exposed.

- Updated dependencies [[`69e14d8`](https://github.com/better-auth/better-auth/commit/69e14d89b856c95ea0998869c9cb8742d483a808), [`2a8750b`](https://github.com/better-auth/better-auth/commit/2a8750b285725a45ff58b0f43487afb796c854e9), [`75c0821`](https://github.com/better-auth/better-auth/commit/75c0821fa61c8ed0ea20f1027d5ad42d16e0daae)]:
  - @better-auth/core@1.7.25
  - @better-auth/drizzle-adapter@1.7.25
  - @better-auth/kysely-adapter@1.7.25
  - @better-auth/memory-adapter@1.7.25
  - @better-auth/mongo-adapter@1.7.25
  - @better-auth/prisma-adapter@1.7.25
  - @better-auth/telemetry@1.7.25

## 1.7.24

### Patch Changes

- [#12593](https://github.com/better-auth/better-auth/pull/12593) [`b77e783`](https://github.com/better-auth/better-auth/commit/b77e7834123ce5431af6467b3c758d01a2c9bb92) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Looking up a verification value now deletes expired verification rows at most once a minute per server instance, instead of on every lookup. This removes a delete query from most verification reads. Each flow still checks a value's expiry before it accepts the value.

- Updated dependencies [[`0597f4c`](https://github.com/better-auth/better-auth/commit/0597f4c2f3e576c90e22866bfcf81384c7af308f)]:
  - @better-auth/core@1.7.24
  - @better-auth/drizzle-adapter@1.7.24
  - @better-auth/kysely-adapter@1.7.24
  - @better-auth/memory-adapter@1.7.24
  - @better-auth/mongo-adapter@1.7.24
  - @better-auth/prisma-adapter@1.7.24
  - @better-auth/telemetry@1.7.24

## 1.7.23

### Patch Changes

- [#12543](https://github.com/better-auth/better-auth/pull/12543) [`d6e9bbd`](https://github.com/better-auth/better-auth/commit/d6e9bbdbb71a2472fac387bfabacf7c1cbfe4f26) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - `getTestInstance` from `better-auth/test` now gives each test file its own MongoDB database and closes its MongoDB client on cleanup. Before, every MongoDB test instance shared the `better-auth` database and dropped it during cleanup, so test files running in parallel deleted each other's data.

- Updated dependencies [[`9dc64fb`](https://github.com/better-auth/better-auth/commit/9dc64fbba9c39c10bc809e54a46a9ae21e4e15d4), [`cfa73e9`](https://github.com/better-auth/better-auth/commit/cfa73e90fae636f22179b933c29171bada503515), [`41a2526`](https://github.com/better-auth/better-auth/commit/41a25269dbd0d2942ba95b7c362cb266f977bccb), [`c10b35d`](https://github.com/better-auth/better-auth/commit/c10b35da7383ddefe1710190a100dabb7283803e)]:
  - @better-auth/kysely-adapter@1.7.23
  - @better-auth/core@1.7.23
  - @better-auth/memory-adapter@1.7.23
  - @better-auth/drizzle-adapter@1.7.23
  - @better-auth/mongo-adapter@1.7.23
  - @better-auth/prisma-adapter@1.7.23
  - @better-auth/telemetry@1.7.23

## 1.7.22

### Patch Changes

- [#12324](https://github.com/better-auth/better-auth/pull/12324) [`80c407b`](https://github.com/better-auth/better-auth/commit/80c407b7ca15d70b734a68b048dfbd22614c2242) Thanks [@bytaesu](https://github.com/bytaesu)! - Fixed `ReferenceError: window is not defined` when a client session subscription is cleaned up after a test environment such as happy-dom tears down its globals.

- [#12462](https://github.com/better-auth/better-auth/pull/12462) [`d32a30a`](https://github.com/better-auth/better-auth/commit/d32a30af372591f42b06a396755d38c0c76d4f28) Thanks [@bytaesu](https://github.com/bytaesu)! - Fixed session polling never firing when the runtime's `navigator` does not report connectivity.

- [#12324](https://github.com/better-auth/better-auth/pull/12324) [`80c407b`](https://github.com/better-auth/better-auth/commit/80c407b7ca15d70b734a68b048dfbd22614c2242) Thanks [@bytaesu](https://github.com/bytaesu)! - Fixed client session refresh listeners piling up on the server during SSR.

- [#12321](https://github.com/better-auth/better-auth/pull/12321) [`946177e`](https://github.com/better-auth/better-auth/commit/946177e509ce1cb0010bfd98562609f72abe4da7) Thanks [@bytaesu](https://github.com/bytaesu)! - Revoking your current session with `revokeSession` or `revokeSessions`, and deleting your account with `deleteUser({ token })`, now expire the session cookies, so a cached session is no longer returned afterwards.

- [#12459](https://github.com/better-auth/better-auth/pull/12459) [`d210421`](https://github.com/better-auth/better-auth/commit/d210421a26ef7f7728ea7e668bba755b3003fe37) Thanks [@bytaesu](https://github.com/bytaesu)! - `getSession` no longer leaves an expired session in the request context after returning `null`.

- [#12331](https://github.com/better-auth/better-auth/pull/12331) [`485567e`](https://github.com/better-auth/better-auth/commit/485567e2c9d594a35810cfdfe07247e8cb744e24) Thanks [@bytaesu](https://github.com/bytaesu)! - OAuth sign-up rejected by a `user.create.before` hook returning `false` no longer logs a `TypeError`. It still fails with `unable_to_create_user`.

- [#12334](https://github.com/better-auth/better-auth/pull/12334) [`ec3047d`](https://github.com/better-auth/better-auth/commit/ec3047da814ec22294573db6d9cdde3ba616992a) Thanks [@bytaesu](https://github.com/bytaesu)! - Fixed `deleteOrganization` clearing the session's active organization when a `beforeDeleteOrganization` hook rejected the delete. The active organization is now cleared only after the organization is actually deleted.

- [#12330](https://github.com/better-auth/better-auth/pull/12330) [`d521343`](https://github.com/better-auth/better-auth/commit/d521343fc3e3c8a27ff63b7a62551459e85de38c) Thanks [@bytaesu](https://github.com/bytaesu)! - Fix `deferSessionRefresh` refresh requests failing with 415 in Next.js and Nuxt, where the bodyless `POST /get-session` reached the handler as an empty stream without a `Content-Type`.

- [#12451](https://github.com/better-auth/better-auth/pull/12451) [`71052af`](https://github.com/better-auth/better-auth/commit/71052af880e62e2a3ce8e4a200880e020c309348) Thanks [@bytaesu](https://github.com/bytaesu)! - On Cloudflare Workers, consuming a verification value no longer hangs when an earlier request for the same identifier ended mid-query. A superseded code can also no longer be consumed while a newer one is being verified on a database without transactions.

- [#12448](https://github.com/better-auth/better-auth/pull/12448) [`79219b4`](https://github.com/better-auth/better-auth/commit/79219b4f8e8b4cff0e184333fc46ef64e3c47e2e) Thanks [@bytaesu](https://github.com/bytaesu)! - Schema validation now runs when the auth instance is first used instead of when it is created, so a module-scope instance on Cloudflare Workers no longer logs a validation error on every cold start. On every runtime, a mismatch is no longer logged at startup and is reported by the requests that fail.

- Updated dependencies [[`6536174`](https://github.com/better-auth/better-auth/commit/6536174213f63a8d544cd0d018659515bab5f8ad), [`262adc0`](https://github.com/better-auth/better-auth/commit/262adc0e76969fe04ef9355d1c77972bd5f0a1a8), [`e9d8e59`](https://github.com/better-auth/better-auth/commit/e9d8e5977cb37ab1aa3824f1bb67b5c99a444e9b), [`79219b4`](https://github.com/better-auth/better-auth/commit/79219b4f8e8b4cff0e184333fc46ef64e3c47e2e)]:
  - @better-auth/core@1.7.22
  - @better-auth/drizzle-adapter@1.7.22
  - @better-auth/prisma-adapter@1.7.22
  - @better-auth/telemetry@1.7.22
  - @better-auth/kysely-adapter@1.7.22
  - @better-auth/memory-adapter@1.7.22
  - @better-auth/mongo-adapter@1.7.22

## 1.7.21

### Patch Changes

- [#12126](https://github.com/better-auth/better-auth/pull/12126) [`4739122`](https://github.com/better-auth/better-auth/commit/4739122fa67c77cde71c4d1b60d84483fc1bf11b) Thanks [@hardikguptaofficialgit](https://github.com/hardikguptaofficialgit)! - On Prisma with MongoDB, when your id columns use `@db.ObjectId`, magic link and email OTP sign-in for users with an unverified email no longer fail with a 500 (`Malformed ObjectID`). SAML sign-in, DPoP-bound OAuth requests, and `private_key_jwt` client authentication are fixed the same way, and Sign-In with Ethereum now keeps the email the user supplied instead of a placeholder. Setups with plain `String` id columns and other databases are unaffected.

- [#12392](https://github.com/better-auth/better-auth/pull/12392) [`a277020`](https://github.com/better-auth/better-auth/commit/a277020fa3f0f379e153d008daad64267dc39227) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Fixed the device approval page showing a valid code as invalid when the same signed-in user looked it up twice at once, such as under React Strict Mode in development.

- [#12052](https://github.com/better-auth/better-auth/pull/12052) [`1c3410a`](https://github.com/better-auth/better-auth/commit/1c3410a5c3af5bb93505c8da3671f538b286d6b1) Thanks [@lakshya-dhariwal](https://github.com/lakshya-dhariwal)! - If you set `advanced.backgroundTasks.handler` and your database adapter runs transactions (the built-in Kysely connection, MongoDB with `client`, or Prisma or Drizzle with `transaction: true`), email sign-up now keeps the database writes made while sending the verification email or running `onExistingUserSignUp`. Before, those writes failed because the sign-up had already been saved. With `emailOTP({ overrideDefaultEmailVerification: true })`, the code was never stored, so new users could not verify their email.

  Whatever adapter or background handler you use, a sign-up verification email now goes out after the new user is saved, and `onExistingUserSignUp`, when a duplicate sign-up triggers it, runs after the request's database work completes. If `sendVerificationEmail` throws, the sign-up succeeds and the error is logged; before, the sign-up failed. To reject a sign-up, use a `databaseHooks.user.create.before` hook. If `onExistingUserSignUp` throws, the error is logged and the request still returns the generic response.

- [#12179](https://github.com/better-auth/better-auth/pull/12179) [`9105261`](https://github.com/better-auth/better-auth/commit/91052614cb82051d19d4290c09aaaf2059585ede) Thanks [@ghazy2001](https://github.com/ghazy2001)! - Generic OAuth providers configured with `discoveryHeaders` now send those headers when fetching the provider's signing keys from a `jwks_uri` on the same origin as `discoveryUrl`. Before, the keys request went out without them. Providers whose key endpoint requires the headers rejected it, so every ID token failed verification and sign-in failed. A `jwks_uri` on another origin still gets no headers.

  With `discoveryHeaders` set, the discovery request now follows redirects only within the origin of `discoveryUrl`, so the headers no longer reach another host. If your `discoveryUrl` redirects to another origin, discovery now fails and Better Auth logs an error. Set `discoveryUrl` to the final URL. Providers without `discoveryHeaders` are unaffected.

- [#12401](https://github.com/better-auth/better-auth/pull/12401) [`c3a94c5`](https://github.com/better-auth/better-auth/commit/c3a94c546af3c3bf4573f254b666facb4a94fc2d) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Generic OAuth providers configured with `authorizationHeaders` now send those headers when refreshing an access token, not only when exchanging the authorization code. Before, a provider whose token endpoint requires one of those headers accepted the sign-in but rejected every refresh. Providers without `authorizationHeaders` are unaffected.

  `refreshAccessToken` and `refreshAccessTokenRequest` from `@better-auth/core/oauth2` accept an optional `headers` input for providers that need extra headers on refresh. Client authentication headers still take precedence over it.

  Extra headers whose names differ only in case from a client authentication header, such as `Authorization` with `authentication: "basic"`, no longer produce a combined, invalid header on the code exchange or refresh. Client authentication replaces them, including headers a custom `tokenEndpointAuth` hook sets in any casing.

- [#12404](https://github.com/better-auth/better-auth/pull/12404) [`9b40ac6`](https://github.com/better-auth/better-auth/commit/9b40ac62af33d16952778bc3acfc0dc86d25a84a) Thanks [@bytaesu](https://github.com/bytaesu)! - Plugin packages no longer import from the `better-auth` root, so bundlers that split code stop emitting unused Kysely chunks when used with `better-auth/minimal`.

- [#12395](https://github.com/better-auth/better-auth/pull/12395) [`b0ced9d`](https://github.com/better-auth/better-auth/commit/b0ced9d2576db02f5c41b493e07e847d5a260e4d) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - On Cloudflare Workers, sign-ins with a `genericOAuth` provider that uses `discoveryUrl`, and OAuth provider requests that use a configured resource (`resources`), no longer hang. An auth instance created at module scope retries discovery and resource seeding on later requests. Previously, if the request running that retry ended first, every later request that needed it waited forever. Each request now retries on its own until one succeeds.

  On other runtimes, concurrent requests may send a few more discovery requests or resource lookups while the identity provider or database is unreachable.

- [#11912](https://github.com/better-auth/better-auth/pull/11912) [`5c12074`](https://github.com/better-auth/better-auth/commit/5c120747e4d5ab37f1fa71fee11653ade82739bc) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - If you use PostgreSQL and other schemas in the same database are dropped while Better Auth reads the database, for example one schema per tenant or parallel test runs, the startup schema check and `npx auth@latest migrate` no longer fail intermittently with `schema "…" does not exist` or `relation "…" does not exist`. The startup schema check now reads only the schemas on the connection's `search_path`, plus any schema set with `schemaName` or a schema plugin, and `migrate` reads only the schema it migrates. Before, both read every schema in the database. If no other schemas change while Better Auth reads the database, nothing changes for you.

- [#12403](https://github.com/better-auth/better-auth/pull/12403) [`e64f624`](https://github.com/better-auth/better-auth/commit/e64f62427300a1fb6885c0ceb494818f77684a82) Thanks [@bytaesu](https://github.com/bytaesu)! - SIWE verification no longer includes the internal error message (for example a database error) in its 401 response. The original error is now logged on the server instead.

- Updated dependencies [[`4739122`](https://github.com/better-auth/better-auth/commit/4739122fa67c77cde71c4d1b60d84483fc1bf11b), [`c3a94c5`](https://github.com/better-auth/better-auth/commit/c3a94c546af3c3bf4573f254b666facb4a94fc2d), [`4080630`](https://github.com/better-auth/better-auth/commit/40806302bf5245c675120bbd1e60f70e1f168252), [`5c12074`](https://github.com/better-auth/better-auth/commit/5c120747e4d5ab37f1fa71fee11653ade82739bc), [`b241ffc`](https://github.com/better-auth/better-auth/commit/b241ffc9404fa182fa60a2cf5c54765334729f4f), [`57fa843`](https://github.com/better-auth/better-auth/commit/57fa8432d89117e7a1ce49cdb7f194dbde0839e3), [`1a79da5`](https://github.com/better-auth/better-auth/commit/1a79da50672c8a7ccea89c93b11b25aea86262be), [`2d10ae7`](https://github.com/better-auth/better-auth/commit/2d10ae733eacab919ce13413ac9e840f2ea7f1c6), [`ef4d4f7`](https://github.com/better-auth/better-auth/commit/ef4d4f7dc457fc78b0414e9c6a60827a7a3eab0e)]:
  - @better-auth/core@1.7.21
  - @better-auth/prisma-adapter@1.7.21
  - @better-auth/mongo-adapter@1.7.21
  - @better-auth/kysely-adapter@1.7.21
  - @better-auth/telemetry@1.7.21
  - @better-auth/drizzle-adapter@1.7.21
  - @better-auth/memory-adapter@1.7.21

## 1.7.20

### Patch Changes

- Updated dependencies [[`a3f50d0`](https://github.com/better-auth/better-auth/commit/a3f50d064dd3bd1ee8a83a687ea54428aaec8997), [`e9b43d7`](https://github.com/better-auth/better-auth/commit/e9b43d7149cec0b52e8194b1341e582d0ea19bba), [`265629c`](https://github.com/better-auth/better-auth/commit/265629cb958913cf4459ea7545ae212ccaa485e1), [`e9b43d7`](https://github.com/better-auth/better-auth/commit/e9b43d7149cec0b52e8194b1341e582d0ea19bba)]:
  - @better-auth/core@1.7.20
  - @better-auth/memory-adapter@1.7.20
  - @better-auth/prisma-adapter@1.7.20
  - @better-auth/drizzle-adapter@1.7.20
  - @better-auth/kysely-adapter@1.7.20
  - @better-auth/mongo-adapter@1.7.20
  - @better-auth/telemetry@1.7.20

## 1.7.19

### Patch Changes

- [#12323](https://github.com/better-auth/better-auth/pull/12323) [`a10121d`](https://github.com/better-auth/better-auth/commit/a10121d33cfccc525c79777319288d220940164b) Thanks [@bytaesu](https://github.com/bytaesu)! - Fixed the `active-sessions` list in secondary storage being stored without an expiry when the last remaining session had less than a second left.

- [#12335](https://github.com/better-auth/better-auth/pull/12335) [`c41f8ff`](https://github.com/better-auth/better-auth/commit/c41f8ff08755c4b493a82b89d5f4555a4998c122) Thanks [@bytaesu](https://github.com/bytaesu)! - Fixed `/admin/create-user` leaving a user without a credential account when the password was rejected (for example by the Have I Been Pwned plugin), which made retrying with the same email fail with `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL`.

- [#12338](https://github.com/better-auth/better-auth/pull/12338) [`e786566`](https://github.com/better-auth/better-auth/commit/e786566dc553b3e21a9bdec0e7c4777dfb51bacf) Thanks [@bytaesu](https://github.com/bytaesu)! - Fixed `/admin/create-user` leaving a user without a credential account when creating that account failed, which made retrying with the same email fail with `USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL`.

- [#12336](https://github.com/better-auth/better-auth/pull/12336) [`ac778b7`](https://github.com/better-auth/better-auth/commit/ac778b70e9c35ce3fb13014fe7122f8faa1cd178) Thanks [@bytaesu](https://github.com/bytaesu)! - Client actions now send the HTTP method passed in the second-argument fetch options, the same as when it is nested under `fetchOptions`. Passing a lowercase `get` or `HEAD` method no longer fails because a request body was attached.

- [#12246](https://github.com/better-auth/better-auth/pull/12246) [`5eb69d8`](https://github.com/better-auth/better-auth/commit/5eb69d8371aac809c81b16b08f82f05a448c5583) Thanks [@AryaKesharwani](https://github.com/AryaKesharwani)! - `/device/token` now returns `invalid_client` instead of `invalid_grant` when `validateClient` rejects the `client_id`, matching `/device/code` and RFC 6749 section 5.2.

- [#12319](https://github.com/better-auth/better-auth/pull/12319) [`4b0327b`](https://github.com/better-auth/better-auth/commit/4b0327bfa363395fdba24bd51bdf18668e62657d) Thanks [@bytaesu](https://github.com/bytaesu)! - Plugin schema overrides (`modelName` and field names) no longer leak into other instances of the same plugin in one process.

- [#12320](https://github.com/better-auth/better-auth/pull/12320) [`2d5ef64`](https://github.com/better-auth/better-auth/commit/2d5ef64daee607af5ff2175262dc387a767f7e35) Thanks [@bytaesu](https://github.com/bytaesu)! - Fix OAuth sign-in failing with `state_mismatch` during the daylight saving time fall-back hour on servers that do not run in UTC. The stored OAuth state is no longer created already expired.

- [#12337](https://github.com/better-auth/better-auth/pull/12337) [`5f0a0fc`](https://github.com/better-auth/better-auth/commit/5f0a0fcef3b15ea4a657a08a46b71df96ada77cc) Thanks [@bytaesu](https://github.com/bytaesu)! - The OpenAPI schema now documents query parameters for endpoints whose query schema is wrapped in `z.optional()`, such as `/get-session` and Stripe's `/subscription/list`.

- [#12332](https://github.com/better-auth/better-auth/pull/12332) [`89e74b8`](https://github.com/better-auth/better-auth/commit/89e74b81e554e2a4edc5bf925adad59dfdace734) Thanks [@bytaesu](https://github.com/bytaesu)! - Fixed `organization.getInvitation` returning a missing, expired, or non-pending invitation error without a `code`. It now returns `INVITATION_NOT_FOUND` like the other invitation endpoints.

- [#12318](https://github.com/better-auth/better-auth/pull/12318) [`525bd7a`](https://github.com/better-auth/better-auth/commit/525bd7a7d866012c88f0fff2c488d352a6eb8f2e) Thanks [@bytaesu](https://github.com/bytaesu)! - Fix `listMembers` failing with a syntax error on PostgreSQL and MSSQL when the filter or offset matches no members.

- [#12366](https://github.com/better-auth/better-auth/pull/12366) [`23a60a3`](https://github.com/better-auth/better-auth/commit/23a60a31f42ab9f78f3db976d232df37f8414e9d) Thanks [@bytaesu](https://github.com/bytaesu)! - Fixed SIWE sign-in leaving a user behind when creating its wallet address or account failed, which blocked that wallet from signing in again.

- [#12340](https://github.com/better-auth/better-auth/pull/12340) [`29e45f8`](https://github.com/better-auth/better-auth/commit/29e45f84d5946a002330b56dc07600a156984a2c) Thanks [@bytaesu](https://github.com/bytaesu)! - Fixed social sign-up hanging on single-connection databases when the username plugin is enabled and the provider profile maps a username.

- Updated dependencies [[`8412a5f`](https://github.com/better-auth/better-auth/commit/8412a5f43b724648b3faaa452bec0a6ba8e01765), [`34ee100`](https://github.com/better-auth/better-auth/commit/34ee1008d8269d32b875e2743b9805090863f2f4)]:
  - @better-auth/core@1.7.19
  - @better-auth/drizzle-adapter@1.7.19
  - @better-auth/kysely-adapter@1.7.19
  - @better-auth/memory-adapter@1.7.19
  - @better-auth/mongo-adapter@1.7.19
  - @better-auth/prisma-adapter@1.7.19
  - @better-auth/telemetry@1.7.19

## 1.7.18

### Patch Changes

- [#12259](https://github.com/better-auth/better-auth/pull/12259) [`9e2a0ec`](https://github.com/better-auth/better-auth/commit/9e2a0ecbe7c976a291d214f8e709cfd1f7619c65) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Fixed "revoke all sessions" with `secondaryStorage` and `storeSessionInDatabase` so that sessions created while the revocation runs are revoked too. Sessions created by a `session.delete.after` hook still stay active.

- [#12244](https://github.com/better-auth/better-auth/pull/12244) [`85f4342`](https://github.com/better-auth/better-auth/commit/85f4342472522e91c7a263184962b55d5586778e) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - `getTestInstance` with `testWith: "mysql"` no longer hangs. It expects a MySQL server at `127.0.0.1:3306` whose `root` password is `root_password`, and it creates and drops a separate database for each instance, so several instances can run in one test file.

- [#12250](https://github.com/better-auth/better-auth/pull/12250) [`278bb28`](https://github.com/better-auth/better-auth/commit/278bb28191fbf16a4df38fce434727c4950991bd) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - `getTestInstance` from `better-auth/test` now closes the Postgres connection pool and the SQLite database it created when the test file finishes. Previously both stayed open until the test worker exited. With Vitest's default `sequence.hooks: "stack"`, `afterAll` hooks in your test files still run before this cleanup and can keep using the instance.

- Updated dependencies [[`9342a73`](https://github.com/better-auth/better-auth/commit/9342a73e3635719011828c798e276c0f908792de)]:
  - @better-auth/core@1.7.18
  - @better-auth/drizzle-adapter@1.7.18
  - @better-auth/kysely-adapter@1.7.18
  - @better-auth/memory-adapter@1.7.18
  - @better-auth/mongo-adapter@1.7.18
  - @better-auth/prisma-adapter@1.7.18
  - @better-auth/telemetry@1.7.18

## 1.7.17

### Patch Changes

- [#12181](https://github.com/better-auth/better-auth/pull/12181) [`b6a87ad`](https://github.com/better-auth/better-auth/commit/b6a87ad96f443805eef45f20feed37f867a5f6a7) Thanks [@aliamanatali](https://github.com/aliamanatali)! - A remembered sign-in or sign-up now refreshes its session like any other remembered session, even if an earlier sign-in in the same browser used `rememberMe: false`. Previously the earlier choice stayed in a `dont_remember` cookie until the browser closed, so the new session stopped sliding and expired `expiresIn` after it was created.

- [#12216](https://github.com/better-auth/better-auth/pull/12216) [`cff7c1c`](https://github.com/better-auth/better-auth/commit/cff7c1ceda1fb4446b033b897c84d3cff92c2019) Thanks [@bytaesu](https://github.com/bytaesu)! - Denying a device authorization request now rejects a session that was revoked but still present in the cookie cache, matching the behavior of approving a request.

- [#12217](https://github.com/better-auth/better-auth/pull/12217) [`16aa412`](https://github.com/better-auth/better-auth/commit/16aa41252139533922a4f6324d9a83f36e160eeb) Thanks [@bytaesu](https://github.com/bytaesu)! - IP wildcard trusted origins such as `exp://192.168.*.*:*` no longer match custom-scheme hosts with out-of-range or zero-padded octets like `192.168.999.999`.

- [#12219](https://github.com/better-auth/better-auth/pull/12219) [`9150314`](https://github.com/better-auth/better-auth/commit/9150314da38bfe1d0da718db1e828a41c21f5d3f) Thanks [@bytaesu](https://github.com/bytaesu)! - Signing up with an empty `phoneNumber` with the phone number plugin no longer stores the empty string or makes later sign-ups fail. Linking an account whose profile maps an empty phone number no longer replaces the user's verified number.

- [#12212](https://github.com/better-auth/better-auth/pull/12212) [`f5be351`](https://github.com/better-auth/better-auth/commit/f5be35166ea9f1d2ea81b9eb2d42e36db0d04e69) Thanks [@bytaesu](https://github.com/bytaesu)! - Fixed sessions created by a `session.delete.after` hook during "revoke all sessions" being treated as revoked immediately when `secondaryStorage` is used with `storeSessionInDatabase`.

- [#12211](https://github.com/better-auth/better-auth/pull/12211) [`98bcd98`](https://github.com/better-auth/better-auth/commit/98bcd9849c3e392f70d15e768795279109d7c90e) Thanks [@bytaesu](https://github.com/bytaesu)! - Fixed TOTP verification rejecting sessions created from an API key, so API-key sessions can now finish two-factor enrollment.

- [#12228](https://github.com/better-auth/better-auth/pull/12228) [`fbff537`](https://github.com/better-auth/better-auth/commit/fbff53792533ef5b9b96a6457d77bd71aff8e071) Thanks [@bytaesu](https://github.com/bytaesu)! - Trusted devices are honored again when an app runs the two-factor sign-in step from its own hook on another sign-in path, such as email OTP.

- Updated dependencies [[`fc2e00b`](https://github.com/better-auth/better-auth/commit/fc2e00bb4fd65e80246fdefcd5d8d5b1ea9d1512)]:
  - @better-auth/kysely-adapter@1.7.17
  - @better-auth/core@1.7.17
  - @better-auth/drizzle-adapter@1.7.17
  - @better-auth/memory-adapter@1.7.17
  - @better-auth/mongo-adapter@1.7.17
  - @better-auth/prisma-adapter@1.7.17
  - @better-auth/telemetry@1.7.17

## 1.7.16

### Patch Changes

- [#12198](https://github.com/better-auth/better-auth/pull/12198) [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e) Thanks [@bytaesu](https://github.com/bytaesu)! - `/admin/update-user` now requires the new `user:set-phone` permission to change `phoneNumber` or `phoneNumberVerified`. If you use a custom access control, add `set-phone` to your statements and grant it to roles that should change phone numbers.

- [#12198](https://github.com/better-auth/better-auth/pull/12198) [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e) Thanks [@bytaesu](https://github.com/bytaesu)! - Anonymous users are no longer linked or deleted on a sign-in that is still waiting for a second factor.

- [#12198](https://github.com/better-auth/better-auth/pull/12198) [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e) Thanks [@bytaesu](https://github.com/bytaesu)! - Email verification and change email links now only work for the account they were issued to. Opening a change email link no longer signs the user in, and it verifies the new email only if the current one was verified.

- [#12198](https://github.com/better-auth/better-auth/pull/12198) [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e) Thanks [@bytaesu](https://github.com/bytaesu)! - Wildcard trusted origins now match custom-scheme URLs by their parsed scheme, host, and path, and no longer match a URL with userinfo or one that cannot be parsed as an origin. A wildcard host made only of digits, dots, and wildcards, such as `192.168.*.*`, now matches only IPv4 addresses in that range.

- [#12198](https://github.com/better-auth/better-auth/pull/12198) [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e) Thanks [@bytaesu](https://github.com/bytaesu)! - Looking up a user by email now returns only an account whose stored address matches the requested one, ignoring case, even on databases with accent-insensitive collations. The email OTP password reset routes now validate the address and send the code to the address on the account.

- [#12198](https://github.com/better-auth/better-auth/pull/12198) [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e) Thanks [@bytaesu](https://github.com/bytaesu)! - Email change codes from the email OTP plugin are now bound to the requesting account and the new address. Codes sent before the upgrade must be requested again.

- [#12198](https://github.com/better-auth/better-auth/pull/12198) [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e) Thanks [@bytaesu](https://github.com/bytaesu)! - Fixed the email OTP `checkVerificationOtp` and `resetPassword` endpoints and the phone number `resetPassword` endpoint allowing more OTP guesses than `allowedAttempts` when requests arrive concurrently. A correct check still leaves the OTP usable for the follow-up call.

- [#12198](https://github.com/better-auth/better-auth/pull/12198) [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e) Thanks [@bytaesu](https://github.com/bytaesu)! - The Expo authorization proxy now sets the signed state cookie only for an unexpired state issued by the server. `getAuthStateVerificationIdentifier` is now exported for plugins that look up OAuth state records.

- [#12198](https://github.com/better-auth/better-auth/pull/12198) [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e) Thanks [@bytaesu](https://github.com/bytaesu)! - Passkey registration, device authorization, two-factor enrollment and verification, social account linking, and phone number changes now reject a session revoked in the database or secondary storage, even when cookie caching is enabled. Sessions created from API keys are refused on these routes, except two-factor enrollment and phone number changes.

- [#12198](https://github.com/better-auth/better-auth/pull/12198) [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e) Thanks [@bytaesu](https://github.com/bytaesu)! - Generic OAuth providers whose discovery document has a `jwks_uri` now reject a user profile whose `sub` differs from the ID token's `sub`. Direct ID-token sign-in and linking with a generic OAuth provider now resolve the profile from the verified ID token only and ignore a submitted access or refresh token.

- [#12198](https://github.com/better-auth/better-auth/pull/12198) [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e) Thanks [@bytaesu](https://github.com/bytaesu)! - Pending organization invitations are now only returned to members whose role can create invitations, and creator-role invitations only to members who hold that role.

- [#12198](https://github.com/better-auth/better-auth/pull/12198) [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e) Thanks [@bytaesu](https://github.com/bytaesu)! - Organization invitations use random IDs when `advanced.database.generateId` is not set, including on adapters with sequential default IDs such as MongoDB. On MongoDB, new invitation IDs are strings instead of ObjectIds.

- [#12198](https://github.com/better-auth/better-auth/pull/12198) [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e) Thanks [@bytaesu](https://github.com/bytaesu)! - Dynamic access control roles reused through `hasPermission`'s `useMemoryCache` option are now cached per request and per auth instance instead of in a process-global cache, so role changes apply on the next request.

- [#12198](https://github.com/better-auth/better-auth/pull/12198) [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e) Thanks [@bytaesu](https://github.com/bytaesu)! - Organization role lists are now trimmed and split on commas wherever they are stored or compared, and invitations with an empty role are rejected.

- [#12198](https://github.com/better-auth/better-auth/pull/12198) [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e) Thanks [@bytaesu](https://github.com/bytaesu)! - With the phone number plugin, `updateUserInfoOnLink` no longer copies an unverified `phoneNumber` from the linked provider's profile. An existing verified number is kept.

- [#12198](https://github.com/better-auth/better-auth/pull/12198) [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e) Thanks [@bytaesu](https://github.com/bytaesu)! - With `requireVerification`, phone number password reset now works only for a verified number. No reset code is sent to an unverified number, and `resetPassword` returns `PHONE_NUMBER_PENDING_VERIFICATION` without adding or changing a password.

- [#12198](https://github.com/better-auth/better-auth/pull/12198) [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e) Thanks [@bytaesu](https://github.com/bytaesu)! - With the phone number plugin, a new user no longer stores a `phoneNumber` that was not verified. Sign-up and sign-in routes reject one sent in the request, and a number from a social profile or in `data` passed to `createUser` is dropped unless it is marked verified.

- [#12198](https://github.com/better-auth/better-auth/pull/12198) [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e) Thanks [@bytaesu](https://github.com/bytaesu)! - Phone number verification and password reset codes are now stored under their own namespaces, so a phone number request can no longer create, consume or delete verification codes that belong to other flows. Codes sent before the upgrade must be requested again.

- [#12198](https://github.com/better-auth/better-auth/pull/12198) [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e) Thanks [@bytaesu](https://github.com/bytaesu)! - Account linking and new OAuth users now count an email as verified only when the provider claim is `true` or the string `"true"`, which covers generic OAuth, Cognito, and Microsoft Entra ID claims sent as strings. Any other `emailVerified` value, including a non-boolean value returned from `mapProfileToUser` such as `1`, now reads as unverified.

- [#12198](https://github.com/better-auth/better-auth/pull/12198) [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e) Thanks [@bytaesu](https://github.com/bytaesu)! - With secondary storage, revoking all of a user's sessions or deleting the user now also ends sessions missing from the cached session list.

- Updated dependencies [[`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e), [`f25081a`](https://github.com/better-auth/better-auth/commit/f25081ac0476a9a4295f7a9736ae7239974c7b1e)]:
  - @better-auth/drizzle-adapter@1.7.16
  - @better-auth/core@1.7.16
  - @better-auth/kysely-adapter@1.7.16
  - @better-auth/memory-adapter@1.7.16
  - @better-auth/mongo-adapter@1.7.16
  - @better-auth/prisma-adapter@1.7.16
  - @better-auth/telemetry@1.7.16

## 1.7.15

### Patch Changes

- [#12100](https://github.com/better-auth/better-auth/pull/12100) [`7769e91`](https://github.com/better-auth/better-auth/commit/7769e91a3e126335f0a67c08d40ec5a4723bfd36) Thanks [@bytaesu](https://github.com/bytaesu)! - The admin plugin now rejects banned users when a session is created outside an endpoint, such as through `internalAdapter.createSession`.

- [#12099](https://github.com/better-auth/better-auth/pull/12099) [`3f17193`](https://github.com/better-auth/better-auth/commit/3f17193023ed76a174a1564352cf0cbb7cddb948) Thanks [@bytaesu](https://github.com/bytaesu)! - The admin `update-user` endpoint now rejects `data.id` with a 400 error instead of attempting to change the user's primary key.

- [#12145](https://github.com/better-auth/better-auth/pull/12145) [`804ba8a`](https://github.com/better-auth/better-auth/commit/804ba8aa3a07b8840804960f24ec93c0ff61ce11) Thanks [@bytaesu](https://github.com/bytaesu)! - Headers and cookies set by a `hooks.before` hook that does not return early now reach the response instead of being dropped. When the endpoint sets the same header or cookie, the endpoint's value wins.

- [#12108](https://github.com/better-auth/better-auth/pull/12108) [`1391673`](https://github.com/better-auth/better-auth/commit/1391673e2cdba75240dd6ff67f7de94b72076449) Thanks [@bytaesu](https://github.com/bytaesu)! - The HubSpot helper in `genericOAuth` now encodes the access token as a single path segment when fetching token info, so tokens containing reserved characters are no longer truncated, and it returns `null` instead of requesting `/access-tokens/undefined` when no access token is present.

- [#12142](https://github.com/better-auth/better-auth/pull/12142) [`f63fb0e`](https://github.com/better-auth/better-auth/commit/f63fb0ec275d4ed810fbe2561af8d839c7b5f069) Thanks [@bytaesu](https://github.com/bytaesu)! - Organization and API key metadata, and OAuth proxy sign-ins whose `additionalData` contains a `constructor` field, no longer fail with "Potential prototype pollution attempt detected".

- [#12098](https://github.com/better-auth/better-auth/pull/12098) [`4cdcb1c`](https://github.com/better-auth/better-auth/commit/4cdcb1c002c1e13ca3aeca1e1d88be46b17dcbb9) Thanks [@bytaesu](https://github.com/bytaesu)! - Error messages for a malformed `BETTER_AUTH_SECRETS` entry now report the entry position instead of including the entry value.

- [#12097](https://github.com/better-auth/better-auth/pull/12097) [`6e7fa27`](https://github.com/better-auth/better-auth/commit/6e7fa279a52e5e31091e6bda78ab5d56a5c50d24) Thanks [@bytaesu](https://github.com/bytaesu)! - Fixed `/sign-in/username` and `/is-username-available` rejecting a username that sign-up accepts when `validationOrder.username` is `post-normalization`. Both endpoints now validate the same value as sign-up.

- [#12109](https://github.com/better-auth/better-auth/pull/12109) [`264de2b`](https://github.com/better-auth/better-auth/commit/264de2b8974277e7a9eb8bef3a4e2ca1eef8e68a) Thanks [@bytaesu](https://github.com/bytaesu)! - Fix the Vue client's `useSession(useFetch)` returning no session during Nuxt SSR when `baseURL` is inferred from the environment.

- Updated dependencies [[`9ef0c5b`](https://github.com/better-auth/better-auth/commit/9ef0c5bda9c5ebc46d2c5d93fc0874893d1c6256)]:
  - @better-auth/core@1.7.15
  - @better-auth/drizzle-adapter@1.7.15
  - @better-auth/kysely-adapter@1.7.15
  - @better-auth/memory-adapter@1.7.15
  - @better-auth/mongo-adapter@1.7.15
  - @better-auth/prisma-adapter@1.7.15
  - @better-auth/telemetry@1.7.15

## 1.7.14

### Patch Changes

- [#12031](https://github.com/better-auth/better-auth/pull/12031) [`d2cb7f5`](https://github.com/better-auth/better-auth/commit/d2cb7f56ca2e9faa9b1522117570c438aa367484) Thanks [@bytaesu](https://github.com/bytaesu)! - Two-factor TOTP now accepts imported Base32 secrets stored as `base32:<secret>`.

- Updated dependencies [[`2947ab7`](https://github.com/better-auth/better-auth/commit/2947ab76c3a141f205813de9201661ee21e327c2)]:
  - @better-auth/core@1.7.14
  - @better-auth/drizzle-adapter@1.7.14
  - @better-auth/kysely-adapter@1.7.14
  - @better-auth/memory-adapter@1.7.14
  - @better-auth/mongo-adapter@1.7.14
  - @better-auth/prisma-adapter@1.7.14
  - @better-auth/telemetry@1.7.14

## 1.7.13

### Patch Changes

- [#11985](https://github.com/better-auth/better-auth/pull/11985) [`9cb95fe`](https://github.com/better-auth/better-auth/commit/9cb95fe3d0f5b3bdd08522b42ef362739dc1597a) Thanks [@bytaesu](https://github.com/bytaesu)! - Type declarations no longer list type-only exports as values, so importing one as a value now fails type checking instead of failing at runtime.

- Updated dependencies [[`2712441`](https://github.com/better-auth/better-auth/commit/2712441e355204389c88a7eb546974cce1936b5f), [`1cf4b2c`](https://github.com/better-auth/better-auth/commit/1cf4b2c8f5bffdbdb101f11a6fefedbab6cf2994)]:
  - @better-auth/core@1.7.13
  - @better-auth/drizzle-adapter@1.7.13
  - @better-auth/kysely-adapter@1.7.13
  - @better-auth/memory-adapter@1.7.13
  - @better-auth/mongo-adapter@1.7.13
  - @better-auth/prisma-adapter@1.7.13
  - @better-auth/telemetry@1.7.13

## 1.7.12

### Patch Changes

- [#11925](https://github.com/better-auth/better-auth/pull/11925) [`fb48619`](https://github.com/better-auth/better-auth/commit/fb48619083d292639797eaa3c7168a010f1e3308) Thanks [@bytaesu](https://github.com/bytaesu)! - The JWT plugin now verifies JWTs and session cookie-cache JWTs with the algorithm of the stored key instead of the one named in the token header, and logs a warning when it signs or verifies a JWT without an issuer or audience.

- [#11924](https://github.com/better-auth/better-auth/pull/11924) [`681aa5c`](https://github.com/better-auth/better-auth/commit/681aa5c4439a5845e027d41eda01b84acc9c58b6) Thanks [@bytaesu](https://github.com/bytaesu)! - `auth.api.getSession()` now keeps the original database error as `error.cause` when the session lookup fails, so server code can tell a transient failure from a bug.

- [#11930](https://github.com/better-auth/better-auth/pull/11930) [`b18e3b8`](https://github.com/better-auth/better-auth/commit/b18e3b8fdfe3d6a03bfdf18b34ed8667459d85dd) Thanks [@bytaesu](https://github.com/bytaesu)! - OAuth callbacks completed through the OAuth proxy now run the same checks as the standard OAuth callback, including issuer and ID token nonce validation.

- Updated dependencies [[`681aa5c`](https://github.com/better-auth/better-auth/commit/681aa5c4439a5845e027d41eda01b84acc9c58b6), [`4bc78ba`](https://github.com/better-auth/better-auth/commit/4bc78baa83aecea47ff30062d68820a578efeed3), [`876608d`](https://github.com/better-auth/better-auth/commit/876608da86036d9ca4b5c2a37ed0b01e29264e52), [`083a743`](https://github.com/better-auth/better-auth/commit/083a74329be51ed35c1981524f9c543984f08bd3), [`492134a`](https://github.com/better-auth/better-auth/commit/492134aeba6707bdfb371cf8ef817c945d6fb44f)]:
  - @better-auth/core@1.7.12
  - @better-auth/drizzle-adapter@1.7.12
  - @better-auth/kysely-adapter@1.7.12
  - @better-auth/memory-adapter@1.7.12
  - @better-auth/mongo-adapter@1.7.12
  - @better-auth/prisma-adapter@1.7.12
  - @better-auth/telemetry@1.7.12

## 1.7.11

### Patch Changes

- [#10719](https://github.com/better-auth/better-auth/pull/10719) [`bd65db0`](https://github.com/better-auth/better-auth/commit/bd65db02c1e7c854dc6090bd1e3885fc0cd55ec8) Thanks [@rendermani](https://github.com/rendermani)! - Recognize PostgreSQL `int8` as a valid number type in migration diffs. Kysely's introspector reports `pg_type.typname`, so Better Auth's own `bigint` columns (such as the database-backed rate limiter's `lastRequest`) came back as `int8` and were reported as a type mismatch on every run.

- [#11521](https://github.com/better-auth/better-auth/pull/11521) [`37a75c9`](https://github.com/better-auth/better-auth/commit/37a75c95d148e0db4f29f30cabcd2ceb26bc7085) Thanks [@aryan1306](https://github.com/aryan1306)! - Fix database-backed rate limiting returning an excessively large `X-Retry-After` header instead of the remaining seconds in the rate-limit window.

- Updated dependencies [[`ce96569`](https://github.com/better-auth/better-auth/commit/ce965696d1f8695e96e6b88490fc8ea2f8ab78ae), [`2f6ca3f`](https://github.com/better-auth/better-auth/commit/2f6ca3f370e80081d911a5e95a39393920b6d22e), [`dfd8dd2`](https://github.com/better-auth/better-auth/commit/dfd8dd287a4cfeb1d3541bb4e004e8f33edce15f)]:
  - @better-auth/core@1.7.11
  - @better-auth/drizzle-adapter@1.7.11
  - @better-auth/kysely-adapter@1.7.11
  - @better-auth/memory-adapter@1.7.11
  - @better-auth/mongo-adapter@1.7.11
  - @better-auth/prisma-adapter@1.7.11
  - @better-auth/telemetry@1.7.11

## 1.7.10

### Patch Changes

- [#11393](https://github.com/better-auth/better-auth/pull/11393) [`eebd47a`](https://github.com/better-auth/better-auth/commit/eebd47a0e7103caae35e4ac46971e293d1579594) Thanks [@breken-ai](https://github.com/breken-ai)! - If you use the `lastLoginMethod` plugin with `oneTap`, signing in through Google One Tap now records `"google"`, the same value as signing in with the Google button. Before, a One Tap sign-in recorded nothing: the `better-auth.last_used_login_method` cookie kept its previous value or stayed unset, and so did `user.lastLoginMethod` with `storeInDatabase`.

  If your `customResolveMethod` includes a `/one-tap/callback` → `"google"` workaround, remove that mapping; keep the resolver if it handles other routes.

- [#11821](https://github.com/better-auth/better-auth/pull/11821) [`09d07e6`](https://github.com/better-auth/better-auth/commit/09d07e6feac8c0173551c9cbaee222d403c31fd9) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - The Google One Tap prompt (`authClient.oneTap()` without `button`) no longer calls `getSkippedReason()`, which Google's FedCM migration guide says to remove. Before, it called it under any `promptOptions.fedCM` setting.

  A skipped prompt now ends the flow and calls `onPromptNotification` right away instead of retrying. Google doesn't report why a prompt was skipped, and a prompt the user closed stays hidden for Google's cooldown period, so the retries could not bring it back. Dismissed prompts still retry as before.

  Google Identity Services still logs its FedCM migration warning, because it does so whenever `prompt()` receives a listener. The plugin needs the listener to track dismissals and skips, so the warning is expected and safe to ignore.

- [#11819](https://github.com/better-auth/better-auth/pull/11819) [`eaecb72`](https://github.com/better-auth/better-auth/commit/eaecb7229eeef5cfd763477b12f7dd2e44b89e51) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Google One Tap now applies your `socialProviders.google.mapProfileToUser` and custom `getUserInfo`, the same as the standard Google sign-in. Before, One Tap ignored both and always stored the token's `name`, `email`, `email_verified`, and `picture` claims.

  If you configured either one, users created through One Tap now get the fields it returns, including any extra fields such as a first name from `given_name`. Returning users are updated from it on each One Tap sign-in when `socialProviders.google.overrideUserInfoOnSignIn` is on, and so are existing users that One Tap links when `account.accountLinking.updateUserInfoOnLink` is on. Check that your mapper suits One Tap users too.

  If you set `socialProviders.google.overrideUserInfoOnSignIn`, One Tap sign-ins now update returning users' name, image, and email from Google, as the redirect sign-in already does.

  Setups that configure none of these, including `oneTap({ clientId })` with no Google provider, are unaffected.

- [#11820](https://github.com/better-auth/better-auth/pull/11820) [`88c9a37`](https://github.com/better-auth/better-auth/commit/88c9a378562fcb240085bd803a243062e2d28f47) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - If you set `autoSelect` or `cancelOnTapOutside` on `oneTapClient()`, the One Tap prompt and the Sign in with Google button now use them. Before, only values passed to `authClient.oneTap()` took effect, so with `autoSelect: true` on the plugin, returning users still had to pick an account. Values passed to `oneTap()` still override the plugin's. Apps that set these options only on `oneTap()`, or not at all, are unaffected.

- [#11696](https://github.com/better-auth/better-auth/pull/11696) [`0cf1f7c`](https://github.com/better-auth/better-auth/commit/0cf1f7c6bc7b9870b276fdf7d9f5c38af6dbaa30) Thanks [@drewsephski](https://github.com/drewsephski)! - You can now import the One Tap plugin from `better-auth/plugins/one-tap`, as you can for other plugins. Previously this import failed with a "not exported" error. Imports from `better-auth/plugins` and `better-auth/client/plugins` are unchanged.

- [#11822](https://github.com/better-auth/better-auth/pull/11822) [`414e845`](https://github.com/better-auth/better-auth/commit/414e845f128011369b451a3ffd15d8d314351cdb) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - You can now import the Captcha and OpenAPI plugins from `better-auth/plugins/captcha` and `better-auth/plugins/open-api`, as you can for other plugins. Previously these imports failed with a "not exported" error. Imports from `better-auth/plugins` are unchanged.

  If your TypeScript config uses `"moduleResolution": "node"` (or `node10`), `better-auth/plugins/multi-session` and `better-auth/test` now resolve their types. Previously TypeScript reported that it could not find their declarations. Projects using `bundler`, `node16`, or `nodenext` resolution are unaffected.

- Updated dependencies [[`fedd055`](https://github.com/better-auth/better-auth/commit/fedd05586c5a7ee2eb6b8d16b88b08dfb7e16a89), [`bbd0a19`](https://github.com/better-auth/better-auth/commit/bbd0a19c30fc384213d1e98b9a8a54a903a0b574), [`99cdfe7`](https://github.com/better-auth/better-auth/commit/99cdfe7c2e6bb3b8556b1ea8c3a336369cba6976)]:
  - @better-auth/core@1.7.10
  - @better-auth/mongo-adapter@1.7.10
  - @better-auth/drizzle-adapter@1.7.10
  - @better-auth/kysely-adapter@1.7.10
  - @better-auth/memory-adapter@1.7.10
  - @better-auth/prisma-adapter@1.7.10
  - @better-auth/telemetry@1.7.10

## 1.7.9

### Patch Changes

- [#11766](https://github.com/better-auth/better-auth/pull/11766) [`6edaa61`](https://github.com/better-auth/better-auth/commit/6edaa61e629625909a97d191809473030f24a2b6) Thanks [@bytaesu](https://github.com/bytaesu)! - An `onAPIError.onError` handler that throws or rejects no longer fails the request or causes an unhandled promise rejection. The error is logged and the original error response is returned. Async handlers now finish before the response is sent.

- Updated dependencies []:
  - @better-auth/core@1.7.9
  - @better-auth/drizzle-adapter@1.7.9
  - @better-auth/kysely-adapter@1.7.9
  - @better-auth/memory-adapter@1.7.9
  - @better-auth/mongo-adapter@1.7.9
  - @better-auth/prisma-adapter@1.7.9
  - @better-auth/telemetry@1.7.9

## 1.7.8

### Patch Changes

- [#11512](https://github.com/better-auth/better-auth/pull/11512) [`4175b34`](https://github.com/better-auth/better-auth/commit/4175b34a8f70d5abb542ac7fc205dc42f564c03a) Thanks [@bytaesu](https://github.com/bytaesu)! - Align the installed `@better-auth/utils` version with `better-call` while accepting `^0.4.2 || ^0.5.0` across official package peers.

- [#11565](https://github.com/better-auth/better-auth/pull/11565) [`b1cfc1e`](https://github.com/better-auth/better-auth/commit/b1cfc1ec1e006a52654c5441422fa26c240ee123) Thanks [@bytaesu](https://github.com/bytaesu)! - Omit non-returned custom fields from inferred output schema types.

- [#11540](https://github.com/better-auth/better-auth/pull/11540) [`678c555`](https://github.com/better-auth/better-auth/commit/678c555beb533c1416c1411a0d77129de2e97d31) Thanks [@bytaesu](https://github.com/bytaesu)! - Align cookie security attributes with RFC 6265bis.

- [#10591](https://github.com/better-auth/better-auth/pull/10591) [`193efff`](https://github.com/better-auth/better-auth/commit/193efff3d290740b1fd7c564b4b9b6f18343d05e) Thanks [@kdelay](https://github.com/kdelay)! - Expired or revoked sessions now clear stale cookies when using `customSession`.

- [#11625](https://github.com/better-auth/better-auth/pull/11625) [`369176e`](https://github.com/better-auth/better-auth/commit/369176e7f6201b4170269991bd3a14d3722eda41) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Fixed single-use checks for apps that set `advanced.database.generateId: "uuid"`. Default id generation is unaffected, and no migration is needed.
  - On SQLite and MySQL, SAML sign-in, DPoP-bound requests checked against the database replay store, `private_key_jwt` client authentication, and magic link or email OTP sign-ins that adopt an unverified account failed with a `NOT NULL` error on the `id` column. They now work. SIWE sign-in ignored the `email` field and used the wallet-derived address; it now uses the supplied email when no other account has it.
  - On Postgres and MongoDB, a reused SAML assertion, DPoP proof, or client assertion was accepted. Each one is now accepted only once.

  With `generateId: "serial"`, behavior is unchanged: these checks need string ids, and Better Auth now logs a warning the first time one of these flows runs.

- [#11391](https://github.com/better-auth/better-auth/pull/11391) [`352d04c`](https://github.com/better-auth/better-auth/commit/352d04c8eb40c597a54da8667d68e05a1cb69426) Thanks [@breken-ai](https://github.com/breken-ai)! - Fix `customSession` treating session lookup failures as signed-out users. Server-side `getSession` now throws an API error, and HTTP clients receive an error response.

- [#11750](https://github.com/better-auth/better-auth/pull/11750) [`e9d9921`](https://github.com/better-auth/better-auth/commit/e9d99212174c231559b8f75679fc0464dfd4345f) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Generic OAuth providers configured with `discoveryUrl` now recover without a restart when discovery fails at startup. Since 1.7.3, a provider whose discovery request failed at boot (for example, because the identity provider was still starting) was skipped, and every sign-in returned `PROVIDER_NOT_FOUND` until the app restarted. Better Auth now retries discovery on the next sign-in, callback, or account-linking request for that provider, and the provider works as soon as discovery succeeds. While discovery keeps failing, sign-in and account linking still return `PROVIDER_NOT_FOUND` and callbacks redirect with `error=oauth_provider_not_found`, and each request may wait up to 10 seconds for the retry.

- [#11549](https://github.com/better-auth/better-auth/pull/11549) [`1bd5c37`](https://github.com/better-auth/better-auth/commit/1bd5c37884f95766c737e35f4be86dfb46d31d36) Thanks [@bytaesu](https://github.com/bytaesu)! - Fix `lastLoginMethod` failing sign-in when `cookieName` or `maxAge` is explicitly `undefined`.

- [#11174](https://github.com/better-auth/better-auth/pull/11174) [`766cfb3`](https://github.com/better-auth/better-auth/commit/766cfb3f42f08665bd52b25b035d0041f000373d) Thanks [@Bekacru](https://github.com/Bekacru)! - Stop double-decoding `callbackURL`, `newUserCallbackURL` and `errorCallbackURL` on magic link verify so percent-encoded characters in callback query params are preserved.

- [#11505](https://github.com/better-auth/better-auth/pull/11505) [`c46992f`](https://github.com/better-auth/better-auth/commit/c46992f6ce548fad0f26f5f07dc8525893e8196c) Thanks [@bytaesu](https://github.com/bytaesu)! - Preserve the referenced model and field keys when generating Kysely migrations, so custom table names that match another model key produce the intended foreign keys.

- [#11718](https://github.com/better-auth/better-auth/pull/11718) [`1d95ebf`](https://github.com/better-auth/better-auth/commit/1d95ebf3fe9a788d9b6566495e0016e60d1fd7fd) Thanks [@bytaesu](https://github.com/bytaesu)! - Fix missing device sessions and failed automatic session switching after cache eviction when `storeSessionInDatabase` is enabled and `preserveSessionInDatabase` is disabled. Automatic switching now follows the order of held sessions, and large lists or sessions whose users no longer exist no longer cause valid sessions to disappear.

- [#10266](https://github.com/better-auth/better-auth/pull/10266) [`c68b2cd`](https://github.com/better-auth/better-auth/commit/c68b2cd8a5a03012ea77071ce74a7708210ea5a9) Thanks [@shiminshen](https://github.com/shiminshen)! - Projects that enable `exactOptionalPropertyTypes` can use the `oauthProvider()` and `mcp()` plugins again. Since 1.7.0, adding either plugin to `betterAuth()` failed to type-check with a TS2322 error.

- [#11637](https://github.com/better-auth/better-auth/pull/11637) [`2627237`](https://github.com/better-auth/better-auth/commit/2627237fae3d02c53b3ba68b3812cbc31905a24b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Projects using the organization plugin with `skipLibCheck: false` no longer get `TS2536: Type '"role"' cannot be used to index type ...` from `crud-members.d.mts`. The `role` returned by `getActiveMemberRole` is now typed as the organization's role names directly. Projects with `skipLibCheck: true` (the default in most templates) were unaffected.

- [#10866](https://github.com/better-auth/better-auth/pull/10866) [`3d1f008`](https://github.com/better-auth/better-auth/commit/3d1f008ae381dec01751725b7422985c84c74aae) Thanks [@heliohm](https://github.com/heliohm)! - The organization plugin no longer pulls every zod locale into server bundles.

- [#11626](https://github.com/better-auth/better-auth/pull/11626) [`67743ed`](https://github.com/better-auth/better-auth/commit/67743ed6e8d873114b723fc5c196aea17a870509) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Password resets and password changes no longer keep the new password when revoking the user's sessions fails. With `revokeSessionsOnPasswordReset` or `revokeOtherSessions`, database sessions are revoked and the password is saved in one transaction when transactions are enabled for the adapter, so a failure leaves the old password and sessions in place. Sessions in secondary storage are still removed after commit, on a best-effort basis. This covers `/reset-password`, the email OTP and phone number reset endpoints, and `/change-password`. `onPasswordReset` now runs after sessions are revoked, so a throwing callback no longer leaves them active, and a callback that lists the user's sessions no longer sees the revoked ones.

- [#10698](https://github.com/better-auth/better-auth/pull/10698) [`f0ce580`](https://github.com/better-auth/better-auth/commit/f0ce580fbdfd62bba262fb5c3625736197fd0eac) Thanks [@jashkarangiya](https://github.com/jashkarangiya)! - If you set the phone number plugin's `verifyOTP` option, `/phone-number/reset-password` now checks the code with it, as `/phone-number/verify` already does. Before, password reset always compared the code with the one Better Auth generated, so apps that verify codes through a provider such as Twilio Verify could not reset passwords. If your `sendPasswordResetOTP` sends the code Better Auth generates, make sure `verifyOTP` accepts that code. Apps that don't set `verifyOTP` are unaffected.

- [#11646](https://github.com/better-auth/better-auth/pull/11646) [`07a0938`](https://github.com/better-auth/better-auth/commit/07a09389ef00c0fc322983f2eca463194c642865) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - A failed password reset no longer spends the reset link or OTP. `/reset-password`, `/email-otp/reset-password` and `/phone-number/reset-password` now check the token or code without consuming it, validate and hash the new password, then consume it in the same transaction as the session revocation and password write. A rejected password, such as one refused by `haveIBeenPwned`, always leaves the link or OTP usable. A later failure, such as a failed session revocation or password write, also leaves it usable when the adapter's transactions are enabled and verification values are stored in the database (the default without secondary storage, or `verification.storeInDatabase: true`). Wrong codes still count against the OTP attempt limit.

- [#11643](https://github.com/better-auth/better-auth/pull/11643) [`92dfcea`](https://github.com/better-auth/better-auth/commit/92dfceaa14c287543f7cf62239641f4f7406cfb2) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - A sign-up that fails after its session is created no longer leaves that session in secondary storage. With `storeSessionInDatabase` enabled and `preserveSessionInDatabase` off, the secondary-storage copy is written only after the sign-up commits, and listing a user's sessions now reads the database, so a session whose cached copy failed to write is still listed and revoked. With other secondary-storage settings, sign-up, passkey registration and SSO sign-in with `resolveUser` keep the session write inside their transaction, so a storage failure rolls back the new user, passkey or account instead of keeping them without a session. A session revoked by a `session.create.after` database hook also stays revoked.

- [#11488](https://github.com/better-auth/better-auth/pull/11488) [`e15625f`](https://github.com/better-auth/better-auth/commit/e15625ff382a2dd9ea41e7d142d4098f6a8715a2) Thanks [@Bekacru](https://github.com/Bekacru)! - SvelteKit 3 projects can now install Better Auth without `--legacy-peer-deps`. The `@sveltejs/kit` peer range now includes `^3.0.0`; SvelteKit 2 projects are unaffected.

- Updated dependencies [[`4175b34`](https://github.com/better-auth/better-auth/commit/4175b34a8f70d5abb542ac7fc205dc42f564c03a), [`435645e`](https://github.com/better-auth/better-auth/commit/435645e5eb6fcd0a3a9a2bbd1fd486f47ff4c4cc), [`369176e`](https://github.com/better-auth/better-auth/commit/369176e7f6201b4170269991bd3a14d3722eda41), [`0cfe07d`](https://github.com/better-auth/better-auth/commit/0cfe07dccd5046308b4e957603cbd6d0918dca2c), [`9904b29`](https://github.com/better-auth/better-auth/commit/9904b29ece82ecf10f0bf5aa4b194d77aea2e898), [`e78f15a`](https://github.com/better-auth/better-auth/commit/e78f15aa316bedeaf53a654bb07d4a222ca5e578), [`60525e0`](https://github.com/better-auth/better-auth/commit/60525e08fd8f4c10385bcd9f215224a2144ef94a), [`8133265`](https://github.com/better-auth/better-auth/commit/813326536c79291d70897a18b63272fa1e7346a7), [`ea85d13`](https://github.com/better-auth/better-auth/commit/ea85d133d640233c1564417f3bad611d99356bb9), [`916ef5c`](https://github.com/better-auth/better-auth/commit/916ef5c5307103d9bea44446a40da5d31de2b3fe), [`1d95ebf`](https://github.com/better-auth/better-auth/commit/1d95ebf3fe9a788d9b6566495e0016e60d1fd7fd), [`6214610`](https://github.com/better-auth/better-auth/commit/62146108c70bbba57aab034bc79f98f016147e78), [`67743ed`](https://github.com/better-auth/better-auth/commit/67743ed6e8d873114b723fc5c196aea17a870509), [`c46d2a6`](https://github.com/better-auth/better-auth/commit/c46d2a6ac4442b2b9d2f301619a9f1b9ef400f55), [`92dfcea`](https://github.com/better-auth/better-auth/commit/92dfceaa14c287543f7cf62239641f4f7406cfb2), [`a9f455d`](https://github.com/better-auth/better-auth/commit/a9f455d586f4124bf8c544345f47130a93580103), [`9725f1b`](https://github.com/better-auth/better-auth/commit/9725f1b361a0b5db8a1b519e3c5aacae3ed2fb98)]:
  - @better-auth/core@1.7.8
  - @better-auth/drizzle-adapter@1.7.8
  - @better-auth/kysely-adapter@1.7.8
  - @better-auth/memory-adapter@1.7.8
  - @better-auth/mongo-adapter@1.7.8
  - @better-auth/prisma-adapter@1.7.8
  - @better-auth/telemetry@1.7.8

## 1.7.7

### Patch Changes

- [#11476](https://github.com/better-auth/better-auth/pull/11476) [`4186e36`](https://github.com/better-auth/better-auth/commit/4186e36d1505f881585dea03353a4fc4ff864474) Thanks [@bytaesu](https://github.com/bytaesu)! - Return CAPTCHA errors with the correct JSON Content-Type header.

- [#11469](https://github.com/better-auth/better-auth/pull/11469) [`8620aa9`](https://github.com/better-auth/better-auth/commit/8620aa94fdb9e158824cbba0d0fcf364143c56fe) Thanks [@aryan1306](https://github.com/aryan1306)! - Return rate limit errors with a JSON Content-Type header.

- [#11491](https://github.com/better-auth/better-auth/pull/11491) [`55cb92e`](https://github.com/better-auth/better-auth/commit/55cb92e940e6ac26e746bbb06b92c445050cdb09) Thanks [@bytaesu](https://github.com/bytaesu)! - Respect social provider `disableSignUp` when signing in with an ID token.

- [#11375](https://github.com/better-auth/better-auth/pull/11375) [`69defbc`](https://github.com/better-auth/better-auth/commit/69defbcabae430ca48e4ff1088c52a051566905e) Thanks [@bytaesu](https://github.com/bytaesu)! - Refresh the active organization after sign-in when a session hook selects the initial organization.

- [#11494](https://github.com/better-auth/better-auth/pull/11494) [`ac54bfd`](https://github.com/better-auth/better-auth/commit/ac54bfd67821a7607533af2059858b12bc54e26a) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Isolate OAuth state cookies and each OAuth Proxy payload with purpose-specific encryption keys. The `oAuthProxy` options and supported configuration remain unchanged.

  Upgrade all Better Auth nodes that handle the same cookie-backed OAuth or SAML relay-state flow together. Upgrade every OAuth Proxy participant, including production and preview or development deployments, in the same cutover. OAuth sign-in, account-linking, and cookie-backed SAML sign-in flows started before the upgrade must be restarted. Mixed old and new participants cannot exchange existing state or proxy payloads, and there is no fallback to the previous shared key.

- [#11494](https://github.com/better-auth/better-auth/pull/11494) [`ac54bfd`](https://github.com/better-auth/better-auth/commit/ac54bfd67821a7607533af2059858b12bc54e26a) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Magic Link verification now accepts only records issued for Magic Link. Magic
  Link records and database-backed OAuth or SAML state use separate verification
  identifier prefixes. Links and database-backed sign-ins started before the
  upgrade cannot complete; request new Magic Links and restart those sign-ins.
  Upgrade servers sharing verification storage together, and update
  `verification.storeIdentifier.overrides` rules for these flows to match the new
  `magic-link:` and `auth-state:` prefixes. The link token, callback state,
  endpoints, and public option types are unchanged.

  Upgrade installed Better Auth adapters, plugins, and integrations released
  with `better-auth` alongside it so participating packages use the same release
  version.

- Updated dependencies [[`35d7cd3`](https://github.com/better-auth/better-auth/commit/35d7cd389220f99cfc98ac699e6a42b48313a740), [`07bdf7e`](https://github.com/better-auth/better-auth/commit/07bdf7ecafb75222f7a24e0733cc3b056f84e9e8)]:
  - @better-auth/drizzle-adapter@1.7.7
  - @better-auth/kysely-adapter@1.7.7
  - @better-auth/core@1.7.7
  - @better-auth/memory-adapter@1.7.7
  - @better-auth/mongo-adapter@1.7.7
  - @better-auth/prisma-adapter@1.7.7
  - @better-auth/telemetry@1.7.7

## 1.7.6

### Patch Changes

- [#11325](https://github.com/better-auth/better-auth/pull/11325) [`af88385`](https://github.com/better-auth/better-auth/commit/af883851ae9c3b55c0d8240fabea3dc797cd5cd0) Thanks [@Wadiou](https://github.com/Wadiou)! - Admin plugin `bannedUserMessage` can now be a function that receives the banned user, so sign-in errors can include details such as the ban reason.

- [#11268](https://github.com/better-auth/better-auth/pull/11268) [`2fa501c`](https://github.com/better-auth/better-auth/commit/2fa501cdf9e022d5f7241fabce1a67f1828d777b) Thanks [@bytaesu](https://github.com/bytaesu)! - Support linking social accounts through the OAuth Proxy plugin.

- [#11366](https://github.com/better-auth/better-auth/pull/11366) [`d41e2ca`](https://github.com/better-auth/better-auth/commit/d41e2caf1a5bf09afc916087b739e0a5d00ab5c5) Thanks [@bytaesu](https://github.com/bytaesu)! - Use targeted PRAGMA queries when a Kysely dialect cannot introspect Cloudflare D1.

- [#11016](https://github.com/better-auth/better-auth/pull/11016) [`3d0efa3`](https://github.com/better-auth/better-auth/commit/3d0efa308d575c4aa184d65deaf29f2626add8fd) Thanks [@davbrito](https://github.com/davbrito)! - Support Vercel BotID checks on protected authentication routes in Vercel-hosted applications.

- [#11333](https://github.com/better-auth/better-auth/pull/11333) [`631ac29`](https://github.com/better-auth/better-auth/commit/631ac296a55ccecf51a7995e89a3e528a5f782da) Thanks [@bytaesu](https://github.com/bytaesu)! - Preserve logical model identity when a custom model name matches another schema key.

- [#11324](https://github.com/better-auth/better-auth/pull/11324) [`8853419`](https://github.com/better-auth/better-auth/commit/88534192c1d0fd62b108b568243a134e6df61ab1) Thanks [@XXMOHAMED012](https://github.com/XXMOHAMED012)! - Passwords longer than `maxPasswordLength` are now rejected with `PASSWORD_TOO_LONG` before hashing on sign-in (email, username, phone number), verify-password, change-password (`currentPassword`), delete-user, the two-factor endpoints that take a password, and admin create-user, matching what sign-up and password reset already did.

- [#11316](https://github.com/better-auth/better-auth/pull/11316) [`2ee1545`](https://github.com/better-auth/better-auth/commit/2ee1545f244d87e5edd6a003b48b90a5539f8afa) Thanks [@Smidge](https://github.com/Smidge)! - Fix React hydration mismatches when a session or plugin auth query resolves before a streamed component hydrates. Preserve the server-rendered pending state during hydration, then update to the current client state without changing ordinary or computed plugin stores.

- [#11376](https://github.com/better-auth/better-auth/pull/11376) [`fc45d08`](https://github.com/better-auth/better-auth/commit/fc45d08b26ac8e433fc7899a12be392cc52735ba) Thanks [@bytaesu](https://github.com/bytaesu)! - Prevent older auth-query responses from replacing newer results when requests overlap.

- Updated dependencies [[`41b7dc1`](https://github.com/better-auth/better-auth/commit/41b7dc15de41a8726422c392a4857d8764828891), [`d41e2ca`](https://github.com/better-auth/better-auth/commit/d41e2caf1a5bf09afc916087b739e0a5d00ab5c5), [`631ac29`](https://github.com/better-auth/better-auth/commit/631ac296a55ccecf51a7995e89a3e528a5f782da), [`2b13e01`](https://github.com/better-auth/better-auth/commit/2b13e011b4a4f8be4e4c39573b9e962cbabb2094)]:
  - @better-auth/prisma-adapter@1.7.6
  - @better-auth/kysely-adapter@1.7.6
  - @better-auth/core@1.7.6
  - @better-auth/drizzle-adapter@1.7.6
  - @better-auth/memory-adapter@1.7.6
  - @better-auth/mongo-adapter@1.7.6
  - @better-auth/telemetry@1.7.6

## 1.7.5

### Patch Changes

- [#11283](https://github.com/better-auth/better-auth/pull/11283) [`e56c45b`](https://github.com/better-auth/better-auth/commit/e56c45bddb8ca859175a47ab345b6c6dcc6da5d7) Thanks [@bytaesu](https://github.com/bytaesu)! - Log Cloudflare Turnstile error codes and binding mismatches on the server so CAPTCHA verification failures can be diagnosed.

- [#11209](https://github.com/better-auth/better-auth/pull/11209) [`8d37cc3`](https://github.com/better-auth/better-auth/commit/8d37cc3b7732a04908b28d8abb7f010a286d6c43) Thanks [@siam923](https://github.com/siam923)! - Remove the unused optional `better-sqlite3` peer dependency to prevent installation conflicts.

- [#11272](https://github.com/better-auth/better-auth/pull/11272) [`348fc26`](https://github.com/better-auth/better-auth/commit/348fc26c9904d800cd471947ba98abb5e8431b60) Thanks [@bytaesu](https://github.com/bytaesu)! - Use MySQL's reported byte lengths when validating indexes on existing string columns.

- [#11203](https://github.com/better-auth/better-auth/pull/11203) [`cb627eb`](https://github.com/better-auth/better-auth/commit/cb627ebeb174d9a35ccc79018110bbc7a50a6fb8) Thanks [@dshukertjr](https://github.com/dshukertjr)! - Add a `database.schemaName` option for direct PostgreSQL connections. When set, the adapter and the CLI qualify every statement with that schema, so `auth generate` writes a schema-qualified migration that creates the schema before its tables instead of relying on the connection's `search_path`.

- [#11270](https://github.com/better-auth/better-auth/pull/11270) [`133f6a2`](https://github.com/better-auth/better-auth/commit/133f6a27175ba21193742564d94aebfc9ec89920) Thanks [@bytaesu](https://github.com/bytaesu)! - Prevent PostgreSQL migrations from treating tables in other schemas or views in the active schema as Better Auth tables.

- Updated dependencies [[`e18bc83`](https://github.com/better-auth/better-auth/commit/e18bc83172dca1804f0c5c3eff41d65e2849c557), [`cb627eb`](https://github.com/better-auth/better-auth/commit/cb627ebeb174d9a35ccc79018110bbc7a50a6fb8), [`dae97ed`](https://github.com/better-auth/better-auth/commit/dae97ed932a084a11faa96a2e1abf052fc85d2ea)]:
  - @better-auth/drizzle-adapter@1.7.5
  - @better-auth/kysely-adapter@1.7.5
  - @better-auth/core@1.7.5
  - @better-auth/memory-adapter@1.7.5
  - @better-auth/mongo-adapter@1.7.5
  - @better-auth/prisma-adapter@1.7.5
  - @better-auth/telemetry@1.7.5

## 1.7.4

### Patch Changes

- [#11205](https://github.com/better-auth/better-auth/pull/11205) [`3f890eb`](https://github.com/better-auth/better-auth/commit/3f890eb631e0278045b3b5b40d29b11bd9d4c332) Thanks [@bytaesu](https://github.com/bytaesu)! - Support Vitest 5 in the testing utilities while retaining support for previously supported Vitest versions.

- [#11224](https://github.com/better-auth/better-auth/pull/11224) [`c1756a2`](https://github.com/better-auth/better-auth/commit/c1756a22745d4580425559b8800acc6e9a70e30f) Thanks [@bytaesu](https://github.com/bytaesu)! - Add `experimental.instrumentation.enabled` to disable Better Auth OpenTelemetry span creation per auth instance. Instrumentation remains enabled by default and independent of usage reporting.

- [#11217](https://github.com/better-auth/better-auth/pull/11217) [`9b9638e`](https://github.com/better-auth/better-auth/commit/9b9638ec99057ade649280fa1447408238158f1c) Thanks [@onmax](https://github.com/onmax)! - Allow `testUtils` auth helpers to accept additional session fields through the `session` option, including required fields without defaults and per-session overrides of configured defaults.

- Updated dependencies [[`3ff842a`](https://github.com/better-auth/better-auth/commit/3ff842ab7fdf60746b5d7bd8c27becd2d0a79c2e), [`b905bfe`](https://github.com/better-auth/better-auth/commit/b905bfe3d97de3c88fc31f7f2820531702df583e), [`c1756a2`](https://github.com/better-auth/better-auth/commit/c1756a22745d4580425559b8800acc6e9a70e30f)]:
  - @better-auth/core@1.7.4
  - @better-auth/drizzle-adapter@1.7.4
  - @better-auth/kysely-adapter@1.7.4
  - @better-auth/memory-adapter@1.7.4
  - @better-auth/mongo-adapter@1.7.4
  - @better-auth/prisma-adapter@1.7.4
  - @better-auth/telemetry@1.7.4

## 1.7.3

### Patch Changes

- [#11060](https://github.com/better-auth/better-auth/pull/11060) [`3660f06`](https://github.com/better-auth/better-auth/commit/3660f062d6e7a9b02e3fc8eee5b99482117ebba0) Thanks [@bytaesu](https://github.com/bytaesu)! - Handle malformed custom-scheme callback URLs without excessive processing.

- [#11037](https://github.com/better-auth/better-auth/pull/11037) [`5bd7096`](https://github.com/better-auth/better-auth/commit/5bd709640a14e03972420bbfe778e3c732df80d5) Thanks [@bytaesu](https://github.com/bytaesu)! - Prevent repeated TOTP enrollment from replacing an active authenticator and its backup codes.

- [#11120](https://github.com/better-auth/better-auth/pull/11120) [`7ec7146`](https://github.com/better-auth/better-auth/commit/7ec71461f1b3dcc0f9852ced5cc1ed7252ded4f2) Thanks [@onmax](https://github.com/onmax)! - Prevent `getSession` from failing when cookie caching is disabled while clients still have cached session cookies.

- [#9908](https://github.com/better-auth/better-auth/pull/9908) [`76d311f`](https://github.com/better-auth/better-auth/commit/76d311f4b94799496ddfc0be7d03db1731f4b2a6) Thanks [@harshil1712](https://github.com/harshil1712)! - Add Cloudflare as a built-in social provider, with support for client-secret authentication and PKCE clients without a secret.

- [#11188](https://github.com/better-auth/better-auth/pull/11188) [`c47b765`](https://github.com/better-auth/better-auth/commit/c47b76517d235d7cde07a1b4717f76b8f71a675f) Thanks [@bytaesu](https://github.com/bytaesu)! - Normalize Auth0 domains without a potentially slow trailing-slash regular expression.

- [#11084](https://github.com/better-auth/better-auth/pull/11084) [`2d5c63d`](https://github.com/better-auth/better-auth/commit/2d5c63d512164d4e18c5e67b79a9c7d19b27b669) Thanks [@bytaesu](https://github.com/bytaesu)! - Prevent duplicate session requests and hydration mismatches when using the Vue client with Nuxt `useFetch`.

- [#11147](https://github.com/better-auth/better-auth/pull/11147) [`a9d8c12`](https://github.com/better-auth/better-auth/commit/a9d8c12d14b99a2df35ae2fba98ad4e4bc512ad5) Thanks [@bytaesu](https://github.com/bytaesu)! - Add `isPasswordCompromised` for checking passwords against Have I Been Pwned in custom server-side flows, while ignoring padded response entries with zero occurrences.

- [#10988](https://github.com/better-auth/better-auth/pull/10988) [`9fc7498`](https://github.com/better-auth/better-auth/commit/9fc749867592536b6e472381581cee8f00f6b59b) Thanks [@bytaesu](https://github.com/bytaesu)! - Run callback hooks after proxied OAuth sign-ins and preserve server state when callback cookies are unavailable. The legacy `/oauth-proxy-callback` endpoint is deprecated and will be removed in the next minor release.

- [#11178](https://github.com/better-auth/better-auth/pull/11178) [`be0e007`](https://github.com/better-auth/better-auth/commit/be0e007e20ea310aa533acf49edfae34cfc797a9) Thanks [@bytaesu](https://github.com/bytaesu)! - Report missing tables, missing columns, and required columns Better Auth never writes during initialization, with guidance for fixing them. Kysely checks the live database schema. Authentication requests await the same check and are rejected if the schema does not match.

  Validation is enabled by default, including in production. Set `advanced.database.validateSchema: false` to disable runtime validation. `auth migrate` refuses to apply changes when required unwritten columns need manual repair.

- [#11069](https://github.com/better-auth/better-auth/pull/11069) [`0bb0dbf`](https://github.com/better-auth/better-auth/commit/0bb0dbf6f38ab53a0c1f2fb639acd7bd602e2a24) Thanks [@bytaesu](https://github.com/bytaesu)! - Improve dynamic organization role permission check performance.

- [#11153](https://github.com/better-auth/better-auth/pull/11153) [`2220ee7`](https://github.com/better-auth/better-auth/commit/2220ee726934de3aa128d5b4114391be8e9570cc) Thanks [@bytaesu](https://github.com/bytaesu)! - Restore sign-in compatibility with 1.6 databases by identifying accounts with `(providerId, accountId)` and removing the `issuer` requirement introduced in 1.7.0. Upgrading from 1.6 no longer requires an account schema migration. Ambiguous account keys are rejected instead of selecting an arbitrary account.

  If you applied the 1.7.0 through 1.7.2 account schema, remove its issuer unique index before upgrading. For SQL databases, also make `issuer` nullable or remove the column so sign-ups and account linking can succeed. `auth migrate` does not perform this cleanup. Follow the [upgrade guide](https://www.better-auth.com/docs/guides/1-7-upgrade-guide) for database-specific steps.

- [#10978](https://github.com/better-auth/better-auth/pull/10978) [`5fe5bc2`](https://github.com/better-auth/better-auth/commit/5fe5bc21d1bf699655054192f4f833bcc33d0ba4) Thanks [@BetterAndBetterII](https://github.com/BetterAndBetterII)! - Skip a generic OAuth provider when discovery fails instead of taking down the rest of the auth API.

- [#10963](https://github.com/better-auth/better-auth/pull/10963) [`74a7369`](https://github.com/better-auth/better-auth/commit/74a7369179cc6ab9fc2a9f13a67b33e8c00aa9ac) Thanks [@thisismert](https://github.com/thisismert)! - Track email OTP sign-ins in the last login method plugin.

- [#11085](https://github.com/better-auth/better-auth/pull/11085) [`e16b40a`](https://github.com/better-auth/better-auth/commit/e16b40aeadde4203c883f121e7e5f7a2ec04d6b2) Thanks [@bytaesu](https://github.com/bytaesu)! - Provide type-safe Nuxt `useFetch` integration for the Vue client's `useSession` hook.

- [#11066](https://github.com/better-auth/better-auth/pull/11066) [`c0444dc`](https://github.com/better-auth/better-auth/commit/c0444dc97928f46978c42083083d3b8642b89493) Thanks [@bytaesu](https://github.com/bytaesu)! - Upgrade the packaged Zod dependency to 4.5. Generated OpenAPI schemas now mark required request fields consistently with runtime validation, including passkey registration responses.

- Updated dependencies [[`352d012`](https://github.com/better-auth/better-auth/commit/352d012bd54e613782bf4af22aae24443541c77c), [`76d311f`](https://github.com/better-auth/better-auth/commit/76d311f4b94799496ddfc0be7d03db1731f4b2a6), [`3e9e197`](https://github.com/better-auth/better-auth/commit/3e9e19746e609004da31bea3356c0059611d9ed4), [`157ec8d`](https://github.com/better-auth/better-auth/commit/157ec8d8799ddda642f2fe40120fc364660a8864), [`baa08f4`](https://github.com/better-auth/better-auth/commit/baa08f4ee674f5cc39624063847c89f1bea73186), [`9e36635`](https://github.com/better-auth/better-auth/commit/9e36635eb2fbf27d58c70d3361724335ba9a9951), [`be0e007`](https://github.com/better-auth/better-auth/commit/be0e007e20ea310aa533acf49edfae34cfc797a9), [`a2bae0c`](https://github.com/better-auth/better-auth/commit/a2bae0cad04ccc23c40555c77f86b0da1ba40ebc), [`1a1b7d5`](https://github.com/better-auth/better-auth/commit/1a1b7d56f51cb9ce6b06334b22fcbfa0d52be05a), [`2220ee7`](https://github.com/better-auth/better-auth/commit/2220ee726934de3aa128d5b4114391be8e9570cc)]:
  - @better-auth/core@1.7.3
  - @better-auth/drizzle-adapter@1.7.3
  - @better-auth/prisma-adapter@1.7.3
  - @better-auth/kysely-adapter@1.7.3
  - @better-auth/memory-adapter@1.7.3
  - @better-auth/mongo-adapter@1.7.3
  - @better-auth/telemetry@1.7.3

## 1.7.2

### Patch Changes

- [#10875](https://github.com/better-auth/better-auth/pull/10875) [`d5d889b`](https://github.com/better-auth/better-auth/commit/d5d889bfd8708601d8f27526d35fb9568450b51e) Thanks [@bytaesu](https://github.com/bytaesu)! - Fix programmatic migrations failing on Cloudflare D1 while preserving existing-index validation across supported databases.

- [#10982](https://github.com/better-auth/better-auth/pull/10982) [`b4ad5a1`](https://github.com/better-auth/better-auth/commit/b4ad5a110ca4f2e043c0f23a8e5f87e0b31c3fc6) Thanks [@bytaesu](https://github.com/bytaesu)! - Built-in placeholder emails now consistently use the namespaced `{identifier}@{namespace}.placeholder.invalid` format.

- [#10934](https://github.com/better-auth/better-auth/pull/10934) [`c7a5c1a`](https://github.com/better-auth/better-auth/commit/c7a5c1a7ed65a5169e98bd347df91b16bb394692) Thanks [@bytaesu](https://github.com/bytaesu)! - Cookie-cache reads now warn when signed session data is invalid instead of silently appearing as a signed-out session.

- [#10879](https://github.com/better-auth/better-auth/pull/10879) [`78f0c39`](https://github.com/better-auth/better-auth/commit/78f0c3922c273de29bd0b77213fbc37cc3b5917e) Thanks [@starslingdev](https://github.com/apps/starslingdev)! - Test suites using `getTestInstance` now run faster because the shared fixture avoids production password-hashing costs by default. Custom `emailAndPassword.password` implementations continue to take precedence.

- [#10823](https://github.com/better-auth/better-auth/pull/10823) [`ce8a3ab`](https://github.com/better-auth/better-auth/commit/ce8a3ab5442fdd388f3b1346b71292cf617c3146) Thanks [@sosyz](https://github.com/sosyz)! - Ensure permanently banning a user clears any expiration from a previous temporary ban.

- [#10907](https://github.com/better-auth/better-auth/pull/10907) [`a021eaf`](https://github.com/better-auth/better-auth/commit/a021eafaf235dd08c0835d91ee714aca24c4605e) Thanks [@heliohm](https://github.com/heliohm)! - A client created with more plugins is again assignable to a client type declaring fewer plugins, as in 1.6.

- [#10959](https://github.com/better-auth/better-auth/pull/10959) [`c8dcfa5`](https://github.com/better-auth/better-auth/commit/c8dcfa57e11e22325dbb2a0cc1af6775f41b1315) Thanks [@bytaesu](https://github.com/bytaesu)! - Allow same-origin form submissions from pages using `Referrer-Policy: no-referrer` while continuing to reject untrusted request origins.

- [#10979](https://github.com/better-auth/better-auth/pull/10979) [`fced1a5`](https://github.com/better-auth/better-auth/commit/fced1a5d360c14e6358f88dedc9014ff862873f1) Thanks [@bytaesu](https://github.com/bytaesu)! - Allow relative callback and redirect URLs to use standard path, query, and fragment syntax while preserving open-redirect protections.

- [#10041](https://github.com/better-auth/better-auth/pull/10041) [`f6891a2`](https://github.com/better-auth/better-auth/commit/f6891a2d2d4f7ead7e9b13e65316a0cbd88f3fe4) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Allow `~` in relative callback URLs validated by trusted origin checks.

- [#10877](https://github.com/better-auth/better-auth/pull/10877) [`649818a`](https://github.com/better-auth/better-auth/commit/649818a2969594e58147a2cc08157812ea0b75ef) Thanks [@bytaesu](https://github.com/bytaesu)! - Prevent disabled MyISAM indexes from satisfying migration index checks.

- Updated dependencies [[`557e19b`](https://github.com/better-auth/better-auth/commit/557e19bfad0f2d2842903ddb1e768a0506aceaea), [`64da15b`](https://github.com/better-auth/better-auth/commit/64da15b0b1ca078d80f115ee0a5bd9ad4ca4d64e), [`d5d889b`](https://github.com/better-auth/better-auth/commit/d5d889bfd8708601d8f27526d35fb9568450b51e), [`b4ad5a1`](https://github.com/better-auth/better-auth/commit/b4ad5a110ca4f2e043c0f23a8e5f87e0b31c3fc6), [`ea77118`](https://github.com/better-auth/better-auth/commit/ea77118d4e00f69ddffed4fb42dfedc08594ea9e), [`5aea9f7`](https://github.com/better-auth/better-auth/commit/5aea9f77284dfb7b187e8e7bec0cebd4b8834123), [`fced1a5`](https://github.com/better-auth/better-auth/commit/fced1a5d360c14e6358f88dedc9014ff862873f1), [`e1d4011`](https://github.com/better-auth/better-auth/commit/e1d40116e2b6a797372ac82b9feea39f57285632)]:
  - @better-auth/core@1.7.2
  - @better-auth/kysely-adapter@1.7.2
  - @better-auth/drizzle-adapter@1.7.2
  - @better-auth/memory-adapter@1.7.2
  - @better-auth/mongo-adapter@1.7.2
  - @better-auth/prisma-adapter@1.7.2
  - @better-auth/telemetry@1.7.2

## 1.7.1

### Patch Changes

- [#10863](https://github.com/better-auth/better-auth/pull/10863) [`845bbd1`](https://github.com/better-auth/better-auth/commit/845bbd1de682ab87e03ce925f85087da81249a4e) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - `auth migrate` no longer attempts to add a required column with no default value to a table that already has rows. It stops with an error naming the column and the backfill to run first. Previously the generated statement failed on SQLite, Postgres, and SQL Server; on MySQL it filled the new column with an empty string for every existing row and reported success. If `auth migrate` already ran against a MySQL database on 1.7, run the check in the upgrade guide's account identity section.

  `getMigrations` throws the new `UnsafeMigrationError` (exported from `better-auth/db/migration`) for this refusal, so callers can distinguish it from other migration errors such as an index-definition conflict.

  `auth generate` still emits the statements for external migration tooling, with a comment banner naming any column that needs a manual backfill first.

  A required field whose database column is still nullable logs a warning instead of blocking the migration.

  A CLI command that fails now prints its error and exits with a non-zero code instead of an unhandled promise rejection.

- Updated dependencies []:
  - @better-auth/core@1.7.1
  - @better-auth/drizzle-adapter@1.7.1
  - @better-auth/kysely-adapter@1.7.1
  - @better-auth/memory-adapter@1.7.1
  - @better-auth/mongo-adapter@1.7.1
  - @better-auth/prisma-adapter@1.7.1
  - @better-auth/telemetry@1.7.1

## 1.7.0

### Minor Changes

- [#8733](https://github.com/better-auth/better-auth/pull/8733) [`4e8e4c7`](https://github.com/better-auth/better-auth/commit/4e8e4c7fc5fb2723144cbf41c4a1bfa28de8d671) Thanks [@bytaesu](https://github.com/bytaesu)! - Add `hydrateSession` to seed the client with a server-fetched session so `useSession` returns data on the first render.

- [#9930](https://github.com/better-auth/better-auth/pull/9930) [`0cbaf81`](https://github.com/better-auth/better-auth/commit/0cbaf81bed9dec4c56880ee78a532262386e1ec5) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Anonymous account linking now works after social and generic OAuth sign-in in Expo and other in-app browsers, where the OAuth callback returns without the session cookie. `onLinkAccount` fires and the anonymous user is migrated; before, it was silently skipped.

  Plugins can now carry server-trusted data across an OAuth redirect with the new `addOAuthServerContext` API, read back on the callback via `getOAuthState().serverContext`. Unlike `additionalData`, it cannot be set from the request body, so it is the right place for values the server must trust.

  For `@better-auth/oauth-provider`, the post-login authorization query now travels through that server-only channel, so it can no longer be injected through `additionalData`.

- [#10004](https://github.com/better-auth/better-auth/pull/10004) [`b36c38f`](https://github.com/better-auth/better-auth/commit/b36c38f9842d3416689340552989449a32007819) Thanks [@bytaesu](https://github.com/bytaesu)! - The captcha plugin now requires endpoint entries to match full auth paths unless they use wildcard patterns. This prevents requests like `/sign-in//email` from bypassing captcha while preserving trailing-slash matches like `/sign-in/email/`. To protect multiple routes, replace partial paths like `/sign-in` with explicit wildcards such as `/sign-in/*` or `/sign-in/**`.

- [#10746](https://github.com/better-auth/better-auth/pull/10746) [`6782647`](https://github.com/better-auth/better-auth/commit/6782647d7c2d248246f9ef3980e656725c29ce64) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - OAuth device grants now use `oauthDeviceAuthorization()` alongside `oauthProvider()` or `mcp()`. This single integration replaces both the standalone `deviceCodeGrant()` plugin and the shared-grant configuration. Standalone Device Authorization no longer accepts or stores RFC 8707 resources, and `onDeviceAuthRequest` receives only `clientId` and `scope`. The OAuth integration rejects resource indicators that are not absolute, fragment-free URIs.

  The OAuth integration replaces the optional `resource` column with `oauthClientId` and `resources`. Regenerate and apply the schema when using it. Before upgrading from an earlier 1.7 prerelease, let pending OAuth device codes expire or delete them because they cannot be exchanged through the new integration.

- [#10402](https://github.com/better-auth/better-auth/pull/10402) [`763a267`](https://github.com/better-auth/better-auth/commit/763a2671c5372d88c291881977c8a1c2e29034b1) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Plugin database schemas can now define named or generated table-level indexes across multiple fields. SQL migrations and generated Drizzle or Prisma schemas resolve configured table and column names consistently, while the MongoDB adapter creates the same indexes before the first index-enforcing write.

- [#9766](https://github.com/better-auth/better-auth/pull/9766) [`bf39cbf`](https://github.com/better-auth/better-auth/commit/bf39cbf13f3b934f728cde72b1e7ebdc4c85f641) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Add a server-only `auth.api.consumePhoneNumberOTP` API for custom phone OTP flows that need to verify and consume a code without creating or updating users or sessions.

- [#10330](https://github.com/better-auth/better-auth/pull/10330) [`081d3c3`](https://github.com/better-auth/better-auth/commit/081d3c379c720926295067d878c421b5e8684c78) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Allow the username plugin's separate `displayUsername` field to be omitted by
  setting `displayUsername: false` on both the server and client plugins.

- [#10059](https://github.com/better-auth/better-auth/pull/10059) [`49b5cf6`](https://github.com/better-auth/better-auth/commit/49b5cf650e1264ecc4c917ca193ea05c3b58a3b9) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Device Authorization now creates unique database indexes for `deviceCode` and `userCode`, so each generated code must be unique in its column. Existing installations on every adapter must resolve duplicate values before applying the migration. MySQL and SQL Server installations must also convert both columns to bounded strings and clean up values longer than 191 characters before running it.

  Generated codes are limited to 191 characters. Issuance makes up to 3 attempts to overcome unique-key collisions, then returns `server_error` if it cannot create a unique `deviceCode` and `userCode`. Default-generated user codes accept case changes and readability separators during verification, approval, and denial; custom codes outside the default alphabet are matched exactly. The `/device` limiter allows 5 requests over a window equal to the configured code lifetime, while `/device/token` polling keeps its separate interval behavior.

- [#9645](https://github.com/better-auth/better-auth/pull/9645) [`e014029`](https://github.com/better-auth/better-auth/commit/e0140297a59ddb59cccbcb4ba46c513de8cb86a7) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Harden the Electron OAuth flow and tighten custom-scheme trusted-origin matching.

  The Electron sign-in flow now mandates PKCE S256. Plain PKCE is rejected: the `code_challenge_method` parameter is gone and every authorization code is verified by hashing the verifier with SHA-256. The server no longer trusts an `electron-origin` header to set the request Origin. The Electron client now sends a real `Origin` (for example `myapp:/`), so upgrade the `@better-auth/electron` client and server together and make sure your app's scheme is in `trustedOrigins`. The unused `disableOriginOverride` option is removed.

  Custom-scheme entries in `trustedOrigins` now match by scheme and authority instead of string prefix. A host-less entry such as `myapp://` or `exp://` still trusts every host of that scheme, but a host-bearing entry such as `myapp://callback` matches that host exactly, so it is no longer satisfied by `myapp://callback.attacker.tld`.

- [#9948](https://github.com/better-auth/better-auth/pull/9948) [`3d04fab`](https://github.com/better-auth/better-auth/commit/3d04fababbf3efd4c46a4012f46ed9397715c2e3) Thanks [@yordis](https://github.com/yordis)! - feat(generic-oauth): add `refreshTokenParams` config to forward extra params on token refresh

  Multi-tenant OIDC providers (Zitadel multi-org, Auth0 with `audience`) need to send extra body params on the refresh call to rescope tokens without a full authorization redirect. The generic-oauth plugin now accepts a `refreshTokenParams` option (object or sync/async function) that is merged into the refresh request body, with `grant_type` and `refresh_token` protected from override. The function form receives request metadata for the request that triggered the refresh, so request-scoped data (headers, cookies) is available without out-of-band state like AsyncLocalStorage.

  `UpstreamProvider.refreshAccessToken` now accepts an optional second `ctx` argument; the change is backwards compatible because existing implementations that take only `refreshToken` remain valid. See [#7554](https://github.com/better-auth/better-auth/issues/7554).

- [#9069](https://github.com/better-auth/better-auth/pull/9069) [`c7d2253`](https://github.com/better-auth/better-auth/commit/c7d22539ec4f7322d9625ae2953d397c3863d097) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Rewrite the generic OAuth plugin as a first-class social provider with OAuth 2.1 security defaults. Providers now use `signIn.social` + `callback/:id` instead of dedicated plugin endpoints, with PKCE required by default (OAuth 2.1), RFC 9207 issuer validation, OIDC auto-discovery with `openid` scope injection, and typed provider IDs.

  **Breaking changes:**
  - `signIn.oauth2({ providerId })` replaced by `signIn.social({ provider })`
  - `oauth2.link()` replaced by `linkSocial()`
  - Callback URL changed from `/api/auth/oauth2/callback/:id` to `/api/auth/callback/:id`
  - `genericOAuthClient()` removed; generic OAuth providers now use the standard social client APIs
  - `pkce` defaults to `true` (was `false`); set `pkce: false` for providers that reject PKCE
  - `authorizationUrlParams` and `tokenUrlParams` only accept `Record<string, string>`
  - `issuer` and `requireIssuerValidation` config fields removed; issuer validation is automatic via OIDC discovery
  - `mapProfileToUser` profile typed as `OAuth2UserInfo & Record<string, unknown>`

- [#9966](https://github.com/better-auth/better-auth/pull/9966) [`ec8a38c`](https://github.com/better-auth/better-auth/commit/ec8a38c08f5cfe2d922be0f8a49f2d0fa84de799) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - genericOAuth providers configured with a `discoveryUrl` now verify the provider's `id_token` against its published JWKS (signature, issuer, audience, and advertised algorithms) and bind it to the authorization request with a server-generated OIDC `nonce`. A sign-in whose `id_token` fails verification, or does not echo the expected `nonce`, is rejected.

  Set `disableIdTokenNonceBinding: true` on a provider that does not return the `nonce` claim in the authorization-code flow.

  These providers also accept client-submitted id_token sign-in through `signIn.social({ idToken })`, which previously returned `ID_TOKEN_NOT_SUPPORTED`.

  Providers configured with explicit endpoints instead of `discoveryUrl` are unchanged.

- [#9368](https://github.com/better-auth/better-auth/pull/9368) [`430c895`](https://github.com/better-auth/better-auth/commit/430c89549060ef6bd477ed2510650b9e49bba560) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Generic OAuth users can now sign out from the configured OpenID provider when they call `authClient.signOut()`. When a provider exposes a discovered or configured logout endpoint, Better Auth redirects to it and includes the stored `id_token_hint` when available. Pass `callbackURL` or configure `postLogoutRedirectURI` for the return flow, with optional `state`, or set `disableRedirect` to handle the returned `url` yourself. When multiple linked providers support logout, Better Auth selects the most recently updated account. Set `disableProviderLogout: true` to keep sign-out local.

- [#9431](https://github.com/better-auth/better-auth/pull/9431) [`523f95c`](https://github.com/better-auth/better-auth/commit/523f95c10db24b790bbd75fe85c86c34d3465267) Thanks [@pi0](https://github.com/pi0)! - feat: make `Auth` instance fetchable

- [#10577](https://github.com/better-auth/better-auth/pull/10577) [`5c45abc`](https://github.com/better-auth/better-auth/commit/5c45abcd2094d4a430cc84af6f9719fa0515ad71) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - MCP clients that hit a scope wall now learn exactly which scopes to ask for. Missing protected scopes produce a `403` with an RFC 6750 `insufficient_scope` `WWW-Authenticate` challenge that names every missing scope. Clients can union those scopes into one authorization request instead of opening one browser redirect per scope.
  - Configure protected scopes with `requiredScopes` through `RequireMcpAuthOptions` or the matching `createMcpProtectedRequestHandler` verifier option. Exact membership remains the default; `isScopeSatisfied` can define hierarchical policies.
  - Use `createInsufficientScopeError` when an operation determines its required scopes dynamically. `createResourceServerChallenge` converts that signal and recognized token failures into safe RFC 6750 challenges.
  - Use `challengeScopes` only as the unauthenticated challenge hint.

  Handler-produced responses, ordinary permission denials, configuration failures, and unrelated thrown values keep their original status and identity.

- [#10403](https://github.com/better-auth/better-auth/pull/10403) [`dbd302e`](https://github.com/better-auth/better-auth/commit/dbd302e422c66620cde391f6a80ab90ee34182f9) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Scope account identity by trusted issuer instead of provider configuration. Accounts now use the unique `(issuer, accountId)` key, so aliases for one OpenID Connect issuer deduplicate one external identity while equal subjects from different issuers remain separate. This identity deduplication does not introduce independent grant or provider lifecycle records for aliases.

  This release requires `Account.issuer` but preserves `Account.accountId` as the provider-assigned account identifier. Account-specific APIs select the local `Account.id` through the `accountId` request property; token and provider-profile APIs can instead select the signed account cookie with `useAccountCookie: true`. Credential accounts use `local:credential` and the linked user's stable `id` as their provider identity.

  OAuth provider identity now comes from raw verified profiles. OpenID Connect discovery uses `sub`, plain OAuth uses `id`, and providers can declare `accountSubject` for another immutable field; Better Auth no longer switches between `sub` and `id` at runtime. `getUserInfo().user` no longer carries provider identity, and `mapProfileToUser` cannot return `id`. Read the selected identity from `accountInfo.account.accountId` instead of `accountInfo.user.id`. The generic `microsoftEntraId` helper now requires a concrete tenant GUID; use the built-in Microsoft provider for multi-tenant authorities.

  SSO account subjects are now protocol-defined. OIDC uses the verified `sub` claim, and SAML uses the signed `NameID`; `mapping.id` is removed from both configurations. A manual SAML configuration without metadata XML must set `idpMetadata.entityID`, because `samlConfig.issuer` identifies the service provider and no longer acts as the IdP identity.

  Apply the reviewed account-identity backfill in the Better Auth 1.7 upgrade guide before deploying. The generated schema migration cannot assign trusted issuers or resolve existing identity collisions automatically.

- [#10359](https://github.com/better-auth/better-auth/pull/10359) [`8784c1c`](https://github.com/better-auth/better-auth/commit/8784c1c1f4301acf96d980e5bf81ff56435e2545) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Database joins have moved out of `experimental` into a stable option at `advanced.database.joins` (default: `false`).

  If you previously set `experimental: { joins: true }`, update your config to:

  ```ts
  advanced: {
    database: {
      joins: true,
    },
  }
  ```

  Adapters that support native joins use them when enabled. If an adapter cannot return joined data for a query, Better Auth falls back to additional queries and combines the results. Drizzle and Prisma users should ensure their schema includes the required relations (`npx auth@latest generate`).

- [#9992](https://github.com/better-auth/better-auth/pull/9992) [`e53582c`](https://github.com/better-auth/better-auth/commit/e53582ce55a0ddbca62f52efeb3459523816f222) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - The MCP plugin moves out of `better-auth` into its own package, `@better-auth/mcp`, built on `@better-auth/oauth-provider`. Import the authorization plugin and protected-request helpers from the package root. The in-core MCP client (`createMcpAuthClient` and its adapters) is removed; MCP protocol and transport clients come from the official version 2 `@modelcontextprotocol/client` and `@modelcontextprotocol/server` packages. The OAuth endpoints move from `/mcp/*` to `/oauth2/*`, with discovery at `/.well-known/oauth-authorization-server` and protected resource metadata at `/.well-known/oauth-protected-resource`. Discovery-based MCP clients pick up the new locations on their own.

  The shared-auth route helper is renamed from `withMcpAuth` to `requireMcpAuth`. The standalone protected-resource factory is renamed from `mcpHandler` to `createMcpProtectedRequestHandler`; pass one flat `McpProtectedRequestHandlerOptions` object with `issuer`, a single `audience`, optional `jwtVerifyOptions`, token-verification fields, and challenge fields. Its callback receives `accessTokenClaims`. `requireMcpAuth` verifies the access token against the published JWKS, validates DPoP proofs for DPoP-bound tokens, and passes the verified access-token claims to your handler.

  `createInsufficientScopeError` now validates a custom description against the RFC 6750 `error_description` character set when the error is constructed. Invalid descriptions throw `TypeError("invalid error_description")` before an error can reach resource-challenge serialization.

  MCP 2026-07-28 uses a stateless request and response transport. Serve MCP routes with version 2 of `@modelcontextprotocol/server`, configure `createMcpHandler` with `legacy: "reject"`, wrap it with `requireMcpAuth`, and export only `POST`. Remove MCP-route `GET` and `DELETE` exports and session-store options such as `redisUrl`. OAuth clients, consent, authorization codes, refresh tokens, and security records remain durable authorization state.

  To migrate, install `@better-auth/mcp`, `@better-auth/cimd`, and the official version 2 MCP client or server package needed by your application; add the `jwt()` plugin, which is now required for token signing; and move options that were nested under `oidcConfig` to flat options on `mcp({ ... })`. The database models change: `oauthApplication` becomes `oauthClient`, with new `oauthRefreshToken` and `oauthClientAssertion` tables. Regenerate or migrate your schema with `npx auth migrate` or `npx auth generate`.

- [#10204](https://github.com/better-auth/better-auth/pull/10204) [`0683a5f`](https://github.com/better-auth/better-auth/commit/0683a5f36befb45ade3866c7f8057791eadeee59) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Microsoft sign-in now identifies Entra accounts with the stable `oid` claim in both the built-in `microsoft` provider and the Generic OAuth `microsoftEntraId` helper. Tokens without a valid `oid` are rejected, and the Generic OAuth helper refuses to initialize unless Microsoft discovery provides ID-token verification metadata. Existing Microsoft account rows created from `sub` must be migrated before upgrading.

- [#9305](https://github.com/better-auth/better-auth/pull/9305) [`e7eb45b`](https://github.com/better-auth/better-auth/commit/e7eb45b065903f5fccddae491696cb069814a3c8) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - feat(oauth): per-request `additionalParams` and `loginHint` parity across `signIn.social`, `linkSocial`, and `signIn.sso`

  Unified escape hatch for customizing the provider authorization URL on a per-request basis. Previously, dynamic parameters like Google's `access_type=offline` / `prompt=consent`, Cognito's `identity_provider=Google`, or Microsoft's `domain_hint` could only be set as static server configuration.

  ### New capabilities
  - `signIn.social`, `linkSocial`, and `signIn.sso` accept `additionalParams: Record<string, string>`. Values are appended to the authorization URL as query parameters.
  - `linkSocial` also accepts `loginHint`, matching the surface of `signIn.social` and `signIn.sso`.
  - `OAuthProvider.createAuthorizationURL` gains `additionalParams` in its input contract; every built-in provider forwards it to the shared helper.
  - Generic-OAuth providers merge call-time `additionalParams` with the config-level `authorizationUrlParams`; call-time wins on key collision.
  - Cognito exposes a typed `identityProvider?: string` config option that maps to the `identity_provider` query parameter, avoiding magic strings.

  ### Security
  - The shared `createAuthorizationURL` helper silently drops any caller-supplied key in `RESERVED_AUTHORIZATION_PARAMS` (`state`, `client_id`, `redirect_uri`, `response_type`, `code_challenge`, `code_challenge_method`, `nonce`, `scope`). The request-body Zod schema rejects the same keys with 400, so misuse is visible at the edge rather than silently overriding security-critical parameters. `nonce` is reserved so a caller cannot replace the OIDC nonce Better Auth generates when binding a discovery provider's `id_token` to the authorization request.
  - Providers that use non-standard client identifiers (`wechat` → `appid`, `tiktok` → `client_key`) additionally filter those keys so a caller cannot swap the configured OAuth app.
  - Provider protocol constants that are required for the integration to function (`atlassian` → `audience`, `notion` → `owner`) are merged last so caller-supplied `additionalParams` cannot override them. Configured defaults that represent operator intent (e.g. Google `include_granted_scopes`, Cognito `identityProvider`) remain caller-overridable.
  - `signIn.sso` rejects `additionalParams` with 400 when the resolved provider is SAML; the SAML AuthnRequest is signed and cannot carry caller-supplied query parameters, so silently dropping them would mislead integrators.

  ### OpenAPI
  - Added `ZodRecord` handling to the OpenAPI generator so `z.record()` fields emit `type: object` with typed `additionalProperties`. Incidentally fixes a long-standing bug where `additionalData` was rendered as `type: string`.

  ### Refactors
  - `discord`, `roblox`, `zoom`, and `slack` providers now delegate to the shared `createAuthorizationURL` helper and inherit its RFC behavior and reserved-key guard.
  - `tiktok` and `wechat` keep their manual URL construction (non-standard OAuth2 parameter names and URL fragment requirements) but thread `additionalParams` with the same reserved-key filter.

  Closes [#2351](https://github.com/better-auth/better-auth/issues/2351).
  Closes [#5441](https://github.com/better-auth/better-auth/issues/5441).
  Closes [#5592](https://github.com/better-auth/better-auth/issues/5592).
  Closes [#5604](https://github.com/better-auth/better-auth/issues/5604).
  Supersedes [#4992](https://github.com/better-auth/better-auth/issues/4992) and [#5443](https://github.com/better-auth/better-auth/issues/5443).

- [#10127](https://github.com/better-auth/better-auth/pull/10127) [`7c7313c`](https://github.com/better-auth/better-auth/commit/7c7313c8189baabd11a2ecb681bd2b16eb40fa4d) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - OAuth sign-in, account linking, callback, and proxy flows now build `redirect_uri` from the current request base URL when `baseURL.allowedHosts` is configured. Built-in social providers and generic OAuth providers now use the resolved request host for redirects in multi-host deployments.

  Custom `OAuthProvider` implementations can omit `callbackPath` when using the shared `/callback/<provider-id>` route. Set `callbackPath` only for custom callback routes.

- [#10039](https://github.com/better-auth/better-auth/pull/10039) [`aedcb97`](https://github.com/better-auth/better-auth/commit/aedcb974f055c3514fe0464dc53d71d45a8a1725) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - feat(oauth-provider)!: DPoP-bound access tokens (RFC 9449)

  OAuth provider integrations can issue and verify DPoP sender-constrained tokens. Clients request them with `dpop_bound_access_tokens` at registration, `dpop_jkt` on the authorization request, or by targeting a resource configured with `dpopBoundAccessTokensRequired`. Issued tokens carry `cnf.jkt`, return `token_type: "DPoP"`, and stay bound through refresh-token rotation, introspection, and userinfo.

  Resource servers verify DPoP requests with `verifyAccessTokenRequest`, which checks the `Authorization: DPoP` scheme, the proof, the request target, the access-token hash, and proof replay. The MCP package advertises DPoP in protected resource metadata and verifies DPoP-bound requests. Proof replay is rejected through the database-backed verification store, so anti-replay holds across instances. `verifyAccessTokenRequest` and `requireMcpAuth` use that store by default; build one with `createDpopReplayStore(internalAdapter)` or pass a custom `dpop.replayStore`. This needs database-backed verification storage: a secondary-storage-only deployment rejects DPoP requests rather than skipping replay protection.

  Breaking: the raw-token verifier `verifyAccessToken` is renamed to `verifyBearerToken`, both in `better-auth/oauth2` and as the `oauthProviderResourceClient` action, and it rejects DPoP-bound tokens. Use `verifyAccessTokenRequest` on any endpoint that may receive them. The resource-request input type is renamed from `AccessTokenRequestInput` to `ResourceRequestInput`, and the DPoP algorithm option is `signingAlgorithms` everywhere.

  Run a schema migration for the DPoP token-binding fields: the `confirmation` column on the access-token and refresh-token tables. DPoP-bound clients also gain `dpopBoundAccessTokens` and resources `dpopBoundAccessTokensRequired`. No dedicated replay table is added; proof replay reuses the verification store.

- [#9828](https://github.com/better-auth/better-auth/pull/9828) [`4f53b61`](https://github.com/better-auth/better-auth/commit/4f53b61f49b470a40ccab18fe1fe4d80f225905f) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Verify social-provider id_tokens with a single shared verifier.

  Client-submitted id_token sign-in (`signIn.social({ idToken })` and account linking) is verified by one function instead of a per-provider `verifyIdToken` method. Each provider declares an `idToken` config with a JWKS source, issuer, and audience, and the core verifier runs the signature, issuer, audience, and nonce checks. A provider that declares no config rejects the client id_token path.

  PayPal previously accepted any decodable id_token without verifying its signature. PayPal derives identity from the access token, so it now declares no `idToken` config, and the client id_token path returns `ID_TOKEN_NOT_SUPPORTED`. PayPal sign-in through the redirect flow is unchanged.

  Custom providers that implement `UpstreamProvider` directly replace the removed `verifyIdToken` method with an `idToken` config:

  ```ts
  idToken: {
  	jwks: createRemoteJWKSet(new URL("https://issuer.example/.well-known/jwks.json")),
  	issuer: "https://issuer.example",
  	audience: clientId,
  },
  ```

  For verification that cannot use a local JWKS, pass `idToken: { verify: async (token, nonce) => boolean }`. The `verifyIdToken` and `disableIdTokenSignIn` provider options are unchanged.

- [#9079](https://github.com/better-auth/better-auth/pull/9079) [`6f2948e`](https://github.com/better-auth/better-auth/commit/6f2948e87bb5fa14bd2174a91f7143e1eced1b87) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - feat(oauth-provider): compute `at_hash` in ID tokens per OIDC Core §3.1.3.6

  ID tokens issued alongside an access token now include the `at_hash` claim, which cryptographically binds the two tokens to prevent token substitution attacks. The hash algorithm is selected based on the actual signing key's algorithm (EdDSA/Ed25519 uses SHA-512, RS/ES/PS384 uses SHA-384, RS/ES/PS512 uses SHA-512, all others use SHA-256).

  A new `resolveSigningKey()` export is available from `better-auth/plugins` to resolve the current JWKS signing key (including its algorithm). When using a custom `jwt.sign` callback, the signed ID token's header is validated against the declared algorithm to prevent `at_hash` mismatches.

- [#10135](https://github.com/better-auth/better-auth/pull/10135) [`f68044d`](https://github.com/better-auth/better-auth/commit/f68044dcfbd9fb83763249ed9509cfacbcce47be) Thanks [@brentmitchell25](https://github.com/brentmitchell25)! - Registered OAuth clients can now use the RFC 8628 device flow to obtain OAuth access tokens. Add `oauthDeviceAuthorization()` alongside `oauthProvider()` or `mcp()`, request a code at `/device/code`, and exchange it at `/oauth2/token` after the user approves it. OAuth and OpenID discovery advertise the `device_authorization_endpoint`.

  Device authorization requests can bind RFC 8707 resource indicators. `GET /device` returns the requested client, scopes, and resources to the authenticated user who owns the request. Token requests can reuse or narrow the approved resources, but cannot add new ones. Existing first-party device clients continue to receive Better Auth session tokens from `/device/token`.

  Enabling `oauthDeviceAuthorization()` adds nullable `oauthClientId` and `resources` fields to `deviceCode`. Regenerate and apply the database schema after adding the integration.

  Confidential clients authenticate at `/device/code` with their registered method, while public clients send `client_id`. Empty `client_id`, `scope`, `user_id`, and authentication values are treated as omitted; multiple non-empty values for any of these parameters return `invalid_request`, while multiple `resource` values remain supported. Unknown OAuth client IDs enter the standalone device flow only when `oauthDeviceAuthorization({ validateClient })` accepts them.

- [#9929](https://github.com/better-auth/better-auth/pull/9929) [`91f235f`](https://github.com/better-auth/better-auth/commit/91f235f8604cd432749adf18c7bd7d658aa1519b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Add `requireEmailVerification` to OAuth provider options, for built-in social providers and the Generic OAuth plugin. When a provider reports an unverified email, the user and account are still created or linked, but no session is issued: the OAuth callback redirects with `?error=email_not_verified`, and ID token and One Tap sign-in return `403` `EMAIL_NOT_VERIFIED`. Verification emails follow the existing `emailVerification.sendOnSignUp` / `sendOnSignIn` settings.

  It is opt-in per provider and does not inherit `emailAndPassword.requireEmailVerification`, so existing social logins keep working. The gate checks the local user's verification state, so a user verified through another method keeps access. Only enable it for providers that report a trustworthy `email_verified` signal.

- [#9648](https://github.com/better-auth/better-auth/pull/9648) [`d2a79ba`](https://github.com/better-auth/better-auth/commit/d2a79bae79b88e2b28cb678f5eefd9759239b627) Thanks [@brentmitchell25](https://github.com/brentmitchell25)! - OAuth provider now models protected resources explicitly. Configure them with `resources` or create them through the `oauthResource` admin API. Each resource can define token TTLs, allowed scopes, custom JWT claims, and JWT signing pins.

  `validAudiences` is removed. Move each existing resource identifier into `resources`; link clients that should be limited to specific resources through `oauthClientResource` or Dynamic Client Registration `resources`.

  Access-token issuance now applies resource policy to the requested RFC 8707 `resource` values. The OAuth provider narrows scopes to resource allowlists, uses the shortest configured TTL, strips reserved RFC 9068 claim names from custom claims, emits `jti`, and keeps repeated `resource` form parameters.

  Refresh-token TTLs now use the shortest applicable lifetime. Deployments with a per-resource `refreshTokenTtl` longer than `refreshTokenExpiresIn` will see refresh tokens expire at the provider default instead of the longer resource value.

  JWT signing can now honor per-resource pins. `signJWT()` accepts `signingKeyId` and `signingAlgorithm`; JWKS adapters expose `getKeyById()` and `getLatestKeyByAlg()`. The `jwks` table adds nullable `alg` and `crv` columns, and `keyPairConfigs` can provision multiple algorithms in one keyring.

  After upgrading, run `npx auth generate` and apply the migration before deploying. The migration adds `oauthResource`, `oauthClientResource`, and the new `jwks` columns. Without it, resources using `signingAlgorithm` cannot find matching keys.

  Resource servers should publish RFC 9728 protected-resource metadata at their own origin. The OAuth provider exposes challenge helpers that point clients at that metadata.

  `@better-auth/mcp` now requires an explicit `resource` option. The plugin stores that identifier as an OAuth resource, publishes RFC 9728 protected-resource metadata for it, and binds issued access tokens to that resource. Existing `mcp({ loginPage, consentPage })` setups should add a protected MCP resource identifier, for example `resource: "https://api.example.com/mcp"`.

- [#10397](https://github.com/better-auth/better-auth/pull/10397) [`bb6c102`](https://github.com/better-auth/better-auth/commit/bb6c1021e8f6200e60ff852cbd95fb6841a0ec4b) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Add `organization.getOrganization()` to fetch organization metadata without members or invitations.

- [#8931](https://github.com/better-auth/better-auth/pull/8931) [`34558bc`](https://github.com/better-auth/better-auth/commit/34558bc52b0e043021a1072f78de5f5439ae1734) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Add opt-in JWKS-backed asymmetric JWT support for `session_data` cookie cache tokens, so services can verify cookie-cache JWTs with public keys instead of shared secrets. Enable it with `jwt({ sessionCookieCache: true })` alongside `session.cookieCache.strategy = "jwt"`.

- [#8977](https://github.com/better-auth/better-auth/pull/8977) [`954b664`](https://github.com/better-auth/better-auth/commit/954b664f4f251f8dd028451dab3ab43067dbf890) Thanks [@ruban-s](https://github.com/ruban-s)! - allow passing `userId` and `organizationId` to the `listUserTeams` API. `userId` lets callers list teams for another member of an organization (gated behind the `member:update` permission). `organizationId` scopes the result to a specific organization without needing to switch the session's active organization, matching the pattern used by `addTeamMember`/`removeTeamMember`.

- [#9969](https://github.com/better-auth/better-auth/pull/9969) [`76a3342`](https://github.com/better-auth/better-auth/commit/76a33429fc2a3edcc85307bf81b9d92a95f9de6c) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Signing out with `secondaryStorage` and `session.preserveSessionInDatabase` now runs your configured `session.delete` hooks and marks the preserved session row as ended. OAuth Provider access and refresh tokens bound to that session are revoked and back-channel logout is dispatched on sign-out. Previously these hooks were skipped in this setup, so the tokens stayed valid until they expired.

- [#9657](https://github.com/better-auth/better-auth/pull/9657) [`1e5b808`](https://github.com/better-auth/better-auth/commit/1e5b80847208cf839c9d45363ca19b8eab41c68a) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Harden `private_key_jwt` and token endpoint client authentication, and add the helpers that make the fix structural.

  `@better-auth/core/oauth2` now exposes `encodeBasicCredentials` and `decodeBasicCredentials`, a round-trip-tested pair that follows RFC 6749 §2.3.1 (`application/x-www-form-urlencoded` each value, split on the first `:` only). The decoder accepts the scheme case-insensitively and tolerates one or more spaces before the credentials per RFC 7235 §2.1. `client_secret_basic` on the client side and the Better Auth OAuth provider on the server side both go through these helpers, so credentials containing reserved characters round-trip cleanly across the stack and headers like `basic xxx` or `Basic  xxx` are accepted.

  `createPrivateKeyJwtClientAssertionGetter` validates options eagerly. Unsupported algorithms (`HS256`, `none`), a JWK with no key material, and disagreement between an explicit `algorithm` and the JWK-embedded `alg` all throw at construction rather than on the first token request. `signPrivateKeyJwtClientAssertion` enforces the same checks for direct callers. **Breaking:** configurations that paired an unsupported JWK `alg` with a different explicit `algorithm` used to silently sign with the explicit option; they now fail at construction.

  **Breaking:** `@better-auth/oauth-provider` accepts client `jwks` metadata only as an RFC 7517 JWK Set object with a non-empty `keys` array. Replace `jwks: [key]` with `jwks: { keys: [key] }` in DCR payloads, administrative and user client creation, Client ID Metadata Documents, test fixtures, and generated client code. Remotely fetched `jwks_uri` responses must use the same object shape. EC keys must use P-256, P-384, or P-521; OKP keys must use Ed25519. When a key declares `alg`, it must be a supported `private_key_jwt` algorithm that matches the key type and curve; omit `alg` when the client chooses the algorithm in its assertion header. OAuth client rows previously written through `oauthToSchema` are already stored as JWK Set objects, so this is a request, configuration, and type migration rather than another database rewrite; audit rows written outside Better Auth separately.

  The SSO `private_key_jwt` flow redirects with `error_description=no_private_key_available` when a `resolvePrivateKey` callback returns no `privateKeyJwk` or `privateKeyPem`. The redirect path previously short-circuited only when the resolver was absent entirely; an empty resolver return fell through into an internal signing error.

  `better-auth/test` adds `getHttpTestInstance`, a counterpart to `getTestInstance` that binds a real HTTP listener on an OS-assigned port and constructs the auth instance against the discovered URL. It removes the temp-server-then-rebind race that test files have been individually copy-pasting.

- [#8836](https://github.com/better-auth/better-auth/pull/8836) [`93d3871`](https://github.com/better-auth/better-auth/commit/93d3871bd2f7c2fdd423c4c88a22a50b6333e656) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Add client authentication configuration for token endpoint requests across the stack, including `private_key_jwt` (RFC 7523).

  Generic OAuth providers now accept `tokenEndpointAuth` for token endpoint client authentication. Use `tokenEndpointAuth: { method: "private_key_jwt", getClientAssertion }` for JWT client assertions, `{ method: "none" }` for public clients, and `{ method: "client_secret_basic" }` or `{ method: "client_secret_post" }` with `clientSecret` for explicit secret-based client authentication. The existing `authentication: "basic" | "post"` option remains available for secret-based token requests.

  Use `createPrivateKeyJwtClientAssertionGetter()` to sign RFC 7523 assertions from a private key. The assertion getter receives `{ clientId, tokenEndpoint, grantType }`, so integrations do not duplicate client ID or token endpoint values inside assertion helpers. Core OAuth2 now exports private-key JWT-specific helpers and types: `signPrivateKeyJwtClientAssertion`, `createPrivateKeyJwtClientAssertionGetter`, `PrivateKeyJwtSigningAlgorithm`, and `PRIVATE_KEY_JWT_SIGNING_ALGORITHMS`.

  Token endpoint client authentication parameters are derived from `clientId`, `clientSecret`, and `tokenEndpointAuth`. Configured token endpoint authentication requires `clientId`; secret-based token endpoint authentication also requires `clientSecret`. Custom token parameters are for provider-specific fields and do not replace the configured client authentication values.

  `refreshAccessToken()` now forwards `resource` values to refresh-token requests, so RFC 8707 resource indicators work through both the high-level refresh helper and `refreshAccessTokenRequest()`.

  The synchronous OAuth2 request builders `createAuthorizationCodeRequest`, `createRefreshAccessTokenRequest`, and `createClientCredentialsTokenRequest` have been removed. Use the async `authorizationCodeRequest`, `refreshAccessTokenRequest`, and `clientCredentialsTokenRequest` helpers instead.

  Servers verify JWT client assertions signed with asymmetric keys, and clients can use the same token endpoint authentication contract for authorization code, refresh, and client credentials token requests.

- [#9134](https://github.com/better-auth/better-auth/pull/9134) [`652fa53`](https://github.com/better-auth/better-auth/commit/652fa53e4912837fe234651e7c7705fb35abe188) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - The dynamic `baseURL` config now ignores `x-forwarded-host` and `x-forwarded-proto` unless you set `advanced.trustedProxyHeaders: true`.

  Requests using `baseURL: { allowedHosts }` now resolve the auth origin from `Host` by default, so forwarded headers cannot select another allowed host unless trusted proxy headers are enabled.

  **Breaking change:** if your proxy exposes the public hostname only through `x-forwarded-host`, set `advanced.trustedProxyHeaders: true`. Deployments where the proxy rewrites `Host` to the public hostname (nginx default, Vercel, Cloudflare, and Netlify) are unaffected.

  **Migration:**

  ```ts
  betterAuth({
    baseURL: { allowedHosts: [...] },
    advanced: {
      trustedProxyHeaders: true,
    },
  });
  ```

- [#9240](https://github.com/better-auth/better-auth/pull/9240) [`729c00d`](https://github.com/better-auth/better-auth/commit/729c00d74c94f558893da1e3a9ee86451d1b23da) Thanks [@adrianmxb](https://github.com/adrianmxb)! - feat(username): add immutable username option

  This allows users to set their username during sign-up or first update, but prevents changing it to a different value afterwards. Users can still update other profile fields.

- [#10031](https://github.com/better-auth/better-auth/pull/10031) [`6fe9faa`](https://github.com/better-auth/better-auth/commit/6fe9faab65eb640dbe9bb762954a068586e8661c) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Remove the deprecated `oidcProvider` plugin from `better-auth/plugins`. Migrate OIDC authorization-server integrations to `@better-auth/oauth-provider`.

- [#10473](https://github.com/better-auth/better-auth/pull/10473) [`ed61b47`](https://github.com/better-auth/better-auth/commit/ed61b4798e0ccedadc3b0c0e0a2d08b5d4b7ed5a) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Add transactional OIDC user resolution so applications can link verified issuer and subject pairs to exact existing users while preserving or updating the local profile.

- [#10234](https://github.com/better-auth/better-auth/pull/10234) [`973fdde`](https://github.com/better-auth/better-auth/commit/973fdde79d9746b15d5ac0427049e8a008a7705c) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - The SIWE plugin now issues nonces before the wallet address or Chain ID is known. `authClient.siwe.nonce()` and `authClient.siwe.getNonce()` no longer accept wallet fields, `getNonce` must return an ERC-4361 nonce (8-250 alphanumeric characters), and SIWE verification now reads the wallet address and Chain ID from the signed ERC-4361 message.

- [#9864](https://github.com/better-auth/better-auth/pull/9864) [`41cca60`](https://github.com/better-auth/better-auth/commit/41cca606d14e7b8a1d16da662d644ca39fe4281f) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Add a `user.validateUserInfo` provisioning gate that lets applications reject an identity before a user is created or a new account is linked. It runs once at the creation step for every method that provisions a user (OAuth, SSO/SAML, email/password, magic link, email OTP, anonymous, SIWE, phone number, admin-created users, and SCIM), including stateless setups with no persistent database.

  It also re-runs when an existing OAuth or SSO user signs in again (`source.action` is `"sign-in"`), where it receives the fresh provider email and profile so a domain or org policy can reject a user whose provider identity moved out of bounds. Non-provider returning sign-ins are not re-validated.

  The callback receives the mapped `user` plus a `source` describing the `action` (`create-user`, `link-account`, or `sign-in`), the `method`, and provider metadata: `source.oauth` for OAuth providers and `source.sso` for OIDC/SAML SSO providers. Return `{ error, errorDescription }` to reject: browser flows redirect to the error URL and programmatic flows return a `403`.

- [#10036](https://github.com/better-auth/better-auth/pull/10036) [`ad35ead`](https://github.com/better-auth/better-auth/commit/ad35eadd130162565a1b93c27f3a66910dca0b0e) Thanks [@bytaesu](https://github.com/bytaesu)! - Require Google One Tap server callbacks to resolve a Google client ID before verifying ID tokens. Configure `oneTap({ clientId })` or `socialProviders.google.clientId` when using the One Tap plugin.

- [#9057](https://github.com/better-auth/better-auth/pull/9057) [`544f1c6`](https://github.com/better-auth/better-auth/commit/544f1c63c9826831d96a126fbe568d8a8a8fde68) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - feat(two-factor)!: add OTP-only enablement and a discriminated response

  `enableTwoFactor` now accepts a `method` parameter (`"otp" | "totp"`, default `"totp"`) and returns a discriminated response with a `method` field.

  ### `method: "otp"`
  - Sets `twoFactorEnabled: true` immediately.
  - Returns `{ method: "otp" }`.
  - Requires `otpOptions.sendOTP` to be configured on the server; rejects with `OTP_NOT_CONFIGURED` otherwise.

  ### `method: "totp"` (default)
  - Returns `{ method: "totp", totpURI, backupCodes }`.
  - Rejects with `TOTP_NOT_CONFIGURED` if `totpOptions.disable` is set.

  The existing `skipVerificationOnEnable` option remains supported for TOTP enrollment.

  ### Breaking changes
  - **Response shape changed**: `enableTwoFactor` includes a `method` field in the response (`"otp"` or `"totp"`).

### Patch Changes

- [#10014](https://github.com/better-auth/better-auth/pull/10014) [`73541c1`](https://github.com/better-auth/better-auth/commit/73541c119041113b1909fe244ff4b8210618b5b5) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Cloudflare Workers apps can now start when importing Better Auth subpaths such as `better-auth/db`. Beta builds were crashing during module initialization before application code ran.

- [#10299](https://github.com/better-auth/better-auth/pull/10299) [`cf8eaac`](https://github.com/better-auth/better-auth/commit/cf8eaac26e11bcdb7309d537f1730b2559963861) Thanks [@momomuchu](https://github.com/momomuchu)! - widen drizzle-kit peer dependency range

- [#10501](https://github.com/better-auth/better-auth/pull/10501) [`65fc17c`](https://github.com/better-auth/better-auth/commit/65fc17c755c3e2c8c77d5b401d612737764c219d) Thanks [@KingIronMan2011](https://github.com/KingIronMan2011)! - Expand the optional `drizzle-orm` peer range to `^0.45.2 || >=1.0.0-rc.1 <2.0.0`, matching `@better-auth/drizzle-adapter` and allowing Drizzle ORM v1 RC installations without peer dependency warnings.

- [#10622](https://github.com/better-auth/better-auth/pull/10622) [`ecd83da`](https://github.com/better-auth/better-auth/commit/ecd83daa01ec482d31667019737cb6697f03da0b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Sign-up no longer deadlocks when session cookie caching uses the JWT strategy on a single-connection SQLite database with native transactions enabled. JWKS key lookups and creation now resolve the transaction-scoped adapter instead of always querying the root connection, so minting a signing key during sign-up joins the surrounding transaction instead of racing it for the only available connection. On multi-connection databases (Postgres, MySQL) this also fixes a silent atomicity gap where a JWKS key created mid-transaction could commit independently of the transaction it was minted in.

- [#10293](https://github.com/better-auth/better-auth/pull/10293) [`fe4c820`](https://github.com/better-auth/better-auth/commit/fe4c8209479cc90a4c2e8692b2d84fde26926af2) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - `npx auth migrate` can now add required columns with static defaults and nullable
  unique columns to existing SQLite, PostgreSQL, and MySQL tables. Required unique
  columns still need distinct values to be backfilled manually before applying the
  unique constraint.

- [#9898](https://github.com/better-auth/better-auth/pull/9898) [`7fe0e2b`](https://github.com/better-auth/better-auth/commit/7fe0e2b165c17207a43863b0f1c12c401976d6b2) Thanks [@ItalyPaleAle](https://github.com/ItalyPaleAle)! - Add `clientAssertion` support to the Microsoft Entra ID social provider.

- [#9301](https://github.com/better-auth/better-auth/pull/9301) [`03e6c94`](https://github.com/better-auth/better-auth/commit/03e6c94e965a7e87c1d44074b8e90257cb1f1cd2) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Add `allowIdpInitiated` to `GenericOAuthConfig` and SSO `OIDCConfig` to support providers that initiate OAuth without a `state` parameter (e.g. Clever). When enabled, stateless callbacks restart the OAuth flow server-side with fresh state and PKCE, preserving CSRF protection. Also hardens `parseState` against undefined request bodies on GET callbacks.

- [#10065](https://github.com/better-auth/better-auth/pull/10065) [`2196ea6`](https://github.com/better-auth/better-auth/commit/2196ea65e724830d9f1066c6593210579de586b9) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - OAuth and device-authorization responses that carry credentials now consistently send `Cache-Control: no-store` and `Pragma: no-cache`, so proxies, CDNs, and browsers never cache them. This covers the token, introspection, and userinfo endpoints, dynamic and admin client registration, client secret rotation, and the device code and device token responses, including the error responses from those endpoints.

  Endpoints declare this with `metadata: { noStore: true }`, and the header set is exported from `@better-auth/core` as `NO_STORE_HEADERS` for responses built by hand.

- [#10124](https://github.com/better-auth/better-auth/pull/10124) [`06daf70`](https://github.com/better-auth/better-auth/commit/06daf7011e548ef5a7d513c96e3a440331977a7d) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Preserve the resolved OAuth user when `overrideUserInfo` returns `null` during account linking.

- [#9304](https://github.com/better-auth/better-auth/pull/9304) [`e0d2b9e`](https://github.com/better-auth/better-auth/commit/e0d2b9eb9b4a515e1b73be71e1e3681faaa9b55f) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Propagate sign-out to every connected app and cut off API access immediately, via OIDC Back-Channel Logout 1.0.

  When a user's session ends at the OP (sign-out, `/oauth2/end-session`, admin revoke, ban), `@better-auth/oauth-provider` now notifies every Relying Party that holds tokens for that session. The user's API access is cut off right away, instead of access tokens staying usable until their own TTL. Each client opts in by registering a `backchannel_logout_uri` (and optionally `backchannel_logout_session_required`) via DCR or the admin client-create endpoint. The provider signs a `logout+jwt` Logout Token per client and POSTs it to that client in parallel, with a short per-RP timeout.

  **Breaking change.** Introspection of an opaque or JWT access token whose bound session has ended now returns `{ active: false }`, and `/oauth2/userinfo` rejects it with `invalid_token`. Previously the token stayed active until its own TTL. If you relied on access tokens outliving the user's session, that no longer holds.

  Refresh tokens without `offline_access` are revoked on session end; `offline_access` refresh tokens are preserved so long-lived API access can survive the browser session (OIDC Back-Channel Logout 1.0 §2.7). Access-token invalidation on session end is an additional OP hardening choice beyond §2.7, enforced by session liveness, so it holds even when the JWT plugin is disabled.

  Delivery runs through the host's background task handler when one is configured (Vercel `waitUntil`, Cloudflare `ctx.waitUntil`); without a handler it completes inline so notifications are not lost on request teardown. Configure `advanced.backgroundTasks.handler` on serverless runtimes to keep sign-out fast.

  Discovery at `/.well-known/openid-configuration` and `/.well-known/oauth-authorization-server` advertises `backchannel_logout_supported: true` and `backchannel_logout_session_supported: true` when the JWT plugin is enabled. Every registered `backchannel_logout_uri` must be a credential-free public HTTPS URL without a fragment; loopback HTTP is rejected for both public and confidential clients. CIMD documents cannot register back-channel logout metadata. The SSRF host guard, which blocks private, reserved, tunneled, and cloud-metadata hosts, also covers a `private_key_jwt` client's `jwks_uri`.

  Schema changes on `@better-auth/oauth-provider`:
  - `oauthClient.backchannelLogoutUri: string | null`
  - `oauthClient.backchannelLogoutSessionRequired: boolean`
  - `oauthAccessToken.revoked: Date | null`

  `better-auth`'s `signJWT` gains an optional `header` argument, forwarded to custom remote signers. JWT profiles that need an explicit media type, such as `typ: "logout+jwt"`, can now set it without reaching for the low-level signing primitives.

- [#10125](https://github.com/better-auth/better-auth/pull/10125) [`a83152e`](https://github.com/better-auth/better-auth/commit/a83152e2e884b1ac1724f95cea2056795d60e5cc) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Create new OAuth accounts in the user creation transaction. Adapters with native
  transaction support roll back the user when the account write fails, while other
  adapters still perform the writes sequentially.

- [#10128](https://github.com/better-auth/better-auth/pull/10128) [`97903c9`](https://github.com/better-auth/better-auth/commit/97903c9cca47f5fa62cf1d2ab86f6228db04aff0) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Preserve previously granted OAuth scopes across sign-in re-authentication and refresh-token requests. `account.scope` now accumulates monotonically: newly granted scopes are merged in only when added via `linkSocial`, and providers returning a narrower scope claim than the user has granted no longer shrink the stored value.

- [#10170](https://github.com/better-auth/better-auth/pull/10170) [`6ddb555`](https://github.com/better-auth/better-auth/commit/6ddb5554c01da4df6c637013dac7ea4ec8a43b52) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Bundled dependencies were refreshed to their latest compatible releases, including jose, nanostores, the noble crypto packages, and SimpleWebAuthn. These updates are backward compatible and require no changes to existing projects.

- [#10390](https://github.com/better-auth/better-auth/pull/10390) [`0de88f5`](https://github.com/better-auth/better-auth/commit/0de88f5e61d96f460e02b8a526e58acb16455d15) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - SCIM connections can now provision Users, Groups, and direct memberships into application-defined provisioning domains without the organization or SSO plugins. Applications can map Group membership to validated custom roles through projections. The service also supports SCIM 2.0 discovery, filtering, pagination, response attribute selection, atomic PATCH operations, and common request patterns used by Microsoft Entra ID and Okta.

  This replaces the previous SCIM configuration, client APIs, database schema, and organization-backed Group model. Existing SCIM installations cannot migrate provisioning state in place. Follow the SCIM cutover in the 1.7 upgrade guide, including full directory reprovisioning, before resuming traffic.

  Deferred database side effects now run only after a successful transaction. A rolled-back User update no longer refreshes its cached profile, and a rolled-back bulk session revocation no longer invalidates sessions.

- [#10505](https://github.com/better-auth/better-auth/pull/10505) [`d701f90`](https://github.com/better-auth/better-auth/commit/d701f90e6f81ede26209a50a5100bd9914a7ad5a) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - One Tap, Electron, and Expo client plugins now compose with `createAuthClient` without TypeScript errors, and the resulting client preserves each plugin's inferred actions.

- [#10621](https://github.com/better-auth/better-auth/pull/10621) [`59c4c83`](https://github.com/better-auth/better-auth/commit/59c4c832fc4eed813e98b5b2c45a91cf2d4ad9e7) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Allow test instances to enable native database transactions for postgres and mysql.

- Updated dependencies [[`5c45abc`](https://github.com/better-auth/better-auth/commit/5c45abcd2094d4a430cc84af6f9719fa0515ad71), [`763a267`](https://github.com/better-auth/better-auth/commit/763a2671c5372d88c291881977c8a1c2e29034b1), [`5d38b13`](https://github.com/better-auth/better-auth/commit/5d38b138c3c73eb06fe247ef6631c66e86ccc92b), [`692b22c`](https://github.com/better-auth/better-auth/commit/692b22c517011444f812fe21c206e399e35e8417), [`ea06c5a`](https://github.com/better-auth/better-auth/commit/ea06c5a71f448dfc600f1c2f7b0de732730c79cd), [`3d04fab`](https://github.com/better-auth/better-auth/commit/3d04fababbf3efd4c46a4012f46ed9397715c2e3), [`430c895`](https://github.com/better-auth/better-auth/commit/430c89549060ef6bd477ed2510650b9e49bba560), [`de8394d`](https://github.com/better-auth/better-auth/commit/de8394de207bae2fe9d0b8d7e901a196c1dc08d0), [`dbd302e`](https://github.com/better-auth/better-auth/commit/dbd302e422c66620cde391f6a80ab90ee34182f9), [`8784c1c`](https://github.com/better-auth/better-auth/commit/8784c1c1f4301acf96d980e5bf81ff56435e2545), [`ecd83da`](https://github.com/better-auth/better-auth/commit/ecd83daa01ec482d31667019737cb6697f03da0b), [`e4818b5`](https://github.com/better-auth/better-auth/commit/e4818b545984dce99e3c798ead5691c5bf775a70), [`7fe0e2b`](https://github.com/better-auth/better-auth/commit/7fe0e2b165c17207a43863b0f1c12c401976d6b2), [`0683a5f`](https://github.com/better-auth/better-auth/commit/0683a5f36befb45ade3866c7f8057791eadeee59), [`e7eb45b`](https://github.com/better-auth/better-auth/commit/e7eb45b065903f5fccddae491696cb069814a3c8), [`7c7313c`](https://github.com/better-auth/better-auth/commit/7c7313c8189baabd11a2ecb681bd2b16eb40fa4d), [`aedcb97`](https://github.com/better-auth/better-auth/commit/aedcb974f055c3514fe0464dc53d71d45a8a1725), [`03e6c94`](https://github.com/better-auth/better-auth/commit/03e6c94e965a7e87c1d44074b8e90257cb1f1cd2), [`4f53b61`](https://github.com/better-auth/better-auth/commit/4f53b61f49b470a40ccab18fe1fe4d80f225905f), [`2196ea6`](https://github.com/better-auth/better-auth/commit/2196ea65e724830d9f1066c6593210579de586b9), [`91f235f`](https://github.com/better-auth/better-auth/commit/91f235f8604cd432749adf18c7bd7d658aa1519b), [`34558bc`](https://github.com/better-auth/better-auth/commit/34558bc52b0e043021a1072f78de5f5439ae1734), [`1e5b808`](https://github.com/better-auth/better-auth/commit/1e5b80847208cf839c9d45363ca19b8eab41c68a), [`93d3871`](https://github.com/better-auth/better-auth/commit/93d3871bd2f7c2fdd423c4c88a22a50b6333e656), [`97903c9`](https://github.com/better-auth/better-auth/commit/97903c9cca47f5fa62cf1d2ab86f6228db04aff0), [`ed61b47`](https://github.com/better-auth/better-auth/commit/ed61b4798e0ccedadc3b0c0e0a2d08b5d4b7ed5a), [`0de88f5`](https://github.com/better-auth/better-auth/commit/0de88f5e61d96f460e02b8a526e58acb16455d15), [`3a79aff`](https://github.com/better-auth/better-auth/commit/3a79aff58ed82e45caf04c2ee4acaf0f4d09a86c), [`41cca60`](https://github.com/better-auth/better-auth/commit/41cca606d14e7b8a1d16da662d644ca39fe4281f), [`d701f90`](https://github.com/better-auth/better-auth/commit/d701f90e6f81ede26209a50a5100bd9914a7ad5a)]:
  - @better-auth/core@1.7.0
  - @better-auth/drizzle-adapter@1.7.0
  - @better-auth/mongo-adapter@1.7.0
  - @better-auth/kysely-adapter@1.7.0
  - @better-auth/memory-adapter@1.7.0
  - @better-auth/prisma-adapter@1.7.0
  - @better-auth/telemetry@1.7.0

## 1.7.0-rc.6

### Patch Changes

- [#10769](https://github.com/better-auth/better-auth/pull/10769) [`773de54`](https://github.com/better-auth/better-auth/commit/773de54b18c0e920a3542bdecaf8b42fffc0dc4b) Thanks [@bytaesu](https://github.com/bytaesu)! - Prevent duplicate session requests during transient remounts while ensuring incomplete refreshes are revalidated.

- [#10794](https://github.com/better-auth/better-auth/pull/10794) [`2ad2928`](https://github.com/better-auth/better-auth/commit/2ad2928f967afa9f9858caecd01466ecb8686982) Thanks [@bytaesu](https://github.com/bytaesu)! - Restore client plugin declaration compatibility for downstream TypeScript consumers.

- Updated dependencies [[`692b22c`](https://github.com/better-auth/better-auth/commit/692b22c517011444f812fe21c206e399e35e8417)]:
  - @better-auth/drizzle-adapter@1.7.0-rc.6
  - @better-auth/core@1.7.0-rc.6
  - @better-auth/kysely-adapter@1.7.0-rc.6
  - @better-auth/memory-adapter@1.7.0-rc.6
  - @better-auth/mongo-adapter@1.7.0-rc.6
  - @better-auth/prisma-adapter@1.7.0-rc.6
  - @better-auth/telemetry@1.7.0-rc.6

## 1.7.0-rc.5

### Minor Changes

- [#10746](https://github.com/better-auth/better-auth/pull/10746) [`6782647`](https://github.com/better-auth/better-auth/commit/6782647d7c2d248246f9ef3980e656725c29ce64) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - OAuth device grants now use `oauthDeviceAuthorization()` alongside `oauthProvider()` or `mcp()`. This single integration replaces both the standalone `deviceCodeGrant()` plugin and the shared-grant configuration. Standalone Device Authorization no longer accepts or stores RFC 8707 resources, and `onDeviceAuthRequest` receives only `clientId` and `scope`. The OAuth integration rejects resource indicators that are not absolute, fragment-free URIs.

  The OAuth integration replaces the optional `resource` column with `oauthClientId` and `resources`. Regenerate and apply the schema when using it. Before upgrading from an earlier 1.7 prerelease, let pending OAuth device codes expire or delete them because they cannot be exchanged through the new integration.

- [#10330](https://github.com/better-auth/better-auth/pull/10330) [`081d3c3`](https://github.com/better-auth/better-auth/commit/081d3c379c720926295067d878c421b5e8684c78) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Allow the username plugin's separate `displayUsername` field to be omitted by setting `displayUsername: false` on both the server and client plugins.

### Patch Changes

- Updated dependencies []:
  - @better-auth/core@1.7.0-rc.5
  - @better-auth/drizzle-adapter@1.7.0-rc.5
  - @better-auth/kysely-adapter@1.7.0-rc.5
  - @better-auth/memory-adapter@1.7.0-rc.5
  - @better-auth/mongo-adapter@1.7.0-rc.5
  - @better-auth/prisma-adapter@1.7.0-rc.5
  - @better-auth/telemetry@1.7.0-rc.5

## 1.7.0-rc.4

### Patch Changes

- [#10676](https://github.com/better-auth/better-auth/pull/10676) [`90b5093`](https://github.com/better-auth/better-auth/commit/90b509344794b8064700371cbc04b985d0519839) Thanks [@bytaesu](https://github.com/bytaesu)! - Deduplicate in-flight session requests when React retries a suspended component.

- Updated dependencies []:
  - @better-auth/core@1.7.0-rc.4
  - @better-auth/drizzle-adapter@1.7.0-rc.4
  - @better-auth/kysely-adapter@1.7.0-rc.4
  - @better-auth/memory-adapter@1.7.0-rc.4
  - @better-auth/mongo-adapter@1.7.0-rc.4
  - @better-auth/prisma-adapter@1.7.0-rc.4
  - @better-auth/telemetry@1.7.0-rc.4

## 1.7.0-rc.3

### Minor Changes

- [#10059](https://github.com/better-auth/better-auth/pull/10059) [`49b5cf6`](https://github.com/better-auth/better-auth/commit/49b5cf650e1264ecc4c917ca193ea05c3b58a3b9) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Device Authorization now creates database indexes for device and user code lookups. Codes longer than 191 characters are rejected. Existing MySQL and SQL Server installations must convert these columns to bounded strings and resolve oversized values before running the migration.

- [#9368](https://github.com/better-auth/better-auth/pull/9368) [`430c895`](https://github.com/better-auth/better-auth/commit/430c89549060ef6bd477ed2510650b9e49bba560) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Generic OAuth users can now sign out from the configured OpenID provider when they call `authClient.signOut()`. When a provider exposes a discovered or configured logout endpoint, Better Auth redirects to it and includes the stored `id_token_hint` when available. Pass `callbackURL` or configure `postLogoutRedirectURI` for the return flow, with optional `state`, or set `disableRedirect` to handle the returned `url` yourself. When multiple linked providers support logout, Better Auth selects the most recently updated account. Set `disableProviderLogout: true` to keep sign-out local.

- [#10577](https://github.com/better-auth/better-auth/pull/10577) [`5c45abc`](https://github.com/better-auth/better-auth/commit/5c45abcd2094d4a430cc84af6f9719fa0515ad71) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - MCP clients that hit a scope wall now learn exactly which scopes to ask for. Missing protected scopes produce a `403` with an RFC 6750 `insufficient_scope` `WWW-Authenticate` challenge that names every missing scope. Clients can union those scopes into one authorization request instead of opening one browser redirect per scope.
  - Configure protected scopes with `requiredScopes` through `RequireMcpAuthOptions` or the matching `createMcpProtectedRequestHandler` verifier option. Exact membership remains the default; `isScopeSatisfied` can define hierarchical policies.
  - Use `createInsufficientScopeError` when an operation determines its required scopes dynamically. `createResourceServerChallenge` converts that signal and recognized token failures into safe RFC 6750 challenges.
  - Use `challengeScopes` only as the unauthenticated challenge hint.

  Handler-produced responses, ordinary permission denials, configuration failures, and unrelated thrown values keep their original status and identity.

- [#10204](https://github.com/better-auth/better-auth/pull/10204) [`0683a5f`](https://github.com/better-auth/better-auth/commit/0683a5f36befb45ade3866c7f8057791eadeee59) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Microsoft sign-in now identifies Entra accounts with the stable `oid` claim in both the built-in `microsoft` provider and the Generic OAuth `microsoftEntraId` helper. Tokens without a valid `oid` are rejected, and the Generic OAuth helper refuses to initialize unless Microsoft discovery provides ID-token verification metadata. Existing Microsoft account rows created from `sub` must be migrated before upgrading.

- [#10135](https://github.com/better-auth/better-auth/pull/10135) [`f68044d`](https://github.com/better-auth/better-auth/commit/f68044dcfbd9fb83763249ed9509cfacbcce47be) Thanks [@brentmitchell25](https://github.com/brentmitchell25)! - Registered OAuth clients can now use the RFC 8628 device flow to obtain provider-managed OAuth tokens. Add `deviceCodeGrant()` alongside `deviceAuthorization()` and `oauthProvider()`; clients request a code at `/device/code` and exchange it at `/oauth2/token` after the user approves it. OAuth and OpenID discovery now advertise `device_authorization_endpoint`.

  Device authorization requests can bind RFC 8707 resource indicators. `GET /device` now returns the requesting `client_id`, `scope`, and `resource` values to the authenticated user who owns the request, and `onDeviceAuthRequest` receives the resource as its third argument. Token requests can reuse or narrow the approved resource set, but requests that add a resource are rejected. Existing first-party device clients continue to receive Better Auth session tokens from `/device/token`.

  The `deviceCode` table adds an optional `resource` field. Run `npx @better-auth/cli generate` and apply the migration before deploying this update.

### Patch Changes

- [#10622](https://github.com/better-auth/better-auth/pull/10622) [`ecd83da`](https://github.com/better-auth/better-auth/commit/ecd83daa01ec482d31667019737cb6697f03da0b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Sign-up no longer deadlocks when session cookie caching uses the JWT strategy on a single-connection SQLite database with native transactions enabled. JWKS key lookups and creation now resolve the transaction-scoped adapter instead of always querying the root connection, so minting a signing key during sign-up joins the surrounding transaction instead of racing it for the only available connection. On multi-connection databases (Postgres, MySQL) this also fixes a silent atomicity gap where a JWKS key created mid-transaction could commit independently of the transaction it was minted in.

- [#10505](https://github.com/better-auth/better-auth/pull/10505) [`d701f90`](https://github.com/better-auth/better-auth/commit/d701f90e6f81ede26209a50a5100bd9914a7ad5a) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - One Tap, Electron, and Expo client plugins now compose with `createAuthClient` without TypeScript errors, and the resulting client preserves each plugin's inferred actions.

- [#10621](https://github.com/better-auth/better-auth/pull/10621) [`59c4c83`](https://github.com/better-auth/better-auth/commit/59c4c832fc4eed813e98b5b2c45a91cf2d4ad9e7) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Allow test instances to enable native database transactions for postgres and mysql.

- Updated dependencies [[`5c45abc`](https://github.com/better-auth/better-auth/commit/5c45abcd2094d4a430cc84af6f9719fa0515ad71), [`430c895`](https://github.com/better-auth/better-auth/commit/430c89549060ef6bd477ed2510650b9e49bba560), [`5c45abc`](https://github.com/better-auth/better-auth/commit/5c45abcd2094d4a430cc84af6f9719fa0515ad71), [`ecd83da`](https://github.com/better-auth/better-auth/commit/ecd83daa01ec482d31667019737cb6697f03da0b), [`0683a5f`](https://github.com/better-auth/better-auth/commit/0683a5f36befb45ade3866c7f8057791eadeee59), [`d701f90`](https://github.com/better-auth/better-auth/commit/d701f90e6f81ede26209a50a5100bd9914a7ad5a)]:
  - @better-auth/core@1.7.0-rc.3
  - @better-auth/kysely-adapter@1.7.0-rc.3
  - @better-auth/drizzle-adapter@1.7.0-rc.3
  - @better-auth/memory-adapter@1.7.0-rc.3
  - @better-auth/mongo-adapter@1.7.0-rc.3
  - @better-auth/prisma-adapter@1.7.0-rc.3
  - @better-auth/telemetry@1.7.0-rc.3

## 1.7.0-rc.2

### Minor Changes

- [#10402](https://github.com/better-auth/better-auth/pull/10402) [`763a267`](https://github.com/better-auth/better-auth/commit/763a2671c5372d88c291881977c8a1c2e29034b1) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Plugin database schemas can now define named or generated table-level indexes across multiple fields. SQL migrations and generated Drizzle or Prisma schemas resolve configured table and column names consistently, while the MongoDB adapter creates the same indexes before the first index-enforcing write.

- [#10403](https://github.com/better-auth/better-auth/pull/10403) [`dbd302e`](https://github.com/better-auth/better-auth/commit/dbd302e422c66620cde391f6a80ab90ee34182f9) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Scope account identity by trusted issuer instead of provider configuration. Accounts now use the unique `(issuer, providerAccountId)` key, so aliases for one OpenID Connect issuer deduplicate one external identity while equal subjects from different issuers remain separate. This identity deduplication does not introduce independent grant or provider lifecycle records for aliases.

  This release is breaking. `Account.accountId` is renamed to `Account.providerAccountId`, and `Account.issuer` is required. Account-specific APIs select the local `Account.id` through `accountId`; token and provider-profile APIs can instead select the signed account cookie with `useAccountCookie: true`. Credential accounts use `local:credential` and the linked user's stable `id` as their provider identity.

  OAuth provider identity now comes from raw verified profiles. OpenID Connect discovery uses `sub`, plain OAuth uses `id`, and providers can declare `accountSubject` for another immutable field; Better Auth no longer switches between `sub` and `id` at runtime. `getUserInfo().user` no longer carries provider identity, and `mapProfileToUser` cannot return `id`. Read the selected identity from `accountInfo.account.providerAccountId` instead of `accountInfo.user.id`. The generic `microsoftEntraId` helper now requires a concrete tenant GUID; use the built-in Microsoft provider for multi-tenant authorities.

  SSO account subjects are now protocol-defined. OIDC uses the verified `sub` claim, and SAML uses the signed `NameID`; `mapping.id` is removed from both configurations. A manual SAML configuration without metadata XML must set `idpMetadata.entityID`, because `samlConfig.issuer` identifies the service provider and no longer acts as the IdP identity.

  Apply the reviewed account-identity backfill in the Better Auth 1.7 upgrade guide before deploying. The generated schema migration cannot assign trusted issuers or resolve existing identity collisions automatically.

- [#10359](https://github.com/better-auth/better-auth/pull/10359) [`8784c1c`](https://github.com/better-auth/better-auth/commit/8784c1c1f4301acf96d980e5bf81ff56435e2545) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Database joins have moved out of `experimental` into a stable option at `advanced.database.joins` (default: `false`).

  If you previously set `experimental: { joins: true }`, update your config to:

  ```ts
  advanced: {
    database: {
      joins: true,
    },
  }
  ```

  Adapters that support native joins use them when enabled. If an adapter cannot return joined data for a query, Better Auth falls back to additional queries and combines the results. Drizzle and Prisma users should ensure their schema includes the required relations (`npx auth@latest generate`).

- [#10397](https://github.com/better-auth/better-auth/pull/10397) [`bb6c102`](https://github.com/better-auth/better-auth/commit/bb6c1021e8f6200e60ff852cbd95fb6841a0ec4b) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Add `organization.getOrganization()` to fetch organization metadata without members or invitations.

- [#10473](https://github.com/better-auth/better-auth/pull/10473) [`ed61b47`](https://github.com/better-auth/better-auth/commit/ed61b4798e0ccedadc3b0c0e0a2d08b5d4b7ed5a) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Add transactional OIDC user resolution so applications can link verified issuer and subject pairs to exact existing users while preserving or updating the local profile.

- [#10234](https://github.com/better-auth/better-auth/pull/10234) [`973fdde`](https://github.com/better-auth/better-auth/commit/973fdde79d9746b15d5ac0427049e8a008a7705c) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - The SIWE plugin now issues nonces before the wallet address or Chain ID is known. `authClient.siwe.nonce()` and `authClient.siwe.getNonce()` no longer accept wallet fields, `getNonce` must return an ERC-4361 nonce (8-250 alphanumeric characters), and SIWE verification now reads the wallet address and Chain ID from the signed ERC-4361 message.

### Patch Changes

- [#10299](https://github.com/better-auth/better-auth/pull/10299) [`cf8eaac`](https://github.com/better-auth/better-auth/commit/cf8eaac26e11bcdb7309d537f1730b2559963861) Thanks [@momomuchu](https://github.com/momomuchu)! - widen drizzle-kit peer dependency range

- [#10390](https://github.com/better-auth/better-auth/pull/10390) [`0de88f5`](https://github.com/better-auth/better-auth/commit/0de88f5e61d96f460e02b8a526e58acb16455d15) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - SCIM connections can now provision Users, Groups, and direct memberships into application-defined provisioning domains without the organization or SSO plugins. Applications can map Group membership to validated custom roles through projections. The service also supports SCIM 2.0 discovery, filtering, pagination, response attribute selection, atomic PATCH operations, and common request patterns used by Microsoft Entra ID and Okta.

  This replaces the previous SCIM configuration, client APIs, database schema, and organization-backed Group model. Existing SCIM installations cannot migrate provisioning state in place. Follow the SCIM cutover in the 1.7 upgrade guide, including full directory reprovisioning, before resuming traffic.

  Deferred database side effects now run only after a successful transaction. A rolled-back User update no longer refreshes its cached profile, and a rolled-back bulk session revocation no longer invalidates sessions.

- Updated dependencies [[`763a267`](https://github.com/better-auth/better-auth/commit/763a2671c5372d88c291881977c8a1c2e29034b1), [`5d38b13`](https://github.com/better-auth/better-auth/commit/5d38b138c3c73eb06fe247ef6631c66e86ccc92b), [`dbd302e`](https://github.com/better-auth/better-auth/commit/dbd302e422c66620cde391f6a80ab90ee34182f9), [`8784c1c`](https://github.com/better-auth/better-auth/commit/8784c1c1f4301acf96d980e5bf81ff56435e2545), [`e4818b5`](https://github.com/better-auth/better-auth/commit/e4818b545984dce99e3c798ead5691c5bf775a70), [`ed61b47`](https://github.com/better-auth/better-auth/commit/ed61b4798e0ccedadc3b0c0e0a2d08b5d4b7ed5a), [`0de88f5`](https://github.com/better-auth/better-auth/commit/0de88f5e61d96f460e02b8a526e58acb16455d15)]:
  - @better-auth/core@1.7.0-rc.2
  - @better-auth/drizzle-adapter@1.7.0-rc.2
  - @better-auth/mongo-adapter@1.7.0-rc.2
  - @better-auth/kysely-adapter@1.7.0-rc.2
  - @better-auth/memory-adapter@1.7.0-rc.2
  - @better-auth/prisma-adapter@1.7.0-rc.2
  - @better-auth/telemetry@1.7.0-rc.2

## 1.7.0-rc.1

### Patch Changes

- [#10293](https://github.com/better-auth/better-auth/pull/10293) [`fe4c820`](https://github.com/better-auth/better-auth/commit/fe4c8209479cc90a4c2e8692b2d84fde26926af2) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - `npx auth migrate` no longer aborts when adding a column to an existing table. A required column with a default value, or a unique column, now migrates on SQLite and on populated Postgres and MySQL databases. Upgrading a database that already has organization teams previously failed on the new `team.memberCount` and `teamMember.membershipKey` columns.

- Updated dependencies []:
  - @better-auth/core@1.7.0-rc.1
  - @better-auth/drizzle-adapter@1.7.0-rc.1
  - @better-auth/kysely-adapter@1.7.0-rc.1
  - @better-auth/memory-adapter@1.7.0-rc.1
  - @better-auth/mongo-adapter@1.7.0-rc.1
  - @better-auth/prisma-adapter@1.7.0-rc.1
  - @better-auth/telemetry@1.7.0-rc.1

## 1.7.0-rc.0

### Patch Changes

- Updated dependencies []:
  - @better-auth/core@1.7.0-rc.0
  - @better-auth/drizzle-adapter@1.7.0-rc.0
  - @better-auth/kysely-adapter@1.7.0-rc.0
  - @better-auth/memory-adapter@1.7.0-rc.0
  - @better-auth/mongo-adapter@1.7.0-rc.0
  - @better-auth/prisma-adapter@1.7.0-rc.0
  - @better-auth/telemetry@1.7.0-rc.0

## 1.7.0-beta.10

### Patch Changes

- [#10170](https://github.com/better-auth/better-auth/pull/10170) [`6ddb555`](https://github.com/better-auth/better-auth/commit/6ddb5554c01da4df6c637013dac7ea4ec8a43b52) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Bundled dependencies were refreshed to their latest compatible releases, including jose, nanostores, the noble crypto packages, and SimpleWebAuthn. These updates are backward compatible and require no changes to existing projects.

- Updated dependencies [[`ea06c5a`](https://github.com/better-auth/better-auth/commit/ea06c5a71f448dfc600f1c2f7b0de732730c79cd)]:
  - @better-auth/drizzle-adapter@1.7.0-beta.10
  - @better-auth/core@1.7.0-beta.10
  - @better-auth/kysely-adapter@1.7.0-beta.10
  - @better-auth/memory-adapter@1.7.0-beta.10
  - @better-auth/mongo-adapter@1.7.0-beta.10
  - @better-auth/prisma-adapter@1.7.0-beta.10
  - @better-auth/telemetry@1.7.0-beta.10

## 1.7.0-beta.9

### Patch Changes

- Updated dependencies []:
  - @better-auth/core@1.7.0-beta.9
  - @better-auth/drizzle-adapter@1.7.0-beta.9
  - @better-auth/kysely-adapter@1.7.0-beta.9
  - @better-auth/memory-adapter@1.7.0-beta.9
  - @better-auth/mongo-adapter@1.7.0-beta.9
  - @better-auth/prisma-adapter@1.7.0-beta.9
  - @better-auth/telemetry@1.7.0-beta.9

## 1.7.0-beta.8

### Minor Changes

- [#10127](https://github.com/better-auth/better-auth/pull/10127) [`7c7313c`](https://github.com/better-auth/better-auth/commit/7c7313c8189baabd11a2ecb681bd2b16eb40fa4d) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - OAuth sign-in, account linking, callback, and proxy flows now build `redirect_uri` from the current request base URL when `baseURL.allowedHosts` is configured. Built-in social providers and generic OAuth providers now use the resolved request host for redirects in multi-host deployments.

  Custom `OAuthProvider` implementations can omit `callbackPath` when using the shared `/callback/<provider-id>` route. Set `callbackPath` only for custom callback routes.

### Patch Changes

- [#10124](https://github.com/better-auth/better-auth/pull/10124) [`06daf70`](https://github.com/better-auth/better-auth/commit/06daf7011e548ef5a7d513c96e3a440331977a7d) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Preserve the resolved OAuth user when `overrideUserInfo` returns `null` during account linking.

- [#10125](https://github.com/better-auth/better-auth/pull/10125) [`a83152e`](https://github.com/better-auth/better-auth/commit/a83152e2e884b1ac1724f95cea2056795d60e5cc) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Create new OAuth accounts in the user creation transaction so failed account writes roll back the user row.

- [#10128](https://github.com/better-auth/better-auth/pull/10128) [`97903c9`](https://github.com/better-auth/better-auth/commit/97903c9cca47f5fa62cf1d2ab86f6228db04aff0) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Preserve previously granted OAuth scopes across sign-in re-authentication and refresh-token requests. `account.scope` now accumulates monotonically: newly granted scopes are merged in only when added via `linkSocial`, and providers returning a narrower scope claim than the user has granted no longer shrink the stored value.

- Updated dependencies [[`7c7313c`](https://github.com/better-auth/better-auth/commit/7c7313c8189baabd11a2ecb681bd2b16eb40fa4d), [`97903c9`](https://github.com/better-auth/better-auth/commit/97903c9cca47f5fa62cf1d2ab86f6228db04aff0), [`3a79aff`](https://github.com/better-auth/better-auth/commit/3a79aff58ed82e45caf04c2ee4acaf0f4d09a86c)]:
  - @better-auth/core@1.7.0-beta.8
  - @better-auth/drizzle-adapter@1.7.0-beta.8
  - @better-auth/kysely-adapter@1.7.0-beta.8
  - @better-auth/memory-adapter@1.7.0-beta.8
  - @better-auth/mongo-adapter@1.7.0-beta.8
  - @better-auth/prisma-adapter@1.7.0-beta.8
  - @better-auth/telemetry@1.7.0-beta.8

## 1.7.0-beta.7

### Minor Changes

- [#9948](https://github.com/better-auth/better-auth/pull/9948) [`3d04fab`](https://github.com/better-auth/better-auth/commit/3d04fababbf3efd4c46a4012f46ed9397715c2e3) Thanks [@yordis](https://github.com/yordis)! - feat(generic-oauth): add `refreshTokenParams` config to forward extra params on token refresh

  Multi-tenant OIDC providers (Zitadel multi-org, Auth0 with `audience`) need to send extra body params on the refresh call to rescope tokens without a full authorization redirect. The generic-oauth plugin now accepts a `refreshTokenParams` option (object or sync/async function) that is merged into the refresh request body, with `grant_type` and `refresh_token` protected from override. The function form receives request metadata for the request that triggered the refresh, so request-scoped data (headers, cookies) is available without out-of-band state like AsyncLocalStorage.

  `UpstreamProvider.refreshAccessToken` now accepts an optional second `ctx` argument; the change is backwards compatible because existing implementations that take only `refreshToken` remain valid. See [#7554](https://github.com/better-auth/better-auth/issues/7554).

### Patch Changes

- Updated dependencies [[`3d04fab`](https://github.com/better-auth/better-auth/commit/3d04fababbf3efd4c46a4012f46ed9397715c2e3), [`de8394d`](https://github.com/better-auth/better-auth/commit/de8394de207bae2fe9d0b8d7e901a196c1dc08d0)]:
  - @better-auth/core@1.7.0-beta.7
  - @better-auth/drizzle-adapter@1.7.0-beta.7
  - @better-auth/kysely-adapter@1.7.0-beta.7
  - @better-auth/memory-adapter@1.7.0-beta.7
  - @better-auth/mongo-adapter@1.7.0-beta.7
  - @better-auth/prisma-adapter@1.7.0-beta.7
  - @better-auth/telemetry@1.7.0-beta.7

## 1.7.0-beta.6

### Minor Changes

- [#10004](https://github.com/better-auth/better-auth/pull/10004) [`b36c38f`](https://github.com/better-auth/better-auth/commit/b36c38f9842d3416689340552989449a32007819) Thanks [@bytaesu](https://github.com/bytaesu)! - The captcha plugin now requires endpoint entries to match full auth paths unless they use wildcard patterns. This prevents requests like `/sign-in//email` from bypassing captcha while preserving trailing-slash matches like `/sign-in/email/`. To protect multiple routes, replace partial paths like `/sign-in` with explicit wildcards such as `/sign-in/*` or `/sign-in/**`.

- [#9766](https://github.com/better-auth/better-auth/pull/9766) [`bf39cbf`](https://github.com/better-auth/better-auth/commit/bf39cbf13f3b934f728cde72b1e7ebdc4c85f641) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Add a server-only `auth.api.consumePhoneNumberOTP` API for custom phone OTP flows that need to verify and consume a code without creating or updating users or sessions.

- [#9992](https://github.com/better-auth/better-auth/pull/9992) [`e53582c`](https://github.com/better-auth/better-auth/commit/e53582ce55a0ddbca62f52efeb3459523816f222) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - The MCP plugin moves out of `better-auth` into its own package, `@better-auth/mcp`, built on `@better-auth/oauth-provider`. Import the server plugin and its helpers from `@better-auth/mcp`, and the remote client and adapters from `@better-auth/mcp/client` and `@better-auth/mcp/client/adapters` (previously imported from `better-auth/plugins` and `better-auth/plugins/mcp/client`). The OAuth endpoints move from `/mcp/*` to `/oauth2/*`, with discovery at `/.well-known/oauth-authorization-server` and protected resource metadata at `/.well-known/oauth-protected-resource`. Discovery-based MCP clients pick up the new locations on their own.

  The route helper is renamed `requireMcpAuth` (was `withMcpAuth`), and the remote client is `createMcpResourceClient` (was `createMcpAuthClient`). `requireMcpAuth` verifies the bearer token against the published JWKS and passes the verified JWT claims to your handler.

  To migrate, install `@better-auth/mcp`, add the `jwt()` plugin (now required for token signing), and move options that were nested under `oidcConfig` to flat options on `mcp({ ... })`. The database models change: `oauthApplication` becomes `oauthClient`, with new `oauthRefreshToken` and `oauthClientAssertion` tables. Regenerate or migrate your schema with `npx auth migrate` or `npx auth generate`.

- [#10039](https://github.com/better-auth/better-auth/pull/10039) [`aedcb97`](https://github.com/better-auth/better-auth/commit/aedcb974f055c3514fe0464dc53d71d45a8a1725) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - feat(oauth-provider)!: DPoP-bound access tokens (RFC 9449)

  OAuth provider integrations can issue and verify DPoP sender-constrained tokens. Clients request them with `dpop_bound_access_tokens` at registration, `dpop_jkt` on the authorization request, or by targeting a resource configured with `dpopBoundAccessTokensRequired`. Issued tokens carry `cnf.jkt`, return `token_type: "DPoP"`, and stay bound through refresh-token rotation, introspection, and userinfo.

  Resource servers verify DPoP requests with `verifyAccessTokenRequest`, which checks the `Authorization: DPoP` scheme, the proof, the request target, the access-token hash, and proof replay. The MCP package advertises DPoP in protected resource metadata and verifies DPoP-bound requests. Proof replay is rejected through the database-backed verification store, so anti-replay holds across instances. `verifyAccessTokenRequest` and `requireMcpAuth` use that store by default; build one with `createDpopReplayStore(internalAdapter)` or pass a custom `dpop.replayStore`. This needs database-backed verification storage: a secondary-storage-only deployment rejects DPoP requests rather than skipping replay protection.

  Breaking: the raw-token verifier `verifyAccessToken` is renamed to `verifyBearerToken`, both in `better-auth/oauth2` and as the `oauthProviderResourceClient` action, and it rejects DPoP-bound tokens. Use `verifyAccessTokenRequest` on any endpoint that may receive them. The resource-request input type is renamed from `AccessTokenRequestInput` to `ResourceRequestInput`, and the DPoP algorithm option is `signingAlgorithms` everywhere.

  Run a schema migration for the DPoP token-binding fields: the `confirmation` column on the access-token and refresh-token tables. DPoP-bound clients also gain `dpopBoundAccessTokens` and resources `dpopBoundAccessTokensRequired`. No dedicated replay table is added; proof replay reuses the verification store.

- [#9648](https://github.com/better-auth/better-auth/pull/9648) [`d2a79ba`](https://github.com/better-auth/better-auth/commit/d2a79bae79b88e2b28cb678f5eefd9759239b627) Thanks [@brentmitchell25](https://github.com/brentmitchell25)! - OAuth provider now models protected resources explicitly. Configure them with `resources` or create them through the `oauthResource` admin API. Each resource can define token TTLs, allowed scopes, custom JWT claims, and JWT signing pins.

  `validAudiences` is removed. Move each existing resource identifier into `resources`; link clients that should be limited to specific resources through `oauthClientResource` or Dynamic Client Registration `resources`.

  Access-token issuance now applies resource policy to the requested RFC 8707 `resource` values. The OAuth provider narrows scopes to resource allowlists, uses the shortest configured TTL, strips reserved RFC 9068 claim names from custom claims, emits `jti`, and keeps repeated `resource` form parameters.

  Refresh-token TTLs now use the shortest applicable lifetime. Deployments with a per-resource `refreshTokenTtl` longer than `refreshTokenExpiresIn` will see refresh tokens expire at the provider default instead of the longer resource value.

  JWT signing can now honor per-resource pins. `signJWT()` accepts `signingKeyId` and `signingAlgorithm`; JWKS adapters expose `getKeyById()` and `getLatestKeyByAlg()`. The `jwks` table adds nullable `alg` and `crv` columns, and `keyPairConfigs` can provision multiple algorithms in one keyring.

  After upgrading, run `npx @better-auth/cli generate` and apply the migration before deploying. The migration adds `oauthResource`, `oauthClientResource`, and the new `jwks` columns. Without it, resources using `signingAlgorithm` cannot find matching keys.

  Resource servers should publish RFC 9728 protected-resource metadata at their own origin. The OAuth provider exposes challenge helpers that point clients at that metadata.

  `@better-auth/mcp` now requires an explicit `resource` option. The plugin stores that identifier as an OAuth resource, publishes RFC 9728 protected-resource metadata for it, and binds issued access tokens to that resource. Existing `mcp({ loginPage, consentPage })` setups should add a protected MCP resource identifier, for example `resource: "https://api.example.com/mcp"`.

- [#8931](https://github.com/better-auth/better-auth/pull/8931) [`34558bc`](https://github.com/better-auth/better-auth/commit/34558bc52b0e043021a1072f78de5f5439ae1734) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Add opt-in JWKS-backed asymmetric JWT support for `session_data` cookie cache tokens, so services can verify cookie-cache JWTs with public keys instead of shared secrets.

- [#9134](https://github.com/better-auth/better-auth/pull/9134) [`652fa53`](https://github.com/better-auth/better-auth/commit/652fa53e4912837fe234651e7c7705fb35abe188) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - The dynamic `baseURL` config now ignores `x-forwarded-host` and `x-forwarded-proto` unless you set `advanced.trustedProxyHeaders: true`.

  Requests using `baseURL: { allowedHosts }` now resolve the auth origin from `Host` by default, so forwarded headers cannot select another allowed host unless trusted proxy headers are enabled.

  **Breaking change:** if your proxy exposes the public hostname only through `x-forwarded-host`, set `advanced.trustedProxyHeaders: true`. Deployments where the proxy rewrites `Host` to the public hostname (nginx default, Vercel, Cloudflare, and Netlify) are unaffected.

  **Migration:**

  ```ts
  betterAuth({
    baseURL: { allowedHosts: [...] },
    advanced: {
      trustedProxyHeaders: true,
    },
  });
  ```

- [#10031](https://github.com/better-auth/better-auth/pull/10031) [`6fe9faa`](https://github.com/better-auth/better-auth/commit/6fe9faab65eb640dbe9bb762954a068586e8661c) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Remove the deprecated `oidcProvider` plugin from `better-auth/plugins`. Migrate OIDC authorization-server integrations to `@better-auth/oauth-provider`.

- [#10036](https://github.com/better-auth/better-auth/pull/10036) [`ad35ead`](https://github.com/better-auth/better-auth/commit/ad35eadd130162565a1b93c27f3a66910dca0b0e) Thanks [@bytaesu](https://github.com/bytaesu)! - Require Google One Tap server callbacks to resolve a Google client ID before verifying ID tokens. Configure `oneTap({ clientId })` or `socialProviders.google.clientId` when using the One Tap plugin.

### Patch Changes

- [#10014](https://github.com/better-auth/better-auth/pull/10014) [`73541c1`](https://github.com/better-auth/better-auth/commit/73541c119041113b1909fe244ff4b8210618b5b5) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Cloudflare Workers apps can now start when importing Better Auth subpaths such as `better-auth/db`. Beta builds were crashing during module initialization before application code ran.

- [#10065](https://github.com/better-auth/better-auth/pull/10065) [`2196ea6`](https://github.com/better-auth/better-auth/commit/2196ea65e724830d9f1066c6593210579de586b9) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - OAuth and device-authorization responses that carry credentials now consistently send `Cache-Control: no-store` and `Pragma: no-cache`, so proxies, CDNs, and browsers never cache them. This covers the token, introspection, and userinfo endpoints, dynamic and admin client registration, client secret rotation, and the device code and device token responses, including the error responses from those endpoints.

  Endpoints declare this with `metadata: { noStore: true }`, and the header set is exported from `@better-auth/core` as `NO_STORE_HEADERS` for responses built by hand.

- Updated dependencies [[`aedcb97`](https://github.com/better-auth/better-auth/commit/aedcb974f055c3514fe0464dc53d71d45a8a1725), [`2196ea6`](https://github.com/better-auth/better-auth/commit/2196ea65e724830d9f1066c6593210579de586b9)]:
  - @better-auth/core@1.7.0-beta.6
  - @better-auth/drizzle-adapter@1.7.0-beta.6
  - @better-auth/kysely-adapter@1.7.0-beta.6
  - @better-auth/memory-adapter@1.7.0-beta.6
  - @better-auth/mongo-adapter@1.7.0-beta.6
  - @better-auth/prisma-adapter@1.7.0-beta.6
  - @better-auth/telemetry@1.7.0-beta.6

## 1.7.0-beta.5

### Minor Changes

- [#9930](https://github.com/better-auth/better-auth/pull/9930) [`0cbaf81`](https://github.com/better-auth/better-auth/commit/0cbaf81bed9dec4c56880ee78a532262386e1ec5) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Anonymous account linking now works after social and generic OAuth sign-in in Expo and other in-app browsers, where the OAuth callback returns without the session cookie. `onLinkAccount` fires and the anonymous user is migrated; before, it was silently skipped.

  Plugins can now carry server-trusted data across an OAuth redirect with the new `addOAuthServerContext` API, read back on the callback via `getOAuthState().serverContext`. Unlike `additionalData`, it cannot be set from the request body, so it is the right place for values the server must trust.

  For `@better-auth/oauth-provider`, the post-login authorization query now travels through that server-only channel, so it can no longer be injected through `additionalData`.

- [#9645](https://github.com/better-auth/better-auth/pull/9645) [`e014029`](https://github.com/better-auth/better-auth/commit/e0140297a59ddb59cccbcb4ba46c513de8cb86a7) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Harden the Electron OAuth flow and tighten custom-scheme trusted-origin matching.

  The Electron sign-in flow now mandates PKCE S256. Plain PKCE is rejected: the `code_challenge_method` parameter is gone and every authorization code is verified by hashing the verifier with SHA-256. The server no longer trusts an `electron-origin` header to set the request Origin. The Electron client now sends a real `Origin` (for example `myapp:/`), so upgrade the `@better-auth/electron` client and server together and make sure your app's scheme is in `trustedOrigins`. The unused `disableOriginOverride` option is removed.

  Custom-scheme entries in `trustedOrigins` now match by scheme and authority instead of string prefix. A host-less entry such as `myapp://` or `exp://` still trusts every host of that scheme, but a host-bearing entry such as `myapp://callback` matches that host exactly, so it is no longer satisfied by `myapp://callback.attacker.tld`.

- [#9966](https://github.com/better-auth/better-auth/pull/9966) [`ec8a38c`](https://github.com/better-auth/better-auth/commit/ec8a38c08f5cfe2d922be0f8a49f2d0fa84de799) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - genericOAuth providers configured with a `discoveryUrl` now verify the provider's `id_token` against its published JWKS (signature, issuer, audience, and advertised algorithms). A sign-in whose `id_token` fails verification is rejected.

  These providers also accept client-submitted id_token sign-in through `signIn.social({ idToken })`, which previously returned `ID_TOKEN_NOT_SUPPORTED`.

  Providers configured with explicit endpoints instead of `discoveryUrl` are unchanged.

- [#9828](https://github.com/better-auth/better-auth/pull/9828) [`4f53b61`](https://github.com/better-auth/better-auth/commit/4f53b61f49b470a40ccab18fe1fe4d80f225905f) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Verify social-provider id_tokens with a single shared verifier.

  Client-submitted id_token sign-in (`signIn.social({ idToken })` and account linking) is verified by one function instead of a per-provider `verifyIdToken` method. Each provider declares an `idToken` config with a JWKS source, issuer, and audience, and the core verifier runs the signature, issuer, audience, and nonce checks. A provider that declares no config rejects the client id_token path.

  PayPal previously accepted any decodable id_token without verifying its signature. PayPal derives identity from the access token, so it now declares no `idToken` config, and the client id_token path returns `ID_TOKEN_NOT_SUPPORTED`. PayPal sign-in through the redirect flow is unchanged.

  Custom providers that implement `OAuthProvider` directly replace the removed `verifyIdToken` method with an `idToken` config:

  ```ts
  idToken: {
  	jwks: createRemoteJWKSet(new URL("https://issuer.example/.well-known/jwks.json")),
  	issuer: "https://issuer.example",
  	audience: clientId,
  },
  ```

  For verification that cannot use a local JWKS, pass `idToken: { verify: async (token, nonce) => boolean }`. The `verifyIdToken` and `disableIdTokenSignIn` provider options are unchanged.

- [#9929](https://github.com/better-auth/better-auth/pull/9929) [`91f235f`](https://github.com/better-auth/better-auth/commit/91f235f8604cd432749adf18c7bd7d658aa1519b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Add `requireEmailVerification` to OAuth provider options, for built-in social providers and the Generic OAuth plugin. When a provider reports an unverified email, the user and account are still created or linked, but no session is issued: the OAuth callback redirects with `?error=email_not_verified`, and ID token and One Tap sign-in return `403` `EMAIL_NOT_VERIFIED`. Verification emails follow the existing `emailVerification.sendOnSignUp` / `sendOnSignIn` settings.

  It is opt-in per provider and does not inherit `emailAndPassword.requireEmailVerification`, so existing social logins keep working. The gate checks the local user's verification state, so a user verified through another method keeps access. Only enable it for providers that report a trustworthy `email_verified` signal.

- [#9969](https://github.com/better-auth/better-auth/pull/9969) [`76a3342`](https://github.com/better-auth/better-auth/commit/76a33429fc2a3edcc85307bf81b9d92a95f9de6c) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Signing out with `secondaryStorage` and `session.preserveSessionInDatabase` now runs your configured `session.delete` hooks and marks the preserved session row as ended. OAuth Provider access and refresh tokens bound to that session are revoked and back-channel logout is dispatched on sign-out. Previously these hooks were skipped in this setup, so the tokens stayed valid until they expired.

- [#9864](https://github.com/better-auth/better-auth/pull/9864) [`41cca60`](https://github.com/better-auth/better-auth/commit/41cca606d14e7b8a1d16da662d644ca39fe4281f) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Add a `user.validateUserInfo` provisioning gate that lets applications reject an identity before a user is created or a new account is linked. It runs once at the creation step for every method that provisions a user (OAuth, SSO/SAML, email/password, magic link, email OTP, anonymous, SIWE, phone number, admin-created users, and SCIM), including stateless setups with no persistent database.

  It also re-runs when an existing OAuth or SSO user signs in again (`source.action` is `"sign-in"`), where it receives the fresh provider email and profile so a domain or org policy can reject a user whose provider identity moved out of bounds. Non-provider returning sign-ins are not re-validated.

  The callback receives the mapped `user` plus a `source` describing the `action` (`create-user`, `link-account`, or `sign-in`), the `method`, and provider metadata: `source.oauth` for OAuth providers and `source.sso` for OIDC/SAML SSO providers. Return `{ error, errorDescription }` to reject: browser flows redirect to the error URL and programmatic flows return a `403`.

### Patch Changes

- [#9898](https://github.com/better-auth/better-auth/pull/9898) [`7fe0e2b`](https://github.com/better-auth/better-auth/commit/7fe0e2b165c17207a43863b0f1c12c401976d6b2) Thanks [@ItalyPaleAle](https://github.com/ItalyPaleAle)! - Add `clientAssertion` support to the Microsoft Entra ID social provider.

- [#9304](https://github.com/better-auth/better-auth/pull/9304) [`e0d2b9e`](https://github.com/better-auth/better-auth/commit/e0d2b9eb9b4a515e1b73be71e1e3681faaa9b55f) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Propagate sign-out to every connected app and cut off API access immediately, via OIDC Back-Channel Logout 1.0.

  When a user's session ends at the OP (sign-out, `/oauth2/end-session`, admin revoke, ban), `@better-auth/oauth-provider` now notifies every Relying Party that holds tokens for that session. The user's API access is cut off right away, instead of access tokens staying usable until their own TTL. Each client opts in by registering a `backchannel_logout_uri` (and optionally `backchannel_logout_session_required`) via DCR or the admin client-create endpoint. The provider signs a `logout+jwt` Logout Token per client and POSTs it to that client in parallel, with a short per-RP timeout.

  **Breaking change.** Introspection of an opaque or JWT access token whose bound session has ended now returns `{ active: false }`, and `/oauth2/userinfo` rejects it with `invalid_token`. Previously the token stayed active until its own TTL. If you relied on access tokens outliving the user's session, that no longer holds.

  Refresh tokens without `offline_access` are revoked on session end; `offline_access` refresh tokens are preserved so long-lived API access can survive the browser session (OIDC Back-Channel Logout 1.0 §2.7). Access-token invalidation on session end is an additional OP hardening choice beyond §2.7, enforced by session liveness, so it holds even when the JWT plugin is disabled.

  Delivery runs through the host's background task handler when one is configured (Vercel `waitUntil`, Cloudflare `ctx.waitUntil`); without a handler it completes inline so notifications are not lost on request teardown. Configure `advanced.backgroundTasks.handler` on serverless runtimes to keep sign-out fast.

  Discovery at `/.well-known/openid-configuration` and `/.well-known/oauth-authorization-server` advertises `backchannel_logout_supported: true` and `backchannel_logout_session_supported: true` when the JWT plugin is enabled. Registering a `backchannel_logout_uri` rejects fragments, non-http(s) schemes, and non-HTTPS targets on confidential clients. Its SSRF host guard, which blocks private, reserved, tunneled, and cloud-metadata hosts, now also covers a `private_key_jwt` client's `jwks_uri`.

  Schema changes on `@better-auth/oauth-provider`:
  - `oauthClient.backchannelLogoutUri: string | null`
  - `oauthClient.backchannelLogoutSessionRequired: boolean`
  - `oauthAccessToken.revoked: Date | null`

  `better-auth`'s `signJWT` gains an optional `header` argument, forwarded to custom remote signers. JWT profiles that need an explicit media type, such as `typ: "logout+jwt"`, can now set it without reaching for the low-level signing primitives.

- Updated dependencies [[`7fe0e2b`](https://github.com/better-auth/better-auth/commit/7fe0e2b165c17207a43863b0f1c12c401976d6b2), [`4f53b61`](https://github.com/better-auth/better-auth/commit/4f53b61f49b470a40ccab18fe1fe4d80f225905f), [`91f235f`](https://github.com/better-auth/better-auth/commit/91f235f8604cd432749adf18c7bd7d658aa1519b), [`41cca60`](https://github.com/better-auth/better-auth/commit/41cca606d14e7b8a1d16da662d644ca39fe4281f)]:
  - @better-auth/core@1.7.0-beta.5
  - @better-auth/drizzle-adapter@1.7.0-beta.5
  - @better-auth/kysely-adapter@1.7.0-beta.5
  - @better-auth/memory-adapter@1.7.0-beta.5
  - @better-auth/mongo-adapter@1.7.0-beta.5
  - @better-auth/prisma-adapter@1.7.0-beta.5
  - @better-auth/telemetry@1.7.0-beta.5

## 1.7.0-beta.4

## 1.6.30

### Patch Changes

- Updated dependencies [[`07c1718`](https://github.com/better-auth/better-auth/commit/07c17189f58502bf038e5f22766f8a99df60ac99)]:
  - @better-auth/core@1.6.30
  - @better-auth/drizzle-adapter@1.6.30
  - @better-auth/kysely-adapter@1.6.30
  - @better-auth/memory-adapter@1.6.30
  - @better-auth/mongo-adapter@1.6.30
  - @better-auth/prisma-adapter@1.6.30
  - @better-auth/telemetry@1.6.30

## 1.6.29

### Patch Changes

- [#10805](https://github.com/better-auth/better-auth/pull/10805) [`e6e1b4e`](https://github.com/better-auth/better-auth/commit/e6e1b4e8146a84d2a2c5fe2c497c81d03dfc2ad3) Thanks [@Emmaccen](https://github.com/Emmaccen)! - Speed up batch session revocation when secondary storage is enabled by deleting sessions in parallel.

- Updated dependencies []:
  - @better-auth/core@1.6.29
  - @better-auth/drizzle-adapter@1.6.29
  - @better-auth/kysely-adapter@1.6.29
  - @better-auth/memory-adapter@1.6.29
  - @better-auth/mongo-adapter@1.6.29
  - @better-auth/prisma-adapter@1.6.29
  - @better-auth/telemetry@1.6.29

## 1.6.28

### Patch Changes

- [#10769](https://github.com/better-auth/better-auth/pull/10769) [`773de54`](https://github.com/better-auth/better-auth/commit/773de54b18c0e920a3542bdecaf8b42fffc0dc4b) Thanks [@bytaesu](https://github.com/bytaesu)! - Prevent duplicate session requests during transient remounts while ensuring incomplete refreshes are revalidated.

- [#10794](https://github.com/better-auth/better-auth/pull/10794) [`2ad2928`](https://github.com/better-auth/better-auth/commit/2ad2928f967afa9f9858caecd01466ecb8686982) Thanks [@bytaesu](https://github.com/bytaesu)! - Restore client plugin declaration compatibility for downstream TypeScript consumers.

- Updated dependencies []:
  - @better-auth/core@1.6.28
  - @better-auth/drizzle-adapter@1.6.28
  - @better-auth/kysely-adapter@1.6.28
  - @better-auth/memory-adapter@1.6.28
  - @better-auth/mongo-adapter@1.6.28
  - @better-auth/prisma-adapter@1.6.28
  - @better-auth/telemetry@1.6.28

## 1.6.27

### Patch Changes

- [#10657](https://github.com/better-auth/better-auth/pull/10657) [`2ae491e`](https://github.com/better-auth/better-auth/commit/2ae491eac3ece50839a0eb2d4f868c4deedac67b) Thanks [@bytaesu](https://github.com/bytaesu)! - Aligned endpoint and middleware context types with runtime route parameters, and preserved response headers when resolving sessions from endpoint contexts.

- [#10676](https://github.com/better-auth/better-auth/pull/10676) [`90b5093`](https://github.com/better-auth/better-auth/commit/90b509344794b8064700371cbc04b985d0519839) Thanks [@bytaesu](https://github.com/bytaesu)! - Deduplicate in-flight session requests when React retries a suspended component.

- Updated dependencies [[`2ae491e`](https://github.com/better-auth/better-auth/commit/2ae491eac3ece50839a0eb2d4f868c4deedac67b)]:
  - @better-auth/core@1.6.27
  - @better-auth/drizzle-adapter@1.6.27
  - @better-auth/kysely-adapter@1.6.27
  - @better-auth/memory-adapter@1.6.27
  - @better-auth/mongo-adapter@1.6.27
  - @better-auth/prisma-adapter@1.6.27
  - @better-auth/telemetry@1.6.27

## 1.6.26

### Patch Changes

- [#10619](https://github.com/better-auth/better-auth/pull/10619) [`9ede805`](https://github.com/better-auth/better-auth/commit/9ede8059b56e1415c1e8cfdd93ff72691b848bbf) Thanks [@jeroenvandermerwe](https://github.com/jeroenvandermerwe)! - Ensure database rate-limit cleanup completes when no background task handler is configured.

- [#10608](https://github.com/better-auth/better-auth/pull/10608) [`5a811f1`](https://github.com/better-auth/better-auth/commit/5a811f1b4314b8bcf6f21c0b72de5cb67d552d97) Thanks [@bytaesu](https://github.com/bytaesu)! - Pass the email verification type to custom OTP generators after email sign-up.

- [#10605](https://github.com/better-auth/better-auth/pull/10605) [`d8327f1`](https://github.com/better-auth/better-auth/commit/d8327f1fea92243b6fea1b0ab183e2a989792c0c) Thanks [@XXMOHAMED012](https://github.com/XXMOHAMED012)! - The email OTP verification check no longer reveals whether an email is registered before the OTP itself is verified.

- [#10513](https://github.com/better-auth/better-auth/pull/10513) [`e2c73fb`](https://github.com/better-auth/better-auth/commit/e2c73fbec87f5e19f6a2b5ac371bc5bba9bd49ff) Thanks [@mrosberghaus](https://github.com/mrosberghaus)! - Fix `jwtClient()` collapsing `createAuthClient` type inference when combined with other client plugins such as `inferAdditionalFields`. Additional user fields (for example on `updateUser`) are preserved again.

- [#10635](https://github.com/better-auth/better-auth/pull/10635) [`af50c45`](https://github.com/better-auth/better-auth/commit/af50c45553a62cfb6cdcdede86828731ca00c22c) Thanks [@krish-vachhani](https://github.com/krish-vachhani)! - Fix `oneTapClient()` collapsing `createAuthClient` type inference when combined with other client plugins. The `oneTap` action is available on the client again.

- [#10633](https://github.com/better-auth/better-auth/pull/10633) [`701cd43`](https://github.com/better-auth/better-auth/commit/701cd43babac52784d855291a6adc0cf3fba7970) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Minting or reading a JWKS signing key inside an active database transaction now uses the transaction-scoped adapter instead of the root connection. On a single-connection SQLite database with native transactions enabled, this no longer deadlocks, and on Postgres and MySQL the key commits with the surrounding transaction instead of independently of it.

- [#10599](https://github.com/better-auth/better-auth/pull/10599) [`e7b0eba`](https://github.com/better-auth/better-auth/commit/e7b0eba327e050f50764802e21484c6cabb56600) Thanks [@bytaesu](https://github.com/bytaesu)! - Preserve Apple user data from `form_post` callbacks when using `oAuthProxy`.

- [#10552](https://github.com/better-auth/better-auth/pull/10552) [`2b4a14f`](https://github.com/better-auth/better-auth/commit/2b4a14f180ed2eeb9692d6933064b001f66ec52c) Thanks [@bytaesu](https://github.com/bytaesu)! - Allow users to retry email OTP password resets after entering an invalid password.

- [#10467](https://github.com/better-auth/better-auth/pull/10467) [`7552a3b`](https://github.com/better-auth/better-auth/commit/7552a3b563fe1ae922fb65db12d005c38a12614d) Thanks [@jlucaso1](https://github.com/jlucaso1)! - Improve `nextCookies` performance in instrumented Next.js applications.

- [#10580](https://github.com/better-auth/better-auth/pull/10580) [`ea38fca`](https://github.com/better-auth/better-auth/commit/ea38fcac7435137604e9b3ba2fe149a1848d0eeb) Thanks [@Emmaccen](https://github.com/Emmaccen)! - Skip invalid secondary-storage session entries without discarding other valid sessions.

- [#10520](https://github.com/better-auth/better-auth/pull/10520) [`a03e4c1`](https://github.com/better-auth/better-auth/commit/a03e4c18677e2dc01a9b47b2a8017b92dbf9ece7) Thanks [@bytaesu](https://github.com/bytaesu)! - Ensure deleting a user also removes their sessions from secondary storage.

- Updated dependencies [[`a30e274`](https://github.com/better-auth/better-auth/commit/a30e274b5daed6057086d76b91d17abfa02196d7)]:
  - @better-auth/core@1.6.26
  - @better-auth/drizzle-adapter@1.6.26
  - @better-auth/kysely-adapter@1.6.26
  - @better-auth/memory-adapter@1.6.26
  - @better-auth/mongo-adapter@1.6.26
  - @better-auth/prisma-adapter@1.6.26
  - @better-auth/telemetry@1.6.26

## 1.6.25

### Patch Changes

- [#10479](https://github.com/better-auth/better-auth/pull/10479) [`5124c34`](https://github.com/better-auth/better-auth/commit/5124c3487903e96223bb3f54347724bb0204bb95) Thanks [@krish-vachhani](https://github.com/krish-vachhani)! - Prevent Google One Tap from creating new users when sign-up is disabled for the Google provider.

- [#10444](https://github.com/better-auth/better-auth/pull/10444) [`7439359`](https://github.com/better-auth/better-auth/commit/743935991f9991e8243d6c3d14773b9cfca462e8) Thanks [@birkskyum](https://github.com/birkskyum)! - Expose the real `$fetch` instance and `$store` atoms from the Solid client instead of resolving them as dynamic API routes.

- Updated dependencies [[`0ffd1fb`](https://github.com/better-auth/better-auth/commit/0ffd1fb28d44a8266d62791cd4c97e263444d03b)]:
  - @better-auth/core@1.6.25
  - @better-auth/drizzle-adapter@1.6.25
  - @better-auth/kysely-adapter@1.6.25
  - @better-auth/memory-adapter@1.6.25
  - @better-auth/mongo-adapter@1.6.25
  - @better-auth/prisma-adapter@1.6.25
  - @better-auth/telemetry@1.6.25

## 1.6.24

### Patch Changes

- [#10235](https://github.com/better-auth/better-auth/pull/10235) [`03dc5a0`](https://github.com/better-auth/better-auth/commit/03dc5a046f536994950800ea557b8e2e2e0cdfdd) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Fixes silent foreign-key and adapter-join misrouting when a user remaps a built-in model name to a string that collides with another schema key

- [#10357](https://github.com/better-auth/better-auth/pull/10357) [`7508940`](https://github.com/better-auth/better-auth/commit/750894037639c4158472cc1d4994b0e07bf1f59a) Thanks [@c-nicol](https://github.com/c-nicol)! - Fixes Kysely migration generation for new-table fields that are both unique: true and index: true.

- [#10342](https://github.com/better-auth/better-auth/pull/10342) [`bae7198`](https://github.com/better-auth/better-auth/commit/bae71988ab79aeb4f19f245ceabac9eca8706a50) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Fix `organization.listMembers` failing with "User not found for member" for orgs with more than ~100 members by applying the same membership limit to the users query.

- [#10336](https://github.com/better-auth/better-auth/pull/10336) [`ef4d273`](https://github.com/better-auth/better-auth/commit/ef4d27360cec8a0bc11a94e135ea4a3dd32b1969) Thanks [@Tushar-Khandelwal-2004](https://github.com/Tushar-Khandelwal-2004)! - Prevent verification callbacks from failing auth requests when cloning the request throws.

- [#10333](https://github.com/better-auth/better-auth/pull/10333) [`99dbdd7`](https://github.com/better-auth/better-auth/commit/99dbdd7ea98740d11689394220a718dfb9579276) Thanks [@c-nicol](https://github.com/c-nicol)! - Fixes Drizzle schema generation for fields that are both unique: true and index: true.

- [#10368](https://github.com/better-auth/better-auth/pull/10368) [`086ca91`](https://github.com/better-auth/better-auth/commit/086ca91f51dd8158aff6cbf54c4f9c7ce220914d) Thanks [@gaurav0107](https://github.com/gaurav0107)! - Force-validate the request `Origin` on the magic-link (`/sign-in/magic-link`) and email-otp (`/email-otp/send-verification-otp`) send endpoints, including cookieless requests, to match the built-in `/sign-in/email` and `/sign-up/email` routes. A cookieless cross-origin POST can no longer trigger a magic-link or verification-OTP email to an arbitrary address. Cookieless requests that carry no `Origin` (server-to-server) are unaffected.

- [#10290](https://github.com/better-auth/better-auth/pull/10290) [`8f2dedd`](https://github.com/better-auth/better-auth/commit/8f2dedd89301da9fb52c1a64df6a9683f9be55fd) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Expose the remote MCP auth client's 401 challenge headers to browser clients using CORS.

- [#10453](https://github.com/better-auth/better-auth/pull/10453) [`4e685ee`](https://github.com/better-auth/better-auth/commit/4e685eef420b5576913b9803b58c7e7ee7342203) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - OpenAPI now includes `user.additionalFields` and plugin user schema fields (e.g. username plugin `username` / `displayUsername`) on `/sign-up/email` and `/update-user` request bodies.

- [#10190](https://github.com/better-auth/better-auth/pull/10190) [`3bf0e49`](https://github.com/better-auth/better-auth/commit/3bf0e4981e025ba9af684013a27b0102a04f7c56) Thanks [@gaurav-init](https://github.com/gaurav-init)! - Pass the endpoint context as the second argument to `beforeDeleteOrganization` and `afterDeleteOrganization` hooks in the organization plugin, matching the signature shown in the docs and the existing `databaseHooks` pattern. The Stripe plugin's `beforeDeleteOrganization` wrapper now forwards the context to user-supplied hooks instead of dropping it.

- [#10040](https://github.com/better-auth/better-auth/pull/10040) [`f59a0ee`](https://github.com/better-auth/better-auth/commit/f59a0ee7895a024ddd4c5c387344173888e17be4) Thanks [@shiminshen](https://github.com/shiminshen)! - Organization invitations now let the database generate their `id` when ID generation is delegated to the database (e.g. `advanced.database.generateId: "uuid"` with a UUID-capable adapter such as Postgres), matching every other model. Previously `createInvitation` always generated the invitation `id` in application code, so invitation rows received an app-generated value instead of a database-generated one while organizations, members and teams correctly deferred to the database ([better-auth/better-auth#10024](https://github.com/better-auth/better-auth/issues/10024)). A caller-provided id (e.g. via `beforeCreateInvitation`) is still honored.

- [#10302](https://github.com/better-auth/better-auth/pull/10302) [`0f2cc1b`](https://github.com/better-auth/better-auth/commit/0f2cc1b33b77850948dac4d889e5f46bba41e8d5) Thanks [@momomuchu](https://github.com/momomuchu)! - Prefer exact schema-key matches over `modelName` aliases in `getDefaultModelName`, so remapping a built-in table onto another table's schema key (e.g. `user.modelName = "account"`) does not reroute internal adapter queries to the wrong table.

- [#9787](https://github.com/better-auth/better-auth/pull/9787) [`ae78109`](https://github.com/better-auth/better-auth/commit/ae781091186f321b4e4ec9e84f64b6e4d5ea1043) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Fixes an issue where `useSession({ throw: true })` incorrectly excluded `null` from its `data` type.

- [#10222](https://github.com/better-auth/better-auth/pull/10222) [`46d2bf0`](https://github.com/better-auth/better-auth/commit/46d2bf02c98902da7b344753372d48cfe0e5ebb3) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - fix: add no-store cache-control headers to get-session route

- [#10316](https://github.com/better-auth/better-auth/pull/10316) [`29a373e`](https://github.com/better-auth/better-auth/commit/29a373eaf1778820061a9380c29831c2de2ce704) Thanks [@vinay-oppuri](https://github.com/vinay-oppuri)! - Recognize SQLite `BIGINT` as a valid number type in migration diffs so database-backed rate limiter columns like `lastRequest` no longer report spurious pending changes on every run.

- [#10379](https://github.com/better-auth/better-auth/pull/10379) [`f6d18fa`](https://github.com/better-auth/better-auth/commit/f6d18fa8f79b9323e10b50f72e2b1a088844e4bb) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - fix(client): restore auth query revalidation and signal listeners after remount

- [#5753](https://github.com/better-auth/better-auth/pull/5753) [`f23ce50`](https://github.com/better-auth/better-auth/commit/f23ce5012ea47fac1a69b1dad203dfdef3830fd0) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - feat(last-login-method): beforeStoreCookie option for GDPR compliance

- [#10376](https://github.com/better-auth/better-auth/pull/10376) [`c4d1dda`](https://github.com/better-auth/better-auth/commit/c4d1ddaa952eab7edfec942fab223f35798518ab) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Pass the request endpoint context as a third argument to `verifyIdToken`, so custom ID token verifiers can read request headers (for example Apple's `user-agent` requirement).

- Updated dependencies [[`6758231`](https://github.com/better-auth/better-auth/commit/6758231905d2e86a7b3f058dd05c17ba739aa80f), [`54fab08`](https://github.com/better-auth/better-auth/commit/54fab084469a27257e66a0814523ebac7145ef5d), [`c4d1dda`](https://github.com/better-auth/better-auth/commit/c4d1ddaa952eab7edfec942fab223f35798518ab)]:
  - @better-auth/core@1.6.24
  - @better-auth/drizzle-adapter@1.6.24
  - @better-auth/kysely-adapter@1.6.24
  - @better-auth/memory-adapter@1.6.24
  - @better-auth/mongo-adapter@1.6.24
  - @better-auth/prisma-adapter@1.6.24
  - @better-auth/telemetry@1.6.24

## 1.6.23

### Patch Changes

- [#9138](https://github.com/better-auth/better-auth/pull/9138) [`8581f97`](https://github.com/better-auth/better-auth/commit/8581f97ea0000e03edd6aa7911efabf694a9ff95) Thanks [@vladflotsky](https://github.com/vladflotsky)! - Add a pre-configured Yandex provider helper for the generic OAuth plugin.

- Updated dependencies [[`930b260`](https://github.com/better-auth/better-auth/commit/930b260cfd402e9f8886719a3ced503b9ceff7f6)]:
  - @better-auth/drizzle-adapter@1.6.23
  - @better-auth/core@1.6.23
  - @better-auth/kysely-adapter@1.6.23
  - @better-auth/memory-adapter@1.6.23
  - @better-auth/mongo-adapter@1.6.23
  - @better-auth/prisma-adapter@1.6.23
  - @better-auth/telemetry@1.6.23

## 1.6.22

### Patch Changes

- [#10239](https://github.com/better-auth/better-auth/pull/10239) [`c06a56d`](https://github.com/better-auth/better-auth/commit/c06a56d83a40bbaeac12d3a8b8b67e59f92a9110) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Magic-link and email-OTP sign-in now reset the credentials on an account whose email had never been confirmed. When verification resolves to such an account, any existing password on it is removed and its sessions are revoked before the user is signed in, so proven control of the mailbox is the source of truth for the account.

  If you signed up with email and password but first signed in through a magic link or email OTP rather than confirming the verification email, your password is cleared and you will need to set a new one through password reset.

- [#10240](https://github.com/better-auth/better-auth/pull/10240) [`3a035e9`](https://github.com/better-auth/better-auth/commit/3a035e968e27bfdee1e53ad857e5569090d9f2d1) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Add account-level lockout for two-factor verification. The attempt limit applies per account across sign-in challenges and across factors: TOTP, email-OTP, and backup codes share one counter, and a successful verification resets it.

  Enabled by default: an account locks for 15 minutes after 10 consecutive failed verifications, and locked attempts return `429` with the `ACCOUNT_TEMPORARILY_LOCKED` error code. Configure it with `twoFactor({ accountLockout: { enabled, maxFailedAttempts, durationSeconds } })`.

  Run a database migration after upgrading: this adds `failedVerificationCount` and `lockedUntil` columns to the `twoFactor` table.

- Updated dependencies [[`8bd43d9`](https://github.com/better-auth/better-auth/commit/8bd43d9d8312fd9ddbfb8fb5c827cf0a0e55132d)]:
  - @better-auth/core@1.6.22
  - @better-auth/drizzle-adapter@1.6.22
  - @better-auth/kysely-adapter@1.6.22
  - @better-auth/memory-adapter@1.6.22
  - @better-auth/mongo-adapter@1.6.22
  - @better-auth/prisma-adapter@1.6.22
  - @better-auth/telemetry@1.6.22

## 1.6.21

### Patch Changes

- [#10212](https://github.com/better-auth/better-auth/pull/10212) [`e0762a1`](https://github.com/better-auth/better-auth/commit/e0762a127ce351a96614e60866b3455e6eddffa1) Thanks [@bytaesu](https://github.com/bytaesu)! - In root-mounted deployments, requests whose path does not start with the configured `basePath` now return 404 instead of resolving to an endpoint.

- [#10187](https://github.com/better-auth/better-auth/pull/10187) [`882cf9e`](https://github.com/better-auth/better-auth/commit/882cf9e592d1d305b5b78cadbb10aaeee7acd6dc) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - Admin permission changes and bans now take effect immediately for admin APIs, even when session cookie cache is enabled. Sensitive session checks also continue to work in stateless apps where signed cookies are the session record.

- [#9939](https://github.com/better-auth/better-auth/pull/9939) [`f52e1ab`](https://github.com/better-auth/better-auth/commit/f52e1ab50b60d289b64d6b06f1bff5a4358cdfd0) Thanks [@benpsnyder](https://github.com/benpsnyder)! - fixes a bug causing deviceAuthorization() throwing a ZodError at construction when called without a schema option

- [#10196](https://github.com/better-auth/better-auth/pull/10196) [`b5bec19`](https://github.com/better-auth/better-auth/commit/b5bec193a56cec2f7b71c84d71dacb632f0b96a0) Thanks [@Paola3stefania](https://github.com/Paola3stefania)! - OAuth sign-up and account-link profile sync now ignore provider profile values for user fields marked `input: false`. Input-allowed additional fields still persist from `mapProfileToUser`, and schema defaults still apply when OAuth creates a user. Apps that used `mapProfileToUser` to fill `input: false` fields should set those fields in server-side provisioning code instead.

- [#10197](https://github.com/better-auth/better-auth/pull/10197) [`816d7f9`](https://github.com/better-auth/better-auth/commit/816d7f92522518e90d437c2a366d75db56690f86) Thanks [@Paola3stefania](https://github.com/Paola3stefania)! - Google sign-in now accepts `hd: "*"` to allow any Google Workspace hosted domain while still rejecting tokens with no hosted-domain claim.

  Google One Tap now applies the configured Google hosted-domain restriction before creating a session.

- [#10192](https://github.com/better-auth/better-auth/pull/10192) [`239bcc8`](https://github.com/better-auth/better-auth/commit/239bcc836cf39c4fb409a15333be45134f9e9e65) Thanks [@bytaesu](https://github.com/bytaesu)! - Validate PayPal user info against the verified ID token subject during social sign-in.

- [#10228](https://github.com/better-auth/better-auth/pull/10228) [`1bc370a`](https://github.com/better-auth/better-auth/commit/1bc370aef5c249e82127cb9d35972101087ecde6) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - The SIWE plugin no longer binds a provided email that already belongs to another account. With `anonymous` set to `false`, `/siwe/verify` previously created the new account using that email even when it was already in use; it now keeps the wallet-derived address in that case, so one email cannot be attached to two accounts.

- [#10198](https://github.com/better-auth/better-auth/pull/10198) [`570267c`](https://github.com/better-auth/better-auth/commit/570267cd5e782f018933ce3af4f51dbd250bf7de) Thanks [@rachit367](https://github.com/rachit367)! - Honor `disableMigration` on plugin schema tables. Tables flagged with `disableMigration: true` are now skipped by `better-auth generate` (Drizzle and Prisma output) and by the runtime migrator, instead of being emitted and created anyway. The flag was previously dropped while assembling the table list, so it had no effect.

- [#10182](https://github.com/better-auth/better-auth/pull/10182) [`461ca6f`](https://github.com/better-auth/better-auth/commit/461ca6fd2453a2e145fa18a1df543e435e884701) Thanks [@bytaesu](https://github.com/bytaesu)! - Only store display username fallbacks as usernames when they pass username validation during email sign-up.

- [#10183](https://github.com/better-auth/better-auth/pull/10183) [`88409b0`](https://github.com/better-auth/better-auth/commit/88409b0078c2bfddcc6503031fff333bfa045cd2) Thanks [@bytaesu](https://github.com/bytaesu)! - Require OAuth proxy profile callbacks to match an issued OAuth state before creating sessions.

- [#10203](https://github.com/better-auth/better-auth/pull/10203) [`5953157`](https://github.com/better-auth/better-auth/commit/5953157acf619bcb8233c91952b1e4072202f055) Thanks [@bytaesu](https://github.com/bytaesu)! - Rate limiting no longer trusts multi-hop `X-Forwarded-For` chains, preventing a client behind an appending proxy from spoofing the leftmost hop to bypass the per-IP rate limit. Single-value IP headers continue to work. To key the real client behind a proxy chain, set `advanced.ipAddress.trustedProxies` to your reverse-proxy IPs or CIDR ranges (the chain is walked right to left, skipping trusted hops), or point `advanced.ipAddress.ipAddressHeaders` at a single trusted client-IP header.

- [#10191](https://github.com/better-auth/better-auth/pull/10191) [`b046f9e`](https://github.com/better-auth/better-auth/commit/b046f9ec112b2cf547efea8dc870a4895602c53b) Thanks [@bytaesu](https://github.com/bytaesu)! - Rate limit client requests before plugin request handlers run.

- [#10210](https://github.com/better-auth/better-auth/pull/10210) [`ae647b4`](https://github.com/better-auth/better-auth/commit/ae647b4abe5a4d606c326f1ce0ffa2500b5424d1) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Two-factor verification now locks out after five wrong codes per sign-in challenge for TOTP and backup codes. Once the limit is reached the challenge is rejected with `TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE`, and a new sign-in is required to try again.

  During a rolling deploy, two-factor challenges issued by the previous version may prompt the user to sign in again; this clears once the deploy completes.

- Updated dependencies [[`90d509e`](https://github.com/better-auth/better-auth/commit/90d509e0b9f72614170ad7124ae9d3a7a97d7d3a), [`816d7f9`](https://github.com/better-auth/better-auth/commit/816d7f92522518e90d437c2a366d75db56690f86), [`570267c`](https://github.com/better-auth/better-auth/commit/570267cd5e782f018933ce3af4f51dbd250bf7de), [`5953157`](https://github.com/better-auth/better-auth/commit/5953157acf619bcb8233c91952b1e4072202f055)]:
  - @better-auth/core@1.6.21
  - @better-auth/kysely-adapter@1.6.21
  - @better-auth/prisma-adapter@1.6.21
  - @better-auth/drizzle-adapter@1.6.21
  - @better-auth/memory-adapter@1.6.21
  - @better-auth/mongo-adapter@1.6.21
  - @better-auth/telemetry@1.6.21

## 1.6.20

### Patch Changes

- [#10121](https://github.com/better-auth/better-auth/pull/10121) [`21448b1`](https://github.com/better-auth/better-auth/commit/21448b1b77681e71e80ae0728d8658c936c18eb8) Thanks [@adityachaudhary99](https://github.com/adityachaudhary99)! - OAuth account-linking and create-user error logs now respect a custom `logger` configured in `betterAuth()`, instead of always being written to the default console logger.

- [#9621](https://github.com/better-auth/better-auth/pull/9621) [`8ecf238`](https://github.com/better-auth/better-auth/commit/8ecf23817f5e501bdd8ab63ad5fdf2554ff1dff5) Thanks [@dipan-ck](https://github.com/dipan-ck)! - Session refresh no longer emits a cookie Max-Age above the browser's 400-day ceiling when using a database without fractional-second precision.

- [#8734](https://github.com/better-auth/better-auth/pull/8734) [`930f534`](https://github.com/better-auth/better-auth/commit/930f5341d956bf3075f43758392a5c7f50947104) Thanks [@sleepe229](https://github.com/sleepe229)! - declare inherited APIError properties to fix TypeScript inference errors

- Updated dependencies []:
  - @better-auth/core@1.6.20
  - @better-auth/drizzle-adapter@1.6.20
  - @better-auth/kysely-adapter@1.6.20
  - @better-auth/memory-adapter@1.6.20
  - @better-auth/mongo-adapter@1.6.20
  - @better-auth/prisma-adapter@1.6.20
  - @better-auth/telemetry@1.6.20

## 1.6.19

### Patch Changes

- [#10088](https://github.com/better-auth/better-auth/pull/10088) [`de4aa52`](https://github.com/better-auth/better-auth/commit/de4aa52e991f0a56786300af3e0d9ac8331f1996) Thanks [@bytaesu](https://github.com/bytaesu)! - Session and account cache cookies near the browser's per-cookie size limit (for example with a long `cookiePrefix` or many cached fields) are now split into chunks instead of being silently dropped by the browser. A cache too large to fit even when chunked is skipped with a warning rather than failing the request, so reads fall back to the database.

- [#9995](https://github.com/better-auth/better-auth/pull/9995) [`b4b0266`](https://github.com/better-auth/better-auth/commit/b4b02660c760fe4c8889d1311a3dbf3165f88d0b) Thanks [@ElGauchooooo](https://github.com/ElGauchooooo)! - The device authorization plugin now accepts an optional `user_id` when issuing a device code via `/device/code`, pre-binding the code to that user. Only the bound user can approve or deny the code, so a publicly visible user code can no longer be claimed by someone else.

- [#10086](https://github.com/better-auth/better-auth/pull/10086) [`5bd5e1c`](https://github.com/better-auth/better-auth/commit/5bd5e1cc73d2c9c38e69011f03038b61a4312a63) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Refresh-token rotation and token revocation, two-factor backup-code regeneration, device-code claiming, and organization invitation acceptance now work on Prisma. Concurrent or repeat requests in these flows could previously return an error on Prisma instead of the expected result.

  On MongoDB servers older than 5.0, these flows and other guarded value updates (rate-limit window resets, API-key refills) no longer fail with an empty-update error.

  `@better-auth/core`: `incrementOne` now reports a clear error when called with no `increment` and no `set`.

- [#9319](https://github.com/better-auth/better-auth/pull/9319) [`581f827`](https://github.com/better-auth/better-auth/commit/581f8271fb911cea2ce74810e086709909457cd3) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - fix(last-login-method): include domain when clearing cross-subdomain cookies

- [#10067](https://github.com/better-auth/better-auth/pull/10067) [`8407885`](https://github.com/better-auth/better-auth/commit/840788502a13d6fa4aa4540b930ddb4a99dc1ed6) Thanks [@bytaesu](https://github.com/bytaesu)! - The `oauth-popup` plugin now ignores internal OAuth state fields passed through its `additionalData` parameter, so `additionalData` only ever carries your own custom values.

- [#9555](https://github.com/better-auth/better-auth/pull/9555) [`c1a8a64`](https://github.com/better-auth/better-auth/commit/c1a8a64c146fab20c7ad0076ffdf12eff9adc17a) Thanks [@ChrisMGeo](https://github.com/ChrisMGeo)! - Fix invalid OpenAPI output for Better Auth callback, session, and passkey routes so client generators can consume the schema.

- [#10071](https://github.com/better-auth/better-auth/pull/10071) [`635f190`](https://github.com/better-auth/better-auth/commit/635f1908702d0c63cf66b4e5f054e9d527a3c8f7) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Auth clients exported from wrapper packages can now be emitted in TypeScript declaration builds without extra type annotations.

- [#10070](https://github.com/better-auth/better-auth/pull/10070) [`a787e0b`](https://github.com/better-auth/better-auth/commit/a787e0b66b368a1af0b4ba17c9750c2839668246) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Single-use verification flows no longer hang on database adapters that use a one-connection pool. This fixes magic-link verification and similar token checks in connection-limited serverless database setups.

- [#9348](https://github.com/better-auth/better-auth/pull/9348) [`c2f718f`](https://github.com/better-auth/better-auth/commit/c2f718fcdeec0c1767bb8acd5fefdd3810863b0a) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - fix: cookie cache fallback lookup

- [#8863](https://github.com/better-auth/better-auth/pull/8863) [`7d18175`](https://github.com/better-auth/better-auth/commit/7d18175637a0b95a501fde0cf3db080879367a9d) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - `sendVerificationEmail` was invoked via `runInBackgroundOrAwait`, which could defer work when `advanced.backgroundTasks.handler` is configured (so the handler could return **200** before the email callback finished) and, in the default path, **caught and logged errors without rethrowing**. User callbacks that throw `APIError` (e.g. **429** from a rate limiter) were therefore not reliably reflected in the HTTP response ([better-auth/better-auth#8757](https://github.com/better-auth/better-auth/issues/8757)).

  Now we await `sendVerificationEmailFn` so failures surface to the client with the correct status. The unauthenticated `/send-verification-email` path enforces a constant-time floor (500 ms) so that the response duration does not reveal whether the email belongs to a real unverified user.

- Updated dependencies [[`0895993`](https://github.com/better-auth/better-auth/commit/08959936d29de8a37d469e42d9077859b643d6b3), [`5bd5e1c`](https://github.com/better-auth/better-auth/commit/5bd5e1cc73d2c9c38e69011f03038b61a4312a63), [`a787e0b`](https://github.com/better-auth/better-auth/commit/a787e0b66b368a1af0b4ba17c9750c2839668246)]:
  - @better-auth/drizzle-adapter@1.6.19
  - @better-auth/core@1.6.19
  - @better-auth/mongo-adapter@1.6.19
  - @better-auth/kysely-adapter@1.6.19
  - @better-auth/memory-adapter@1.6.19
  - @better-auth/prisma-adapter@1.6.19
  - @better-auth/telemetry@1.6.19

## 1.6.18

### Patch Changes

- [#9315](https://github.com/better-auth/better-auth/pull/9315) [`9ef7240`](https://github.com/better-auth/better-auth/commit/9ef7240fec4a9d8469dd5ed24249949d3400e732) Thanks [@GautamBytes](https://github.com/GautamBytes)! - fix OpenAPI requestBody generation for intersected and default-wrapped body schemas

- [#9583](https://github.com/better-auth/better-auth/pull/9583) [`b21a5f7`](https://github.com/better-auth/better-auth/commit/b21a5f7f6ca1f63c6b69666a498b4227b15e316c) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Fix plugin-provided client methods and additional session fields not being inferred in composite monorepos.

- Updated dependencies [[`b21a5f7`](https://github.com/better-auth/better-auth/commit/b21a5f7f6ca1f63c6b69666a498b4227b15e316c)]:
  - @better-auth/core@1.6.18
  - @better-auth/drizzle-adapter@1.6.18
  - @better-auth/kysely-adapter@1.6.18
  - @better-auth/memory-adapter@1.6.18
  - @better-auth/mongo-adapter@1.6.18
  - @better-auth/prisma-adapter@1.6.18
  - @better-auth/telemetry@1.6.18

## 1.6.17

### Patch Changes

- [#9993](https://github.com/better-auth/better-auth/pull/9993) [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - When a team had a single open slot, accepting an invitation into it was wrongly rejected as over the member limit and left a dangling membership record. Two invitations accepted into a nearly-full team at the same time could also push it past its limit. Both are fixed.

- [#9482](https://github.com/better-auth/better-auth/pull/9482) [`3e99e6c`](https://github.com/better-auth/better-auth/commit/3e99e6c77ef788377a3ddb7abe790c7dc3df1493) Thanks [@bytaesu](https://github.com/bytaesu)! - `admin.setUserPassword` now creates a credential account when the target user does not have one, matching the behavior of `resetPassword`. Previously the call returned `status: true` without doing anything for users without an existing credential account (e.g., social-only or magic-link signups), so admins migrating users from another auth system or assigning an initial password to a social-only user can now do so directly without poking the `account` table.

- [`96c78c3`](https://github.com/better-auth/better-auth/commit/96c78c3e983ab3a2d914780fcc5d66d90537f9ac) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Downgrade expected auth validation failures from error logs to warnings.

- [#9993](https://github.com/better-auth/better-auth/pull/9993) [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Captcha provider verification requests now time out after 10 seconds and fail closed, so a slow or unreachable captcha provider can no longer tie up a request indefinitely.

- [#9993](https://github.com/better-auth/better-auth/pull/9993) [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - A delete-account confirmation link can no longer delete the account more than once when its callback is opened concurrently.

- [#9991](https://github.com/better-auth/better-auth/pull/9991) [`0c3856f`](https://github.com/better-auth/better-auth/commit/0c3856f098f4a130abc49e9003ebc285824b0ba7) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Completing account deletion through `/delete-user/callback` now fails when the session has been revoked server-side, instead of proceeding within the cookie-cache window. Deployments that keep sessions only in the cookie are unaffected.

- [#9993](https://github.com/better-auth/better-auth/pull/9993) [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Polling for a device-authorization token can no longer redeem the same approved device code more than once when several polls arrive together.

- [#9993](https://github.com/better-auth/better-auth/pull/9993) [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Submitting the same email OTP from several requests at once can no longer sign in more than once or gain extra tries beyond the attempt limit.

- [#10002](https://github.com/better-auth/better-auth/pull/10002) [`ed7b6c9`](https://github.com/better-auth/better-auth/commit/ed7b6c9ac0fa2bb7f246f552b41046302ef8138c) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Adding a member to a team that is already at its `maximumMembersPerTeam` limit is now rejected on every path. `addMember` with a `teamId` and `add-team-member` previously skipped the limit that invitation acceptance enforced, so they could push a team over its cap. A rejected `addMember` no longer creates the organization member.

- [#9677](https://github.com/better-auth/better-auth/pull/9677) [`e0a768c`](https://github.com/better-auth/better-auth/commit/e0a768c973f9d9ccd4aee959efcbe1fbcc2e608d) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Refactor `role.authorize` control flow while preserving existing authorization behavior.

- [#9987](https://github.com/better-auth/better-auth/pull/9987) [`7343284`](https://github.com/better-auth/better-auth/commit/73432841493a2d99144786c986ee57c071d816d8) Thanks [@bytaesu](https://github.com/bytaesu)! - Generic OAuth sign-in works again for providers whose userinfo response has no `sub` or `id` field when `mapProfileToUser` derives the account id. An empty `id` field now falls back to `sub`.

- [#9991](https://github.com/better-auth/better-auth/pull/9991) [`0c3856f`](https://github.com/better-auth/better-auth/commit/0c3856f098f4a130abc49e9003ebc285824b0ba7) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - `getCookieCache` now returns `null` for an expired session instead of the stale session data. Middleware that calls it to gate access no longer treats an expired signed cookie as a live session.

- [#9993](https://github.com/better-auth/better-auth/pull/9993) [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - The Have I Been Pwned plugin now checks submitted passwords against the breach database on more password-setting endpoints by default, including the email-OTP and phone-number reset-password routes and the admin create-user and set-user-password routes. A breached password can no longer be set through those routes when the plugin is enabled with its default paths.

- [#9987](https://github.com/better-auth/better-auth/pull/9987) [`7343284`](https://github.com/better-auth/better-auth/commit/73432841493a2d99144786c986ee57c071d816d8) Thanks [@bytaesu](https://github.com/bytaesu)! - Preserve the fresh account cookie issued while switching users in the same browser instead of expiring it from stale request cookie state.

- [#9991](https://github.com/better-auth/better-auth/pull/9991) [`0c3856f`](https://github.com/better-auth/better-auth/commit/0c3856f098f4a130abc49e9003ebc285824b0ba7) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Expired MCP access tokens are no longer accepted. A protected MCP resource now rejects a bearer token once it has expired, both on the server and through the remote client. A refresh token is accepted only when the original authorization included the `offline_access` scope.

- [#9991](https://github.com/better-auth/better-auth/pull/9991) [`0c3856f`](https://github.com/better-auth/better-auth/commit/0c3856f098f4a130abc49e9003ebc285824b0ba7) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - The multi-session `set-active` and `revoke` endpoints now act only on the session the caller holds a signed cookie for. A request could previously activate or revoke a different session by naming its token in the request body without holding that session's cookie.

- [#9890](https://github.com/better-auth/better-auth/pull/9890) [`d9c526b`](https://github.com/better-auth/better-auth/commit/d9c526b2a57afe9e01ff25da400f1d634b4c1ac7) Thanks [@bytaesu](https://github.com/bytaesu)! - Add an experimental `oauthPopup` plugin (with `oauthPopupClient` and `signIn.popup`) for popup-based OAuth sign-in. It lets an app sign in inside a cross-site iframe by completing OAuth in a popup and handing the session token back to the opener, where the `bearer` plugin authenticates with it. The API may change while it is experimental.

- [#9991](https://github.com/better-auth/better-auth/pull/9991) [`0c3856f`](https://github.com/better-auth/better-auth/commit/0c3856f098f4a130abc49e9003ebc285824b0ba7) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - The OIDC provider's RP-initiated logout endpoint (`/oauth2/endsession`) no longer logs a user out, or revokes their OAuth tokens, in response to a cross-site GET that carries only a session cookie. Logout authenticated by a valid `id_token_hint` is unaffected.

- [#10003](https://github.com/better-auth/better-auth/pull/10003) [`fdef997`](https://github.com/better-auth/better-auth/commit/fdef997eb944d85254816f7a4b2d76c06e9b8ec7) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Google One Tap now requires a configured Google client ID and rejects the sign-in callback when none is set. A Google ID token issued for a different application is no longer accepted. Set the client ID on the `oneTap` plugin or on `socialProviders.google`.

- [#9993](https://github.com/better-auth/better-auth/pull/9993) [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - A one-time token can no longer be redeemed for a session more than once when redeemed concurrently.

- [#9993](https://github.com/better-auth/better-auth/pull/9993) [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - A password reset token can no longer change the password more than once when used from several requests at the same time.

- [#9993](https://github.com/better-auth/better-auth/pull/9993) [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Submitting the same phone-number OTP from several requests at once can no longer sign in more than once or gain extra tries beyond the attempt limit.

- [#9993](https://github.com/better-auth/better-auth/pull/9993) [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Concurrent requests can no longer slip past the configured rate limit. The in-memory rate-limit store no longer grows without bound, and the database backend removes expired entries on its own. A custom rate-limit storage may implement a new optional `consume` method for strict enforcement; without it, the previous behavior is kept and a one-time warning is logged.

- [#9987](https://github.com/better-auth/better-auth/pull/9987) [`7343284`](https://github.com/better-auth/better-auth/commit/73432841493a2d99144786c986ee57c071d816d8) Thanks [@bytaesu](https://github.com/bytaesu)! - Deleting a team no longer breaks its pending invitations. The removed team is dropped from those invitations, which stay valid for their remaining teams or as plain organization-level invitations. Accepting an invitation that still references a missing team fails without consuming the invitation.

- [#9993](https://github.com/better-auth/better-auth/pull/9993) [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Add `internalAdapter.reserveVerificationValue`. It atomically records a single-use marker (such as a replay tombstone) so that exactly one of several concurrent callers succeeds and the rest observe that the marker is already taken. Database-backed verification storage is atomic; secondary-storage-only verification is best-effort.

- [#8760](https://github.com/better-auth/better-auth/pull/8760) [`8960f5f`](https://github.com/better-auth/better-auth/commit/8960f5f3bd2f0dccbfb768d69737d8a24d793a9e) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Session refreshes now avoid duplicate `/get-session` requests from focus and other browser session events. Client hooks keep stable data references when refetches return unchanged data, reducing unnecessary renders. Unmounting during an in-flight session request no longer leaves session state stuck in a loading state.

- [#9993](https://github.com/better-auth/better-auth/pull/9993) [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - A Sign-In with Ethereum nonce can no longer be used to sign in more than once when submitted from several requests at the same time.

- [#9979](https://github.com/better-auth/better-auth/pull/9979) [`5c289b5`](https://github.com/better-auth/better-auth/commit/5c289b52bc166be3a36ec3c112b04195dc7621d8) Thanks [@SferaDev](https://github.com/SferaDev)! - Stateless OAuth deployments can now read account info, access tokens, and refresh tokens after different server instances handle sign-in and later requests. Session refresh also keeps the OAuth account cookie instead of clearing it in that case.

- [#9990](https://github.com/better-auth/better-auth/pull/9990) [`1dbf5bb`](https://github.com/better-auth/better-auth/commit/1dbf5bb59de5d628f0d07d5e846eba8287b831d7) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Hardens how requests are trusted across several flows. Rate limiting is now enforced even when a client IP cannot be determined, instead of being skipped. When `baseURL` is not configured, password-reset and verification links use the current request's host rather than the host of the first request the server handled, and a request-scoped `trustedOrigins` callback no longer affects other concurrent requests. The OAuth proxy, Google One Tap, and the Expo authorization proxy reject redirect and callback targets that are not in `trustedOrigins`. Google reCAPTCHA and Cloudflare Turnstile accept optional `expectedAction` and `allowedHostnames` to reject tokens minted for a different action or hostname. Server-side fetches reject additional reserved IPv6 ranges, and malformed redirect parameters return a 400 instead of a 500.

- [#9993](https://github.com/better-auth/better-auth/pull/9993) [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - An expired two-factor sign-in challenge can no longer complete login with a valid TOTP, OTP, or backup code, and the same challenge can no longer create more than one session when verified concurrently.

- [#9993](https://github.com/better-auth/better-auth/pull/9993) [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Submitting the same two-factor OTP from several requests at once can no longer sign in more than once or gain extra tries beyond the attempt limit.

- [#9777](https://github.com/better-auth/better-auth/pull/9777) [`59e0ccb`](https://github.com/better-auth/better-auth/commit/59e0ccbedc6c336b1e77f71c62484d654fd2fca3) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Client `updateSession` calls now accept inferred custom session fields from `inferAdditionalFields`.

- [#9962](https://github.com/better-auth/better-auth/pull/9962) [`b803c61`](https://github.com/better-auth/better-auth/commit/b803c61fdcfc64be4e26bf6fa10953621f0070cc) Thanks [@Bekacru](https://github.com/Bekacru)! - Validate roles when updating an organization member. Roles are now normalized into individual tokens and checked against the configured static and dynamic roles, so unknown or malformed role values are rejected instead of being persisted.

- Updated dependencies [[`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`7343284`](https://github.com/better-auth/better-auth/commit/73432841493a2d99144786c986ee57c071d816d8), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`fdef997`](https://github.com/better-auth/better-auth/commit/fdef997eb944d85254816f7a4b2d76c06e9b8ec7), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`fdef997`](https://github.com/better-auth/better-auth/commit/fdef997eb944d85254816f7a4b2d76c06e9b8ec7), [`baeaa00`](https://github.com/better-auth/better-auth/commit/baeaa00bc2a600c04f746c7cc2a07065b7691dcc), [`1dbf5bb`](https://github.com/better-auth/better-auth/commit/1dbf5bb59de5d628f0d07d5e846eba8287b831d7), [`fdef997`](https://github.com/better-auth/better-auth/commit/fdef997eb944d85254816f7a4b2d76c06e9b8ec7)]:
  - @better-auth/memory-adapter@1.6.17
  - @better-auth/kysely-adapter@1.6.17
  - @better-auth/drizzle-adapter@1.6.17
  - @better-auth/prisma-adapter@1.6.17
  - @better-auth/mongo-adapter@1.6.17
  - @better-auth/core@1.6.17
  - @better-auth/telemetry@1.6.17

## 1.6.16

### Patch Changes

- [#9974](https://github.com/better-auth/better-auth/pull/9974) [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15) Thanks [@Bekacru](https://github.com/Bekacru)! - Guard protected user fields in the admin plugin behind their dedicated permissions. `/admin/create-user` now requires `user:set-role` when a `role` is supplied (top-level or via `data.role`), validates requested roles against the configured roles, requires `user:ban` for ban fields passed in `data`, and no longer lets `data` override `email`, `name`, or `role`. `/admin/update-user` now requires `user:ban` for `banned`/`banReason`/`banExpires` (revoking the user's sessions when banning and rejecting self-bans), requires the new `user:set-email` permission for `email`/`emailVerified` (with email validation, lowercasing, and uniqueness checks), and rejects `password` updates in favor of `/admin/set-user-password`. If you use a custom access control, add `set-email` to your statements and grant it (and `ban`) to roles that should be able to change those fields through `update-user`.

- [#9974](https://github.com/better-auth/better-auth/pull/9974) [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15) Thanks [@Bekacru](https://github.com/Bekacru)! - Require a provider account id when signing in through generic OAuth. The default userinfo handler previously fell back to an empty string when the provider response had no `sub` (or `id`), and the callback never checked the resolved account id. With certain non-OIDC providers that omit `sub`, accounts could be stored under the same empty id and a later sign-in could resolve to an existing account. The generic OAuth callback now rejects sign-in when no account id can be resolved, the default userinfo handler returns no profile when neither `sub` nor `id` is present, and the built-in OAuth callback also rejects an empty account id.

- [#9974](https://github.com/better-auth/better-auth/pull/9974) [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15) Thanks [@Bekacru](https://github.com/Bekacru)! - Scope organization invitation team IDs to the invited organization. `createInvitation` now validates that every requested `teamId` belongs to the invitation's organization regardless of whether `teams.maximumMembersPerTeam` is set, and `acceptInvitation` re-checks each stored team's organization before adding team membership. Previously, with the default unlimited team size, a team ID from another organization could be stored on an invitation and applied on acceptance.

- [#9973](https://github.com/better-auth/better-auth/pull/9973) [`87e7aa5`](https://github.com/better-auth/better-auth/commit/87e7aa5e0fd8f19b326beb5bec409a9ed1f245ca) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Email sign-in and sign-up now validate the `Origin` or `Referer` header against `trustedOrigins` even when the request carries no cookies. Requests that send no `Origin`/`Referer` header and no Fetch Metadata (such as curl or server-to-server clients) are unaffected. A non-browser client that sends an untrusted `Origin`/`Referer` without cookies now receives a 403 and must add that origin to `trustedOrigins`.

- [#9974](https://github.com/better-auth/better-auth/pull/9974) [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15) Thanks [@Bekacru](https://github.com/Bekacru)! - Require `/refresh-token` to only trust the account cookie when its `userId`, `providerId` and (when supplied) `accountId` match the resolved session user.

- [#9967](https://github.com/better-auth/better-auth/pull/9967) [`893cf6c`](https://github.com/better-auth/better-auth/commit/893cf6cb3f1f2669b39f6ac8d3d49cf830e5732e) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Deleting a session now immediately stops `/update-session` and the account token endpoints (`/get-access-token`, `/refresh-token`, `/account-info`) from accepting it, when cookie cache is enabled alongside a database or secondary storage. Before, these routes kept serving the deleted session from the cached cookie until the cache expired. Deployments that store the session only in the cookie are unaffected.

- [#9974](https://github.com/better-auth/better-auth/pull/9974) [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15) Thanks [@Bekacru](https://github.com/Bekacru)! - Bind the SIWE signed message to server state before creating a session. Previously `/siwe/verify` only checked that a nonce row existed for the wallet address and then delegated entirely to `verifyMessage`. Since the documented `verifyMessage` (viem) performs signature recovery only — without inspecting the message body — a signature the wallet produced for a different message (an earlier nonce, another domain, or arbitrary content) could also satisfy verification against a freshly minted nonce.

  The plugin now parses the ERC-4361 message itself and requires its nonce, domain, address, and chain ID to match the server-issued nonce and configured `domain`, and enforces the message's `Expiration Time` / `Not Before` bounds, before verifying the signature. `message` must now be a valid ERC-4361 message (which all standard SIWE clients produce); non-conforming or mismatched messages are rejected with a 401 (`UNAUTHORIZED_SIWE_MESSAGE_MISMATCH`, `UNAUTHORIZED_SIWE_MESSAGE_EXPIRED`, or `UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID`). `verifyMessage` implementations should continue to perform signature recovery only.

- [#9974](https://github.com/better-auth/better-auth/pull/9974) [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15) Thanks [@Bekacru](https://github.com/Bekacru)! - Separate SSO provider ids from the account-linking provider namespace used for social/OAuth providers. Previously an SSO provider registered with an id matching a configured `accountLinking.trustedProviders` entry (e.g. `google`) was treated as a trusted provider and could implicitly link to an existing verified account with the same email.

  SSO registration now rejects provider ids that collide with a configured social provider, a `trustedProviders` entry, or a reserved built-in id. In addition, the OIDC and SAML callbacks no longer derive trust from a `trustedProviders` name match — SSO trust comes solely from verified domain ownership (`domainVerified`). `handleOAuthUserInfo` gains a `trustProviderByName` option (default `true`, preserving social-provider behavior) that the SSO plugin sets to `false`.

- [#9965](https://github.com/better-auth/better-auth/pull/9965) [`5e49c56`](https://github.com/better-auth/better-auth/commit/5e49c56a9e12a9b6b3fd1202bbc7a2fc97aeeafd) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Passing `activeOrganizationId`, `activeTeamId`, or `impersonatedBy` to `/update-session` now returns a 400. Change these plugin-managed session fields through their dedicated endpoints instead, such as `organization.setActive`.

- Updated dependencies [[`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15), [`cb1cbfa`](https://github.com/better-auth/better-auth/commit/cb1cbfa4ccba1ce13f7fea419a6fc37dcbdc2f15)]:
  - @better-auth/core@1.6.16
  - @better-auth/drizzle-adapter@1.6.16
  - @better-auth/kysely-adapter@1.6.16
  - @better-auth/memory-adapter@1.6.16
  - @better-auth/mongo-adapter@1.6.16
  - @better-auth/prisma-adapter@1.6.16
  - @better-auth/telemetry@1.6.16

## 1.6.15

### Patch Changes

- [#9875](https://github.com/better-auth/better-auth/pull/9875) [`1012b69`](https://github.com/better-auth/better-auth/commit/1012b690466ccd7078441dbfb406eef166fca805) Thanks [@WilsonnnTan](https://github.com/WilsonnnTan)! - The admin plugin's `unbanUser`, `setRole` and `adminUpdateUser` endpoints used to call `internalAdapter.updateUser` without checking that the target user existed, so when the caller passed an unknown id the underlying database error (for example Prisma's `P2025`) bubbled up as a generic HTTP 500. those endpoints now mirror the existing guard in `banUser`: look the user up via `findUserById`, and throw a clean `NOT_FOUND` (`USER_NOT_FOUND`) when no row is returned. Closes [#9800](https://github.com/better-auth/better-auth/issues/9800).

- [#9865](https://github.com/better-auth/better-auth/pull/9865) [`ad60333`](https://github.com/better-auth/better-auth/commit/ad60333d1517142d688c61b6ccee14b4c30864ae) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - list-session endpoint now requires a fresh-age session check.

- [#9811](https://github.com/better-auth/better-auth/pull/9811) [`0933c05`](https://github.com/better-auth/better-auth/commit/0933c050ff8735466a273347c9aab0fdd8cd38ff) Thanks [@zeroknowledge0x](https://github.com/zeroknowledge0x)! - Restore Kysely 0.28 and 0.29 compatibility for SQLite dialect introspection. The dialects now mirror Kysely's stable migration table names locally, avoiding strict ESM build failures in Turbopack without forcing consumers onto Kysely 0.29.

- [#9919](https://github.com/better-auth/better-auth/pull/9919) [`b0ddfd3`](https://github.com/better-auth/better-auth/commit/b0ddfd3433cafac312ee99ec5fb7dbb9a240da35) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Run configured hooks through the whole OAuth sign-in flow

  `hooks.before` / `hooks.after` configured on the auth instance now run for the OAuth authorization that continues after a user signs in, selects an account, or consents. They were being skipped there.

  Headers or cookies a `hooks.before` sets before returning its own response are no longer dropped, and a `hooks.after` that throws an `APIError` no longer loses either its cookies or the error's headers.

- Updated dependencies []:
  - @better-auth/core@1.6.15
  - @better-auth/drizzle-adapter@1.6.15
  - @better-auth/kysely-adapter@1.6.15
  - @better-auth/memory-adapter@1.6.15
  - @better-auth/mongo-adapter@1.6.15
  - @better-auth/prisma-adapter@1.6.15
  - @better-auth/telemetry@1.6.15

## 1.6.14

### Patch Changes

- [#9877](https://github.com/better-auth/better-auth/pull/9877) [`2d9781a`](https://github.com/better-auth/better-auth/commit/2d9781a83ddc7b51ecffbd7d24c28e4b917e2323) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Restore the normal emailed-invitation flow while documenting the stricter verification posture for organization invitations.

  Client-side `listUserInvitations` now always requires a verified session email because it enumerates invitation IDs from `session.user.email`. The `requireEmailVerificationOnInvitation` option now controls recipient calls that carry an invitation ID (`acceptInvitation`, `rejectInvitation`, `getInvitation`). When unset, Better Auth keeps the emailed-invitation sign-up flow for built-in opaque invitation IDs, including the default generator or `advanced.database.generateId: "uuid"`, and requires verified email when invitation IDs are externally controlled or predictable, such as `advanced.database.generateId: "serial"` / `false` or custom ID generation. Apps that expose invitation IDs outside the invited user's mailbox, expose organization invitation lists to members, or require stricter ownership proof should set `requireEmailVerificationOnInvitation: true` or require verified email before sign-in.

- [#9841](https://github.com/better-auth/better-auth/pull/9841) [`5a2d642`](https://github.com/better-auth/better-auth/commit/5a2d642bc7d940f4242df9b304818a8653ea2a10) Thanks [@bytaesu](https://github.com/bytaesu)! - Optional fields (`required: false`) now accept `null`, not just omission. The
  generated input validation previously rejected `null` even though the column is
  nullable, so a nullable field could not be cleared by passing `null`.

- [#9845](https://github.com/better-auth/better-auth/pull/9845) [`13abc79`](https://github.com/better-auth/better-auth/commit/13abc7922b47f800da59ca212d364a64feeec91f) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Harden redirect-URI validation across the OAuth provider plugins. `isSafeUrlScheme` and `SafeUrlSchema` no longer call `URL.canParse`, which is absent on some supported runtimes and could throw or silently disable the dangerous-scheme check. They now parse with a `try`/`catch` fallback. `SafeUrlSchema` also rejects redirect URIs that contain a fragment component, per RFC 6749 §3.1.2.

- [#9806](https://github.com/better-auth/better-auth/pull/9806) [`9d3450a`](https://github.com/better-auth/better-auth/commit/9d3450ae23e8387d24adfb7bb1cb24cc6965b6e3) Thanks [@bytaesu](https://github.com/bytaesu)! - `getSessionCookie` now prefers the `__Secure-` cookie when both it and a non-secure cookie are present, so the non-secure cookie no longer shadows the current session cookie.

- Updated dependencies [[`13abc79`](https://github.com/better-auth/better-auth/commit/13abc7922b47f800da59ca212d364a64feeec91f)]:
  - @better-auth/core@1.6.14
  - @better-auth/drizzle-adapter@1.6.14
  - @better-auth/kysely-adapter@1.6.14
  - @better-auth/memory-adapter@1.6.14
  - @better-auth/mongo-adapter@1.6.14
  - @better-auth/prisma-adapter@1.6.14
  - @better-auth/telemetry@1.6.14

## 1.6.13

### Minor Changes

- [#9305](https://github.com/better-auth/better-auth/pull/9305) [`e7eb45b`](https://github.com/better-auth/better-auth/commit/e7eb45b065903f5fccddae491696cb069814a3c8) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - feat(oauth): per-request `additionalParams` and `loginHint` parity across `signIn.social`, `linkSocial`, and `signIn.sso`

  Unified escape hatch for customizing the provider authorization URL on a per-request basis. Previously, dynamic parameters like Google's `access_type=offline` / `prompt=consent`, Cognito's `identity_provider=Google`, or Microsoft's `domain_hint` could only be set as static server configuration.

  ### New capabilities
  - `signIn.social`, `linkSocial`, and `signIn.sso` accept `additionalParams: Record<string, string>`. Values are appended to the authorization URL as query parameters.
  - `linkSocial` also accepts `loginHint`, matching the surface of `signIn.social` and `signIn.sso`.
  - `OAuthProvider.createAuthorizationURL` gains `additionalParams` in its input contract; every built-in provider forwards it to the shared helper.
  - Generic-OAuth providers merge call-time `additionalParams` with the config-level `authorizationUrlParams`; call-time wins on key collision.
  - Cognito exposes a typed `identityProvider?: string` config option that maps to the `identity_provider` query parameter, avoiding magic strings.

  ### Security
  - The shared `createAuthorizationURL` helper silently drops any caller-supplied key in `RESERVED_AUTHORIZATION_PARAMS` (`state`, `client_id`, `redirect_uri`, `response_type`, `code_challenge`, `code_challenge_method`, `scope`). The request-body Zod schema rejects the same keys with 400, so misuse is visible at the edge rather than silently overriding security-critical parameters.
  - Providers that use non-standard client identifiers (`wechat` → `appid`, `tiktok` → `client_key`) additionally filter those keys so a caller cannot swap the configured OAuth app.
  - Provider protocol constants that are required for the integration to function (`atlassian` → `audience`, `notion` → `owner`) are merged last so caller-supplied `additionalParams` cannot override them. Configured defaults that represent operator intent (e.g. Google `include_granted_scopes`, Cognito `identityProvider`) remain caller-overridable.
  - `signIn.sso` rejects `additionalParams` with 400 when the resolved provider is SAML; the SAML AuthnRequest is signed and cannot carry caller-supplied query parameters, so silently dropping them would mislead integrators.

  ### OpenAPI
  - Added `ZodRecord` handling to the OpenAPI generator so `z.record()` fields emit `type: object` with typed `additionalProperties`. Incidentally fixes a long-standing bug where `additionalData` was rendered as `type: string`.

  ### Refactors
  - `discord`, `roblox`, `zoom`, and `slack` providers now delegate to the shared `createAuthorizationURL` helper and inherit its RFC behavior and reserved-key guard.
  - `tiktok` and `wechat` keep their manual URL construction (non-standard OAuth2 parameter names and URL fragment requirements) but thread `additionalParams` with the same reserved-key filter.

  Closes [#2351](https://github.com/better-auth/better-auth/issues/2351).
  Closes [#5441](https://github.com/better-auth/better-auth/issues/5441).
  Closes [#5592](https://github.com/better-auth/better-auth/issues/5592).
  Closes [#5604](https://github.com/better-auth/better-auth/issues/5604).
  Supersedes [#4992](https://github.com/better-auth/better-auth/issues/4992) and [#5443](https://github.com/better-auth/better-auth/issues/5443).

- [#9657](https://github.com/better-auth/better-auth/pull/9657) [`1e5b808`](https://github.com/better-auth/better-auth/commit/1e5b80847208cf839c9d45363ca19b8eab41c68a) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Harden `private_key_jwt` and token endpoint client authentication, and add the helpers that make the fix structural.

  `@better-auth/core/oauth2` now exposes `encodeBasicCredentials` and `decodeBasicCredentials`, a round-trip-tested pair that follows RFC 6749 §2.3.1 (`application/x-www-form-urlencoded` each value, split on the first `:` only). The decoder accepts the scheme case-insensitively and tolerates one or more spaces before the credentials per RFC 7235 §2.1. `client_secret_basic` on the client side and the Better Auth OAuth provider on the server side both go through these helpers, so credentials containing reserved characters round-trip cleanly across the stack and headers like `basic xxx` or `Basic  xxx` are accepted.

  `createPrivateKeyJwtClientAssertionGetter` validates options eagerly. Unsupported algorithms (`HS256`, `none`), a JWK with no key material, and disagreement between an explicit `algorithm` and the JWK-embedded `alg` all throw at construction rather than on the first token request. `signPrivateKeyJwtClientAssertion` enforces the same checks for direct callers. **Breaking:** configurations that paired an unsupported JWK `alg` with a different explicit `algorithm` used to silently sign with the explicit option; they now fail at construction.

  `@better-auth/oauth-provider` rejects empty `jwks` payloads at the schema layer (`jwks: []` and `jwks: { keys: [] }`) so the documented client metadata contract matches what `checkOAuthClient` already enforces at runtime. Schema consumers (TypeScript, OpenAPI, generated SDKs) now see the constraint.

  The SSO `private_key_jwt` flow redirects with `error_description=no_private_key_available` when a `resolvePrivateKey` callback returns no `privateKeyJwk` or `privateKeyPem`. The redirect path previously short-circuited only when the resolver was absent entirely; an empty resolver return fell through into an internal signing error.

  `better-auth/test` adds `getHttpTestInstance`, a counterpart to `getTestInstance` that binds a real HTTP listener on an OS-assigned port and constructs the auth instance against the discovered URL. It removes the temp-server-then-rebind race that test files have been individually copy-pasting.

### Patch Changes

- [#9301](https://github.com/better-auth/better-auth/pull/9301) [`03e6c94`](https://github.com/better-auth/better-auth/commit/03e6c94e965a7e87c1d44074b8e90257cb1f1cd2) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Add `allowIdpInitiated` to `GenericOAuthConfig` and SSO `OIDCConfig` to support providers that initiate OAuth without a `state` parameter (e.g. Clever). When enabled, stateless callbacks restart the OAuth flow server-side with fresh state and PKCE, preserving CSRF protection. Also hardens `parseState` against undefined request bodies on GET callbacks.

- [#9845](https://github.com/better-auth/better-auth/pull/9845) [`13abc79`](https://github.com/better-auth/better-auth/commit/13abc7922b47f800da59ca212d364a64feeec91f) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Harden redirect-URI validation across the OAuth provider plugins. `isSafeUrlScheme` and `SafeUrlSchema` no longer call `URL.canParse`, which is absent on some supported runtimes and could throw or silently disable the dangerous-scheme check. They now parse with a `try`/`catch` fallback. `SafeUrlSchema` also rejects redirect URIs that contain a fragment component, per RFC 6749 §3.1.2.

- Updated dependencies [[`e7eb45b`](https://github.com/better-auth/better-auth/commit/e7eb45b065903f5fccddae491696cb069814a3c8), [`03e6c94`](https://github.com/better-auth/better-auth/commit/03e6c94e965a7e87c1d44074b8e90257cb1f1cd2), [`1e5b808`](https://github.com/better-auth/better-auth/commit/1e5b80847208cf839c9d45363ca19b8eab41c68a), [`13abc79`](https://github.com/better-auth/better-auth/commit/13abc7922b47f800da59ca212d364a64feeec91f)]:
  - @better-auth/core@1.7.0-beta.4
  - @better-auth/drizzle-adapter@1.7.0-beta.4
  - @better-auth/kysely-adapter@1.7.0-beta.4
  - @better-auth/memory-adapter@1.7.0-beta.4
  - @better-auth/mongo-adapter@1.7.0-beta.4
  - @better-auth/prisma-adapter@1.7.0-beta.4
  - @better-auth/telemetry@1.7.0-beta.4

## 1.7.0-beta.3

### Minor Changes

- [#8733](https://github.com/better-auth/better-auth/pull/8733) [`4e8e4c7`](https://github.com/better-auth/better-auth/commit/4e8e4c7fc5fb2723144cbf41c4a1bfa28de8d671) Thanks [@bytaesu](https://github.com/bytaesu)! - Add `hydrateSession` to seed the client with a server-fetched session so `useSession` returns data on the first render.

- [#9431](https://github.com/better-auth/better-auth/pull/9431) [`523f95c`](https://github.com/better-auth/better-auth/commit/523f95c10db24b790bbd75fe85c86c34d3465267) Thanks [@pi0](https://github.com/pi0)! - feat: make `Auth` instance fetchable

- [#9240](https://github.com/better-auth/better-auth/pull/9240) [`729c00d`](https://github.com/better-auth/better-auth/commit/729c00d74c94f558893da1e3a9ee86451d1b23da) Thanks [@adrianmxb](https://github.com/adrianmxb)! - feat(username): add immutable username option

  This allows users to set their username during sign-up or first update, but prevents changing it to a different value afterwards. Users can still update other profile fields.

### Patch Changes

- Updated dependencies []:
  - @better-auth/core@1.7.0-beta.3
  - @better-auth/drizzle-adapter@1.7.0-beta.3
  - @better-auth/kysely-adapter@1.7.0-beta.3
  - @better-auth/memory-adapter@1.7.0-beta.3
  - @better-auth/mongo-adapter@1.7.0-beta.3
  - @better-auth/prisma-adapter@1.7.0-beta.3
  - @better-auth/telemetry@1.7.0-beta.3

## 1.7.0-beta.2

### Minor Changes

- [#8977](https://github.com/better-auth/better-auth/pull/8977) [`954b664`](https://github.com/better-auth/better-auth/commit/954b664f4f251f8dd028451dab3ab43067dbf890) Thanks [@ruban-s](https://github.com/ruban-s)! - allow passing `userId` and `organizationId` to the `listUserTeams` API. `userId` lets callers list teams for another member of an organization (gated behind the `member:update` permission). `organizationId` scopes the result to a specific organization without needing to switch the session's active organization, matching the pattern used by `addTeamMember`/`removeTeamMember`.

### Patch Changes

- [#9205](https://github.com/better-auth/better-auth/pull/9205) [`9aed910`](https://github.com/better-auth/better-auth/commit/9aed910499eb4cbc3dd0c395ff5534893daab7a4) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - fix(two-factor): revert enforcement broadening from [#9122](https://github.com/better-auth/better-auth/issues/9122)

  Restores the pre-[#9122](https://github.com/better-auth/better-auth/issues/9122) enforcement scope. 2FA is challenged only on `/sign-in/email`, `/sign-in/username`, and `/sign-in/phone-number`, matching the behavior that shipped through v1.6.2. Non-credential sign-in flows (magic link, email OTP, OAuth, SSO, passkey, SIWE, one-tap, phone-number OTP, device authorization, email-verification auto-sign-in) are no longer gated by a 2FA challenge by default.

  A broader enforcement scope with per-method opt-outs and alignment to NIST SP 800-63B-4 authenticator assurance levels is planned for a future minor release.

- [#9068](https://github.com/better-auth/better-auth/pull/9068) [`acbd6ef`](https://github.com/better-auth/better-auth/commit/acbd6ef69f88ea54174446ac0465a426bad7ca09) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Fix forced UUID user IDs from create hooks being ignored on PostgreSQL adapters when `advanced.database.generateId` is set to `"uuid"`.

- [#9165](https://github.com/better-auth/better-auth/pull/9165) [`39d6af2`](https://github.com/better-auth/better-auth/commit/39d6af2a392dc41018a036d1d909dc48c09749c9) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - chore(adapters): require patched `drizzle-orm` and `kysely` peer versions

  Narrows the `drizzle-orm` peer to `^0.45.2` and the `kysely` peer to `^0.28.14`. Both new ranges track the minor line that carries the vulnerability fix and nothing newer, so the adapters only advertise support for versions that have actually been tested against. Consumers on older ORM releases see an install-time warning and can upgrade alongside the adapter; the peer is marked optional, so installs do not hard-fail.

- Updated dependencies [[`39d6af2`](https://github.com/better-auth/better-auth/commit/39d6af2a392dc41018a036d1d909dc48c09749c9)]:
  - @better-auth/drizzle-adapter@1.7.0-beta.2
  - @better-auth/kysely-adapter@1.7.0-beta.2
  - @better-auth/core@1.7.0-beta.2
  - @better-auth/memory-adapter@1.7.0-beta.2
  - @better-auth/mongo-adapter@1.7.0-beta.2
  - @better-auth/prisma-adapter@1.7.0-beta.2
  - @better-auth/telemetry@1.7.0-beta.2

## 1.7.0-beta.1

### Minor Changes

- [#9069](https://github.com/better-auth/better-auth/pull/9069) [`c7d2253`](https://github.com/better-auth/better-auth/commit/c7d22539ec4f7322d9625ae2953d397c3863d097) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Rewrite the generic OAuth plugin as a first-class social provider with OAuth 2.1 security defaults. Providers now use `signIn.social` + `callback/:id` instead of dedicated plugin endpoints, with PKCE required by default (OAuth 2.1), RFC 9207 issuer validation, OIDC auto-discovery with `openid` scope injection, and typed provider IDs.

  **Breaking changes:**
  - `signIn.oauth2({ providerId })` replaced by `signIn.social({ provider })`
  - `oauth2.link()` replaced by `linkSocial()`
  - Callback URL changed from `/api/auth/oauth2/callback/:id` to `/api/auth/callback/:id`
  - `genericOAuthClient()` removed; generic OAuth providers now use the standard social client APIs
  - `pkce` defaults to `true` (was `false`); set `pkce: false` for providers that reject PKCE
  - `authorizationUrlParams` and `tokenUrlParams` only accept `Record<string, string>`
  - `issuer` and `requireIssuerValidation` config fields removed; issuer validation is automatic via OIDC discovery
  - `mapProfileToUser` profile typed as `OAuth2UserInfo & Record<string, unknown>`

- [#9079](https://github.com/better-auth/better-auth/pull/9079) [`6f2948e`](https://github.com/better-auth/better-auth/commit/6f2948e87bb5fa14bd2174a91f7143e1eced1b87) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - feat(oauth-provider): compute `at_hash` in ID tokens per OIDC Core §3.1.3.6

  ID tokens issued alongside an access token now include the `at_hash` claim, which cryptographically binds the two tokens to prevent token substitution attacks. The hash algorithm is selected based on the actual signing key's algorithm (EdDSA/Ed25519 uses SHA-512, RS/ES/PS384 uses SHA-384, RS/ES/PS512 uses SHA-512, all others use SHA-256).

  A new `resolveSigningKey()` export is available from `better-auth/plugins` to resolve the current JWKS signing key (including its algorithm). When using a custom `jwt.sign` callback, the signed ID token's header is validated against the declared algorithm to prevent `at_hash` mismatches.

### Patch Changes

- [#9131](https://github.com/better-auth/better-auth/pull/9131) [`5142e9c`](https://github.com/better-auth/better-auth/commit/5142e9cec55825eb14da0f14022ae02d3c9dfd45) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - harden dynamic `baseURL` handling for direct `auth.api.*` calls and plugin metadata helpers

  **Direct `auth.api.*` calls**
  - Throw `APIError` with a clear message when the baseURL can't be resolved (no source and no `fallback`), instead of leaving `ctx.context.baseURL = ""` for downstream plugins to crash on.
  - Convert `allowedHosts` mismatches on the direct-API path to `APIError`.
  - Honor `advanced.trustedProxyHeaders` on the dynamic path (default `true`, unchanged). Previously `x-forwarded-host` / `-proto` were unconditionally trusted with `allowedHosts`; they now go through the same gate as the static path. The default flip to `false` ships in a follow-up PR.
  - `resolveRequestContext` rehydrates `trustedProviders` and cookies per call (in addition to `trustedOrigins`). User-defined `trustedOrigins(req)` / `trustedProviders(req)` callbacks receive a `Request` synthesized from forwarded headers when no full `Request` is available.
  - Infer `http` for loopback hosts (`localhost`, `127.0.0.1`, `[::1]`, `0.0.0.0`) on the headers-only protocol fallback, so local-dev calls don't silently resolve to `https://localhost:3000`.
  - `hasRequest` uses `isRequestLike`, which now rejects objects that spoof `Symbol.toStringTag` without a real `url` / `headers.get` shape.

  **Plugin metadata helpers**
  - `oauthProviderAuthServerMetadata`, `oauthProviderOpenIdConfigMetadata`, `oAuthDiscoveryMetadata`, and `oAuthProtectedResourceMetadata` forward the incoming request to their chained `auth.api` calls, so `issuer` and discovery URLs reflect the request host on dynamic configs.
  - `withMcpAuth` forwards the incoming request to `getMcpSession`, threads `trustedProxyHeaders`, and emits a bare `Bearer` challenge when `baseURL` can't be resolved (instead of `Bearer resource_metadata="undefined/..."`).
  - `metadataResponse` in `@better-auth/oauth-provider` normalizes headers via `new Headers()` so callers can pass `Headers`, tuple arrays, or records without silently dropping entries.

- [#9122](https://github.com/better-auth/better-auth/pull/9122) [`484ce6a`](https://github.com/better-auth/better-auth/commit/484ce6a262c39b9c1be91d37774a2a13de3a5a1f) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - fix(two-factor): enforce 2FA on all sign-in paths

  The 2FA after-hook now triggers on any endpoint that creates a new session, covering magic-link, OAuth, passkey, email-OTP, SIWE, and all future sign-in methods. Authenticated requests (session refreshes, profile updates) are excluded.

- [#7231](https://github.com/better-auth/better-auth/pull/7231) [`f875897`](https://github.com/better-auth/better-auth/commit/f8758975ae475429d56b34aa6067e304ee973c8f) Thanks [@Byte-Biscuit](https://github.com/Byte-Biscuit)! - fix(two-factor): preserve backup codes storage format after verification

  After using a backup code, remaining codes are now re-saved using the same `storeBackupCodes` strategy (plain, encrypted, or custom) configured by the user. Previously, codes were always re-encrypted with the built-in symmetric encryption, breaking subsequent verifications for plain or custom storage modes.

- [#9078](https://github.com/better-auth/better-auth/pull/9078) [`9a6d475`](https://github.com/better-auth/better-auth/commit/9a6d4759cd4451f0535d53f171bcfc8891c41db7) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - fix(client): prevent isMounted race condition causing many rps

- [#9113](https://github.com/better-auth/better-auth/pull/9113) [`513dabb`](https://github.com/better-auth/better-auth/commit/513dabb132e2c08a5b6d3b7e88dd397fcd66c1af) Thanks [@bytaesu](https://github.com/bytaesu)! - resolve dynamic `baseURL` from request headers on direct `auth.api` calls

- Updated dependencies []:
  - @better-auth/core@1.7.0-beta.1
  - @better-auth/drizzle-adapter@1.7.0-beta.1
  - @better-auth/kysely-adapter@1.7.0-beta.1
  - @better-auth/memory-adapter@1.7.0-beta.1
  - @better-auth/mongo-adapter@1.7.0-beta.1
  - @better-auth/prisma-adapter@1.7.0-beta.1
  - @better-auth/telemetry@1.7.0-beta.1

## 1.7.0-beta.0

### Minor Changes

- [#8836](https://github.com/better-auth/better-auth/pull/8836) [`93d3871`](https://github.com/better-auth/better-auth/commit/93d3871bd2f7c2fdd423c4c88a22a50b6333e656) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Add `private_key_jwt` (RFC 7523) client authentication across the stack. Servers verify JWT client assertions signed with asymmetric keys; clients sign them for authorization code, refresh, and client credentials flows.

- [#9057](https://github.com/better-auth/better-auth/pull/9057) [`544f1c6`](https://github.com/better-auth/better-auth/commit/544f1c63c9826831d96a126fbe568d8a8a8fde68) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - feat(two-factor)!: add OTP-only enablement and remove `skipVerificationOnEnable`

  `enableTwoFactor` now accepts a `method` parameter (`"otp" | "totp"`, default `"totp"`) and returns a discriminated response with a `method` field.

  ### `method: "otp"`
  - Sets `twoFactorEnabled: true` immediately.
  - Returns `{ method: "otp" }`.
  - Requires `otpOptions.sendOTP` to be configured on the server; rejects with `OTP_NOT_CONFIGURED` otherwise.

  ### `method: "totp"` (default)
  - Returns `{ method: "totp", totpURI, backupCodes }`.
  - Rejects with `TOTP_NOT_CONFIGURED` if `totpOptions.disable` is set.

  ### Breaking changes
  - **Removed `skipVerificationOnEnable`**: use `method: "otp"` for immediate activation, or the standard TOTP verification flow.
  - **Response shape changed**: `enableTwoFactor` includes a `method` field in the response (`"otp"` or `"totp"`).

### Patch Changes

## 1.6.10

### Patch Changes

- [#8339](https://github.com/better-auth/better-auth/pull/8339) [`1e0f26d`](https://github.com/better-auth/better-auth/commit/1e0f26d4c83608d14a533f33458ade0f8504fd16) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - fix(captcha): breaks email-otp flow

- [#9484](https://github.com/better-auth/better-auth/pull/9484) [`8c1e917`](https://github.com/better-auth/better-auth/commit/8c1e91757d91d103c332e90201c39ce5892c37e8) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - fix: warn for cookie-plugin being last in array

- [#9437](https://github.com/better-auth/better-auth/pull/9437) [`b2d655c`](https://github.com/better-auth/better-auth/commit/b2d655c77c7c627ada17456d1de106fdce6fa18e) Thanks [@cyphercodes](https://github.com/cyphercodes)! - Allow organization invitation role input types to accept dynamic access control roles.

- [#9497](https://github.com/better-auth/better-auth/pull/9497) [`09f1327`](https://github.com/better-auth/better-auth/commit/09f1327acb9c6bbfeb272dc62c7013172cf33153) Thanks [@bytaesu](https://github.com/bytaesu)! - Endpoints that set cookies before redirecting (such as social sign-in
  callbacks and magic-link verification) no longer emit each `Set-Cookie`
  entry twice on the response.

- [#9387](https://github.com/better-auth/better-auth/pull/9387) [`906b7b3`](https://github.com/better-auth/better-auth/commit/906b7b34a710d49798e166395da2bcd2be13ef46) Thanks [@bytaesu](https://github.com/bytaesu)! - The bearer plugin now produces a single entry per cookie name when merging
  its session token into the request `Cookie` header. Previously the merged
  header could carry two entries for the same name if the request already
  had a stale session cookie, which would surface to downstream code that
  picks the first occurrence.

- [#9475](https://github.com/better-auth/better-auth/pull/9475) [`e9c978e`](https://github.com/better-auth/better-auth/commit/e9c978e2af9e61d35f50fd040305cbb8fdda32ba) Thanks [@jaydeep-pipaliya](https://github.com/jaydeep-pipaliya)! - fix(username): respect callbackURL on `/sign-in/username`

  The endpoint accepted a `callbackURL` body field but ignored it, so
  `authClient.signIn.username({ ..., callbackURL })` silently did nothing
  while `authClient.signIn.email` redirected as expected. The handler now
  sets a `Location` header when `callbackURL` is provided and returns
  `{ redirect, url }` alongside `token`/`user`, matching the email flow.

- [#9440](https://github.com/better-auth/better-auth/pull/9440) [`e71aad3`](https://github.com/better-auth/better-auth/commit/e71aad3b6d67502cfb770fa8890f3ab58c537114) Thanks [@cyphercodes](https://github.com/cyphercodes)! - Clear organization active hook state after sign-out so `useActiveMemberRole` does not retain a previous user's role in SPA sign-out/sign-in flows.

- [#9402](https://github.com/better-auth/better-auth/pull/9402) [`80a655d`](https://github.com/better-auth/better-auth/commit/80a655d271dcae5f785a70f13be60f80fb828cf1) Thanks [@onmax](https://github.com/onmax)! - Revalidate the client session after admin impersonation starts or stops.

- [#9503](https://github.com/better-auth/better-auth/pull/9503) [`15ff28a`](https://github.com/better-auth/better-auth/commit/15ff28a957a18df8ecd2aa08d66b94c91ae9a6a4) Thanks [@bytaesu](https://github.com/bytaesu)! - `internalAdapter.deleteAccount` parameter renamed from `accountId` to `id` to reflect that it queries by primary key, not the `accountId` column. No runtime behavior change.

- [#9268](https://github.com/better-auth/better-auth/pull/9268) [`88a7c67`](https://github.com/better-auth/better-auth/commit/88a7c678f4db3f7da580d53071b2595b92354a45) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - fix: openAPI schema for POST /sign-in/social mis-declares required fields

- [#8839](https://github.com/better-auth/better-auth/pull/8839) [`9a7b51d`](https://github.com/better-auth/better-auth/commit/9a7b51d0d3dfbc6b2697fe5f9edd0bb480bdf89b) Thanks [@dipan-ck](https://github.com/dipan-ck)! - Apply email enumeration protection when `emailAndPassword.autoSignIn` is false. Duplicate sign-ups now return a synthetic user (`token: null`) and trigger `onExistingUserSignUp`, and new sign-ups skip auto sign-in (`token: null`)—even without `requireEmailVerification`, aligning with the docs.

- [#9065](https://github.com/better-auth/better-auth/pull/9065) [`1b25902`](https://github.com/better-auth/better-auth/commit/1b259024dcd1bbbc08559ee057f22c01929a72a7) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - non-ASCII error_description in generic-oauth callback routes causes TypeError on redirect

- [#9349](https://github.com/better-auth/better-auth/pull/9349) [`cf59136`](https://github.com/better-auth/better-auth/commit/cf591360e72a8d01741618cd61cdeea84cf8398a) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - fix(organization): re-export field types to prevent TS2742 with additionalFields

- [#9453](https://github.com/better-auth/better-auth/pull/9453) [`a597ee0`](https://github.com/better-auth/better-auth/commit/a597ee01ed4e6d85aba5ee9f15100acc578390d9) Thanks [@mausic](https://github.com/mausic)! - The organization plugin's `cancelPendingInvitationsOnReInvite` option now actually cancels the prior pending invitation when re-inviting the same email. Previously the option had no effect — re-inviting always failed with `USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION`

- [#9456](https://github.com/better-auth/better-auth/pull/9456) [`fc02ced`](https://github.com/better-auth/better-auth/commit/fc02cedb708e2b5987a177539a903cc35155a426) Thanks [@cyphercodes](https://github.com/cyphercodes)! - Reject OAuth callbacks when provider user info omits the account id to avoid linking accounts under the literal `undefined` id.

- [#9461](https://github.com/better-auth/better-auth/pull/9461) [`9f1ef1f`](https://github.com/better-auth/better-auth/commit/9f1ef1f7e5500e0b3dbe2a18e25e3519847cd7a9) Thanks [@cyphercodes](https://github.com/cyphercodes)! - Expose `authClient.siwe.getNonce()` as a compatibility alias for the SIWE nonce endpoint.

- [#9369](https://github.com/better-auth/better-auth/pull/9369) [`36ef808`](https://github.com/better-auth/better-auth/commit/36ef808c6cedec6eeb9a3a4e6790e0ab46d96ff3) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - fix: incorrect email casing across one-tap, email-otp & email-verification

- [#9239](https://github.com/better-auth/better-auth/pull/9239) [`c1336c5`](https://github.com/better-auth/better-auth/commit/c1336c563d45f93ca3fd4da4e6c767fc267d86d0) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Fix `organization.setActiveTeam` so it only accepts teams from the current active organization.

- [#7764](https://github.com/better-auth/better-auth/pull/7764) [`3a9a2c3`](https://github.com/better-auth/better-auth/commit/3a9a2c37eeab1d0c98845a47642d4dc27fe54ceb) Thanks [@programming-with-ia](https://github.com/programming-with-ia)! - chore: expose refreshUserSessions on internal adapter

- [#9521](https://github.com/better-auth/better-auth/pull/9521) [`fde0432`](https://github.com/better-auth/better-auth/commit/fde043207ef3d5a5e1f74aa5ddabf77d523d52d4) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - fix: improve link accessibility issues

- Updated dependencies [[`2220a6d`](https://github.com/better-auth/better-auth/commit/2220a6d6c25ebd24c8568131636389dc0c12f82b)]:
  - @better-auth/core@1.6.10
  - @better-auth/drizzle-adapter@1.6.10
  - @better-auth/kysely-adapter@1.6.10
  - @better-auth/memory-adapter@1.6.10
  - @better-auth/mongo-adapter@1.6.10
  - @better-auth/prisma-adapter@1.6.10
  - @better-auth/telemetry@1.6.10

## 1.6.9

### Patch Changes

- Updated dependencies [[`815ecf6`](https://github.com/better-auth/better-auth/commit/815ecf62b6f6c5bf656ab55da393ce63d7eed0a6)]:
  - @better-auth/core@1.6.9
  - @better-auth/drizzle-adapter@1.6.9
  - @better-auth/kysely-adapter@1.6.9
  - @better-auth/memory-adapter@1.6.9
  - @better-auth/mongo-adapter@1.6.9
  - @better-auth/prisma-adapter@1.6.9
  - @better-auth/telemetry@1.6.9

## 1.6.8

### Patch Changes

- [#9253](https://github.com/better-auth/better-auth/pull/9253) [`856ab24`](https://github.com/better-auth/better-auth/commit/856ab2426c0dce7377ee1ca26dbb7d9e52fb6429) Thanks [@baptisteArno](https://github.com/baptisteArno)! - fix(organization): allow passing id through `beforeCreateTeam` and `beforeCreateInvitation`

  Mirrors [#4765](https://github.com/better-auth/better-auth/issues/4765) for teams and invitations: `adapter.createTeam` and `adapter.createInvitation` now pass `forceAllowId: true`, so ids returned from the respective hooks survive the DB insert.

- [#9331](https://github.com/better-auth/better-auth/pull/9331) [`9aa8e63`](https://github.com/better-auth/better-auth/commit/9aa8e63de84549634216e13e407cf6d8aa61acc3) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - fix(oauth): support `mapProfileToUser` fallback for providers that may omit email

  Social sign-in with OAuth providers that may return no email address (Discord phone-only accounts, Apple subsequent sign-ins, GitHub private emails, Facebook, LinkedIn, and Microsoft Entra ID managed users) can now be unblocked by synthesizing an email inside `mapProfileToUser`. Rejection logger messages now point at this workaround and at the new ["Handling Providers Without Email"](https://www.better-auth.com/docs/concepts/oauth#handling-providers-without-email) docs section.

  Provider profile types now reflect where `email` can be `null` or absent:
  - `DiscordProfile.email` is `string | null` and optional (absent when the `email` scope is not granted)
  - `AppleProfile.email` is optional
  - `GithubProfile.email` is `string | null`
  - `FacebookProfile.email` is optional
  - `FacebookProfile.email_verified` is optional (Meta's Graph API does not include this field)
  - `LinkedInProfile.email` is optional
  - `LinkedInProfile.email_verified` is optional
  - `MicrosoftEntraIDProfile.email` is optional

  TypeScript consumers who previously dereferenced `profile.email` directly inside `mapProfileToUser` will see a compile error that matches the runtime reality; use a nullish-coalescing fallback (`profile.email ?? ...`) or null-check the field.

  Sign-in still rejects with `error=email_not_found` (social callback) or `error=email_is_missing` (Generic OAuth plugin) when neither the provider nor `mapProfileToUser` produces an email. First-class support for users without an email, keyed on `(providerId, accountId)` per OpenID Connect Core §5.7, is tracked in [#9124](https://github.com/better-auth/better-auth/issues/9124).

- Updated dependencies [[`9aa8e63`](https://github.com/better-auth/better-auth/commit/9aa8e63de84549634216e13e407cf6d8aa61acc3)]:
  - @better-auth/core@1.6.8
  - @better-auth/drizzle-adapter@1.6.8
  - @better-auth/kysely-adapter@1.6.8
  - @better-auth/memory-adapter@1.6.8
  - @better-auth/mongo-adapter@1.6.8
  - @better-auth/prisma-adapter@1.6.8
  - @better-auth/telemetry@1.6.8

## 1.6.7

### Patch Changes

- [#9211](https://github.com/better-auth/better-auth/pull/9211) [`307196a`](https://github.com/better-auth/better-auth/commit/307196a405e067f4a863de2ed68528e8d4bdc162) Thanks [@stewartjarod](https://github.com/stewartjarod)! - Preserve `Set-Cookie` headers accumulated on `ctx.responseHeaders` when an endpoint throws `APIError`. Cookie side-effects from `deleteSessionCookie` (and any `ctx.setCookie` / `ctx.setHeader` calls before the throw) are no longer silently discarded on the error path.

- [#9292](https://github.com/better-auth/better-auth/pull/9292) [`4f373ee`](https://github.com/better-auth/better-auth/commit/4f373eed8a42e02460dbd2ee9973b9493cea04eb) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Accept an array of Client IDs on providers that verify ID tokens by audience (Google, Apple, Microsoft Entra, Facebook, Cognito). The first entry is used for the authorization code flow; all entries are accepted when verifying an ID token's `aud` claim, so a single backend can serve Web, iOS, and Android clients with their platform-specific Client IDs.

  ```ts
  socialProviders: {
    google: {
      clientId: [
        process.env.GOOGLE_WEB_CLIENT_ID!,
        process.env.GOOGLE_IOS_CLIENT_ID!,
        process.env.GOOGLE_ANDROID_CLIENT_ID!,
      ],
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    },
  }
  ```

  Passing a single string keeps working; no migration needed.

  Also exports `getPrimaryClientId` from `@better-auth/core/oauth2` for provider authors: it returns the primary Client ID (the raw string, or the entry at array index 0), paired with `clientSecret` for the authorization code flow. Providers now reject empty arrays, empty strings, and missing config at sign-in time instead of silently producing a malformed authorization URL. Google, Apple, and Facebook require both `clientId` and `clientSecret` because each of those providers mandates a client secret for their server-side code exchange. Microsoft Entra and Cognito only require `clientId`, since both support public-client flows with PKCE alone (no secret).

- [#9293](https://github.com/better-auth/better-auth/pull/9293) [`e1b1cfc`](https://github.com/better-auth/better-auth/commit/e1b1cfc7a262c8bf0c383a7b2b1d140472d33e56) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Guard against `c.body` being undefined in `parseState`. Callback requests that arrive as GET leave `c.body` unset in some runtimes, which caused `c.body.state` to throw a `TypeError` before the existing error redirect could run. The state lookup now short-circuits on the query parameter and falls back to `c.body?.state` safely, so a callback without a state parameter redirects to the error page instead of crashing.

- [#4894](https://github.com/better-auth/better-auth/pull/4894) [`d053a45`](https://github.com/better-auth/better-auth/commit/d053a4583e0db9132e52a100ae33e13d040a6bae) Thanks [@Kinfe123](https://github.com/Kinfe123)! - Fire `callbackOnVerification` when a phone number is verified with `updatePhoneNumber: true`. The callback previously only ran on initial verification, so consumers relying on it (e.g. to sync verified numbers to an external system) would miss the event when an authenticated user changed their number.

- Updated dependencies [[`307196a`](https://github.com/better-auth/better-auth/commit/307196a405e067f4a863de2ed68528e8d4bdc162), [`4a180f0`](https://github.com/better-auth/better-auth/commit/4a180f0b0c084c59e7b006058d3fdbd8542face5), [`4f373ee`](https://github.com/better-auth/better-auth/commit/4f373eed8a42e02460dbd2ee9973b9493cea04eb)]:
  - @better-auth/core@1.6.7
  - @better-auth/drizzle-adapter@1.6.7
  - @better-auth/kysely-adapter@1.6.7
  - @better-auth/memory-adapter@1.6.7
  - @better-auth/mongo-adapter@1.6.7
  - @better-auth/prisma-adapter@1.6.7
  - @better-auth/telemetry@1.6.7

## 1.6.6

### Patch Changes

- [#9214](https://github.com/better-auth/better-auth/pull/9214) [`4debfb6`](https://github.com/better-auth/better-auth/commit/4debfb600ff448f3e63ed242a2fb5a2c41654be1) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - fix(custom-session): use coerced boolean for disableRefresh query param validation

- [#9235](https://github.com/better-auth/better-auth/pull/9235) [`9ea7eb1`](https://github.com/better-auth/better-auth/commit/9ea7eb1eab28d50d40836ab4e2cbe5a81c4da1aa) Thanks [@bytaesu](https://github.com/bytaesu)! - Preserve the `Partitioned` attribute when the `customSession` plugin and framework integrations forward `Set-Cookie` headers.

- [#9266](https://github.com/better-auth/better-auth/pull/9266) [`ab4c10f`](https://github.com/better-auth/better-auth/commit/ab4c10fbc09defcd851d614acecc111cc114b543) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - fix(organization): infer team additional fields correctly

- [#9219](https://github.com/better-auth/better-auth/pull/9219) [`a61083e`](https://github.com/better-auth/better-auth/commit/a61083e023163d0a14d9e886ce556ba459677428) Thanks [@bytaesu](https://github.com/bytaesu)! - Allow removing a phone number with `updateUser({ phoneNumber: null })`. The verified flag is reset atomically. Changing to a different number still requires OTP verification through `verify({ updatePhoneNumber: true })`.

- [#9226](https://github.com/better-auth/better-auth/pull/9226) [`e64ff72`](https://github.com/better-auth/better-auth/commit/e64ff720fb8514cb78aedd1660223d8b948284da) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Consolidate host/IP classification behind `@better-auth/core/utils/host` and close several loopback/SSRF bypasses that the previous per-package regex checks missed.

  **Electron user-image proxy: SSRF bypasses closed (`@better-auth/electron`).** `fetchUserImage` previously gated outbound requests with a bespoke IPv4/IPv6 regex that missed multiple vectors. All of the following were reachable in production and are now blocked:
  - `http://tenant.localhost/` and other `*.localhost` names (RFC 6761 reserves the entire TLD for loopback).
  - `http://[::ffff:169.254.169.254]/` (IPv4-mapped IPv6 to AWS IMDS, the classic SSRF bypass).
  - `http://metadata.google.internal/`, `http://metadata.goog/` (GCP instance metadata).
  - `http://instance-data/`, `http://instance-data.ec2.internal/` (AWS IMDS alternate FQDNs).
  - `http://100.100.100.200/` (Alibaba Cloud IMDS; lives in RFC 6598 shared address space `100.64/10`, which the old regex did not cover).
  - `http://0.0.0.0:PORT/` (the Linux/macOS kernel routes the unspecified address to loopback: Oligo's "0.0.0.0 Day").
  - `http://[fc00::...]/`, `http://[fd00::...]/` (IPv6 ULA per RFC 4193) and IPv6 link-local `fe80::/10`, neither of which the regex recognized.

  Documentation ranges (RFC 5737 / RFC 3849), benchmarking (`198.18/15`), multicast, and broadcast are also now rejected.

  **`better-auth`: `0.0.0.0` is no longer treated as loopback.** The previous `isLoopbackHost` implementation in `packages/better-auth/src/utils/url.ts` classified `0.0.0.0` alongside `127.0.0.1` / `::1` / `localhost`. `0.0.0.0` is the unspecified address, not loopback; treating it as such lets browser-origin requests reach localhost-bound dev services (Oligo's "0.0.0.0 Day"). The helper now accepts the full `127.0.0.0/8` range and any `*.localhost` name, and rejects `0.0.0.0`.

  **`better-auth`: trusted-origin substring hardening.** `getTrustedOrigins` previously used `host.includes("localhost") || host.includes("127.0.0.1")` when deciding whether to add an `http://` variant for a dynamic `baseURL.allowedHosts` entry. Misconfigurations like `evil-localhost.com` or `127.0.0.1.nip.io` would incorrectly gain an HTTP origin in the trust list. The check now uses the shared classifier, so only real loopback hosts get the HTTP variant.

  **`@better-auth/oauth-provider`: RFC 8252 compliance.**
  - §7.3 redirect URI matching now accepts the full `127.0.0.0/8` range (not just `127.0.0.1`) plus `[::1]`, with port-flexible comparison. Port-flexible matching is limited to IP literals; DNS names such as `localhost` continue to use exact-string matching per §8.3 ("NOT RECOMMENDED" for loopback).
  - `validateIssuerUrl` uses the shared loopback check rather than a two-hostname literal comparison.

  **New module: `@better-auth/core/utils/host`.** Exposes `classifyHost`, `isLoopbackIP`, `isLoopbackHost`, and `isPublicRoutableHost`. One RFC 6890 / RFC 6761 / RFC 8252 implementation that handles IPv4, IPv6 (including bracketed literals, zone IDs, IPv4-mapped addresses, and 6to4 / NAT64 / Teredo tunnel forms with embedded-IPv4 recursion), and FQDNs, with a curated cloud-metadata FQDN set. All bespoke loopback/private/link-local checks across the monorepo now route through it.

- Updated dependencies [[`b5742f9`](https://github.com/better-auth/better-auth/commit/b5742f9d08d7c6ae0848279b79c8bcc0a09082d7), [`a844c7d`](https://github.com/better-auth/better-auth/commit/a844c7dd087715678787cb10bf9670fad46e535b), [`e64ff72`](https://github.com/better-auth/better-auth/commit/e64ff720fb8514cb78aedd1660223d8b948284da)]:
  - @better-auth/core@1.6.6
  - @better-auth/drizzle-adapter@1.6.6
  - @better-auth/kysely-adapter@1.6.6
  - @better-auth/memory-adapter@1.6.6
  - @better-auth/mongo-adapter@1.6.6
  - @better-auth/prisma-adapter@1.6.6
  - @better-auth/telemetry@1.6.6

## 1.6.5

### Patch Changes

- [#9119](https://github.com/better-auth/better-auth/pull/9119) [`938dd80`](https://github.com/better-auth/better-auth/commit/938dd80e2debfab7f7ef480792a5e63876e779d9) Thanks [@GautamBytes](https://github.com/GautamBytes)! - clarify recommended production usage for the test utils plugin

- [#9087](https://github.com/better-auth/better-auth/pull/9087) [`0538627`](https://github.com/better-auth/better-auth/commit/05386271ca143d07416297611d3b31e6c20e2f2a) Thanks [@ramonclaudio](https://github.com/ramonclaudio)! - fix(client): refetch session after `/change-password` and `/revoke-other-sessions`

- Updated dependencies []:
  - @better-auth/core@1.6.5
  - @better-auth/drizzle-adapter@1.6.5
  - @better-auth/kysely-adapter@1.6.5
  - @better-auth/memory-adapter@1.6.5
  - @better-auth/mongo-adapter@1.6.5
  - @better-auth/prisma-adapter@1.6.5
  - @better-auth/telemetry@1.6.5

## 1.6.4

### Patch Changes

- [#9205](https://github.com/better-auth/better-auth/pull/9205) [`9aed910`](https://github.com/better-auth/better-auth/commit/9aed910499eb4cbc3dd0c395ff5534893daab7a4) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - fix(two-factor): revert enforcement broadening from [#9122](https://github.com/better-auth/better-auth/issues/9122)

  Restores the pre-[#9122](https://github.com/better-auth/better-auth/issues/9122) enforcement scope. 2FA is challenged only on `/sign-in/email`, `/sign-in/username`, and `/sign-in/phone-number`, matching the behavior that shipped through v1.6.2. Non-credential sign-in flows (magic link, email OTP, OAuth, SSO, passkey, SIWE, one-tap, phone-number OTP, device authorization, email-verification auto-sign-in) are no longer gated by a 2FA challenge by default.

  A broader enforcement scope with per-method opt-outs and alignment to NIST SP 800-63B-4 authenticator assurance levels is planned for a future minor release.

- [#9068](https://github.com/better-auth/better-auth/pull/9068) [`acbd6ef`](https://github.com/better-auth/better-auth/commit/acbd6ef69f88ea54174446ac0465a426bad7ca09) Thanks [@GautamBytes](https://github.com/GautamBytes)! - Fix forced UUID user IDs from create hooks being ignored on PostgreSQL adapters when `advanced.database.generateId` is set to `"uuid"`.

- [#9165](https://github.com/better-auth/better-auth/pull/9165) [`39d6af2`](https://github.com/better-auth/better-auth/commit/39d6af2a392dc41018a036d1d909dc48c09749c9) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - chore(adapters): require patched `drizzle-orm` and `kysely` peer versions

  Narrows the `drizzle-orm` peer to `^0.45.2` and the `kysely` peer to `^0.28.14`. Both new ranges track the minor line that carries the vulnerability fix and nothing newer, so the adapters only advertise support for versions that have actually been tested against. Consumers on older ORM releases see an install-time warning and can upgrade alongside the adapter; the peer is marked optional, so installs do not hard-fail.

- Updated dependencies [[`39d6af2`](https://github.com/better-auth/better-auth/commit/39d6af2a392dc41018a036d1d909dc48c09749c9)]:
  - @better-auth/drizzle-adapter@1.6.4
  - @better-auth/kysely-adapter@1.6.4
  - @better-auth/core@1.6.4
  - @better-auth/memory-adapter@1.6.4
  - @better-auth/mongo-adapter@1.6.4
  - @better-auth/prisma-adapter@1.6.4
  - @better-auth/telemetry@1.6.4

## 1.6.3

### Patch Changes

- [#9131](https://github.com/better-auth/better-auth/pull/9131) [`5142e9c`](https://github.com/better-auth/better-auth/commit/5142e9cec55825eb14da0f14022ae02d3c9dfd45) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - harden dynamic `baseURL` handling for direct `auth.api.*` calls and plugin metadata helpers

  **Direct `auth.api.*` calls**
  - Throw `APIError` with a clear message when the baseURL can't be resolved (no source and no `fallback`), instead of leaving `ctx.context.baseURL = ""` for downstream plugins to crash on.
  - Convert `allowedHosts` mismatches on the direct-API path to `APIError`.
  - Honor `advanced.trustedProxyHeaders` on the dynamic path (default `true`, unchanged). Previously `x-forwarded-host` / `-proto` were unconditionally trusted with `allowedHosts`; they now go through the same gate as the static path. The default flip to `false` ships in a follow-up PR.
  - `resolveRequestContext` rehydrates `trustedProviders` and cookies per call (in addition to `trustedOrigins`). User-defined `trustedOrigins(req)` / `trustedProviders(req)` callbacks receive a `Request` synthesized from forwarded headers when no full `Request` is available.
  - Infer `http` for loopback hosts (`localhost`, `127.0.0.1`, `[::1]`, `0.0.0.0`) on the headers-only protocol fallback, so local-dev calls don't silently resolve to `https://localhost:3000`.
  - `hasRequest` uses `isRequestLike`, which now rejects objects that spoof `Symbol.toStringTag` without a real `url` / `headers.get` shape.

  **Plugin metadata helpers**
  - `oauthProviderAuthServerMetadata`, `oauthProviderOpenIdConfigMetadata`, `oAuthDiscoveryMetadata`, and `oAuthProtectedResourceMetadata` forward the incoming request to their chained `auth.api` calls, so `issuer` and discovery URLs reflect the request host on dynamic configs.
  - `withMcpAuth` forwards the incoming request to `getMcpSession`, threads `trustedProxyHeaders`, and emits a bare `Bearer` challenge when `baseURL` can't be resolved (instead of `Bearer resource_metadata="undefined/..."`).
  - `metadataResponse` in `@better-auth/oauth-provider` normalizes headers via `new Headers()` so callers can pass `Headers`, tuple arrays, or records without silently dropping entries.

- [#9122](https://github.com/better-auth/better-auth/pull/9122) [`484ce6a`](https://github.com/better-auth/better-auth/commit/484ce6a262c39b9c1be91d37774a2a13de3a5a1f) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - fix(two-factor): enforce 2FA on all sign-in paths

  The 2FA after-hook now triggers on any endpoint that creates a new session, covering magic-link, OAuth, passkey, email-OTP, SIWE, and all future sign-in methods. Authenticated requests (session refreshes, profile updates) are excluded.

- [#7231](https://github.com/better-auth/better-auth/pull/7231) [`f875897`](https://github.com/better-auth/better-auth/commit/f8758975ae475429d56b34aa6067e304ee973c8f) Thanks [@Byte-Biscuit](https://github.com/Byte-Biscuit)! - fix(two-factor): preserve backup codes storage format after verification

  After using a backup code, remaining codes are now re-saved using the same `storeBackupCodes` strategy (plain, encrypted, or custom) configured by the user. Previously, codes were always re-encrypted with the built-in symmetric encryption, breaking subsequent verifications for plain or custom storage modes.

- [#9072](https://github.com/better-auth/better-auth/pull/9072) [`6ce30cf`](https://github.com/better-auth/better-auth/commit/6ce30cf13853619b9022e93bd6ecb956bc32482d) Thanks [@ramonclaudio](https://github.com/ramonclaudio)! - fix(api): align top-level `operationId` on `requestPasswordResetCallback` with the OpenAPI `resetPasswordCallback`

- [#8389](https://github.com/better-auth/better-auth/pull/8389) [`f6428d0`](https://github.com/better-auth/better-auth/commit/f6428d02fcabc2e628f39b0e402f1a6eb0602649) Thanks [@Oluwatobi-Mustapha](https://github.com/Oluwatobi-Mustapha)! - fix(open-api): correct get-session nullable schema for OAS 3.1

- [#9078](https://github.com/better-auth/better-auth/pull/9078) [`9a6d475`](https://github.com/better-auth/better-auth/commit/9a6d4759cd4451f0535d53f171bcfc8891c41db7) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - fix(client): prevent isMounted race condition causing many rps

- [#9113](https://github.com/better-auth/better-auth/pull/9113) [`513dabb`](https://github.com/better-auth/better-auth/commit/513dabb132e2c08a5b6d3b7e88dd397fcd66c1af) Thanks [@bytaesu](https://github.com/bytaesu)! - resolve dynamic `baseURL` from request headers on direct `auth.api` calls

- [#8926](https://github.com/better-auth/better-auth/pull/8926) [`c5066fe`](https://github.com/better-auth/better-auth/commit/c5066fe5d68babf2376cfc63d813de5542eca463) Thanks [@bytaesu](https://github.com/bytaesu)! - omit quantity for metered prices in checkout and upgrades

- [#9084](https://github.com/better-auth/better-auth/pull/9084) [`5f84335`](https://github.com/better-auth/better-auth/commit/5f84335815d75410320bdfa665a6712d3416b04f) Thanks [@bytaesu](https://github.com/bytaesu)! - support Stripe SDK v21 and v22

- Updated dependencies [[`93d3871`](https://github.com/better-auth/better-auth/commit/93d3871bd2f7c2fdd423c4c88a22a50b6333e656)]:
  - @better-auth/core@1.7.0-beta.0
  - @better-auth/drizzle-adapter@1.7.0-beta.0
  - @better-auth/kysely-adapter@1.7.0-beta.0
  - @better-auth/memory-adapter@1.7.0-beta.0
  - @better-auth/mongo-adapter@1.7.0-beta.0
  - @better-auth/prisma-adapter@1.7.0-beta.0
  - @better-auth/telemetry@1.7.0-beta.0
- Updated dependencies []:
  - @better-auth/core@1.6.3
  - @better-auth/drizzle-adapter@1.6.3
  - @better-auth/kysely-adapter@1.6.3
  - @better-auth/memory-adapter@1.6.3
  - @better-auth/mongo-adapter@1.6.3
  - @better-auth/prisma-adapter@1.6.3
  - @better-auth/telemetry@1.6.3

## 1.6.2

### Patch Changes

- [#8949](https://github.com/better-auth/better-auth/pull/8949) [`9deb793`](https://github.com/better-auth/better-auth/commit/9deb7936aba7931f2db4b460141f476508f11bfd) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - security: verify OAuth state parameter against cookie-stored nonce to prevent CSRF on cookie-backed flows

- [#8983](https://github.com/better-auth/better-auth/pull/8983) [`2cbcb9b`](https://github.com/better-auth/better-auth/commit/2cbcb9baacdd8e6fa1ed605e9b788f8922f0a8c2) Thanks [@jaydeep-pipaliya](https://github.com/jaydeep-pipaliya)! - fix(oauth2): prevent cross-provider account collision in link-social callback

  The link-social callback used `findAccount(accountId)` which matched by account ID across all providers. When two providers return the same numeric ID (e.g. both Google and GitHub assign `99999`), the lookup could match the wrong provider's account, causing a spurious `account_already_linked_to_different_user` error or silently updating the wrong account's tokens.

  Replaced with `findAccountByProviderId(accountId, providerId)` to scope the lookup to the correct provider, matching the pattern already used in the generic OAuth plugin.

- [#9059](https://github.com/better-auth/better-auth/pull/9059) [`b20fa42`](https://github.com/better-auth/better-auth/commit/b20fa424c379396f0b86f94fbac1604e4a17fe19) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - fix(next-js): replace cookie probe with header-based RSC detection in `nextCookies()` to prevent infinite router refresh loops and eliminate leaked `__better-auth-cookie-store` cookie. Also fix two-factor enrollment flows to set the new session cookie before deleting the old session.

- [#9058](https://github.com/better-auth/better-auth/pull/9058) [`608d8c3`](https://github.com/better-auth/better-auth/commit/608d8c3082c2d6e52c6ca6a8f38348619869b1ae) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - fix(sso): include RelayState in signed SAML AuthnRequests per SAML 2.0 Bindings §3.4.4.1
  - RelayState is now passed to samlify's ServiceProvider constructor so it is included in the redirect binding signature. Previously it was appended after the signature, causing spec-compliant IdPs to reject signed AuthnRequests.
  - `authnRequestsSigned: true` without a private key now throws instead of silently sending unsigned requests.

- [#8772](https://github.com/better-auth/better-auth/pull/8772) [`8409843`](https://github.com/better-auth/better-auth/commit/84098432ad8432fe33b3134d933e574259f3430a) Thanks [@aarmful](https://github.com/aarmful)! - feat(two-factor): include enabled 2fa methods in sign-in redirect response

  The 2FA sign-in redirect now returns `twoFactorMethods` (e.g. `["totp", "otp"]`) so frontends can render the correct verification UI without guessing. The `onTwoFactorRedirect` client callback receives `twoFactorMethods` as a context parameter.
  - TOTP is included only when the user has a verified TOTP secret and TOTP is not disabled in config.
  - OTP is included when `otpOptions.sendOTP` is configured.
  - Unverified TOTP enrollments are excluded from the methods list.

- [#8711](https://github.com/better-auth/better-auth/pull/8711) [`e78a7b1`](https://github.com/better-auth/better-auth/commit/e78a7b120d56b7320cc8d818270e20057963a7b2) Thanks [@aarmful](https://github.com/aarmful)! - fix(two-factor): prevent unverified TOTP enrollment from gating sign-in

  Adds a `verified` boolean column to the `twoFactor` table that tracks whether a TOTP secret has been confirmed by the user.
  - **First-time enrollment:** `enableTwoFactor` creates the row with `verified: false`. The row is promoted to `verified: true` only after `verifyTOTP` succeeds with a valid code.
  - **Re-enrollment** (calling `enableTwoFactor` when TOTP is already verified): the new row preserves `verified: true`, so the user is never locked out of sign-in while rotating their TOTP secret.
  - **Sign-in:** `verifyTOTP` rejects rows where `verified === false`, preventing abandoned enrollments from blocking authentication. Backup codes and OTP are unaffected and work as fallbacks during unfinished enrollment.

  **Migration:** The new column defaults to `true`, so existing `twoFactor` rows are treated as verified. No data migration is required. `skipVerificationOnEnable: true` is also unaffected — the row is created as `verified: true` in that mode.

- Updated dependencies []:
  - @better-auth/core@1.6.2
  - @better-auth/drizzle-adapter@1.6.2
  - @better-auth/kysely-adapter@1.6.2
  - @better-auth/memory-adapter@1.6.2
  - @better-auth/mongo-adapter@1.6.2
  - @better-auth/prisma-adapter@1.6.2
  - @better-auth/telemetry@1.6.2

## 1.6.1

### Patch Changes

- [#9023](https://github.com/better-auth/better-auth/pull/9023) [`2e537df`](https://github.com/better-auth/better-auth/commit/2e537df5f7f2a4263f52cce74d7a64a0a947792b) Thanks [@jonathansamines](https://github.com/jonathansamines)! - Update endpoint instrumentation to always use endpoint routes

- [#8902](https://github.com/better-auth/better-auth/pull/8902) [`f61ad1c`](https://github.com/better-auth/better-auth/commit/f61ad1cab7360e4460e6450904e97498298a79d5) Thanks [@ping-maxwell](https://github.com/ping-maxwell)! - use `INVALID_PASSWORD` for all `checkPassword` failures

- [#9017](https://github.com/better-auth/better-auth/pull/9017) [`7495830`](https://github.com/better-auth/better-auth/commit/749583065958e8a310badaa5ea3acc8382dc0ca2) Thanks [@bytaesu](https://github.com/bytaesu)! - restore getSession accessibility in generic Auth<O> context

- Updated dependencies []:
  - @better-auth/core@1.6.1
  - @better-auth/drizzle-adapter@1.6.1
  - @better-auth/kysely-adapter@1.6.1
  - @better-auth/memory-adapter@1.6.1
  - @better-auth/mongo-adapter@1.6.1
  - @better-auth/prisma-adapter@1.6.1
  - @better-auth/telemetry@1.6.1

## 1.6.0

### Minor Changes

- [#8836](https://github.com/better-auth/better-auth/pull/8836) [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Add case-insensitive query support for database adapters

- [#8836](https://github.com/better-auth/better-auth/pull/8836) [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Add optional version field to the plugin interface and expose version from all built-in plugins

### Patch Changes

- [#8985](https://github.com/better-auth/better-auth/pull/8985) [`dd537cb`](https://github.com/better-auth/better-auth/commit/dd537cbdeb618abe9e274129f1670d0c03e89ae5) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - deprecate `oidc-provider` plugin in favor of `@better-auth/oauth-provider`

  The `oidc-provider` plugin now emits a one-time runtime deprecation warning when instantiated and is marked as `@deprecated` in TypeScript. It will be removed in the next major version. Migrate to `@better-auth/oauth-provider`.

- [#8843](https://github.com/better-auth/better-auth/pull/8843) [`bd9bd58`](https://github.com/better-auth/better-auth/commit/bd9bd58f8768b2512f211c98c227148769d533c5) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - enforce role-based authorization on SCIM management endpoints and normalize passkey ownership checks via shared authorization middleware

- [#8836](https://github.com/better-auth/better-auth/pull/8836) [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Return additional user fields and session data from the magic-link verify endpoint

- [#8836](https://github.com/better-auth/better-auth/pull/8836) [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Allow passwordless users to enable, disable, and manage two-factor authentication

- [#8836](https://github.com/better-auth/better-auth/pull/8836) [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Prevent updateUser from overwriting unrelated username or displayUsername fields

- [#8836](https://github.com/better-auth/better-auth/pull/8836) [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Use non-blocking scrypt for password hashing to avoid blocking the event loop

- [#8836](https://github.com/better-auth/better-auth/pull/8836) [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Enforce username uniqueness when updating a user profile

- [#8836](https://github.com/better-auth/better-auth/pull/8836) [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Align session fresh age calculation with creation time instead of update time

- [#8836](https://github.com/better-auth/better-auth/pull/8836) [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Compare account cookie by provider accountId instead of internal id

- [#8836](https://github.com/better-auth/better-auth/pull/8836) [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Trigger session signal after requesting email change in email-otp plugin

- [#8836](https://github.com/better-auth/better-auth/pull/8836) [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Rethrow sendOTP failures in phone-number plugin instead of silently swallowing them

- [#8836](https://github.com/better-auth/better-auth/pull/8836) [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Read OAuth proxy callback parameters from request body when using form_post response mode

- [#8980](https://github.com/better-auth/better-auth/pull/8980) [`469eee6`](https://github.com/better-auth/better-auth/commit/469eee6d846b32a43f36b418868e6a4c916382dc) Thanks [@bytaesu](https://github.com/bytaesu)! - fix oauth state double-hashing when verification storeIdentifier is set to hashed

- [#8981](https://github.com/better-auth/better-auth/pull/8981) [`560230f`](https://github.com/better-auth/better-auth/commit/560230f751dfc5d6efc8f7f3f12e5970c9ba09ea) Thanks [@bytaesu](https://github.com/bytaesu)! - Prevent `any` from collapsing `auth.$Infer` and `auth.$ERROR_CODES`. Preserve client query typing when body is `any`.

- Updated dependencies [[`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33), [`5dd9e44`](https://github.com/better-auth/better-auth/commit/5dd9e44c041839bf269056cb246fd617abe6cd33)]:
  - @better-auth/drizzle-adapter@1.6.0
  - @better-auth/kysely-adapter@1.6.0
  - @better-auth/memory-adapter@1.6.0
  - @better-auth/mongo-adapter@1.6.0
  - @better-auth/prisma-adapter@1.6.0
  - @better-auth/core@1.6.0
  - @better-auth/telemetry@1.6.0

## 1.6.0-beta.0

### Minor Changes

- [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Add case-insensitive query support for database adapters

- [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Add optional version field to the plugin interface and expose version from all built-in plugins

### Patch Changes

- [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Return additional user fields and session data from the magic-link verify endpoint

- [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Allow passwordless users to enable, disable, and manage two-factor authentication

- [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Prevent updateUser from overwriting unrelated username or displayUsername fields

- [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Use non-blocking scrypt for password hashing to avoid blocking the event loop

- [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Enforce username uniqueness when updating a user profile

- [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Align session fresh age calculation with creation time instead of update time

- [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Compare account cookie by provider accountId instead of internal id

- [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Trigger session signal after requesting email change in email-otp plugin

- [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Rethrow sendOTP failures in phone-number plugin instead of silently swallowing them

- [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b) Thanks [@gustavovalverde](https://github.com/gustavovalverde)! - Read OAuth proxy callback parameters from request body when using form_post response mode

- Updated dependencies [[`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b), [`28b1291`](https://github.com/better-auth/better-auth/commit/28b1291a86d726b8f2602bf1f4898451cf7c195b)]:
  - @better-auth/drizzle-adapter@1.6.0-beta.0
  - @better-auth/kysely-adapter@1.6.0-beta.0
  - @better-auth/memory-adapter@1.6.0-beta.0
  - @better-auth/mongo-adapter@1.6.0-beta.0
  - @better-auth/prisma-adapter@1.6.0-beta.0
  - @better-auth/core@1.6.0-beta.0
  - @better-auth/telemetry@1.6.0-beta.0

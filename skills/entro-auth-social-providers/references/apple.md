# Sign in with Apple: operator recipe

Library facts come from `docs/content/docs/authentication/apple.mdx` and `packages/core/src/social-providers/apple.ts`. Console and CLI facts come from a real setup on Entro Auth `1.8.0-rc.2`. Items that setup stated but never exercised are marked **asserted**; items it did not reach are marked **not tested**; everything else was observed.

Placeholders: `<TEAM_ID>`, `<KEY_ID>`, `com.example.app` (App ID), `com.example.web` (Services ID), `example.com`.

## What you need
| Input | Where it comes from | Becomes |
| --- | --- | --- |
| Team ID | Apple Developer account settings | `signingKey.teamId` |
| App ID (bundle ID) | Identifiers → App IDs, with Sign in with Apple on, as primary | the `aud` of ID tokens from the phone: `appBundleIdentifier` or an entry in a `clientId` array |
| Services ID | Identifiers → Services IDs | `clientId` for the web redirect flow |
| Key ID and `.p8` | Keys → a key with Sign in with Apple on | `signingKey.keyId` and `signingKey.privateKey` |

Before creating anything:
- **Which team.** The Services ID, the key and the App ID must all be on the team that owns the app's bundle ID. An account in several teams (or a Mac with signing identities for several teams) can show the wrong team first. Check before you create.
- **Which key.** A `.p8` file doesn't say what kind of key it is. An App Store Connect API key, an APNs key and a Sign in with Apple key look the same on disk. Only the portal's Keys page tells them apart. Don't reuse a `.p8` you found unless the Keys page shows it has Sign in with Apple.

## Portal steps (default)
In Certificates, Identifiers & Profiles, on the right team:
1. **App ID.** Identifiers → App IDs → your app → Capabilities → tick Sign In with Apple, as a primary App ID → Save. (New app: create the App ID with the capability ticked.)
2. **Services ID.** Identifiers → + → Services IDs → a description and an identifier such as `com.example.web` → Register. This is `clientId`.
3. **Turn on Sign in with Apple for the Services ID.** Open it → tick Sign In with Apple → Configure → Primary App ID: the App ID from step 1. Domains can't be saved until this is done, and `asc` can't do this step.
4. **Domains and return URLs**, in the same dialog: domain `example.com`, return URL `https://example.com/api/auth/callback/apple`. Add every host you will test on (staging, a tunnel domain). Apple refuses `localhost` and plain HTTP. Save.
5. **Key.** Keys → + → a name → tick Sign In with Apple → Configure → Primary App ID → Save → Register.
6. **Download the `.p8`** on the confirmation page. **It downloads only once.** Save it outside the repository and outside any git worktree, with mode 600 (`chmod 600 AuthKey_<KEY_ID>.p8`). Note the Key ID.

## Optional: the asc CLI
`asc` is a third-party App Store Connect CLI. It can do every step except step 3. Use it only if it is already installed and signed in; the portal steps above are enough. Flags below are from `asc <cmd> --help`; run that first, because the CLI changes.

- **Sign in.** `asc web auth status`, then `asc web auth login --apple-id <APPLE_ACCOUNT_EMAIL>` if needed. Login needs interactive two-factor (or `--two-factor-code-command`). If a login is refused, stop and ask the owner; don't retry it, or Apple may lock the account. The `asc web service-ids` and `asc web sign-in-keys` commands take `--developer-team <TEAM_ID>`, which is required when the account belongs to several teams.
- **Step 1, App ID capability.** `asc web bundle-ids capabilities enable` supports only Private Cloud Compute, so use the App Store Connect API command (not a `web` command, so it has no `--developer-team` flag):
  ```sh
  asc bundle-ids capabilities add --bundle "<BUNDLE_ID>" --capability APPLE_ID_AUTH --if-exists skip
  ```
  Whether `--bundle` takes the resource ID or the reverse-DNS identifier is **not verified**; the help says "Bundle ID". To make the App ID primary, a `--settings` JSON such as the one below may be needed. **Not verified**: check the result in the portal.
  ```sh
  --settings '[{"key":"APPLE_ID_AUTH_APP_CONSENT","options":[{"key":"PRIMARY_APP_CONSENT","enabled":true}]}]'
  ```
- **Step 2, Services ID.**
  ```sh
  asc web service-ids create --identifier "com.example.web" --name "Example Web" --developer-team "<TEAM_ID>" --confirm
  ```
- **Step 3**: `asc` can't do it; use the portal (see above).
- **Step 4, domains and return URLs.** `--service-id` is the Services ID's resource ID from `asc web service-ids list --developer-team "<TEAM_ID>" --output json`, not `com.example.web`. The command replaces both lists, so include every value you want to keep. It is refused until step 3 is done.
  ```sh
  asc web service-ids domains set --service-id "<SERVICE_RESOURCE_ID>" --domain "example.com" --return-url "https://example.com/api/auth/callback/apple" --developer-team "<TEAM_ID>" --confirm
  ```
- **Steps 5 and 6, key.** Run `asc web sign-in-keys list --developer-team "<TEAM_ID>"` first. Then create the key. `--bundle-id` is the App ID's resource ID, not `com.example.app` (how to look it up is not in the captured help: **not verified**). The command saves `AuthKey_<KEY_ID>.p8` with mode 600 into `--output-dir` and never prints the key. If the create is uncertain, it isn't retried: list the keys before trying again.
  ```sh
  asc web sign-in-keys create --name "Sign in with Apple" --bundle-id "<BUNDLE_RESOURCE_ID>" --output-dir "<DIR_OUTSIDE_REPO>" --developer-team "<TEAM_ID>" --confirm
  ```
- **Check.** `asc bundle-ids capabilities list --bundle "<BUNDLE_ID>"`, `asc web service-ids list --developer-team "<TEAM_ID>"`, and `asc web sign-in-keys list --developer-team "<TEAM_ID>"`.

## Configure Entro Auth
1. Set `APPLE_CLIENT_ID` (the Services ID), `APPLE_TEAM_ID` and `APPLE_KEY_ID` in the host env. Load `APPLE_PRIVATE_KEY` from the `.p8` file, never by pasting it (see "Secret handling" in SKILL.md). A key stored with `\n` for its line breaks is accepted.
2. Configure the provider with `signingKey: { teamId, keyId, privateKey }` as SKILL.md shows, and add `https://appleid.apple.com` to `trustedOrigins`. Don't set `APPLE_CLIENT_SECRET`: with `signingKey` the library signs a client secret that lasts a day and signs a new one before it ends.
3. Phone app with the native sheet: add the bundle ID as an accepted audience, with `clientId: [servicesId, bundleId]` or `audience`. `appBundleIdentifier` alone makes the bundle ID the **only** audience. Otherwise ID-token sign-in fails with `JWTClaimValidationFailed: unexpected "aud" claim value`.
4. If your UI decides at build time which provider buttons to show, redeploy after setting the env.

## Checks, in order
Each passing check proves only its own step.
1. `POST /api/auth/sign-in/social` with `{"provider":"apple","disableRedirect":true}` returns a `url`, not a 404. Proves the server loaded the provider.
2. That `url` is `https://appleid.apple.com/auth/authorize?...` with `client_id=com.example.web` and `redirect_uri=https://example.com/api/auth/callback/apple`. Proves what the server sends.
3. Opening it shows Apple's sign-in page, not `invalid_client`. Proves the Services ID and the return URL.
4. A real sign-in completes and lands with a session. This is the only check that proves the key, Team ID and Key ID, because the signed client secret is used only in the code exchange. It needs a deployed HTTPS domain, or a tunnel domain added in step 4. In the source setup the code exchange and a real sign-in were **not tested**.
5. Phone: the browser flow uses the same Services ID; the native sheet sends an ID token whose `aud` is the bundle ID.

## Native app notes
- Adding the capability to an App ID means provisioning profiles must be regenerated on the next signed build. **asserted**
- App Store guideline 4.8 (Sign in with Apple when another third-party sign-in such as Google is offered): whether the browser flow alone meets it was not confirmed. **asserted**
- Apple sends the user's name only on the first authorization. Email is in later ID tokens, but can be empty for Work & School accounts; see `docs/content/docs/concepts/oauth.mdx`.

## Linking and Hide My Email
- A user who picks "Hide My Email" gives a private-relay address, which won't match an account created under their real address. With `disableImplicitSignUp` that sign-in would be refused, and without it a new account would be made. **not tested**: check before promising that Apple sign-in reaches an existing account.
- Otherwise, linking follows the conditions in SKILL.md: a verified Apple email and a local user with `emailVerified: true`.

## Troubleshooting
| Symptom | Cause |
| --- | --- |
| Domains can't be saved (portal or `asc`) | Sign in with Apple isn't turned on for the Services ID with a primary App ID (step 3). |
| `invalid_client` on Apple's page | Wrong Services ID in `clientId`, or the return URL isn't registered for it. |
| `invalid_code` after Apple's page | Key, Team ID or Key ID wrong, a key from another team, or a key that isn't a Sign in with Apple key. Inferred from the code path, not tested. |
| `unexpected "aud" claim value` on ID-token sign-in | The bundle ID isn't an accepted audience. |
| Return URL refused | `localhost` or plain HTTP. Use an HTTPS domain or a tunnel domain. |
| Callback rejected by origin checks | `https://appleid.apple.com` missing from `trustedOrigins`. Inferred from the docs, not tested. |

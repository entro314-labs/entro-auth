# Sign in with Apple without asc: portal, with fastlane where it helps

Use this guide when `asc` isn't available. The Developer portal does every step. fastlane can do only step 2, because it has no support for Services IDs or Sign in with Apple keys (checked in fastlane's source on 2026-11-26, see the end of this file).

All steps are on the **team that owns the app's bundle ID**. If your Apple account belongs to several teams, switch to that team in the portal's team menu before creating anything.

## Steps
| # | Step | Portal (Certificates, Identifiers & Profiles) | fastlane |
| --- | --- | --- | --- |
| 1 | Find the Team ID | Membership details | — |
| 2 | Turn on Sign in with Apple for the App ID, as primary | Identifiers → App IDs → your app → Capabilities → Sign In with Apple → "Enable as a primary App ID" → Save | Existing app: `fastlane produce enable_services --sign-in-with-apple -a com.example.app`. New app: `produce(enable_services: { sign_in_with_apple: "on" })`. It always sets the App ID as primary |
| 3 | Create the Services ID | Identifiers → + → Services IDs → description and identifier (`com.example.web`) → Register | Not supported |
| 4 | Turn on Sign in with Apple for the Services ID | Open the Services ID → tick Sign In with Apple → Configure → Primary App ID: the App ID from step 2 | Not supported |
| 5 | Domains and return URLs | Same dialog: domain `example.com`, return URL `https://example.com/api/auth/callback/apple`. Add every host (staging, a tunnel domain) you will test on | Not supported |
| 6 | Create the key | Keys → + → name it → tick Sign In with Apple → Configure → Primary App ID → Save → Register | Not supported |
| 7 | Download the `.p8` | Download it on the confirmation page. **It downloads only once.** Write down the Key ID | — |

## After the steps
- Store the `.p8` outside the repository and outside git worktrees, with mode 600: `chmod 600 AuthKey_<KEY_ID>.p8`. Keep a copy in your secret manager.
- Load the key into the host's environment from the file, so it never passes through a terminal or chat. For example: `vercel env add APPLE_PRIVATE_KEY production < AuthKey_<KEY_ID>.p8`. **Not verified:** `vercel env add --help` does not document reading the value from stdin, so check that the stored value is the whole key. The library accepts a key whose line breaks are written as `\n`.
- Set `APPLE_CLIENT_ID` (the Services ID), `APPLE_TEAM_ID` and `APPLE_KEY_ID`, and configure `signingKey` as SKILL.md shows.
- Turning on the capability in step 2 means provisioning profiles must be regenerated on the next signed build. With fastlane: `match` or `sigh` with `force: true`. **asserted, not checked**
- Run the "Verify your setup" checks in SKILL.md. Apple refuses `localhost` and plain HTTP.

## What fastlane can't do (source, checked 2026-11-26)
- Services IDs: spaceship's `BundleIdPlatform` holds only IOS and MAC_OS (`spaceship/lib/spaceship/connect_api.rb`), and the legacy portal client has no Services ID endpoints.
- Keys: `Spaceship::Portal::Key.create` accepts only `apns`, `device_check` and `music_id` (`spaceship/lib/spaceship/portal/key.rb`).
- Step 2 uses `produce/lib/produce/service.rb`. It sends the APPLE_ID_AUTH capability with PRIMARY_APP_CONSENT, so it can't group an App ID under another primary App ID.

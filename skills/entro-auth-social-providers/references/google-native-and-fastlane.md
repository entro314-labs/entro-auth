# Google sign-in for native apps, with fastlane where it helps

The Web client in [google.md](google.md) covers web sign-in and the browser flow from a phone. Native Google sign-in, using the Android Credential Manager or Google Sign-In for iOS and handing an ID token to `signIn.social({ provider: "google", idToken })`, also needs platform clients in the **same Google Cloud project**.

**Limits:**
- fastlane has nothing for Google OAuth clients or the consent screen.
- `gcloud` can't create Android or iOS OAuth clients: `gcloud iam oauth-clients` makes only confidential or public Workforce Identity clients, and the IAP OAuth API is deprecated.

So create the clients in Google Cloud Console → Google Auth Platform → Clients. Checked 2026-11-26.

## Android client
1. **Package name:** your Gradle applicationId.
2. **SHA-1 fingerprint:** you need one Android client per signing certificate that ships builds:
   - **Play App Signing key:** the build users install from Play. Its SHA-1 is shown only in Play Console → your app → Test and release → App integrity → App signing. The Play Developer API has no endpoint that returns it for standard Play App Signing.
   - **Upload key:** for builds you install directly. `keytool -list -v -keystore <upload.keystore> -alias <alias>` prints its SHA-1.
   - **Debug key:** for local development. `keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android`.
3. Where fastlane helps:
   - It builds and uploads (`gradle`, `supply`), so the Play signing key above is the one that matters for users.
   - `google_play_api` (or `fastlane supply api`) can call `generatedapks.list`. That returns only the **SHA-256** of the Play signing certificate, and only for a bundle version already uploaded. Use it to cross-check, not as the SHA-1 source.

## iOS client
- Create an iOS client with your bundle ID. Add its reversed client ID as a URL scheme in the app.
- fastlane's `produce` and `match` handle the App ID and signing. They don't touch the Google client.

## Server configuration
- Accept the client IDs your ID tokens carry. Pass an array to `clientId`, with the web client ID first, because the redirect flow uses the first entry with `clientSecret` (see `docs/content/docs/authentication/google.mdx`, "Cross-Platform Sign In").
- Which client ID ends up in the token's `aud` depends on the native SDK configuration. On Android it is usually the web client ID passed as the server client ID. Decode one real token and check its `aud` before narrowing the list. **Not verified in a real app.**

## Checks
1. Run a debug build signed with the debug key, and sign in. It fails with a developer or configuration error if the SHA-1 is missing.
2. Run a Play internal-testing build, and sign in. This proves the Play signing SHA-1.
3. Check the server: the ID token's `aud` is in `clientId`, and the session's user matches the web sign-in for the same Google account.

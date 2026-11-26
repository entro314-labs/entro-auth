# Google: operator recipe

Library facts come from `docs/content/docs/authentication/google.mdx` and `docs/content/docs/concepts/oauth.mdx`. Console facts come from a real setup on Entro Auth `1.8.0-rc.2`. Items stated there but never exercised are marked **asserted**; items not reached are marked **not tested**; everything else was observed.

Placeholders: `example.com`, project names of your own. Native Android and iOS clients: see [google-native-and-fastlane.md](google-native-and-fastlane.md).

## Console only
Create the consent screen and the Web client in Google Cloud Console → Google Auth Platform. `gcloud` can't do it:
- `gcloud iam oauth-clients` creates Workforce Identity Federation clients, which Google's sign-in page doesn't accept;
- the IAP brands API creates internal-only consent screens.

Check first that you are in the right project (and, for a project under an organization, the right org).

## Steps
1. **Branding.** App name, support email, home page, privacy policy and terms URLs, authorized domain.
2. **Audience.**
   - If the project is under an organization, choose **External**. Internal limits sign-in to that org's accounts.
   - Then **publish**, so the status reads "In production". In "Testing", only listed test users can sign in and refresh tokens expire after 7 days. **asserted**
3. **Data access.** `openid`, `userinfo.email` and `userinfo.profile`. None is sensitive, so Google doesn't review the app for them.
4. **Clients → Create → Web application.**
   - Authorized JavaScript origins: the production origin, plus the local origin with its exact port (for example `http://localhost:5173` if that is where the dev server runs).
   - Authorized redirect URIs: `<origin>/api/auth/callback/google` for each origin, for example `https://example.com/api/auth/callback/google`. It must match exactly what the server sends, port included. A newly added URI can take a few minutes to be accepted.
   - **Download the JSON** instead of copying the secret into chat or a terminal. Keep it outside the repository and outside git worktrees.

## Configure Entro Auth
1. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in the host env, from the downloaded file. Never print the secret (see "Secret handling" in SKILL.md).
2. Set `baseURL` or `ENTRO_AUTH_URL` for every environment. A missing or wrong base URL is the usual cause of `redirect_uri_mismatch`.
3. Configure `socialProviders.google` with `clientId` and `clientSecret`, as SKILL.md shows. Useful options from `docs/content/docs/authentication/google.mdx`:
   - `prompt: "select_account"` always shows the account chooser.
   - `accessType: "offline"` with `prompt: "select_account consent"` always returns a refresh token.
   - `hd: "company.com"` requires a verified Google Workspace domain claim; `hd: "*"` accepts any Workspace domain.
   - `includeGrantedScopes: false` stops incremental authorization.
4. Native apps: pass `clientId: [web, ios, android]`, with the web client first. The redirect flow uses the first entry with the single `clientSecret`.
5. If your UI decides at build time which provider buttons to show, redeploy after setting the env.

## Checks, in order
Each passing check proves only its own step.
1. `POST /api/auth/sign-in/social` with `{"provider":"google","disableRedirect":true}` returns a `url`, not a 404. Proves the server loaded the provider.
2. The `url` has your `client_id` and `redirect_uri=<baseURL>/api/auth/callback/google`. This already carries the real `redirect_uri`.
3. Opening it shows Google's sign-in page, not `redirect_uri_mismatch`. Proves the client ID and the redirect URI are registered. In the source setup, the production URI passed this check and a local URI with an unregistered port failed it.
4. A real sign-in completes and lands with a session. Only this proves the client secret. In the source setup the token exchange was **not tested**.
5. Read the publishing status in the Console. A check that passes in "Testing" passes for test users only. **asserted**

## Troubleshooting
| Symptom | Cause |
| --- | --- |
| `redirect_uri_mismatch` | The URI the server sends isn't registered: wrong `baseURL`, a different port, or a URI added minutes ago. |
| Only some accounts can sign in | Audience "Internal", or the app is still in "Testing". |
| `invalid_code` after Google's page | Wrong client secret, or a secret from another client. |
| ID-token sign-in fails with 401 `INVALID_TOKEN` | The token's `aud` isn't in `clientId`. |
| `hd` refusals | The account has no Workspace `hd` claim, or another domain. |

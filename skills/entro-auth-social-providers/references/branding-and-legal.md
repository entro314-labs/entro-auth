# Sign-in buttons, brand assets and legal pages

Applies to every provider button: Apple, Google, and any other social or SSO provider.

**The rule:** follow each provider's own guidelines, adapted to your design system. Inside the room the provider leaves, match your app's font, radius, spacing and states. Logos, approved titles, logo colors and logo padding come from the provider's **official assets**, never redrawn. Legal pages (privacy policy, terms) are linked wherever the provider asks for them.

Read on 2026-11-26. Providers change these rules: re-read the source pages before shipping a new button.

## What stays fixed and what you may change

| | Apple ([HIG: Sign in with Apple](https://developer.apple.com/design/human-interface-guidelines/sign-in-with-apple)) | Google ([Sign in with Google branding](https://developers.google.com/identity/branding-guidelines)) |
| --- | --- | --- |
| Titles | Only "Sign in with Apple", "Sign up with Apple" or "Continue with Apple" | "Sign in with Google", "Sign up with Google" or "Continue with Google". Localize them. "Google" alone is not allowed |
| Logo | Only the artwork downloaded from Apple. Never draw your own, crop it, add vertical padding, or use the logo itself as the button. Match the logo file's height to the button's height | The standard full-colour "G" on white. Don't change its size, colour or padding. No monochrome or self-made "G" |
| Colours | Logo and title both black or both white. The background stays black or white; a subtle texture or gradient is allowed. Styles: white (on dark backgrounds), white with outline (on light), black (on light) | Light: fill `#FFFFFF`, 1px inside stroke `#747775`, text `#1F1F1F`. Dark: fill `#131314`, stroke `#8E918F`, text `#E3E3E3`. Neutral: fill `#F2F2F2`, no stroke, text `#1F1F1F` |
| Yours to change | Title font, weight and size, keeping the system's proportion whatever the font: title size 43% of the button height; all-caps if your UI is all-caps; corner radius to match your buttons; bezel stroke and shadow; logo inset, to line up with other providers' logos | Scale the button, keeping its aspect ratio. A custom button is allowed to match your app's design, as long as the "G" keeps its size, padding and colour |
| Spacing | At least 8% of the button width between the title and the trailing edge. Logo-only buttons are 1:1, with at least a tenth of the button's height as margin around them | Fixed padding around the "G": 12px left of the logo, 10px right of it, 12px right of the text (Android and web). On iOS: 16, 12, 16 |
| Shape | Logo plus text: rectangular, with any corner radius. Logo-only: circle or rounded rectangle, made with a mask | Rectangular or pill |
| Prominence | No smaller than other sign-in buttons, and visible without scrolling | At least as prominent as other third-party options, with about the same size and visual weight |
| Assets | Logo files from Apple's design resources (PNG, SVG, PDF; black and white) | `https://developers.google.com/static/identity/images/signin-assets.zip` (Light, Neutral and Dark; rectangular and pill) |
| Review | App Review evaluates every custom Sign in with Apple button | Buttons that start a Google sign-in must follow the branding guidelines for the app to pass brand verification |

**Every other provider** (GitHub, Microsoft, Discord, Slack, and SSO by OIDC or SAML) works the same way:
- Find the provider's brand or sign-in button guidelines on its developer site.
- Download its official logo.
- Keep its approved wording and logo colours.
- Adapt only what its guidelines allow.
- For enterprise SSO with no brand rules (a customer's own IdP), use a neutral "Continue with SSO" or "Sign in with <company>" button in your own design system. Don't use another company's logo without its assets and permission.

## Several providers on one screen
- Give every provider button the same height, radius and logo alignment. Apple allows the logo to be inset, so it can line up with the other logos.
- Use one title pattern across all of them: all "Continue with …" or all "Sign in with …".
- Show the buttons in the order your UI shows them, but give them equal weight. Neither Apple nor Google allows its button to be smaller or less prominent than the others.

## Legal pages and data
- **Google consent screen** (Google Auth Platform → Branding):
  - The home page must be on a verified domain you own. It has to describe the app; it "can not be only a login page".
  - The privacy policy must be on the home page's domain, and linked from both the home page and the consent screen with the same URL. It must say how Google user data is accessed, used, stored and shared.
  - Verify every authorized domain in Google Search Console, from a project owner or editor account.
  - Sensitive or restricted scopes add a demo video, a justification for each scope and, for restricted scopes, a yearly security assessment. Sign-in that uses only `openid`, `email` and `profile` avoids these.
  - Source: [support.google.com/cloud/answer/13464321](https://support.google.com/cloud/answer/13464321).
- **Apple:**
  - Ask only for data you need. Say whether any extra data (terms acceptance, country, birth date) is required or optional.
  - Don't ask Sign in with Apple users for a password.
  - Don't replace a private relay address by asking for a personal email. Show people the relay address you have.
  - Source: the HIG page above.
- **App Store guideline 4.8:**
  - An app whose primary account uses a third-party login (for example Google) must also offer an equivalent login. That login must limit data to name and email, let users keep their email private, and not collect app interactions for advertising without consent.
  - Exceptions include apps that use only their own account system, enterprise or education accounts, and citizen ID.
  - Sign in with Apple meets the requirement. Whether Apple accepts a browser-based Apple flow inside a native app has **not been checked** against review.
  - Paraphrased from the [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/#login-services); check the current wording.
- **Your own sign-in and sign-up pages:** link the privacy policy and terms next to the buttons. Creating an account through a provider is still a sign-up, so the same terms apply as with email sign-up.

## Checks before shipping
1. The logos are official files, unmodified; check them against the downloaded asset.
2. The titles are on each provider's allowed list, in every locale you ship.
3. Contrast holds in light and dark themes. Use Apple's white style on dark backgrounds and black or outlined on light; use Google's matching theme.
4. Provider buttons have equal size and weight, with no scrolling needed to reach Apple's button.
5. The privacy policy and terms URLs work, and match the ones on the Google consent screen.

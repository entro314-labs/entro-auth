---
"@entro314labs/entro-auth": minor
---

The Captcha plugin can serve a hosted challenge page for native apps. With `challengePage: { siteKey }` on a Cloudflare Turnstile configuration, `GET /captcha/challenge` answers a page that runs the widget and hands its token to the web view showing it; `readCaptchaChallengeMessage`, `CAPTCHA_CHALLENGE_PATH`, `CAPTCHA_CHALLENGE_RESET_SCRIPT` and `CAPTCHA_RESPONSE_HEADER` are exported from `client/plugins` for the app's side. Until now an app without a browser had no way to answer a captcha the server asked for.

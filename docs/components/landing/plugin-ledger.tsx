import Link from "next/link";

/** Plugins beyond the four above, each by its function name and linked to its page. Numbering continues from 05. */
const plugins = [
	[
		"jwt()",
		"ML-DSA-65 post-quantum tokens and a JWKS endpoint",
		"/docs/plugins/jwt",
	],
	[
		"opsisid()",
		"EU eID sign-in and identity verification through OpsisID",
		"/docs/plugins/opsisid",
	],
	[
		"oauthProvider()",
		"OAuth 2.1 and OpenID Connect with DPoP, PAR and token exchange",
		"/docs/plugins/oauth-provider",
	],
	[
		"sso()",
		"SAML and OIDC single sign-on per organization",
		"/docs/plugins/sso",
	],
	[
		"mcp()",
		"Authorization for Model Context Protocol servers",
		"/docs/plugins/mcp",
	],
	[
		"ciba()",
		"Backchannel approvals on the user's own device",
		"/docs/plugins/ciba",
	],
	[
		"apiKey()",
		"Keys with permissions, rate limits and expiry",
		"/docs/plugins/api-key",
	],
	[
		"i18n()",
		"237 translated error messages in the user's language",
		"/docs/plugins/i18n",
	],
	[
		"outbox()",
		"Post-write work kept and retried until it succeeds",
		"/docs/plugins/outbox",
	],
	[
		"accountEvents()",
		"Signed webhooks when a session ends or an account is deleted",
		"/docs/plugins/account-events",
	],
	[
		"sessionHint()",
		"Skip session fetches on static pages when signed out",
		"/docs/plugins/session-hint",
	],
	[
		"waitlist()",
		"Invite-only sign-up across every sign-in method",
		"/docs/plugins/waitlist",
	],
	["magicLink()", "Sign-in links by email", "/docs/plugins/magic-link"],
	[
		"emailOTP()",
		"One-time codes for sign-in, verification and password reset",
		"/docs/plugins/email-otp",
	],
	[
		"captcha()",
		"Turnstile, reCAPTCHA, hCaptcha or CaptchaFox, plus a native challenge page",
		"/docs/plugins/captcha",
	],
	["admin()", "Users, roles, bans and impersonation", "/docs/plugins/admin"],
] as const;

export function PluginLedger() {
	return (
		<ol className="grid grid-cols-2 gap-x-12 max-[900px]:grid-cols-1">
			{plugins.map(([fn, text, href], i) => (
				<li key={fn} className="border-b border-line">
					<Link
						href={href}
						className="group grid grid-cols-[40px_170px_1fr] items-baseline gap-3 py-3.5 text-ink no-underline max-[600px]:grid-cols-[32px_1fr]"
					>
						<span className="voice text-code-sm text-record">
							{String(i + 5).padStart(2, "0")}
						</span>
						<span className="voice text-code-sm group-hover:text-accent-ink">
							{fn}
						</span>
						<span className="text-sm leading-body text-ink-2 max-[600px]:col-start-2">
							{text}
						</span>
					</Link>
				</li>
			))}
		</ol>
	);
}

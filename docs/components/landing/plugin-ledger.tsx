import Link from "next/link";

/** Plugins beyond the four above, each by its function name and linked to its page. Numbering continues from 05. */
const plugins = [
	["magicLink()", "Sign-in links by email", "/docs/plugins/magic-link"],
	[
		"emailOTP()",
		"One-time codes for sign-in and verification",
		"/docs/plugins/email-otp",
	],
	[
		"sso()",
		"SAML and OIDC single sign-on per organization",
		"/docs/plugins/sso",
	],
	[
		"oauthProvider()",
		"Run your own OAuth and OpenID Connect provider",
		"/docs/plugins/oauth-provider",
	],
	[
		"apiKey()",
		"Keys with permissions, rate limits and expiry",
		"/docs/plugins/api-key",
	],
	["mcp()", "Authorization for MCP servers", "/docs/plugins/mcp"],
	["admin()", "Users, bans and impersonation", "/docs/plugins/admin"],
	[
		"captcha()",
		"Turnstile, reCAPTCHA, hCaptcha or CaptchaFox on chosen routes",
		"/docs/plugins/captcha",
	],
	[
		"phoneNumber()",
		"Sign-in and verification by SMS",
		"/docs/plugins/phone-number",
	],
	[
		"multiSession()",
		"Several accounts in one browser",
		"/docs/plugins/multi-session",
	],
	["jwt()", "Signed tokens and a JWKS endpoint", "/docs/plugins/jwt"],
	["waitlist()", "Invite-only sign-up with a queue", "/docs/plugins/waitlist"],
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

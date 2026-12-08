import Link from "next/link";

/** The eight capabilities highlighted on the introduction page, each linked to its docs. */
const features = [
	[
		"Post-quantum signatures",
		"New JWT keys use ML-DSA-65 by default, the OAuth provider accepts ML-DSA client keys, and passkeys offer ML-DSA-44 first.",
		"/docs/plugins/jwt",
	],
	[
		"Hardened by default",
		"A password reset ends sessions and grants, OAuth tokens are encrypted at rest, and sensitive actions require a fresh session.",
		"/docs/reference/security",
	],
	[
		"Verified EU identity",
		"Sign in with a national eID and verify signed-in users through OpsisID over PKCE and pushed authorization requests.",
		"/docs/plugins/opsisid",
	],
	[
		"Agent Auth and MCP",
		"Agent identity, capability grants, human approvals, short-lived signed JWTs and MCP server authorization.",
		"/docs/plugins/agent-auth",
	],
	[
		"OAuth and OIDC provider",
		"Issue tokens to your own apps and partners with DPoP, pushed requests, CIBA, Client ID Metadata and token exchange.",
		"/docs/plugins/oauth-provider",
	],
	[
		"Sign-in and Iris UI",
		"Passwords, magic links, sent codes, passkeys, 36 social providers and typed handlers for Iris UI blocks.",
		"/docs/integrations/iris-ui",
	],
	[
		"Sessions and two-factor",
		"Cookie and JWT sessions with derived claims in the cookie cache, and 2FA enforced across every sign-in path.",
		"/docs/plugins/2fa",
	],
	[
		"Organizations and SSO",
		"Members, roles, teams and invitations with access control, plus SAML 2.0 and OIDC single sign-on per organization.",
		"/docs/plugins/organization",
	],
] as const;

/** The feature ledger on the introduction page: numbered rows in two columns where the content column allows. */
export function Features() {
	return (
		<div className="not-prose @container my-8">
			<ol className="grid grid-cols-1 gap-x-10 border-t border-line @[560px]:grid-cols-2">
				{features.map(([title, description, href], i) => (
					<li key={title} className="border-b border-line">
						<Link
							href={href}
							className="group grid grid-cols-[36px_1fr] items-baseline gap-x-2 py-4 text-ink no-underline"
						>
							<span className="voice text-xs text-record">
								{String(i + 1).padStart(2, "0")}
							</span>
							<span>
								<span className="block text-[15px] font-medium text-ink group-hover:text-accent-ink">
									{title}
								</span>
								<span className="mt-1 block text-sm leading-body text-ink-2">
									{description}
								</span>
							</span>
						</Link>
					</li>
				))}
			</ol>
		</div>
	);
}

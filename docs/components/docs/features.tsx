import { Link } from "@/components/locale-link";

/**
 * What Entro Auth covers, as listed on the introduction page. Each entry links
 * to the page that documents it; keep the descriptions to what that page and
 * the code say.
 */
const features = [
	{
		title: "Sign-in methods",
		description:
			"Email and password, 36 social providers, passkeys, magic links, emailed and phone codes, Sign In With Ethereum, usernames and anonymous sessions.",
		href: "/docs/authentication/email-password",
	},
	{
		title: "Two-factor across sign-in methods",
		description:
			"The second step holds back emailed codes, magic links, social and SSO providers, One Tap, Sign In With Ethereum and phone codes, not only passwords. A passkey can be the second factor.",
		href: "/docs/plugins/2fa",
	},
	{
		title: "Organizations and SSO",
		description:
			"Organizations, teams, members, roles and invitations, and each organization can connect its own OIDC or SAML 2.0 identity provider.",
		href: "/docs/plugins/organization",
	},
	{
		title: "OAuth 2.1 and OpenID Connect provider",
		description:
			"Other apps sign in with yours: DPoP, pushed authorization requests, RFC 8693 token exchange, CIBA, client ID metadata documents and MCP clients.",
		href: "/docs/plugins/oauth-provider",
	},
	{
		title: "Agent auth",
		description:
			"Agents register, request capabilities, are approved by the user through device authorization or CIBA, and call capabilities with short-lived signed JWTs. An OpenAPI 3.x spec can supply the capabilities.",
		href: "/docs/plugins/agent-auth",
	},
	{
		title: "Post-quantum signatures",
		description:
			"The JWT plugin creates ML-DSA-65 keys by default where the runtime's Web Crypto API has ML-DSA (ML-DSA-44 and ML-DSA-87 on request), falls back to EdDSA elsewhere, and publishes the keys in its JWKS.",
		href: "/docs/plugins/jwt",
	},
	{
		title: "Hardened defaults",
		description:
			"Provider tokens are encrypted at rest, a password reset ends the user's sessions and OAuth grants, and sensitive actions require a fresh session.",
		href: "/docs/reference/security",
	},
	{
		title: "Your database, your schema",
		description:
			"Users, sessions and accounts are rows in your database, through the built-in Kysely adapter, Drizzle ORM v1 or CapyDB. The CLI generates or applies the schema.",
		href: "/docs/concepts/database",
	},
	{
		title: "Work that follows an auth event",
		description:
			"Database hooks run your code on each write. The outbox retries work that failed after the response, and account events tell another service when a session ends or an account is deleted.",
		href: "/docs/plugins/outbox",
	},
	{
		title: "Sessions read without a query",
		description:
			"The cookie cache carries the session, the user and claims you derive from them. The session hint lets a page that is the same for everyone skip the session request for visitors with no session.",
		href: "/docs/plugins/session-hint",
	},
	{
		title: "Cloudflare Workers",
		description:
			"perRequest opens a database connection, builds the auth instance on it, runs the request and closes the connection, since Workers do not share a socket between requests.",
		href: "/docs/guides/cloudflare",
	},
	{
		title: "Iris UI blocks",
		description:
			"Handlers that run the Iris UI sign-in, sign-up, password reset, account and organization blocks on an Entro Auth client.",
		href: "/docs/integrations/iris-ui",
	},
	{
		title: "EU eID and identity checks",
		description:
			"Sign in with an EU eID, and verify a signed-in user's identity, through OpsisID.",
		href: "/docs/plugins/opsisid",
	},
] as const;

/** The feature ledger on the introduction page: numbered rows in two columns where the content column allows. */
export function Features() {
	return (
		<div className="not-prose @container my-8">
			<ol className="grid grid-cols-1 gap-x-10 border-t border-line @[560px]:grid-cols-2">
				{features.map(({ title, description, href }, i) => (
					<li
						key={title}
						className="grid grid-cols-[36px_1fr] items-baseline gap-x-2 border-b border-line py-4"
					>
						<span className="voice text-xs text-record">
							{String(i + 1).padStart(2, "0")}
						</span>
						<span>
							<Link
								href={href}
								className="block text-[15px] font-medium text-ink underline-offset-4 hover:underline"
							>
								{title}
							</Link>
							<span className="mt-1 block text-sm leading-body text-ink-2">
								{description}
							</span>
						</span>
					</li>
				))}
			</ol>
		</div>
	);
}

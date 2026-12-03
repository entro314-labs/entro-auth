import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

/**
 * What sets Entro Auth apart, in the order the owner ranked it. Every line is backed by the docs or code it
 * links to; keep it that way when editing.
 */
const items = [
	{
		title: "Post-quantum signatures, today",
		body: "Sign JWTs with ML-DSA (RFC 9964), published in the JWKS beside your EdDSA key so verifiers can move one at a time. Passkeys prefer ML-DSA-44 where the server can verify it.",
		keys: ["jwt({ jwks: { keyPairConfigs } })", "passkey()", "private_key_jwt"],
		href: "/docs/plugins/jwt#ml-dsa-44-ml-dsa-65-ml-dsa-87",
	},
	{
		title: "Auth for AI agents and MCP servers",
		body: "Expose capabilities to agents in delegated or autonomous mode, with grants a person approves. Make your app the authorization server for MCP clients, and accept clients by their metadata document.",
		keys: ["agentAuth()", "mcp()", "cimd()", "ciba()"],
		href: "/docs/plugins/agent-auth",
	},
	{
		title: "Passkeys, and a second factor that holds",
		body: "Sign up with a passkey and no password, use a passkey as the second factor, and require two-factor on social sign-in, magic links and email codes too, not only passwords.",
		keys: ["passkey()", "twoFactor({ enforceOn })"],
		href: "/docs/plugins/2fa",
	},
	{
		title: "Sign-in and account UI you own",
		body: "Typed handlers connect Iris UI's sign-in, sign-up, account security and organization blocks to your client. The components live in your repo; error messages come in 23 languages.",
		keys: ["@entro314labs/entro-auth-iris", "i18n()"],
		href: "/docs/integrations/iris-ui",
	},
	{
		title: "Your own OAuth 2.1 and OpenID provider",
		body: "Let other apps sign in with yours, with DPoP-bound tokens, pushed authorization requests, token exchange, CIBA, pairwise subjects and front- and back-channel logout.",
		keys: ["oauthProvider()"],
		href: "/docs/plugins/oauth-provider",
	},
	{
		title: "Fast at the edge",
		body: "Keep derived claims such as the active organization role in the signed cookie cache, skip session requests for anonymous visitors, and run a fresh instance per request on Cloudflare Workers.",
		keys: ["cookieCache.claims", "sessionHint()", "perRequest()"],
		href: "/docs/guides/production-patterns",
	},
	{
		title: "SaaS building blocks, built in",
		body: "Sign in with an EU eID through OpsisID, run side effects after a write with an outbox, send account events as Standard Webhooks, open sign-up by invitation, and give users several emails.",
		keys: [
			"opsisidSignIn()",
			"outbox()",
			"accountEvents()",
			"waitlist()",
			"additionalEmails()",
		],
		href: "/docs/plugins",
	},
] as const;

/** The seven differentiators as a numbered ledger, each row linking to its docs. */
export function Differentiators() {
	return (
		<ol className="grid">
			{items.map((item, index) => (
				<li key={item.title} className="border-b border-line">
					<Link
						href={item.href}
						className="group grid grid-cols-[72px_minmax(0,1fr)_minmax(0,1.25fr)_24px] items-start gap-6 py-7 text-ink no-underline max-[900px]:grid-cols-[48px_minmax(0,1fr)_20px] max-[900px]:gap-4"
					>
						<span className="voice text-[28px] leading-none text-record max-[900px]:text-[20px]">
							{String(index + 1).padStart(2, "0")}
						</span>
						<h3 className="display text-[26px] group-hover:text-accent-ink max-[900px]:text-[21px]">
							{item.title}
						</h3>
						<div className="grid gap-3 max-[900px]:col-span-2 max-[900px]:col-start-2 max-[900px]:row-start-2">
							<p className="text-[15px] leading-[1.6] text-ink-2">
								{item.body}
							</p>
							<p className="flex flex-wrap gap-1.5">
								{item.keys.map((key) => (
									<code
										key={key}
										className="voice rounded-chip bg-inset px-1.5 py-0.5 text-code-sm text-ink-2"
									>
										{key}
									</code>
								))}
							</p>
						</div>
						<ArrowUpRight
							size={18}
							aria-hidden="true"
							className="mt-1 text-ink-3 transition-[color,transform] duration-fast group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent-ink max-[900px]:col-start-3 max-[900px]:row-start-1"
						/>
					</Link>
				</li>
			))}
		</ol>
	);
}

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { Code } from "@/components/docs/highlight";
import { AdminBanCard } from "@/components/examples/admin-ban";
import { AgentAccessCard } from "@/components/examples/agent-access";
import { ApiKeyCard } from "@/components/examples/api-key";
import { BotRadarCard } from "@/components/examples/bot-radar";
import { EdgeClaimsCard } from "@/components/examples/edge-claims";
import { FingerprintScanCard } from "@/components/examples/fingerprint-scan";
import { FraudLogCard } from "@/components/examples/fraud-log";
import { McpAuthCard } from "@/components/examples/mcp-auth";
import { OauthProviderCard } from "@/components/examples/oauth-provider";
import { OrgRolesCard } from "@/components/examples/org-roles";
import { OtpEntryCard } from "@/components/examples/otp-entry";
import { PqKeysCard } from "@/components/examples/pq-keys";
import { SessionDeviceCard } from "@/components/examples/session-device";
import { SsoDomainCard } from "@/components/examples/sso-domain";
import { WaitlistInviteCard } from "@/components/examples/waitlist-invite";
import { WebhookOutboxCard } from "@/components/examples/webhook-outbox";
import { Button } from "@/components/iris/button/button";
import { PackageCommand } from "@/components/iris/package-command/package-command";
import { Capabilities } from "@/components/landing/capabilities";
import { ChapterNav } from "@/components/landing/chapter-nav";
import type { ChapterNavItem } from "@/components/landing/chapter-nav";
import { LandingChapterSection } from "@/components/landing/chapters";
import type { LandingChapter } from "@/components/landing/chapters";
import { CodeShowcase } from "@/components/landing/code-showcase";
import { HeroVault } from "@/components/landing/hero-vault";
import { RequestLog } from "@/components/landing/request-log";
import { SignInMethodsRack } from "@/components/landing/signin-methods-rack";
import { site } from "@/lib/site";

const AUTH_TS = `import { entroAuth } from "@entro314labs/entro-auth";
import { drizzleAdapter } from "@entro314labs/entro-auth/adapters/drizzle";
import { jwt, organization, twoFactor } from "@entro314labs/entro-auth/plugins";
import { agentAuth } from "@entro314labs/entro-auth-agent-auth";
import { passkey } from "@entro314labs/entro-auth-passkey";
import { db, schema } from "@/db";

export const auth = entroAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  session: { cookieCache: { enabled: true, strategy: "jwt", maxAge: 60 } },
  plugins: [
    passkey({ secondFactor: true }),
    twoFactor(), // enforced across passwords, OAuth, magic links & OTP
    organization(),
    jwt(), // ML-DSA-65 keys where Web Crypto has them
    agentAuth({ providerName: "Acme", modes: ["delegated", "autonomous"] }),
  ],
});`;

const PROXY_TS = `import { getCookieCache } from "@entro314labs/entro-auth/cookies";

export async function requireOrgAdmin(request: Request) {
  const cached = await getCookieCache(request, {
    strategy: "jwt",
    jwt: { jwks, issuer: "https://app.example.com" },
  });

  if (cached?.claims?.org?.role !== "admin") {
    return new Response("Forbidden", { status: 403 });
  }
}`;

const SIGN_IN_TSX = `import { signInHandlers } from "@entro314labs/entro-auth-iris";
import { SignIn } from "@/components/iris/blocks/sign-in/sign-in";
import { authClient } from "@/lib/auth-client";

const handlers = signInHandlers(authClient, {
  methods: ["password", "email-code", "social"],
  callbackURL: "/dashboard",
});

export default function SignInPage() {
  return <SignIn {...handlers} passkey providers={["GitHub", "Google"]} />;
}`;

/** The defaults the hero names, each linked to the page that documents it. */
const DEFAULTS = [
	{
		swatch: "bg-ink",
		title: "Post-quantum JWTs",
		description:
			"jwt() creates ML-DSA-65 keys (RFC 9964) where Web Crypto supports them, oauthProvider() accepts ML-DSA client keys, and passkeys offer ML-DSA-44 first.",
		href: "/docs/plugins/jwt",
	},
	{
		swatch: "bg-mark-amber",
		title: "Hardened defaults",
		description:
			"Provider tokens are encrypted at rest with your secret, a password reset ends sessions and OAuth grants, and sensitive actions require a fresh session.",
		href: "/docs/reference/security",
	},
	{
		swatch: "bg-mark-deep",
		title: "Two-factor everywhere",
		description:
			"Passwords, magic links, sent codes, social providers, SSO and One Tap all stop at the second step, with authenticator apps, codes or a passkey.",
		href: "/docs/plugins/2fa",
	},
	{
		swatch: "bg-mark-blue",
		title: "Verified EU identity",
		description:
			"Sign in with a national eID and verify signed-in users for AML or age checks through OpsisID over PKCE and pushed requests.",
		href: "/docs/plugins/opsisid",
	},
] as const;

const STACK_STRIP = [
	{
		label: "Runtimes",
		value: "Node.js 24.7+ · Bun · Deno · Workers",
	},
	{
		label: "Adapters",
		value: "Postgres · SQLite · MySQL · Drizzle · CapyDB",
	},
	{
		label: "UI & i18n",
		value: "Iris UI blocks in your repo · 23 locales",
	},
] as const;

const NAV_ITEMS: readonly ChapterNavItem[] = [
	{ id: "sign-in", index: "01", label: "Sign in" },
	{ id: "sessions", index: "02", label: "Sessions & edge" },
	{ id: "teams", index: "03", label: "Organizations" },
	{ id: "agents", index: "04", label: "Agents & MCP" },
	{ id: "provider", index: "05", label: "OAuth & PQ keys" },
	{ id: "protection", index: "06", label: "Abuse defense" },
	{ id: "live-ui", label: "Live UI" },
];

const CHAPTERS: readonly LandingChapter[] = [
	{
		id: "sign-in",
		number: "01",
		name: "Sign in",
		title: "Passkeys first, and a second factor that holds.",
		intro:
			"Most auth libraries bolt two-factor onto password forms and leave OAuth or magic links wide open. Entro Auth treats the second factor as a session gate across every entry point—and lets users skip passwords altogether.",
		chips: [
			"passkey({ secondFactor: true })",
			"twoFactor()",
			"haveIBeenPwned()",
		],
		href: "/docs/plugins/passkey",
		layout: "pair",
		tinted: false,
		cards: [
			<FingerprintScanCard
				key="passkey"
				index="01.1"
				title="Passkeys"
				description="Register and sign in with biometrics or a security key—no password stored—and prefer ML-DSA-44 keys where Web Crypto verifies them."
				href="/docs/plugins/passkey"
			/>,
			<OtpEntryCard
				key="2fa"
				index="01.2"
				title="Two-factor, everywhere"
				description="Hold social sign-in, magic links, and one-time codes to the second step by default, not only password logins."
				href="/docs/plugins/2fa"
			/>,
		],
		extra: <SignInMethodsRack />,
	},
	{
		id: "sessions",
		number: "02",
		name: "Sessions & edge",
		title: "Sessions that answer before your routes run.",
		intro:
			"Keep stateful revocation in your database without paying a database round-trip on every request. Short-lived signed cookies carry derived claims so middleware and edge proxies authorize in memory.",
		chips: ["session.cookieCache", "getCookieCache()", "multiSession()"],
		href: "/docs/concepts/session-management",
		layout: "pair",
		tinted: true,
		cards: [
			<SessionDeviceCard
				key="sessions"
				index="02.1"
				title="Sessions and devices"
				description="Inspect active devices, revoke individual sessions immediately, and hold multiple signed-in accounts in one browser."
				href="/docs/concepts/session-management"
			/>,
			<EdgeClaimsCard
				key="claims"
				index="02.2"
				title="Claims in the cookie"
				description="Embed derived claims like the active organization and role inside the signed cookie cache—verified with public keys alone."
				href="/docs/concepts/session-management"
			/>,
		],
	},
	{
		id: "teams",
		number: "03",
		name: "Organizations",
		title: "Multi-tenant teams, typed in your repo.",
		intro:
			"Model workspaces, invitations, and enterprise SSO without dashboard click-ops. Permissions live in TypeScript beside your routes, and each tenant can bring its own SAML or OIDC identity provider.",
		chips: ["organization()", "createAccessControl()", "sso()", "waitlist()"],
		href: "/docs/plugins/organization",
		layout: "quadrant",
		tinted: false,
		cards: [
			<OrgRolesCard
				key="roles"
				index="03.1"
				title="Organizations and roles"
				description="Define roles and resource permissions in code; every new member inherits the exact grants of their role."
				href="/docs/plugins/organization"
			/>,
			<SsoDomainCard
				key="sso"
				index="03.2"
				title="Single sign-on per organization"
				description="Match a work email to its organization's SAML 2.0 or OIDC provider, with domain ownership proven over DNS."
				href="/docs/plugins/sso"
			/>,
			<WaitlistInviteCard
				key="waitlist"
				index="03.3"
				title="Waitlist and invitations"
				description="Keep sign-up closed across every auth method until an address receives an explicit invitation."
				href="/docs/plugins/waitlist"
			/>,
		],
	},
	{
		id: "agents",
		number: "04",
		name: "Agents & MCP",
		title: "Give AI agents scoped, human-approved grants.",
		intro:
			"Agents shouldn't inherit blanket user cookies or long-lived root keys. Expose named capabilities, require human approval over device flow or CIBA, and act as the OAuth server for MCP clients.",
		chips: ["agentAuth()", "mcp()", "ciba()", "apiKey()"],
		href: "/docs/plugins/agent-auth",
		layout: "quadrant",
		tinted: true,
		cards: [
			<AgentAccessCard
				key="agent"
				index="04.1"
				title="Agent capabilities"
				description="An agent requests a specific capability, a user approves it via device authorization or CIBA, and not granted calls are refused."
				href="/docs/plugins/agent-auth"
			/>,
			<McpAuthCard
				key="mcp"
				index="04.2"
				title="MCP authorization server"
				description="Authenticate Model Context Protocol clients directly against your app, identified by their client metadata document."
				href="/docs/plugins/mcp"
			/>,
			<ApiKeyCard
				key="api-keys"
				index="04.3"
				title="Scoped API keys"
				description="Issue keys with granular permissions, rate limits, and automatic expiry for CLI tools and background services."
				href="/docs/plugins/api-key"
			/>,
		],
	},
	{
		id: "provider",
		number: "05",
		name: "OAuth & Post-quantum keys",
		title: "Sign tokens for partner apps—and for post-quantum verifiers.",
		intro:
			"Turn your app into a full OAuth 2.1 and OpenID Connect provider, publish ML-DSA (RFC 9964) keys beside EdDSA in your JWKS so services migrate one by one, and deliver session events reliably.",
		chips: [
			"oauthProvider()",
			"jwt({ keyPairConfigs })",
			"outbox()",
			"accountEvents()",
		],
		href: "/docs/plugins/oauth-provider",
		layout: "quadrant",
		tinted: false,
		cards: [
			<OauthProviderCard
				key="oauth"
				index="05.1"
				title="Your own OAuth 2.1 provider"
				description="Pushed authorization requests, user consent, code exchange, and access tokens bound to the client's DPoP key."
				href="/docs/plugins/oauth-provider"
			/>,
			<PqKeysCard
				key="pq"
				index="05.2"
				title="Post-quantum JWKS"
				description="Publish an ML-DSA-65 signing key alongside EdDSA at /api/auth/jwks so internal and partner verifiers cut over without downtime."
				href="/docs/plugins/jwt#ml-dsa-44-ml-dsa-65-ml-dsa-87"
			/>,
			<WebhookOutboxCard
				key="webhooks"
				index="05.3"
				title="Account events and outbox"
				description="Queue Standard Webhooks in a transactional outbox and retry failed deliveries under the original webhook-id."
				href="/docs/plugins/account-events"
			/>,
		],
	},
	{
		id: "protection",
		number: "06",
		name: "Abuse defense",
		title: "Refuse automated traffic, act on bad actors.",
		intro:
			"Protect public auth endpoints before database writes happen, give operators immediate ban and time-boxed impersonation tools, and layer behavioral checks as your traffic grows.",
		chips: ["captcha()", "admin()", "sentinel()"],
		href: "/docs/plugins/captcha",
		layout: "quadrant",
		tinted: true,
		cards: [
			<BotRadarCard
				key="captcha"
				index="06.1"
				title="Route-level Captcha"
				description="Enforce Turnstile, reCAPTCHA, hCaptcha, or CaptchaFox on selected endpoints; scores below threshold are rejected at the gate."
				href="/docs/plugins/captcha"
			/>,
			<AdminBanCard
				key="admin"
				index="06.2"
				title="Admin bans & impersonation"
				description="Revoke every active session when banning an account, or open an audited, one-hour support session as a user."
				href="/docs/plugins/admin"
			/>,
			<FraudLogCard
				key="sentinel"
				index="06.3"
				title="Sentinel · in development"
				description="Credential stuffing, impossible travel, and free-trial abuse detection for Entro Auth Infrastructure. Preview with sample data."
				href="/docs/infrastructure/plugins/sentinel"
			/>,
		],
	},
];

const EXTRA_PLUGINS = [
	"opsisidSignIn()",
	"i18n()",
	"additionalEmails()",
	"anonymous()",
	"oidcProvider()",
] as const;

/**
 * Second alternate landing page: Hero + runtime threshold, real `auth.ts` / `proxy.ts` / Iris UI
 * code showcase, sticky chapter wayfinder, aligned two-column & 2×2 quadrant chapters, and live UI.
 */
export default function HomePage() {
	return (
		<>
			<section className="relative isolate -mt-16 overflow-hidden pt-16">
				<div className="grid-paper absolute inset-0 -z-1" aria-hidden="true" />
				<div className="mx-auto grid max-w-[1120px] grid-cols-[1fr_1.05fr] items-center gap-14 px-8 pt-20 pb-24 max-[900px]:grid-cols-1 max-[900px]:gap-10 max-[900px]:px-5 max-[900px]:pt-12 max-[900px]:pb-16">
					<div className="grid gap-7">
						<p className="voice text-micro tracking-[0.1em] text-ink-2 uppercase">
							<span className="text-record" aria-hidden="true">
								●{" "}
							</span>
							Open source · TypeScript · MIT
						</p>
						<h1 className="display text-[76px] max-[900px]:text-[48px]">
							Auth that lives in your app.
						</h1>
						<p className="max-w-[48ch] text-[17px] leading-[1.6] text-ink-2">
							Sign-in, sessions, organizations, EU eID and agent access in your
							TypeScript app, on your database. Safe when you change nothing:
							OAuth tokens encrypted at rest, sessions revoked on password
							reset, and post-quantum ML-DSA-65 JWTs by default.
						</p>
						<div className="flex flex-wrap items-center gap-3">
							<Button href="/docs/installation" variant="primary" size="lg">
								Get started
							</Button>
							<Button href="#code" variant="secondary" size="lg">
								See the code
							</Button>
						</div>
						<PackageCommand
							command="npm install @entro314labs/entro-auth"
							className="max-w-[460px]"
						/>
					</div>
					<HeroVault>
						<RequestLog />
					</HeroVault>
				</div>

				<div className="border-y border-line bg-surface/70 backdrop-blur-xs">
					<dl className="mx-auto grid max-w-[1120px] grid-cols-3 divide-x divide-line px-8 max-[900px]:grid-cols-1 max-[900px]:divide-x-0 max-[900px]:divide-y max-[900px]:px-5">
						{STACK_STRIP.map((item) => (
							<div
								key={item.label}
								className="grid gap-1 py-4 not-first:pl-6 max-[900px]:py-3.5 max-[900px]:not-first:pl-0"
							>
								<dt className="voice text-micro tracking-[0.1em] text-record uppercase">
									{item.label}
								</dt>
								<dd className="m-0 text-sm text-ink-2">{item.value}</dd>
							</div>
						))}
					</dl>
				</div>
			</section>

			<section
				aria-labelledby="defaults-title"
				className="mx-auto max-w-[1120px] px-8 pt-20 max-[900px]:px-5 max-[900px]:pt-14"
			>
				<div className="mb-6 flex items-baseline justify-between gap-4 border-b border-line pb-3">
					<h2 id="defaults-title" className="voice text-[20px] text-ink">
						Safe when you change nothing
					</h2>
					<Link
						href="/docs/reference/security"
						className="text-label text-accent-ink no-underline hover:underline"
					>
						Security reference
					</Link>
				</div>
				<div className="grid grid-cols-4 gap-3 max-[900px]:grid-cols-2 max-[560px]:grid-cols-1">
					{DEFAULTS.map((item, index) => (
						<Link
							key={item.title}
							href={item.href}
							className="group grid content-start gap-3 rounded-surface bg-surface p-5 text-ink no-underline shadow-card transition-shadow duration-fast hover:shadow-raised"
						>
							<header className="flex items-center gap-2.5 border-b border-line pb-3">
								<span className="voice text-xs text-record">
									{String(index + 1).padStart(2, "0")}
								</span>
								<span
									className={`size-3 rounded-[3px] ${item.swatch}`}
									aria-hidden="true"
								/>
								<span className="text-label font-semibold text-ink group-hover:text-accent-ink">
									{item.title}
								</span>
							</header>
							<p className="text-sm leading-body text-ink-2">
								{item.description}
							</p>
						</Link>
					))}
				</div>
			</section>

			<section
				id="code"
				aria-labelledby="code-title"
				className="scroll-mt-20 py-24 max-[900px]:py-16"
			>
				<div className="mx-auto grid max-w-[1120px] grid-cols-[0.82fr_1.18fr] items-start gap-12 px-8 max-[900px]:grid-cols-1 max-[900px]:gap-8 max-[900px]:px-5">
					<div className="grid gap-5">
						<p className="voice text-micro tracking-[0.1em] text-record uppercase">
							● Architecture · End-to-end TypeScript
						</p>
						<h2
							id="code-title"
							className="display text-[42px] max-[900px]:text-[32px]"
						>
							Configured in one file. Owned in your repo.
						</h2>
						<p className="text-[16px] leading-[1.6] text-ink-2">
							One file declares your database adapter, session strategy, and
							plugins. The CLI generates the exact tables your plugins need, and
							the client infers every route, payload, and claim without codegen.
						</p>
						<ul className="m-0 grid list-none gap-2.5 p-0 text-sm text-ink-2">
							<li className="flex items-baseline gap-2.5">
								<span className="text-record" aria-hidden="true">
									●
								</span>
								<span>
									Tables generated via{" "}
									<code className="voice rounded-chip border border-line bg-inset px-1.5 py-0.5 text-code-sm text-ink">
										npx @entro314labs/entro-auth-cli@latest
									</code>
								</span>
							</li>
							<li className="flex items-baseline gap-2.5">
								<span className="text-record" aria-hidden="true">
									●
								</span>
								<span>
									UI blocks copied into your repo with{" "}
									<code className="voice rounded-chip border border-line bg-inset px-1.5 py-0.5 text-code-sm text-ink">
										@entro314labs/entro-auth-iris
									</code>
								</span>
							</li>
							<li className="flex items-baseline gap-2.5">
								<span className="text-record" aria-hidden="true">
									●
								</span>
								<span>
									Every plugin isolated—add capabilities without rewriting
									routes
								</span>
							</li>
						</ul>
						<div className="flex flex-wrap items-center gap-5 pt-1">
							<Link
								href="/docs/installation"
								className="flex w-fit items-center gap-1 text-label text-accent-ink no-underline hover:underline"
							>
								Installation guide
								<ArrowUpRight size={14} aria-hidden="true" />
							</Link>
							<Link
								href="/docs/integrations/iris-ui"
								className="flex w-fit items-center gap-1 text-label text-accent-ink no-underline hover:underline"
							>
								Iris UI blocks
								<ArrowUpRight size={14} aria-hidden="true" />
							</Link>
						</div>
					</div>
					<CodeShowcase
						tabs={[
							{
								id: "auth",
								label: "auth.ts",
								caption:
									"Server instance: Drizzle adapter, JWT cookie cache, passkeys, universal 2FA, organizations, ML-DSA-65 JWKS, and AI agent auth.",
								panel: <Code code={AUTH_TS} lang="ts" title="auth.ts" />,
							},
							{
								id: "proxy",
								label: "proxy.ts",
								caption:
									"Middleware and edge proxies verify derived organization claims from the signed cookie with zero database queries.",
								panel: <Code code={PROXY_TS} lang="ts" title="proxy.ts" />,
							},
							{
								id: "sign-in",
								label: "sign-in/page.tsx",
								caption:
									"Typed Iris UI handlers connect copy-in sign-in, account, and organization blocks straight to your Entro Auth client.",
								panel: (
									<Code
										code={SIGN_IN_TSX}
										lang="tsx"
										title="app/sign-in/page.tsx"
									/>
								),
							},
						]}
					/>
				</div>
			</section>

			<ChapterNav items={NAV_ITEMS} />

			{CHAPTERS.map((chapter) => (
				<LandingChapterSection key={chapter.id} chapter={chapter} />
			))}

			<section
				id="live-ui"
				aria-labelledby="live-ui-title"
				className="scroll-mt-32 py-24 max-[900px]:py-16"
			>
				<div className="mx-auto max-w-[1120px] px-8 max-[900px]:px-5">
					<div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
						<div className="grid gap-2">
							<p className="voice text-micro tracking-[0.1em] text-record uppercase">
								● Live proof · Real components
							</p>
							<h2
								id="live-ui-title"
								className="display text-[40px] max-[900px]:text-[30px]"
							>
								Components you own, running live.
							</h2>
						</div>
						<p className="voice inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface px-3.5 py-1.5 text-code-sm text-ink-2">
							<span className="size-1.5 rounded-full bg-accent" />
							Interactive components · try any email with code{" "}
							<span className="text-ink">314159</span>
						</p>
					</div>

					<Capabilities />

					<div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-card border border-line bg-surface px-6 py-4">
						<div className="flex flex-wrap items-center gap-2 text-sm text-ink-2">
							<span className="font-medium text-ink">Also in the box:</span>
							{EXTRA_PLUGINS.map((plugin) => (
								<code
									key={plugin}
									className="voice rounded-chip border border-line bg-inset px-1.5 py-0.5 text-code-sm text-ink-2"
								>
									{plugin}
								</code>
							))}
							<span>and 25+ more.</span>
						</div>
						<Link
							href="/docs/plugins"
							className="flex items-center gap-1 text-label font-medium text-accent-ink no-underline hover:underline"
						>
							Browse the full plugin ledger
							<ArrowUpRight size={14} aria-hidden="true" />
						</Link>
					</div>
				</div>
			</section>

			<section className="border-t border-line bg-surface/40">
				<div className="mx-auto grid max-w-[1120px] justify-items-start gap-6 px-8 py-24 max-[900px]:px-5 max-[900px]:py-16">
					<p className="voice text-micro tracking-[0.1em] text-record uppercase">
						Start
					</p>
					<h2 className="display max-w-[18ch] text-[52px] max-[900px]:text-[36px]">
						From an empty app to signed-in users.
					</h2>
					<div className="flex flex-wrap gap-3">
						<Button href="/docs/installation" variant="primary" size="lg">
							Read the installation guide
						</Button>
						<Button href="/docs/comparison" variant="secondary" size="lg">
							Compare with alternatives
						</Button>
						<Button href={site.github} variant="secondary" size="lg">
							View on GitHub
						</Button>
					</div>
				</div>
			</section>
		</>
	);
}

import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import { Link } from "@/components/locale-link";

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
import { JsonLd } from "@/components/json-ld";
import { Capabilities } from "@/components/landing/capabilities";
import { ChapterNav } from "@/components/landing/chapter-nav";
import type { ChapterNavItem } from "@/components/landing/chapter-nav";
import { LandingChapterSection } from "@/components/landing/chapters";
import type { LandingChapter } from "@/components/landing/chapters";
import { CodeShowcase } from "@/components/landing/code-showcase";
import { HeroVault } from "@/components/landing/hero-vault";
import { RequestLog } from "@/components/landing/request-log";
import { SignInMethodsRack } from "@/components/landing/signin-methods-rack";
import type { Dictionary } from "@/lib/dictionaries";
import { getDictionary } from "@/lib/dictionaries";
import type { LangParams } from "@/lib/i18n";
import { getAlternates, resolveLang } from "@/lib/i18n";
import { createMetadata } from "@/lib/metadata";
import { site } from "@/lib/site";
import { homeGraph } from "@/lib/structured-data";

const AUTH_TS = `import { entroAuth } from "entro-auth";
import { drizzleAdapter } from "entro-auth/adapters/drizzle";
import { jwt, organization, twoFactor } from "entro-auth/plugins";
import { agentAuth } from "@entro-auth/agent-auth";
import { passkey } from "@entro-auth/passkey";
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

const PROXY_TS = `import { getCookieCache } from "entro-auth/cookies";

export async function requireOrgAdmin(request: Request) {
  const cached = await getCookieCache(request, {
    strategy: "jwt",
    jwt: { jwks, issuer: "https://app.example.com" },
  });

  if (cached?.claims?.org?.role !== "admin") {
    return new Response("Forbidden", { status: 403 });
  }
}`;

const SIGN_IN_TSX = `import { signInHandlers } from "@entro-auth/iris";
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
	{ key: "pqJwt", swatch: "bg-ink", href: "/docs/plugins/jwt" },
	{
		key: "hardened",
		swatch: "bg-mark-amber",
		href: "/docs/reference/security",
	},
	{ key: "twoFactor", swatch: "bg-mark-deep", href: "/docs/plugins/2fa" },
	{ key: "euId", swatch: "bg-mark-blue", href: "/docs/plugins/opsisid" },
] as const;

const STACK_STRIP = ["runtimes", "adapters", "ui"] as const;

function navItems(t: Dictionary["home"]): readonly ChapterNavItem[] {
	const { chapters } = t;
	return [
		{ id: "sign-in", index: "01", label: chapters.signIn.navLabel },
		{ id: "sessions", index: "02", label: chapters.sessions.navLabel },
		{ id: "teams", index: "03", label: chapters.teams.navLabel },
		{ id: "agents", index: "04", label: chapters.agents.navLabel },
		{ id: "provider", index: "05", label: chapters.provider.navLabel },
		{ id: "protection", index: "06", label: chapters.protection.navLabel },
		{ id: "live-ui", label: t.liveUi.navLabel },
	];
}

function chapters(
	t: Dictionary["home"]["chapters"],
): readonly LandingChapter[] {
	return [
		{
			id: "sign-in",
			number: "01",
			name: t.signIn.name,
			title: t.signIn.title,
			intro: t.signIn.intro,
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
					title={t.signIn.cards.passkey.title}
					description={t.signIn.cards.passkey.description}
					href="/docs/plugins/passkey"
				/>,
				<OtpEntryCard
					key="2fa"
					index="01.2"
					title={t.signIn.cards.twoFactor.title}
					description={t.signIn.cards.twoFactor.description}
					href="/docs/plugins/2fa"
				/>,
			],
			extra: <SignInMethodsRack />,
		},
		{
			id: "sessions",
			number: "02",
			name: t.sessions.name,
			title: t.sessions.title,
			intro: t.sessions.intro,
			chips: ["session.cookieCache", "getCookieCache()", "multiSession()"],
			href: "/docs/concepts/session-management",
			layout: "pair",
			tinted: true,
			cards: [
				<SessionDeviceCard
					key="sessions"
					index="02.1"
					title={t.sessions.cards.sessions.title}
					description={t.sessions.cards.sessions.description}
					href="/docs/concepts/session-management"
				/>,
				<EdgeClaimsCard
					key="claims"
					index="02.2"
					title={t.sessions.cards.claims.title}
					description={t.sessions.cards.claims.description}
					href="/docs/concepts/session-management"
				/>,
			],
		},
		{
			id: "teams",
			number: "03",
			name: t.teams.name,
			title: t.teams.title,
			intro: t.teams.intro,
			chips: ["organization()", "createAccessControl()", "sso()", "waitlist()"],
			href: "/docs/plugins/organization",
			layout: "quadrant",
			tinted: false,
			cards: [
				<OrgRolesCard
					key="roles"
					index="03.1"
					title={t.teams.cards.roles.title}
					description={t.teams.cards.roles.description}
					href="/docs/plugins/organization"
				/>,
				<SsoDomainCard
					key="sso"
					index="03.2"
					title={t.teams.cards.sso.title}
					description={t.teams.cards.sso.description}
					href="/docs/plugins/sso"
				/>,
				<WaitlistInviteCard
					key="waitlist"
					index="03.3"
					title={t.teams.cards.waitlist.title}
					description={t.teams.cards.waitlist.description}
					href="/docs/plugins/waitlist"
				/>,
			],
		},
		{
			id: "agents",
			number: "04",
			name: t.agents.name,
			title: t.agents.title,
			intro: t.agents.intro,
			chips: ["agentAuth()", "mcp()", "ciba()", "apiKey()"],
			href: "/docs/plugins/agent-auth",
			layout: "quadrant",
			tinted: true,
			cards: [
				<AgentAccessCard
					key="agent"
					index="04.1"
					title={t.agents.cards.agent.title}
					description={t.agents.cards.agent.description}
					href="/docs/plugins/agent-auth"
				/>,
				<McpAuthCard
					key="mcp"
					index="04.2"
					title={t.agents.cards.mcp.title}
					description={t.agents.cards.mcp.description}
					href="/docs/plugins/mcp"
				/>,
				<ApiKeyCard
					key="api-keys"
					index="04.3"
					title={t.agents.cards.apiKeys.title}
					description={t.agents.cards.apiKeys.description}
					href="/docs/plugins/api-key"
				/>,
			],
		},
		{
			id: "provider",
			number: "05",
			name: t.provider.name,
			title: t.provider.title,
			intro: t.provider.intro,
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
					title={t.provider.cards.oauth.title}
					description={t.provider.cards.oauth.description}
					href="/docs/plugins/oauth-provider"
				/>,
				<PqKeysCard
					key="pq"
					index="05.2"
					title={t.provider.cards.pq.title}
					description={t.provider.cards.pq.description}
					href="/docs/plugins/jwt#ml-dsa-44-ml-dsa-65-ml-dsa-87"
				/>,
				<WebhookOutboxCard
					key="webhooks"
					index="05.3"
					title={t.provider.cards.webhooks.title}
					description={t.provider.cards.webhooks.description}
					href="/docs/plugins/account-events"
				/>,
			],
		},
		{
			id: "protection",
			number: "06",
			name: t.protection.name,
			title: t.protection.title,
			intro: t.protection.intro,
			chips: ["captcha()", "admin()", "sentinel()"],
			href: "/docs/plugins/captcha",
			layout: "quadrant",
			tinted: true,
			cards: [
				<BotRadarCard
					key="captcha"
					index="06.1"
					title={t.protection.cards.captcha.title}
					description={t.protection.cards.captcha.description}
					href="/docs/plugins/captcha"
				/>,
				<AdminBanCard
					key="admin"
					index="06.2"
					title={t.protection.cards.admin.title}
					description={t.protection.cards.admin.description}
					href="/docs/plugins/admin"
				/>,
				<FraudLogCard
					key="sentinel"
					index="06.3"
					title={t.protection.cards.sentinel.title}
					description={t.protection.cards.sentinel.description}
					href="/docs/infrastructure/plugins/sentinel"
				/>,
			],
		},
	];
}

const EXTRA_PLUGINS = [
	"opsisidSignIn()",
	"i18n()",
	"additionalEmails()",
	"anonymous()",
	"lastLoginMethod()",
] as const;

/**
 * Second alternate landing page: Hero + runtime threshold, real `auth.ts` / `proxy.ts` / Iris UI
 * code showcase, sticky chapter wayfinder, aligned two-column & 2×2 quadrant chapters, and live UI.
 */
export default async function HomePage({
	params,
}: {
	params: Promise<LangParams>;
}) {
	const lang = resolveLang((await params).lang);
	const dictionary = getDictionary(lang);
	const t = dictionary.home;
	return (
		<>
			<JsonLd data={homeGraph(lang, dictionary.meta.description)} />
			<section className="relative isolate -mt-16 overflow-hidden pt-16">
				<div className="grid-paper absolute inset-0 -z-1" aria-hidden="true" />
				<div className="mx-auto grid max-w-[1120px] grid-cols-[1fr_1.05fr] items-center gap-14 px-8 pt-20 pb-24 max-[900px]:grid-cols-1 max-[900px]:gap-10 max-[900px]:px-5 max-[900px]:pt-12 max-[900px]:pb-16">
					<div className="grid gap-7">
						<p className="voice text-micro tracking-[0.1em] text-ink-2 uppercase">
							<span className="text-record" aria-hidden="true">
								●{" "}
							</span>
							{t.eyebrow}
						</p>
						<h1 className="display text-[58px] max-[900px]:text-[40px]">
							{t.title}
						</h1>
						<p className="max-w-[48ch] text-[17px] leading-[1.6] text-ink-2">
							{t.lead}
						</p>
						<div className="flex flex-wrap items-center gap-3">
							<Button href="/docs/installation" variant="primary" size="lg">
								{t.start.install}
							</Button>
							<Button href="#code" variant="secondary" size="lg">
								{t.seeCode}
							</Button>
						</div>
						<PackageCommand
							command="npm install entro-auth"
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
								key={item}
								className="grid gap-1 py-4 not-first:pl-6 max-[900px]:py-3.5 max-[900px]:not-first:pl-0"
							>
								<dt className="voice text-micro tracking-[0.1em] text-record uppercase">
									{t.stack[item].label}
								</dt>
								<dd className="m-0 text-sm text-ink-2">
									{t.stack[item].value}
								</dd>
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
						{t.defaultsTitle}
					</h2>
					<Link
						href="/docs/reference/security"
						className="text-label text-accent-ink no-underline hover:underline"
					>
						{t.securityReference}
					</Link>
				</div>
				<div className="grid grid-cols-4 gap-3 max-[900px]:grid-cols-2 max-[560px]:grid-cols-1">
					{DEFAULTS.map((item, index) => (
						<Link
							key={item.key}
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
									{t.defaults[item.key].title}
								</span>
							</header>
							<p className="text-sm leading-body text-ink-2">
								{t.defaults[item.key].description}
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
							<span aria-hidden="true">● </span>
							{t.code.eyebrow}
						</p>
						<h2
							id="code-title"
							className="display text-[42px] max-[900px]:text-[32px]"
						>
							{t.code.title}
						</h2>
						<p className="text-[16px] leading-[1.6] text-ink-2">
							{t.code.lead}
						</p>
						<ul className="m-0 grid list-none gap-2.5 p-0 text-sm text-ink-2">
							<li className="flex items-baseline gap-2.5">
								<span className="text-record" aria-hidden="true">
									●
								</span>
								<span>
									{t.code.tables}{" "}
									<code className="voice rounded-chip border border-line bg-inset px-1.5 py-0.5 text-code-sm text-ink">
										npx @entro-auth/cli@latest
									</code>
								</span>
							</li>
							<li className="flex items-baseline gap-2.5">
								<span className="text-record" aria-hidden="true">
									●
								</span>
								<span>
									{t.code.blocks}{" "}
									<code className="voice rounded-chip border border-line bg-inset px-1.5 py-0.5 text-code-sm text-ink">
										@entro-auth/iris
									</code>
								</span>
							</li>
							<li className="flex items-baseline gap-2.5">
								<span className="text-record" aria-hidden="true">
									●
								</span>
								<span>{t.code.isolated}</span>
							</li>
						</ul>
						<div className="flex flex-wrap items-center gap-5 pt-1">
							<Link
								href="/docs/installation"
								className="flex w-fit items-center gap-1 text-label text-accent-ink no-underline hover:underline"
							>
								{t.code.installGuide}
								<ArrowUpRight size={14} aria-hidden="true" />
							</Link>
							<Link
								href="/docs/integrations/iris-ui"
								className="flex w-fit items-center gap-1 text-label text-accent-ink no-underline hover:underline"
							>
								{t.code.irisBlocks}
								<ArrowUpRight size={14} aria-hidden="true" />
							</Link>
						</div>
					</div>
					<CodeShowcase
						label={t.code.examples}
						tabs={[
							{
								id: "auth",
								label: "auth.ts",
								caption: t.code.captions.auth,
								panel: <Code code={AUTH_TS} lang="ts" title="auth.ts" />,
							},
							{
								id: "proxy",
								label: "proxy.ts",
								caption: t.code.captions.proxy,
								panel: <Code code={PROXY_TS} lang="ts" title="proxy.ts" />,
							},
							{
								id: "sign-in",
								label: "sign-in/page.tsx",
								caption: t.code.captions.signIn,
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

			<ChapterNav items={navItems(t)} label={t.chapterNav} />

			{chapters(t.chapters).map((chapter) => (
				<LandingChapterSection
					key={chapter.id}
					chapter={chapter}
					readDocs={t.readDocs}
				/>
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
								<span aria-hidden="true">● </span>
								{t.liveUi.eyebrow}
							</p>
							<h2
								id="live-ui-title"
								className="display text-[40px] max-[900px]:text-[30px]"
							>
								{t.liveUi.title}
							</h2>
						</div>
						<p className="voice inline-flex items-center gap-2 rounded-full border border-line-strong bg-surface px-3.5 py-1.5 text-code-sm text-ink-2">
							<span className="size-1.5 rounded-full bg-accent" />
							{t.liveUi.hint} <span className="text-ink">314159</span>
						</p>
					</div>

					<Capabilities />

					<div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-card border border-line bg-surface px-6 py-4">
						<div className="flex flex-wrap items-center gap-2 text-sm text-ink-2">
							<span className="font-medium text-ink">{t.liveUi.alsoInBox}</span>
							{EXTRA_PLUGINS.map((plugin) => (
								<code
									key={plugin}
									className="voice rounded-chip border border-line bg-inset px-1.5 py-0.5 text-code-sm text-ink-2"
								>
									{plugin}
								</code>
							))}
							<span>{t.liveUi.andMore}</span>
						</div>
						<Link
							href="/docs/plugins"
							className="flex items-center gap-1 text-label font-medium text-accent-ink no-underline hover:underline"
						>
							{t.liveUi.browsePlugins}
							<ArrowUpRight size={14} aria-hidden="true" />
						</Link>
					</div>
				</div>
			</section>

			<section className="border-t border-line bg-surface/40">
				<div className="mx-auto grid max-w-[1120px] justify-items-start gap-6 px-8 py-24 max-[900px]:px-5 max-[900px]:py-16">
					<p className="voice text-micro tracking-[0.1em] text-record uppercase">
						{t.start.eyebrow}
					</p>
					<h2 className="display max-w-[18ch] text-[52px] max-[900px]:text-[36px]">
						{t.start.title}
					</h2>
					<div className="flex flex-wrap gap-3">
						<Button href="/docs/installation" variant="primary" size="lg">
							{t.start.install}
						</Button>
						<Button href="/docs/comparison" variant="secondary" size="lg">
							{t.start.compare}
						</Button>
						<Button href={site.github} variant="secondary" size="lg">
							{t.start.github}
						</Button>
					</div>
				</div>
			</section>
		</>
	);
}

export async function generateMetadata({
	params,
}: {
	params: Promise<LangParams>;
}): Promise<Metadata> {
	const lang = resolveLang((await params).lang);
	const { meta } = getDictionary(lang);
	return createMetadata({
		title: { absolute: meta.title },
		description: meta.description,
		alternates: getAlternates("/", lang),
	});
}

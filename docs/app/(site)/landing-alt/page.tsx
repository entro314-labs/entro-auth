import type { Metadata } from "next";
import { AdminBanCard } from "@/components/examples/admin-ban";
import { AgentAccessCard } from "@/components/examples/agent-access";
import { ApiKeyCard } from "@/components/examples/api-key";
import { BotRadarCard } from "@/components/examples/bot-radar";
import { EdgeClaimsCard } from "@/components/examples/edge-claims";
import { FingerprintScanCard } from "@/components/examples/fingerprint-scan";
import { FraudLogCard } from "@/components/examples/fraud-log";
import { KeyholeUnlockCard } from "@/components/examples/keyhole-unlock";
import { MagicLinkCard } from "@/components/examples/magic-link";
import { McpAuthCard } from "@/components/examples/mcp-auth";
import { OauthProviderCard } from "@/components/examples/oauth-provider";
import { OrgRolesCard } from "@/components/examples/org-roles";
import { OtpEntryCard } from "@/components/examples/otp-entry";
import { PqKeysCard } from "@/components/examples/pq-keys";
import { SessionDeviceCard } from "@/components/examples/session-device";
import { SmsCodeCard } from "@/components/examples/sms-code";
import { SocialSignInCard } from "@/components/examples/social-sign-in";
import { SsoDomainCard } from "@/components/examples/sso-domain";
import { WaitlistInviteCard } from "@/components/examples/waitlist-invite";
import { WebhookOutboxCard } from "@/components/examples/webhook-outbox";
import { Button } from "@/components/iris/button/button";
import { PackageCommand } from "@/components/iris/package-command/package-command";
import { ChapterSection } from "@/components/landing-alt/chapters";
import type { Chapter } from "@/components/landing-alt/chapters";
import { Capabilities } from "@/components/landing/capabilities";
import { RequestLog } from "@/components/landing/request-log";
import { VaultDoor } from "@/components/landing/vault-door";
import { createMetadata } from "@/lib/metadata";
import { site } from "@/lib/site";

export const metadata: Metadata = createMetadata({
	title: "Alternate landing",
	description: "An alternate landing page, in preview.",
	robots: { index: false, follow: false },
});

/**
 * The story, in the order one person meets it: they sign in, stay signed in, bring their team, hand
 * work to agents, use other apps that trust yours, and the wrong people are kept out. Each feature is
 * shown once. Every line of copy comes from the differentiators, the plugin ledger or the docs page it
 * links to.
 */
const chapters: Chapter[] = [
	{
		id: "sign-in",
		name: "Sign in",
		title: "Passkeys first, and a second factor that holds.",
		intro:
			"Sign up with a passkey and no password, use one as the second factor, and require two-factor on social sign-in, magic links and email codes too, not only on passwords.",
		href: "/docs/plugins/passkey",
		cells: [
			{
				span: 4,
				card: (
					<FingerprintScanCard
						key="passkey"
						title="Passkeys"
						description="Sign up with a passkey and no password, or use one as the second factor. Passkeys prefer ML-DSA-44 where the server can verify it."
						href="/docs/plugins/passkey"
					/>
				),
			},
			{
				span: 2,
				card: (
					<OtpEntryCard
						key="2fa"
						title="Two-factor, everywhere"
						description="Require the second factor on social sign-in, magic links and email codes too, not only on passwords."
						href="/docs/plugins/2fa"
					/>
				),
			},
			{
				span: 2,
				card: (
					<KeyholeUnlockCard
						key="password"
						title="Passwords"
						description="Email and password when you want them, with passwords from known breaches refused through Have I Been Pwned."
						href="/docs/authentication/email-password"
					/>
				),
			},
			{
				span: 2,
				card: (
					<MagicLinkCard
						key="magic-link"
						title="Magic links"
						description="Sign-in links by email, used once and valid for five minutes by default."
						href="/docs/plugins/magic-link"
					/>
				),
			},
			{
				span: 3,
				card: (
					<SmsCodeCard
						key="codes"
						title="Email and SMS codes"
						description="One-time codes for sign-in and verification, sent by email or by text message."
						href="/docs/plugins/email-otp"
					/>
				),
			},
			{
				span: 3,
				card: (
					<SocialSignInCard
						key="social"
						title="Social sign-in"
						description="Sign in with GitHub, Google, Apple and the other providers, and link them to one account."
						href="/docs/concepts/oauth"
					/>
				),
			},
		],
	},
	{
		id: "sessions",
		name: "Stay signed in",
		title: "Sessions that answer before your routes run.",
		intro:
			"See every device a person is signed in on and revoke any one of them. The signed cookie cache carries claims such as their organization role, so code before your routes decides without a database query.",
		href: "/docs/concepts/session-management",
		cells: [
			{
				span: 4,
				card: (
					<SessionDeviceCard
						key="sessions"
						title="Sessions and devices"
						description="List the devices a person is signed in on, revoke any one of them, and hold several accounts in one browser."
						href="/docs/concepts/session-management"
					/>
				),
			},
			{ span: 6, card: <EdgeClaimsCard key="claims" /> },
		],
	},
	{
		id: "teams",
		name: "Teams",
		title: "Organizations, with the roles you define.",
		intro:
			"Roles you define in code, enforced on every route. Each organization can sign in through its own identity provider, and sign-up can stay closed to anyone you have not invited.",
		href: "/docs/plugins/organization",
		cells: [
			{
				span: 4,
				card: (
					<OrgRolesCard
						key="roles"
						title="Organizations and roles"
						description="Roles you define in code, enforced on every route; a new member gets exactly their role's permissions."
						href="/docs/plugins/organization"
					/>
				),
			},
			{ span: 3, card: <SsoDomainCard key="sso" /> },
			{ span: 3, card: <WaitlistInviteCard key="waitlist" /> },
		],
	},
	{
		id: "agents",
		name: "Agents and MCP",
		title: "Give agents scoped, approved access.",
		intro:
			"Describe what your service can do. An agent asks for a capability, a person approves it, and your handler runs only inside that grant. For MCP clients, your app is the authorization server.",
		href: "/docs/plugins/agent-auth",
		cells: [
			{
				span: 4,
				card: (
					<AgentAccessCard
						key="agent"
						title="Agent capabilities"
						description="An agent asks for a capability, a person approves it through device authorization or CIBA, and your handler runs only what was granted."
						href="/docs/plugins/agent-auth"
					/>
				),
			},
			{ span: 3, card: <McpAuthCard key="mcp" /> },
			{
				span: 3,
				card: (
					<ApiKeyCard
						key="api-keys"
						title="API keys"
						description="Keys with permissions, rate limits and expiry, for the scripts and services that call your API."
						href="/docs/plugins/api-key"
					/>
				),
			},
		],
	},
	{
		id: "provider",
		name: "Other apps",
		title: "Let other apps sign in with yours.",
		intro:
			"Run your own OAuth 2.1 and OpenID provider with DPoP-bound tokens and pushed authorization requests. Sign its tokens with ML-DSA beside EdDSA today, and tell the apps that trust you when a session ends.",
		href: "/docs/plugins/oauth-provider",
		cells: [
			{ span: 4, card: <OauthProviderCard key="oauth" /> },
			{ span: 3, card: <PqKeysCard key="pq" /> },
			{ span: 3, card: <WebhookOutboxCard key="webhooks" /> },
		],
	},
	{
		id: "protection",
		name: "Keep abuse out",
		title: "Refuse the bots, act on the rest.",
		intro:
			"Captcha on the routes you choose, bans and impersonation for your admins, and Sentinel's abuse checks, in development for Entro Auth Infrastructure.",
		href: "/docs/plugins/captcha",
		cells: [
			{
				span: 4,
				card: (
					<BotRadarCard
						key="captcha"
						title="Captcha"
						description="Turnstile, reCAPTCHA, hCaptcha or CaptchaFox on the routes you choose; a reCAPTCHA v3 score under 0.5 is refused by default."
						href="/docs/plugins/captcha"
					/>
				),
			},
			{ span: 3, card: <AdminBanCard key="admin" /> },
			{
				span: 3,
				card: (
					<FraudLogCard
						key="sentinel"
						title="Sentinel · in development"
						description="Credential stuffing, impossible travel and free-trial abuse, each blocked and logged. Sample data."
						href="/docs/infrastructure/plugins/sentinel"
					/>
				),
			},
		],
	},
];

/** An alternate landing page: the hero, then one chapter per step of the story. Preview only. */
export default function LandingAltPage() {
	return (
		<>
			<section className="relative isolate -mt-16 overflow-hidden pt-16">
				<div className="grid-paper absolute inset-0 -z-1" aria-hidden="true" />
				<div className="mx-auto grid max-w-[1120px] grid-cols-[1fr_1.05fr] items-center gap-14 px-8 pt-20 pb-20 max-[900px]:grid-cols-1 max-[900px]:gap-10 max-[900px]:px-5 max-[900px]:pt-12">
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
						<p className="max-w-[46ch] text-[17px] leading-[1.6] text-ink-2">
							Sign-in, sessions, organizations and agent access as a TypeScript
							library. It runs on your server and keeps every record in your
							database.
						</p>
						<div className="flex flex-wrap items-center gap-3">
							<Button href="/docs/installation" variant="primary" size="lg">
								Get started
							</Button>
							<Button href="#sign-in" variant="secondary" size="lg">
								See how it works
							</Button>
						</div>
						<PackageCommand
							command="npm install @entro314labs/entro-auth"
							className="max-w-[460px]"
						/>
					</div>
					<VaultDoor>
						<RequestLog />
					</VaultDoor>
				</div>
			</section>

			{chapters.map((chapter, i) => (
				<ChapterSection key={chapter.id} chapter={chapter} position={i} />
			))}

			<section
				aria-labelledby="try-title"
				className="mx-auto max-w-[1120px] px-8 pb-20 max-[900px]:px-5"
			>
				<div className="mb-6 flex items-baseline justify-between gap-4 border-b border-line pb-3">
					<h2 id="try-title" className="voice text-[20px] text-ink">
						Try the real components
					</h2>
					<span className="voice text-code-sm text-ink-3 max-[600px]:hidden">
						sign-in, roles, agents and the CLI, live
					</span>
				</div>
				<Capabilities />
			</section>

			<section className="border-t border-line">
				<div className="mx-auto grid max-w-[1120px] justify-items-start gap-6 px-8 py-20 max-[900px]:px-5">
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
						<Button href="/docs/plugins" variant="secondary" size="lg">
							Browse all plugins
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

import type { Metadata } from "next";
import Link from "next/link";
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
import {
	ChapterIndex,
	ChapterSection,
} from "@/components/landing-alt/chapters";
import type { Chapter } from "@/components/landing-alt/chapters";
import { AgentsBand } from "@/components/landing/agents-band";
import { Capabilities } from "@/components/landing/capabilities";
import { DashboardPreview } from "@/components/landing/dashboard-preview";
import { PostQuantum } from "@/components/landing/post-quantum";
import { RequestLog } from "@/components/landing/request-log";
import { VaultDoor } from "@/components/landing/vault-door";
import { createMetadata } from "@/lib/metadata";
import { site } from "@/lib/site";

export const metadata: Metadata = createMetadata({
	title: "Entro Auth",
	description: "An alternate landing page, in preview.",
	robots: { index: false, follow: false },
});

/**
 * The chapters, in the order the owner ranked what sets Entro Auth apart (see
 * components/landing/differentiators.tsx), with the features from the plugin ledger folded into the
 * chapter they belong to. Every line of copy comes from a differentiator, the ledger or the docs page
 * it links to.
 */
const chapters: Chapter[] = [
	{
		id: "post-quantum",
		index: "01",
		name: "Post-quantum",
		title: "Sign with ML-DSA today.",
		href: "/docs/plugins/jwt#ml-dsa-44-ml-dsa-65-ml-dsa-87",
		band: <PostQuantum />,
		cards: [<PqKeysCard key="01.1" index="01.1" />],
		bridge:
			"Signed tokens are also what agents carry when they act for someone.",
	},
	{
		id: "agents",
		index: "02",
		name: "Agents and MCP",
		title: "Give agents scoped, approved access.",
		href: "/docs/plugins/agent-auth",
		band: <AgentsBand />,
		cards: [
			<AgentAccessCard
				key="02.1"
				index="02.1"
				title="Agent capabilities"
				description="An agent asks for a capability, a person approves it here or on another device with CIBA, and your handler runs only what was granted."
				href="/docs/plugins/agent-auth"
			/>,
			<McpAuthCard key="02.2" index="02.2" />,
			<ApiKeyCard
				key="02.3"
				index="02.3"
				title="API keys"
				description="Keys with permissions, rate limits and expiry, for the scripts and services that call your API."
				href="/docs/plugins/api-key"
			/>,
		],
		bridge: "Agents act for people, and people still have to sign in.",
	},
	{
		id: "passkeys",
		index: "03",
		name: "Passkeys and second factors",
		title: "Passkeys first, and a second factor that holds.",
		intro:
			"Sign up with a passkey and no password, use a passkey as the second factor, and require two-factor on social sign-in, magic links and email codes too, not only passwords.",
		keys: [
			"passkey()",
			"twoFactor({ enforceOn })",
			"magicLink()",
			"emailOTP()",
			"phoneNumber()",
			"haveIBeenPwned()",
		],
		href: "/docs/plugins/2fa",
		cards: [
			<FingerprintScanCard
				key="03.1"
				index="03.1"
				title="Passkeys"
				description="Sign up with a passkey and no password, or use one as the second factor. Passkeys prefer ML-DSA-44 where the server can verify it."
				href="/docs/plugins/passkey"
			/>,
			<OtpEntryCard
				key="03.2"
				index="03.2"
				title="Two-factor, everywhere"
				description="Require the second factor on social sign-in, magic links and email codes too, not only on passwords."
				href="/docs/plugins/2fa"
			/>,
			<KeyholeUnlockCard
				key="03.3"
				index="03.3"
				title="Passwords"
				description="Email and password when you want them, with passwords from known breaches refused through Have I Been Pwned."
				href="/docs/authentication/email-password"
			/>,
			<MagicLinkCard
				key="03.4"
				index="03.4"
				title="Magic links"
				description="Sign-in links by email, used once and valid for five minutes by default."
				href="/docs/plugins/magic-link"
			/>,
			<SmsCodeCard
				key="03.5"
				index="03.5"
				title="Email and SMS codes"
				description="One-time codes for sign-in and verification, sent by email or by text message."
				href="/docs/plugins/email-otp"
			/>,
			<SocialSignInCard
				key="03.6"
				index="03.6"
				title="Social sign-in"
				description="Sign in with GitHub, Google, Apple and the other providers, and link them to one account."
				href="/docs/concepts/oauth"
			/>,
		],
		bridge: "Each of these screens is a component you own.",
	},
	{
		id: "ui",
		index: "04",
		name: "UI you own",
		title: "Sign-in and account UI you own.",
		intro:
			"Typed handlers connect Iris UI's sign-in, sign-up, account security and organization blocks to your client. The components live in your repo; error messages come in 23 languages. One command writes the tables your plugins need.",
		keys: [
			"@entro314labs/entro-auth-iris",
			"i18n()",
			"npx @entro314labs/entro-auth-cli@latest generate",
		],
		href: "/docs/integrations/iris-ui",
		live: <Capabilities />,
		bridge: "Your app can also be the one other apps sign in with.",
	},
	{
		id: "oauth-provider",
		index: "05",
		name: "OAuth provider",
		title: "Your own OAuth 2.1 and OpenID provider.",
		intro:
			"Let other apps sign in with yours, with DPoP-bound tokens, pushed authorization requests, token exchange, CIBA, pairwise subjects and front- and back-channel logout.",
		keys: ["oauthProvider()"],
		href: "/docs/plugins/oauth-provider",
		cards: [<OauthProviderCard key="05.1" index="05.1" />],
		bridge: "Once someone is signed in, every request asks who they are.",
	},
	{
		id: "edge",
		index: "06",
		name: "Fast at the edge",
		title: "Sessions that answer before your routes run.",
		intro:
			"Keep derived claims such as the active organization role in the signed cookie cache, skip session requests for anonymous visitors, and run a fresh instance per request on Cloudflare Workers.",
		keys: [
			"cookieCache.claims",
			"sessionHint()",
			"perRequest()",
			"multiSession()",
		],
		href: "/docs/guides/production-patterns",
		cards: [
			<EdgeClaimsCard key="06.1" index="06.1" />,
			<SessionDeviceCard
				key="06.2"
				index="06.2"
				title="Sessions and devices"
				description="List the devices a person is signed in on, revoke any one of them, and hold several accounts in one browser."
				href="/docs/concepts/session-management"
			/>,
		],
		bridge:
			"With people and sessions in place, the rest is the product around them.",
	},
	{
		id: "saas",
		index: "07",
		name: "SaaS building blocks",
		title: "SaaS building blocks, built in.",
		intro:
			"Organizations with roles you define in code and single sign-on per organization. Sign in with an EU eID through OpsisID, run side effects after a write with an outbox, send account events as Standard Webhooks, open sign-up by invitation, and give users several emails.",
		keys: [
			"organization()",
			"sso()",
			"opsisidSignIn()",
			"outbox()",
			"accountEvents()",
			"waitlist()",
			"additionalEmails()",
		],
		href: "/docs/plugins",
		cards: [
			<OrgRolesCard
				key="07.1"
				index="07.1"
				title="Organizations and roles"
				description="Roles you define in code, enforced on every route; a new member gets exactly their role's permissions."
				href="/docs/plugins/organization"
			/>,
			<SsoDomainCard key="07.2" index="07.2" />,
			<WaitlistInviteCard key="07.3" index="07.3" />,
			<WebhookOutboxCard key="07.4" index="07.4" />,
		],
		bridge: "And when someone should not get in, you see it and act on it.",
	},
	{
		id: "protection",
		index: "08",
		name: "Keep abuse out",
		title: "Refuse the bots, act on the rest.",
		intro:
			"Captcha on the routes you choose, bans and impersonation for your admins. Sentinel, in development for Entro Auth Infrastructure, adds credential stuffing, impossible travel and free-trial abuse checks.",
		keys: ["captcha()", "admin()", "sentinel()"],
		href: "/docs/plugins/captcha",
		cards: [
			<BotRadarCard
				key="08.1"
				index="08.1"
				title="Captcha"
				description="Turnstile, reCAPTCHA, hCaptcha or CaptchaFox on the routes you choose; a reCAPTCHA v3 score under 0.5 is refused by default."
				href="/docs/plugins/captcha"
			/>,
			<AdminBanCard key="08.2" index="08.2" />,
			<FraudLogCard
				key="08.3"
				index="08.3"
				title="Sentinel · in development"
				description="Credential stuffing, impossible travel and free-trial abuse, each blocked and logged. Sample data."
				href="/docs/infrastructure/plugins/sentinel"
			/>,
		],
		live: (
			<div className="grid gap-5">
				<p className="max-w-[60ch] text-[15px] leading-body text-ink-2">
					Entro Auth Infrastructure is a hosted dashboard for the same records:
					users, sessions, organizations, sign-in activity and audit logs. It is
					in development; this preview uses sample data.
				</p>
				<DashboardPreview />
			</div>
		),
	},
];

/** An alternate landing page: the hero, then one chapter per thing that sets Entro Auth apart. Preview only. */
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
							<Button href="#post-quantum" variant="secondary" size="lg">
								Take the tour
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

			<nav
				aria-label="What sets it apart"
				className="mx-auto max-w-[1120px] px-8 pb-24 max-[900px]:px-5"
			>
				<div className="mb-2 flex items-baseline justify-between gap-4 border-b border-line pb-3">
					<h2 className="voice text-[20px] text-ink">
						What sets it apart, in order
					</h2>
					<Link
						href="/docs/comparison"
						className="text-label text-accent-ink no-underline"
					>
						Compare
					</Link>
				</div>
				<ChapterIndex chapters={chapters} />
			</nav>

			{chapters.map((chapter, i) => (
				<ChapterSection
					key={chapter.id}
					chapter={chapter}
					next={chapters[i + 1]}
				/>
			))}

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

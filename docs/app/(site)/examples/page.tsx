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
import { createMetadata } from "@/lib/metadata";

export const metadata: Metadata = createMetadata({
	title: "Motion studies",
	description:
		"Animated illustrations for Entro Auth's feature pages, in preview.",
	robots: { index: false, follow: false },
});

/** A preview page for animated feature illustrations. Not linked from the site or listed in the sitemap. */
export default function ExamplesPage() {
	return (
		<div className="mx-auto max-w-[1120px] px-8 pt-16 pb-24 max-[900px]:px-5">
			<header className="mb-10 grid max-w-[60ch] gap-4">
				<p className="voice text-micro tracking-[0.1em] text-ink-2 uppercase">
					<span className="text-record" aria-hidden="true">
						●{" "}
					</span>
					Examples · preview
				</p>
				<h1 className="display text-[52px] max-[900px]:text-[38px]">
					Motion studies
				</h1>
				<p className="text-[17px] leading-[1.6] text-ink-2">
					Feature illustrations that play once as they scroll into view, again
					when you hover them, and on Play. With reduced motion turned on, each
					one shows its finished state.
				</p>
			</header>
			<h2 className="sr-only">Studies</h2>
			<div
				data-theme="dark"
				className="grid grid-cols-2 gap-3 rounded-[32px] bg-page p-3 text-ink max-[900px]:grid-cols-1"
			>
				<FingerprintScanCard />
				<KeyholeUnlockCard />
				<OtpEntryCard />
				<BotRadarCard />
				<SessionDeviceCard />
				<MagicLinkCard />
				<SmsCodeCard />
				<ApiKeyCard />
				<SocialSignInCard />
				<FraudLogCard />
				<OrgRolesCard />
				<AgentAccessCard />
				<PqKeysCard />
				<OauthProviderCard />
				<EdgeClaimsCard />
				<WebhookOutboxCard />
				<SsoDomainCard />
				<McpAuthCard />
				<AdminBanCard />
				<WaitlistInviteCard />
			</div>
		</div>
	);
}

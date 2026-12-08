import { Code } from "@/components/docs/highlight";
import { Badge } from "@/components/iris/badge/badge";
import { Button } from "@/components/iris/button/button";
import { PackageCommand } from "@/components/iris/package-command/package-command";
import { Link } from "@/components/locale-link";
import type { Dictionary } from "@/lib/dictionaries";
import { site } from "@/lib/site";

const example = `import { DatabaseSync } from "node:sqlite"
import { entroAuth } from "@entro314labs/entro-auth"
import { jwt, organization, twoFactor } from "@entro314labs/entro-auth/plugins"
import { passkey } from "@entro314labs/entro-auth-passkey"

export const auth = entroAuth({
	database: new DatabaseSync("auth.db"),
	emailAndPassword: { enabled: true },
	plugins: [jwt(), twoFactor(), organization(), passkey({ secondFactor: true })],
})`;

type FrameworkWords = Dictionary["products"]["framework"];
type GroupKey = keyof FrameworkWords["groups"];

/** Feature groups, each item linked to the page that documents it. */
const groups = [
	{
		key: "signIn",
		swatch: "bg-ink",
		items: [
			["passkeys", "/docs/plugins/passkey"],
			["twoFactor", "/docs/plugins/2fa"],
			["passwords", "/docs/authentication/email-password"],
			["social", "/docs/concepts/oauth"],
			["eid", "/docs/plugins/opsisid"],
			["iris", "/docs/integrations/iris-ui"],
		],
	},
	{
		key: "identity",
		swatch: "bg-mark-amber",
		items: [
			["organizations", "/docs/plugins/organization"],
			["sso", "/docs/plugins/sso"],
			["oauthProvider", "/docs/plugins/oauth-provider"],
			["ciba", "/docs/plugins/ciba"],
			["agentAuth", "/docs/plugins/agent-auth"],
			["mcp", "/docs/plugins/mcp"],
		],
	},
	{
		key: "hardened",
		swatch: "bg-mark-deep",
		items: [
			["pq", "/docs/plugins/jwt"],
			["security", "/docs/reference/security"],
			["cookieCache", "/docs/concepts/session-management"],
			["drizzle", "/docs/adapters/drizzle"],
			["workers", "/docs/guides/cloudflare"],
			["outbox", "/docs/plugins/outbox"],
		],
	},
] as const satisfies ReadonlyArray<{
	key: GroupKey;
	swatch: string;
	items: ReadonlyArray<readonly [string, string]>;
}>;

/** The label of a group's item, by its key. */
function itemLabel(t: FrameworkWords, group: GroupKey, item: string): string {
	const items: Record<string, string> = t.groups[group].items;
	const label = items[item];
	if (label === undefined) throw new Error(`Missing label ${group}.${item}`);
	return label;
}

/** The framework tab: what the open-source library is, a first config, and what it includes. */
export function FrameworkContent({ t }: { t: FrameworkWords }) {
	return (
		<>
			<section className="mx-auto grid max-w-[1120px] grid-cols-[1fr_1fr] items-center gap-14 px-8 pt-14 pb-20 max-[900px]:grid-cols-1 max-[900px]:gap-10 max-[900px]:px-5 max-[900px]:pt-10">
				<div className="grid gap-7">
					<p className="voice text-micro tracking-[0.1em] text-ink-2 uppercase">
						<span className="text-record" aria-hidden="true">
							●{" "}
						</span>
						{t.eyebrow}
					</p>
					<h1 className="display text-[64px] max-[900px]:text-[42px]">
						{t.title}
					</h1>
					<p className="max-w-[46ch] text-[17px] leading-[1.6] text-ink-2">
						{t.lead}
					</p>
					<div className="flex flex-wrap gap-3">
						<Button href="/docs/introduction" variant="primary" size="lg">
							{t.readDocs}
						</Button>
						<Button href={site.github} variant="secondary" size="lg">
							{t.github}
						</Button>
					</div>
					<PackageCommand
						command="npm install @entro314labs/entro-auth"
						className="max-w-[460px]"
					/>
				</div>
				<div className="grid gap-3 rounded-window bg-canvas p-2 shadow-raised">
					<Code code={example} lang="ts" title="auth.ts" />
					<div className="grid gap-3 rounded-card bg-surface p-5">
						<div className="flex items-center justify-between gap-3">
							<span className="voice text-xs text-ink">{t.community}</span>
							<Badge tone="success" variant="soft" size="sm">
								{t.free}
							</Badge>
						</div>
						<ul className="flex flex-wrap gap-x-5 gap-y-2">
							{t.included.map((item) => (
								<li
									key={item}
									className="flex items-baseline gap-2 text-sm leading-body text-ink"
								>
									<span
										className="voice text-xs text-record"
										aria-hidden="true"
									>
										+
									</span>
									{item}
								</li>
							))}
						</ul>
					</div>
				</div>
			</section>

			<section className="mx-auto max-w-[1120px] px-8 pb-20 max-[900px]:px-5">
				<div className="mb-6 flex items-baseline justify-between gap-4 border-b border-line pb-3">
					<h2 className="voice text-[20px] text-ink">{t.includedTitle}</h2>
					<Link
						href="/docs/plugins"
						className="text-label text-accent-ink no-underline"
					>
						{t.allPlugins}
					</Link>
				</div>
				<div className="grid grid-cols-3 gap-3 max-[900px]:grid-cols-1">
					{groups.map((group, index) => (
						<article
							key={group.key}
							className="grid content-start gap-4 rounded-surface bg-surface p-6 shadow-card"
						>
							<header className="flex items-center gap-3 border-b border-line pb-4">
								<span className="voice text-xs text-record">
									{String(index + 1).padStart(2, "0")}
								</span>
								<span
									className={`size-3 rounded-[3px] ${group.swatch}`}
									aria-hidden="true"
								/>
								<h3 className="text-label font-semibold text-ink">
									{t.groups[group.key].title}
								</h3>
							</header>
							<ul className="grid">
								{group.items.map(([key, href]) => (
									<li
										key={key}
										className="border-b border-line last:border-b-0"
									>
										<Link
											href={href}
											className="flex items-baseline justify-between gap-3 py-2.5 text-sm leading-body text-ink no-underline hover:text-accent-ink"
										>
											{itemLabel(t, group.key, key)}
											<span
												className="voice text-xs text-ink-3"
												aria-hidden="true"
											>
												→
											</span>
										</Link>
									</li>
								))}
							</ul>
						</article>
					))}
				</div>
			</section>

			<section className="border-t border-line">
				<div className="mx-auto grid max-w-[1120px] grid-cols-[1fr_auto] items-end gap-8 px-8 py-20 max-[900px]:grid-cols-1 max-[900px]:px-5">
					<div className="grid gap-4">
						<p className="voice text-micro tracking-[0.1em] text-record uppercase">
							{t.infraEyebrow}
						</p>
						<h2 className="display max-w-[22ch] text-[44px] max-[900px]:text-[34px]">
							{t.infraTitle}
						</h2>
						<p className="max-w-[56ch] text-[15px] leading-body text-ink-2">
							{t.infraLead}
						</p>
					</div>
					<Button href="/products/infrastructure" variant="secondary" size="lg">
						{t.readInfra}
					</Button>
				</div>
			</section>
		</>
	);
}

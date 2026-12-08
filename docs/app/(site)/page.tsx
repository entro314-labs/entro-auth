import Link from "next/link";
import { Button } from "@/components/iris/button/button";
import { PackageCommand } from "@/components/iris/package-command/package-command";
import { Capabilities } from "@/components/landing/capabilities";
import { DashboardPreview } from "@/components/landing/dashboard-preview";
import { PluginLedger } from "@/components/landing/plugin-ledger";
import { RequestLog } from "@/components/landing/request-log";
import { VaultDoor } from "@/components/landing/vault-door";
import { site } from "@/lib/site";

function SectionHead({
	title,
	aside,
}: {
	title: string;
	aside?: React.ReactNode;
}) {
	return (
		<div className="mb-6 flex items-baseline justify-between gap-4 border-b border-line pb-3">
			<h2 className="voice text-[20px] text-ink">{title}</h2>
			{aside}
		</div>
	);
}

const defaults = [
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

export default function HomePage() {
	return (
		<>
			<section className="relative isolate -mt-16 overflow-hidden pt-16">
				<div className="grid-paper absolute inset-0 -z-1" aria-hidden="true" />
				<div className="mx-auto grid max-w-[1120px] grid-cols-[1fr_1.05fr] items-center gap-14 px-8 pt-20 pb-24 max-[900px]:grid-cols-1 max-[900px]:gap-10 max-[900px]:px-5 max-[900px]:pt-12">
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
							<Button href="/docs/plugins" variant="secondary" size="lg">
								Browse plugins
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

			<section
				className="mx-auto max-w-[1120px] px-8 pb-20 max-[900px]:px-5"
				aria-labelledby="defaults"
			>
				<SectionHead
					title="Safe when you change nothing"
					aside={
						<Link
							href="/docs/reference/security"
							className="text-label text-accent-ink no-underline"
						>
							Security reference
						</Link>
					}
				/>
				<h2 id="defaults" className="sr-only">
					Safe when you change nothing
				</h2>
				<div className="grid grid-cols-4 gap-3 max-[900px]:grid-cols-2 max-[560px]:grid-cols-1">
					{defaults.map((item, index) => (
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
				className="mx-auto max-w-[1120px] px-8 pb-20 max-[900px]:px-5"
				aria-labelledby="box"
			>
				<SectionHead
					title="What’s in the box"
					aside={
						<span className="voice text-code-sm text-ink-3 max-[600px]:hidden">
							try each one, it works
						</span>
					}
				/>
				<h2 id="box" className="sr-only">
					What’s in the box
				</h2>
				<Capabilities />
			</section>

			<section className="mx-auto max-w-[1120px] px-8 pb-20 max-[900px]:px-5">
				<SectionHead
					title="And the rest of the ledger"
					aside={
						<Link
							href="/docs/plugins"
							className="text-label text-accent-ink no-underline"
						>
							All plugins
						</Link>
					}
				/>
				<PluginLedger />
			</section>

			<section className="mx-auto max-w-[1120px] px-8 pb-24 max-[900px]:px-5">
				<SectionHead
					title="Watch it from a dashboard"
					aside={
						<Link
							href="/products/infrastructure"
							className="text-label text-accent-ink no-underline"
						>
							About Infrastructure
						</Link>
					}
				/>
				<p className="mb-6 max-w-[60ch] text-[15px] leading-body text-ink-2">
					Entro Auth Infrastructure is a hosted dashboard for the same records:
					users, sessions, organizations, sign-in activity and audit logs. It is
					in development; this preview uses sample data.
				</p>
				<DashboardPreview />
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
						<Button href={site.github} variant="secondary" size="lg">
							View on GitHub
						</Button>
					</div>
				</div>
			</section>
		</>
	);
}

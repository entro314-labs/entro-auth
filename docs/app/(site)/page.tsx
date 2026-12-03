import Link from "next/link";
import { Button } from "@/components/iris/button/button";
import { PackageCommand } from "@/components/iris/package-command/package-command";
import { AgentsBand } from "@/components/landing/agents-band";
import { Capabilities } from "@/components/landing/capabilities";
import { DashboardPreview } from "@/components/landing/dashboard-preview";
import { Differentiators } from "@/components/landing/differentiators";
import { PluginLedger } from "@/components/landing/plugin-ledger";
import { PostQuantum } from "@/components/landing/post-quantum";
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
						<p className="max-w-[46ch] text-[17px] leading-[1.6] text-ink-2">
							Sign-in, sessions, organizations and agent access as a TypeScript
							library. It runs on your server and keeps every record in your
							database.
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

			<section className="mx-auto max-w-[1120px] px-8 pb-24 max-[900px]:px-5">
				<SectionHead
					title="What sets it apart"
					aside={
						<Link
							href="/docs/comparison"
							className="text-label text-accent-ink no-underline"
						>
							Compare
						</Link>
					}
				/>
				<Differentiators />
			</section>

			<PostQuantum />

			<div className="h-24 max-[900px]:h-16" aria-hidden="true" />
			<AgentsBand />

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

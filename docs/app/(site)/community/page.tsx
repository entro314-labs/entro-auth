import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { CommunityAdaptersTable } from "@/components/community-adapters-table";
import { CommunityPluginsTable } from "@/components/community-plugins-table";
import { AvatarGroup } from "@/components/iris/avatar-group/avatar-group";
import { Button } from "@/components/iris/button/button";
import { Sparkline } from "@/components/iris/sparkline/sparkline";
import { getCommunityStats, getContributors } from "@/lib/community-stats";
import { createMetadata } from "@/lib/metadata";
import { site } from "@/lib/site";

export const metadata: Metadata = createMetadata({
	title: "Community",
	description:
		"The Entro Auth community: contributors, project stats, and community plugins and adapters.",
});

export const revalidate = 21600; // Revalidate every 6 hours

const compact = new Intl.NumberFormat("en-US", {
	notation: "compact",
	maximumFractionDigits: 1,
});

function SectionHead({ title, aside }: { title: string; aside?: ReactNode }) {
	return (
		<div className="mb-6 flex items-baseline justify-between gap-4 border-b border-line pb-3">
			<h2 className="voice text-[20px] text-ink">{title}</h2>
			{aside}
		</div>
	);
}

function Stat({
	label,
	value,
	note,
}: {
	label: string;
	value: string;
	note: string;
}) {
	return (
		<div className="grid gap-1">
			<span className="voice text-micro tracking-[0.1em] text-ink-2 uppercase">
				{label}
			</span>
			<span className="display text-[40px] tabular-nums">{value}</span>
			<span className="text-sm leading-body text-ink-2">{note}</span>
		</div>
	);
}

/** Community: project stats, contributors, and the community plugin and adapter lists. */
export default async function CommunityPage() {
	const stats = await getCommunityStats();
	const contributors = getContributors();
	// The history is bucketed in sevens from six months back, so its last bucket is usually a partial week.
	const weekly = stats.npmWeeklyHistory.slice(0, -1);

	return (
		<>
			<section className="relative isolate -mt-16 overflow-hidden pt-16">
				<div className="grid-paper absolute inset-0 -z-1" aria-hidden="true" />
				<div className="mx-auto grid max-w-[1120px] grid-cols-[1fr_420px] items-center gap-14 px-8 pt-20 pb-24 max-[900px]:grid-cols-1 max-[900px]:gap-10 max-[900px]:px-5 max-[900px]:pt-12">
					<div className="grid gap-7">
						<p className="voice text-micro tracking-[0.1em] text-ink-2 uppercase">
							<span className="text-record" aria-hidden="true">
								●{" "}
							</span>
							Community
						</p>
						<h1 className="display text-[64px] max-[900px]:text-[42px]">
							Join the community, build together.
						</h1>
						<p className="max-w-[46ch] text-[17px] leading-[1.6] text-ink-2">
							Connect with developers building with Entro Auth. Report issues,
							propose changes and share the plugins and adapters you write.
						</p>
						<div className="flex flex-wrap gap-3">
							<Button href={site.github} variant="primary" size="lg">
								View on GitHub
							</Button>
							<Button
								href="/docs/reference/contributing"
								variant="secondary"
								size="lg"
							>
								Read the contributing guide
							</Button>
						</div>
					</div>

					<div className="grid divide-y divide-line rounded-window bg-surface p-6 shadow-raised *:py-5 *:first:pt-0 *:last:pb-0">
						{stats.npmDownloads > 0 ? (
							<div className="grid gap-3">
								<Stat
									label="npm downloads"
									value={compact.format(stats.npmDownloads)}
									note="in the last week"
								/>
								{weekly.length > 1 ? (
									<Sparkline
										data={weekly}
										label="Weekly downloads, last 6 months"
										width={360}
										height={56}
										area
									/>
								) : null}
							</div>
						) : null}
						{stats.githubStars > 0 ? (
							<div>
								<Stat
									label="GitHub stars"
									value={compact.format(stats.githubStars)}
									note="on entro314-labs/entro-auth"
								/>
							</div>
						) : null}
						<div className="grid gap-3">
							<Stat
								label="Contributors"
								value={String(stats.contributors)}
								note="people who committed since the fork from Better Auth"
							/>
							<AvatarGroup
								members={contributors.map((person) => ({
									name: person.login,
									src: person.avatar_url,
								}))}
								max={8}
								size="md"
								label="Contributors"
							/>
						</div>
					</div>
				</div>
			</section>

			<section className="mx-auto max-w-[1120px] px-8 pb-20 max-[900px]:px-5">
				<SectionHead
					title="Community plugins"
					aside={
						<Link
							href="/docs/guides/your-first-plugin"
							className="text-label text-accent-ink no-underline"
						>
							Write a plugin
						</Link>
					}
				/>
				<CommunityPluginsTable />
			</section>

			<section className="mx-auto max-w-[1120px] px-8 pb-24 max-[900px]:px-5">
				<SectionHead
					title="Community adapters"
					aside={
						<Link
							href="/docs/guides/create-a-db-adapter"
							className="text-label text-accent-ink no-underline"
						>
							Write an adapter
						</Link>
					}
				/>
				<CommunityAdaptersTable />
			</section>

			<section className="border-t border-line">
				<div className="mx-auto grid max-w-[1120px] grid-cols-[1fr_auto] items-end gap-8 px-8 py-20 max-[900px]:grid-cols-1 max-[900px]:px-5">
					<div className="grid gap-4">
						<p className="voice text-micro tracking-[0.1em] text-record uppercase">
							Contribute
						</p>
						<h2 className="display max-w-[20ch] text-[44px] max-[900px]:text-[34px]">
							Built a plugin or an adapter?
						</h2>
						<p className="max-w-[56ch] text-[15px] leading-body text-ink-2">
							Open a pull request to add it to these lists.
						</p>
					</div>
					<Button href={site.github} variant="secondary" size="lg">
						Open the repository
					</Button>
				</div>
			</section>
		</>
	);
}

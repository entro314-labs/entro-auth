import type { ReactNode } from "react";

import { AvatarGroup } from "../../avatar-group/avatar-group";
import { Chip } from "../../chip/chip";
import { ProgressRing } from "../../progress-ring/progress-ring";
import { Sparkline } from "../../sparkline/sparkline";
import { StatusPill } from "../../status-pill/status-pill";

export type FeatureBentoSize = "large" | "wide" | "tall" | "small";

export interface FeatureBentoItem {
	title: string;
	text: string;
	/** A short sentence-case label above the title. */
	eyebrow?: string;
	/** `large` spans two columns and two rows, `wide` two columns, `tall` two rows, `small` one cell. */
	size?: FeatureBentoSize;
	/** What the feature looks like, composed from components rather than a screenshot. */
	visual?: ReactNode;
}

/** Sample copy for CapyDB, managed Postgres with one isolated cell per project. */
export const featureBentoHeader = {
	index: "02",
	eyebrow: "Features",
	title: "Managed Postgres, one cell per project",
	description:
		"Direct and pooled connection strings, preview databases and nightly backups. The first month is free.",
};

const projects = [
	{
		name: "shop",
		storage: "4.2 GiB of 10 GiB",
		share: 0.42,
		state: "Ready",
		tone: "green",
	},
	{
		name: "api",
		storage: "2.6 GiB of 10 GiB",
		share: 0.26,
		state: "Ready",
		tone: "green",
	},
	{
		name: "myroomie",
		storage: "6.8 GiB of 10 GiB",
		share: 0.68,
		state: "Backing up",
		tone: "accent",
	},
	{
		name: "blog",
		storage: "0.3 GiB of 2 GiB",
		share: 0.15,
		state: "Paused",
		tone: "neutral",
	},
] as const;

/**
 * A day of connections on one project: busy in the afternoon, paused overnight, awake again by
 * morning.
 */
const connections = [6, 9, 14, 18, 16, 12, 7, 3, 0, 0, 0, 2, 8, 13, 18];

const team = [
	{ name: "Stelios Antoniou" },
	{ name: "Katerina Vlachou" },
	{ name: "Tomasz Wrona" },
	{ name: "Clara Weiss" },
	{ name: "Nefeli Kontou" },
];

const panel = "w-full rounded-control border border-line bg-page";

export const featureBentoItems: FeatureBentoItem[] = [
	{
		size: "large",
		eyebrow: "Cells",
		title: "Every project in its own cell",
		text: "Each project runs its own Postgres in an isolated cell, with direct and pooled connection strings and nothing shared with the project next door.",
		visual: (
			<ul className={`${panel} m-0 list-none divide-y divide-line-soft p-0`}>
				{projects.map((project) => (
					<li
						key={project.name}
						className="flex items-center gap-3 px-4 py-3 text-sm leading-body"
					>
						<ProgressRing
							progress={project.share}
							tone={project.tone === "neutral" ? "accent" : project.tone}
							size={22}
						/>
						<span className="min-w-0 flex-1">
							<span className="block font-code text-label text-ink">
								{project.name}
							</span>
							<span className="block text-xs text-ink-3">
								{project.storage}
							</span>
						</span>
						<StatusPill tone={project.tone}>{project.state}</StatusPill>
					</li>
				))}
			</ul>
		),
	},
	{
		size: "tall",
		eyebrow: "Pause when idle",
		title: "Wakes in 308 ms",
		text: "An idle cell pauses after 5\u00A0minutes and wakes on the next connection. The slowest wake in our benchmarks took 358\u00A0ms.",
		visual: (
			<div className={`${panel} p-4`}>
				<Sparkline
					data={connections}
					label="Connections"
					value="18"
					tone="success"
					height={96}
					interactive={false}
				/>
			</div>
		),
	},
	{
		size: "small",
		eyebrow: "Previews",
		title: "A database per pull request",
		text: "Clone shop for a branch in 10.2\u00A0s at 256\u00A0MB.",
		visual: (
			<div className="flex flex-wrap items-center gap-2">
				<Chip>pr-142</Chip>
				<StatusPill tone="accent">Expires in 18 h</StatusPill>
			</div>
		),
	},
	{
		size: "small",
		eyebrow: "Backups",
		title: "Restore to any second",
		text: "Point-in-time restore over the last 7\u00A0days on Ship.",
		visual: (
			<div className="flex flex-wrap items-center gap-2">
				<Chip>Nightly · 02:00</Chip>
				<StatusPill tone="green">Verified</StatusPill>
			</div>
		),
	},
	{
		size: "wide",
		eyebrow: "Versions",
		title: "Postgres 16 to 19",
		text: "Pick a version per project. 17 is the default, and 18 is first class.",
		visual: (
			<div className="flex flex-wrap items-center gap-2">
				<Chip>16</Chip>
				<Chip tone="accent">17 default</Chip>
				<Chip>18</Chip>
				<StatusPill tone="orange">19 beta</StatusPill>
			</div>
		),
	},
	{
		size: "wide",
		eyebrow: "Organization",
		title: "One plan for the whole team",
		text: "Projects live in an organization with one plan and one bill. A coding agent can set up the rest after one approval.",
		visual: (
			<div className="flex flex-wrap items-center gap-3">
				<AvatarGroup
					members={team}
					max={4}
					size="sm"
					label="Organization members"
				/>
				<Chip>claude-code@agent</Chip>
			</div>
		),
	},
];

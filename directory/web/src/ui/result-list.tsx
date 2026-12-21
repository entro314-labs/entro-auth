import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { Provider } from "../api";
import { motionTokens } from "../components/iris/lib/motion-tokens";
import { Skeleton } from "../components/iris/skeleton/skeleton";
import { absoluteTime, relativeTime } from "../format";
import { Link } from "../router";
import { routeHref } from "../routes";
import { ChangeBadges } from "./change-badges";
import { ProtocolBadges } from "./protocol-badges";
import { StatePill } from "./state-pill";

/**
 * One listing in a list of results. The whole row is a link to the listing
 * page; every value in it is the provider's own text, rendered as text.
 */
function ResultRow({
	provider,
	now,
	index,
	active = false,
	id,
}: {
	provider: Provider;
	now: number;
	index?: number;
	active?: boolean;
	id?: string;
}) {
	const checked = relativeTime(provider.directory.checked_at, now);
	return (
		<Link
			id={id}
			href={routeHref({ name: "listing", host: provider.directory.host })}
			data-active={active ? "true" : undefined}
			className="group grid gap-3 rounded-card border border-line bg-surface p-5 no-underline transition-[border-color,box-shadow,background-color] duration-fast ease-standard hover:border-line-strong hover:shadow-resting data-[active=true]:border-accent data-[active=true]:shadow-resting sm:p-6"
		>
			<div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
				<div className="grid min-w-0 gap-1">
					<h3 className="flex min-w-0 items-baseline gap-3 text-heading font-semibold text-ink">
						{index !== undefined && (
							<span
								className="voice text-micro text-record tabular-nums"
								aria-hidden="true"
							>
								{String(index + 1).padStart(2, "0")}
							</span>
						)}
						<span className="truncate group-hover:text-accent-ink">
							{provider.provider_name}
						</span>
					</h3>
					<p className="voice truncate text-xs text-ink-2">
						{provider.directory.host}
					</p>
				</div>
				<div className="flex flex-wrap items-center justify-end gap-1.5">
					<ChangeBadges directory={provider.directory} now={now} />
					<StatePill state={provider.directory.state} />
				</div>
			</div>
			{provider.description && (
				<p className="line-clamp-2 text-sm leading-body text-ink-2">
					{provider.description}
				</p>
			)}
			<div className="flex flex-wrap items-center justify-between gap-3">
				<ProtocolBadges
					modes={provider.modes}
					approvalMethods={provider.approval_methods}
				/>
				{checked && (
					<p className="voice text-micro text-ink-3">
						Checked{" "}
						<time
							dateTime={provider.directory.checked_at}
							title={absoluteTime(provider.directory.checked_at)}
						>
							{checked}
						</time>
					</p>
				)}
			</div>
		</Link>
	);
}

/** A list of results that animates rows in and out as the query changes. */
export function ResultList({
	providers,
	now,
	label,
	numbered = false,
	columns = false,
}: {
	providers: Provider[];
	now: number;
	label: string;
	numbered?: boolean;
	/** Two columns from the medium breakpoint up. */
	columns?: boolean;
}) {
	const reduced = useReducedMotion();
	return (
		<ol
			className={columns ? "grid gap-3 md:grid-cols-2" : "grid gap-3"}
			aria-label={label}
		>
			<AnimatePresence initial={false} mode="popLayout">
				{providers.map((provider, index) => (
					<motion.li
						key={provider.directory.host}
						layout={!reduced}
						initial={reduced ? false : { opacity: 0, y: 6 }}
						animate={{ opacity: 1, y: 0 }}
						exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
						transition={{
							duration: motionTokens.duration.standard,
							ease: [...motionTokens.ease.enter],
						}}
					>
						<ResultRow
							provider={provider}
							now={now}
							index={numbered ? index : undefined}
						/>
					</motion.li>
				))}
			</AnimatePresence>
		</ol>
	);
}

/** Placeholder rows while results load: the same height as a result. */
export function ResultSkeletons({ count = 3 }: { count?: number }) {
	return (
		<ul className="grid gap-3" aria-hidden="true">
			{Array.from({ length: count }, (_, i) => (
				<li
					key={i}
					className="rounded-card border border-line bg-surface p-5 sm:p-6"
				>
					<Skeleton lines={3} />
				</li>
			))}
		</ul>
	);
}

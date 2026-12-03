"use client";

import type { ReactNode } from "react";

import { useHoverTimeline } from "./use-hover-timeline";
import type { TimelineState } from "./use-hover-timeline";

/**
 * A motion study: an illustration that plays on hover (or the Play button) above its title and
 * description. The illustration is decorative and hidden from assistive tech.
 */
export function ExampleCard({
	index,
	title,
	description,
	duration,
	children,
}: {
	index: string;
	title: string;
	description: string;
	/** Length of the timeline in ms; the card stays active at least this long. */
	duration: number;
	children: (state: TimelineState) => ReactNode;
}) {
	const { state, run, play, hoverProps } = useHoverTimeline(duration);
	return (
		<article
			{...hoverProps}
			className="relative isolate flex flex-col overflow-hidden rounded-surface bg-canvas shadow-[inset_0_1px_0_oklch(1_0_0/0.04),inset_0_0_0_1px_var(--line)]"
		>
			<div
				aria-hidden="true"
				className="pointer-events-none relative h-60 overflow-hidden select-none"
			>
				<Backdrop active={state.active} />
				<div key={run} className="absolute inset-0">
					{children(state)}
				</div>
			</div>
			<div className="flex items-end justify-between gap-6 px-6 pb-6">
				<div className="grid gap-1.5">
					<p className="voice text-micro tracking-[0.1em] text-record">
						{index}
					</p>
					<h2 className="text-sm font-medium text-ink">{title}</h2>
					<p className="max-w-[40ch] text-sm leading-body text-ink-2">
						{description}
					</p>
				</div>
				<button
					type="button"
					onClick={play}
					className="voice flex-none rounded-full border border-line px-3 py-1.5 text-micro tracking-[0.08em] text-ink-2 uppercase transition-colors duration-fast hover:border-line-strong hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
				>
					Play<span className="sr-only"> {title}</span>
				</button>
			</div>
		</article>
	);
}

/** A dot grid under every illustration that brightens while the card is active. */
function Backdrop({ active }: { active: boolean }) {
	return (
		<div
			className="absolute inset-0 transition-opacity duration-500"
			style={{
				opacity: active ? 0.9 : 0.4,
				backgroundImage:
					"radial-gradient(oklch(1 0 0 / 0.09) 1px, transparent 1px)",
				backgroundSize: "12px 12px",
				maskImage:
					"radial-gradient(ellipse 55% 70% at 50% 38%, #000 10%, transparent 75%)",
			}}
		/>
	);
}

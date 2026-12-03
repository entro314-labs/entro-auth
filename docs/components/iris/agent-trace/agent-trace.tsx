"use client";

import { Check, ChevronDown, CircleAlert, Sparkle } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { TargetAndTransition, Variants } from "motion/react";
import { useId, useState } from "react";
import type { ReactNode } from "react";

import { Chip } from "../chip/chip";
import { motionTokens } from "../lib/motion-tokens";
import { cn } from "../lib/utils";
import { ProgressRing } from "../progress-ring/progress-ring";
import { TextShimmer } from "../text-shimmer/text-shimmer";

/** Reasoning the agent wrote between its tool calls. */
export interface AgentTraceReasoning {
	kind: "reasoning";
	id: string;
	text: string;
	/** Still arriving: the header says "Thinking" while it does. */
	streaming?: boolean;
}

/** One tool call. */
export interface AgentTraceTool {
	kind: "tool";
	id: string;
	/** Past-tense verb shown before the chip and counted in the summary, such as "Read" or "Searched". */
	verb: string;
	/** What the header says while this step runs, such as "Reading a document". Defaults to "Working". */
	activeLabel?: string;
	/** What the step worked on, shown in a chip: a path, a query, a document title. */
	chip?: string;
	/**
	 * Counts the step in the summary with a noun ("read 2 documents"); without one the summary counts
	 * times ("searched once").
	 */
	noun?: { one: string; other: string };
	status: "running" | "done" | "failed";
	/** Why a failed step failed, shown under it. */
	error?: string;
	/** How long the step took, in milliseconds. */
	durationMs?: number;
	/** Tokens the step used. */
	tokens?: number;
	/** What the step returned, shown when the reader expands the row. */
	detail?: ReactNode;
}

export type AgentTraceItem = AgentTraceReasoning | AgentTraceTool;

export interface AgentTraceProps {
	/** The run's reasoning and tool calls in the order they happened. */
	items: AgentTraceItem[];
	/**
	 * Whether the run is still going. Defaults to whether any step is running or any reasoning is
	 * streaming; pass it to cover the gap between steps.
	 */
	running?: boolean;
	/**
	 * Start open (or closed) regardless of the run. By default the trace opens while it runs and
	 * folds once it settles.
	 */
	defaultOpen?: boolean;
	className?: string;
}

const counted = (count: number, noun?: { one: string; other: string }) =>
	noun
		? `${count} ${count === 1 ? noun.one : noun.other}`
		: count === 1
			? "once"
			: `${count} times`;

/**
 * What a trace says in its header: `activity` names the step in flight (null once nothing runs),
 * `summary` counts what was done. Steps are grouped by verb in the order they first appear; failed
 * steps are counted on their own so the summary never claims them.
 *
 * @example
 *   summarizeTrace([read, read, search]).summary // "Read 2 documents · searched once"
 *   summarizeTrace([read, failedQuery]).summary // "Read 1 document · 1 step failed"
 *   summarizeTrace([reasoningStreaming]).activity // "Thinking"
 */
export function summarizeTrace(items: readonly AgentTraceItem[]): {
	activity: string | null;
	summary: string;
} {
	const active = items.find((item) =>
		item.kind === "tool" ? item.status === "running" : item.streaming,
	);
	const activity = active
		? active.kind === "reasoning"
			? "Thinking"
			: (active.activeLabel ?? "Working")
		: null;
	const groups = new Map<
		string,
		{ verb: string; count: number; noun?: AgentTraceTool["noun"] }
	>();
	let failed = 0;
	let reasoned = false;
	for (const item of items) {
		if (item.kind === "reasoning") {
			reasoned = true;
		} else if (item.status === "failed") {
			failed += 1;
		} else if (item.status === "done") {
			const key = item.verb.toLowerCase();
			const group = groups.get(key);
			if (group) group.count += 1;
			else groups.set(key, { verb: key, count: 1, noun: item.noun });
		}
	}
	const parts = [...groups.values()].map(
		({ verb, count, noun }) => `${verb} ${counted(count, noun)}`,
	);
	if (failed > 0)
		parts.push(`${failed} ${failed === 1 ? "step" : "steps"} failed`);
	const sentence =
		parts.length > 0
			? parts.join(" · ")
			: reasoned
				? "thought it through"
				: "done";
	return {
		activity,
		summary: sentence.charAt(0).toUpperCase() + sentence.slice(1),
	};
}

const formatDuration = (ms: number) =>
	ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;

/**
 * Height follows the content on a spring that never overshoots; a closed panel leaves the
 * accessibility tree once it has folded.
 */
const panelOpen: TargetAndTransition = {
	height: "auto",
	opacity: 1,
	visibility: "visible",
};
const panelClosed: TargetAndTransition = {
	height: 0,
	opacity: 0,
	transitionEnd: { visibility: "hidden" },
};
const panel: Variants = {
	open: {
		...panelOpen,
		transition: {
			height: motionTokens.spring.smooth,
			opacity: {
				duration: motionTokens.duration.standard,
				ease: [...motionTokens.ease.enter],
			},
		},
	},
	closed: {
		...panelClosed,
		transition: {
			height: motionTokens.spring.smooth,
			opacity: {
				duration: motionTokens.duration.fast,
				ease: [...motionTokens.ease.standard],
			},
		},
	},
};
/** Reduced motion: the same end states in one step. */
const panelStill: Variants = {
	open: { ...panelOpen, transition: { duration: 0 } },
	closed: { ...panelClosed, transition: { duration: 0 } },
};
/**
 * A step that arrives while the trace is on screen rises in; steps present on the first render are
 * simply there.
 */
const rowIn: TargetAndTransition = {
	opacity: 0,
	y: 4,
	filter: `blur(${motionTokens.blur.subtle}px)`,
};
const rowShown: TargetAndTransition = {
	opacity: 1,
	y: 0,
	filter: "blur(0px)",
	transitionEnd: { filter: "none" },
};

function Reveal({
	open,
	id,
	children,
}: {
	open: boolean;
	id?: string;
	children: ReactNode;
}) {
	const reduced = useReducedMotion();
	return (
		<motion.div
			id={id}
			className="overflow-hidden"
			variants={reduced ? panelStill : panel}
			initial={false}
			animate={open ? "open" : "closed"}
		>
			{children}
		</motion.div>
	);
}

/**
 * Only text cut off by the clamp becomes a button; a short thought stays plain text. Re-checked
 * whenever the text box resizes.
 */
function measureClamp(setClamped: (clamped: boolean) => void) {
	return (node: HTMLElement | null) => {
		if (!node) return;
		const check = () => {
			if (!Object.hasOwn(node.dataset, "expanded"))
				setClamped(node.scrollHeight > node.clientHeight + 1);
		};
		check();
		const observer =
			typeof ResizeObserver === "undefined" ? null : new ResizeObserver(check);
		observer?.observe(node);
		return () => observer?.disconnect();
	};
}

function ReasoningRow({ item }: { item: AgentTraceReasoning }) {
	const [expanded, setExpanded] = useState(false);
	const [clamped, setClamped] = useState(false);
	const [measure] = useState(() => measureClamp(setClamped));
	// The clamp sits on an inner block so the row's padding never shows a sliver of the fourth line.
	const text = (
		<span
			ref={measure}
			data-expanded={expanded || undefined}
			className={cn("block", !expanded && "line-clamp-3")}
		>
			{item.text}
		</span>
	);
	const body =
		"block py-1 text-label leading-body whitespace-pre-wrap text-ink-2";
	return clamped || expanded ? (
		<button
			type="button"
			aria-expanded={expanded}
			onClick={() => setExpanded((value) => !value)}
			className={cn(
				body,
				"-mx-1.5 w-[calc(100%+12px)] rounded-control px-1.5 text-left transition-colors duration-fast ease-standard hover:bg-hover-2",
			)}
		>
			{text}
		</button>
	) : (
		<p className={cn(body, "m-0")}>{text}</p>
	);
}

function ToolRow({
	item,
	step,
	steps,
}: {
	item: AgentTraceTool;
	step: number;
	steps: number;
}) {
	const [open, setOpen] = useState(false);
	const detailId = useId();
	const running = item.status === "running";
	const failed = item.status === "failed";
	const hasDetail = item.detail !== undefined && item.detail !== null;
	const meta = [
		item.durationMs !== undefined ? formatDuration(item.durationMs) : null,
		item.tokens !== undefined
			? `${item.tokens.toLocaleString("en-US")} tokens`
			: null,
	]
		.filter(Boolean)
		.join(" · ");
	const status = running
		? `running, step ${step} of ${steps}`
		: failed
			? "failed"
			: "done";
	// A row with a result swaps its status glyph for a chevron on hover or focus, and keeps the chevron while open.
	const glyph = hasDetail
		? cn(
				"transition-opacity duration-fast ease-standard group-hover/row:opacity-0 group-focus-visible/row:opacity-0 motion-reduce:transition-none",
				open && "opacity-0",
			)
		: undefined;

	const content = (
		<>
			<span className="relative flex size-5 shrink-0 items-center justify-center text-ink-3">
				{running ? (
					<ProgressRing indeterminate tone="accent" size={20}>
						{step}
					</ProgressRing>
				) : failed ? (
					<CircleAlert
						size={15}
						strokeWidth={2.2}
						className={cn("text-red", glyph)}
						aria-hidden="true"
					/>
				) : (
					<Check
						size={14}
						strokeWidth={2.4}
						className={glyph}
						aria-hidden="true"
					/>
				)}
				{hasDetail && !running ? (
					<ChevronDown
						size={14}
						strokeWidth={2.2}
						aria-hidden="true"
						className={cn(
							"absolute transition-[opacity,transform] duration-fast ease-standard motion-reduce:transition-none",
							open
								? "opacity-100"
								: "-rotate-90 opacity-0 group-hover/row:opacity-100 group-focus-visible/row:opacity-100",
						)}
					/>
				) : null}
			</span>
			<span className="shrink-0 text-label font-medium text-ink">
				{item.verb}
			</span>
			<span className="sr-only">, {status}</span>
			{item.chip ? (
				<span className="flex min-w-0 flex-1 items-center">
					<Chip className="min-w-0 truncate">{item.chip}</Chip>
				</span>
			) : (
				<span className="flex-1" />
			)}
			{meta ? (
				<span className="shrink-0 text-xs text-ink-3 tabular-nums">{meta}</span>
			) : null}
		</>
	);
	const rowClass =
		"group/row flex h-8 w-full min-w-0 items-center gap-2 rounded-control px-1.5 text-left";

	return (
		<div title={running ? `Step ${step} of ${steps}` : undefined}>
			{hasDetail ? (
				<button
					type="button"
					aria-expanded={open}
					aria-controls={detailId}
					onClick={() => setOpen((value) => !value)}
					className={cn(
						rowClass,
						"transition-colors duration-fast ease-standard hover:bg-hover-2",
					)}
				>
					{content}
				</button>
			) : (
				<div className={rowClass}>{content}</div>
			)}
			{failed && item.error ? (
				<p className="m-0 pb-1 pl-[36px] text-xs leading-body text-red">
					{item.error}
				</p>
			) : null}
			{hasDetail ? (
				<Reveal open={open} id={detailId}>
					<div className="mt-0.5 mb-1.5 ml-4 border-l border-line py-1 pl-3.5 text-label leading-body text-ink-2">
						{item.detail}
					</div>
				</Reveal>
			) : null}
		</div>
	);
}

/**
 * The work behind an agent's answer, folded into one line. While the run goes the header shimmers
 * with the step in flight ("Reading a document") and the trace opens itself; once it settles the
 * header counts what was done ("Read 2 documents · searched once") and the trace folds, unless the
 * reader opened it by hand. Reasoning sits between the tool calls, clamped to three lines; each
 * tool call shows its verb, what it worked on, a numbered spinning ring while it runs, a failure
 * inline, optional time and tokens, and its result on demand.
 */
export function AgentTrace({
	items,
	running: runningProp,
	defaultOpen,
	className,
}: AgentTraceProps) {
	const reduced = useReducedMotion();
	const listId = useId();
	const { activity, summary } = summarizeTrace(items);
	const running = runningProp ?? activity !== null;
	const label = running ? (activity ?? "Working") : summary;
	const [manual, setManual] = useState<boolean | null>(defaultOpen ?? null);
	const expanded = manual ?? running;
	// A run that settles folds away unless the reader opened it themselves; a run that starts again opens itself again.
	const [wasRunning, setWasRunning] = useState(running);
	if (wasRunning !== running) {
		setWasRunning(running);
		if (running) setManual(null);
		else if (manual === null) setManual(false);
	}
	const tools = items.filter(
		(item): item is AgentTraceTool => item.kind === "tool",
	);

	return (
		<div className={cn("flex w-full min-w-0 flex-col", className)}>
			<button
				type="button"
				aria-expanded={expanded}
				aria-controls={listId}
				onClick={() => setManual(!expanded)}
				className="-mx-1.5 flex w-fit max-w-[calc(100%+12px)] items-center gap-2 rounded-button px-1.5 py-1 text-left text-label font-medium text-ink-2 transition-colors duration-fast ease-standard hover:bg-hover-2"
			>
				<Sparkle
					size={14}
					aria-hidden="true"
					className={cn(
						"shrink-0 fill-current transition-colors duration-standard",
						running ? "text-ink-2" : "text-ink-3",
					)}
				/>
				<output className="min-w-0">
					<TextShimmer active={running}>{label}</TextShimmer>
				</output>
				<ChevronDown
					size={14}
					strokeWidth={2.2}
					aria-hidden="true"
					className={cn(
						"shrink-0 text-ink-3 transition-transform duration-standard ease-standard motion-reduce:transition-none",
						expanded && "rotate-180",
					)}
				/>
			</button>
			<Reveal open={expanded} id={listId}>
				<ul className="m-0 mt-1 ml-[7px] flex list-none flex-col gap-0.5 border-l border-line p-0 pb-1 pl-2.5">
					<AnimatePresence initial={false}>
						{items.map((item) => (
							<motion.li
								key={item.id}
								initial={reduced ? { opacity: 0 } : rowIn}
								animate={rowShown}
								transition={{
									duration: reduced
										? motionTokens.duration.instant
										: motionTokens.duration.standard,
									ease: [...motionTokens.ease.enter],
								}}
							>
								{item.kind === "reasoning" ? (
									<ReasoningRow item={item} />
								) : (
									<ToolRow
										item={item}
										step={tools.indexOf(item) + 1}
										steps={tools.length}
									/>
								)}
							</motion.li>
						))}
					</AnimatePresence>
				</ul>
			</Reveal>
		</div>
	);
}

export default AgentTrace;

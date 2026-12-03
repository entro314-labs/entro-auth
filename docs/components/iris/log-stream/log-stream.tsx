"use client";

import { ArrowDown, Pause, Play, Regex, Search, X } from "lucide-react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";

import { Button } from "../button/button";
import { virtualRange } from "../data-grid/data-grid";
import { cn } from "../lib/utils";

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LogLine {
	id: string;
	time: Date | string | number;
	level: LogLevel;
	message: string;
	/** Lines that share a request id can be picked out together. */
	requestId?: string;
}

export interface LogStreamProps {
	/** Oldest first. Append new lines to the end; the view follows the tail while it is at the bottom. */
	lines: LogLine[];
	/** Names the log for screen readers. */
	label: string;
	/** Height of the scrolling area in pixels. */
	height?: number;
	rowHeight?: number;
	/** The levels shown on first render. */
	defaultLevels?: LogLevel[];
	/** A request id to pick out on first render. */
	defaultRequestId?: string;
	className?: string;
}

const LEVELS: LogLevel[] = ["debug", "info", "warn", "error"];
const levelText: Record<LogLevel, string> = {
	debug: "text-ink-2",
	info: "text-ink",
	warn: "text-orange",
	error: "text-red",
};
const BOTTOM = 8;

const clock = (value: LogLine["time"]) => {
	const date = value instanceof Date ? value : new Date(value);
	const pad = (number: number, size = 2) => String(number).padStart(size, "0");
	return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`;
};

/**
 * A search as a pattern: plain text matches literally, regex mode as written. An invalid regex is
 * reported rather than thrown, so typing one half way never breaks the view.
 */
function pattern(query: string, regex: boolean): RegExp | null | "invalid" {
	if (!query) return null;
	try {
		return new RegExp(
			regex ? query : query.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&"),
			"gi",
		);
	} catch {
		return "invalid";
	}
}
/** A fresh copy for `test`, which would otherwise carry `lastIndex` from line to line. */
const matches = (find: RegExp, text: string) =>
	new RegExp(find.source, "i").test(text);

function marked(text: string, find: RegExp | null): ReactNode {
	if (!find) return text;
	const parts: ReactNode[] = [];
	let last = 0;
	for (const match of text.matchAll(find)) {
		if (!match[0]) break;
		if (match.index > last) parts.push(text.slice(last, match.index));
		parts.push(
			<mark
				key={match.index}
				className="rounded-mark bg-accent-tint text-inherit"
			>
				{match[0]}
			</mark>,
		);
		last = match.index + match[0].length;
	}
	parts.push(text.slice(last));
	return parts;
}

/**
 * A live log tail: only the lines in view are rendered, so it keeps up with thousands. It follows
 * new lines while you are at the bottom and holds still when you scroll up, with a count of what
 * arrived meanwhile. Filter by level, search as text or as a regex, and choose a request id to pick
 * out every line of that request.
 */
export function LogStream({
	lines,
	label,
	height = 360,
	rowHeight = 24,
	defaultLevels = LEVELS,
	defaultRequestId,
	className,
}: LogStreamProps) {
	const scroller = useRef<HTMLDivElement>(null);
	const [levels, setLevels] = useState<ReadonlySet<LogLevel>>(
		() => new Set(defaultLevels),
	);
	const [query, setQuery] = useState("");
	const [regex, setRegex] = useState(false);
	const [request, setRequest] = useState<string | null>(
		defaultRequestId ?? null,
	);
	const [scrollTop, setScrollTop] = useState(0);
	// Following the tail is on until the person scrolls up, or pauses.
	const [following, setFollowing] = useState(true);
	const [seen, setSeen] = useState(lines.length);

	const find = pattern(query, regex);
	const shown = useMemo(
		() =>
			lines.filter(
				(line) =>
					levels.has(line.level) &&
					find !== "invalid" &&
					(!find ||
						matches(find, line.message) ||
						matches(find, line.requestId ?? "")),
			),
		[lines, levels, find],
	);
	const counts = useMemo(() => {
		const map: Record<LogLevel, number> = {
			debug: 0,
			info: 0,
			warn: 0,
			error: 0,
		};
		for (const line of lines) map[line.level] += 1;
		return map;
	}, [lines]);
	const fresh = following ? 0 : Math.max(0, lines.length - seen);

	// While following, every new line keeps the view at the bottom before paint.
	useLayoutEffect(() => {
		const node = scroller.current;
		if (!node || !following) return;
		node.scrollTop = node.scrollHeight;
		setSeen(lines.length);
	}, [following, lines.length, shown.length]);

	const { first, last } = virtualRange(
		shown.length,
		rowHeight,
		scrollTop,
		height,
		8,
	);
	const rows = shown.slice(first, last + 1);

	const resume = () => {
		setFollowing(true);
		const node = scroller.current;
		if (node) node.scrollTop = node.scrollHeight;
	};

	return (
		<div
			className={cn(
				"grid min-w-0 overflow-hidden rounded-card border border-line bg-surface font-body text-ink shadow-card",
				className,
			)}
		>
			<div className="flex flex-wrap items-center gap-2 border-b border-line-soft px-2.5 py-2">
				<div
					role="group"
					aria-label="Levels"
					className="flex items-center gap-1"
				>
					{LEVELS.map((level) => {
						const on = levels.has(level);
						return (
							<button
								key={level}
								type="button"
								aria-pressed={on}
								onClick={() =>
									setLevels((current) => {
										const next = new Set(current);
										if (on) next.delete(level);
										else next.add(level);
										return next;
									})
								}
								className={cn(
									"inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-button border-0 px-2.5 text-xs font-medium transition-[background-color,color] duration-fast ease-standard motion-reduce:transition-none",
									on
										? "bg-[color-mix(in_oklab,var(--control-on)_12%,transparent)] text-ink"
										: "bg-transparent text-ink-2 hover:bg-hover",
								)}
							>
								<span className={cn(on && levelText[level])}>{level}</span>
								<span className="text-ink-2 tabular-nums">{counts[level]}</span>
							</button>
						);
					})}
				</div>
				<label className="ml-auto flex h-8 min-w-48 flex-1 items-center gap-2 rounded-control border border-line bg-surface px-2.5 transition-[border-color] duration-fast ease-standard focus-within:border-line-strong hover:border-line-strong motion-reduce:transition-none sm:max-w-80">
					<Search
						size={14}
						strokeWidth={1.8}
						className="flex-none text-ink-2"
						aria-hidden="true"
					/>
					<span className="sr-only">Search the log</span>
					<input
						type="search"
						value={query}
						placeholder={regex ? "Regular expression" : "Search"}
						aria-invalid={find === "invalid" || undefined}
						onChange={(event) => setQuery(event.target.value)}
						className="w-full min-w-0 border-0 bg-transparent font-mono text-xs text-ink outline-none placeholder:font-body placeholder:text-ink-3 [&::-webkit-search-cancel-button]:hidden"
					/>
					<button
						type="button"
						aria-pressed={regex}
						aria-label="Regular expression"
						title="Regular expression"
						onClick={() => setRegex(!regex)}
						className={cn(
							"grid size-6 flex-none cursor-pointer place-items-center rounded-chip border-0 bg-transparent text-ink-2 hover:bg-hover hover:text-ink",
							regex &&
								"bg-[color-mix(in_oklab,var(--control-on)_12%,transparent)] text-ink",
						)}
					>
						<Regex size={14} strokeWidth={1.8} aria-hidden="true" />
					</button>
				</label>
				<Button
					type="button"
					variant="secondary"
					size="sm"
					className="text-xs"
					onClick={() => (following ? setFollowing(false) : resume())}
				>
					{following ? (
						<Pause size={14} strokeWidth={1.8} aria-hidden="true" />
					) : (
						<Play size={14} strokeWidth={1.8} aria-hidden="true" />
					)}
					{following ? "Pause" : "Follow"}
				</Button>
			</div>
			{request ? (
				<div className="flex items-center gap-2 border-b border-line-soft bg-accent-tint px-3 py-1.5 text-xs">
					<span className="text-ink-2">Request</span>
					<span className="font-mono text-ink">{request}</span>
					<span className="text-ink-2 tabular-nums">
						{lines.filter((line) => line.requestId === request).length} lines
					</span>
					<button
						type="button"
						aria-label="Stop picking out this request"
						onClick={() => setRequest(null)}
						className="ml-auto grid size-6 cursor-pointer place-items-center rounded-button border-0 bg-transparent text-ink-2 hover:bg-hover hover:text-ink"
					>
						<X size={13} strokeWidth={2} aria-hidden="true" />
					</button>
				</div>
			) : null}
			<div className="relative">
				<div
					ref={scroller}
					role="log"
					aria-label={label}
					aria-live="off"
					// A scrolling region takes focus so the keyboard can scroll it.
					// oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
					tabIndex={0}
					className="overflow-auto overscroll-contain font-mono text-xs [--focus-outline-offset:-2px]"
					style={{ height }}
					onScroll={(event) => {
						const node = event.currentTarget;
						setScrollTop(node.scrollTop);
						const atBottom =
							node.scrollHeight - node.scrollTop - node.clientHeight < BOTTOM;
						// Scrolling up pauses; scrolling back to the bottom follows again.
						if (!atBottom && following) {
							setFollowing(false);
							setSeen(lines.length);
						} else if (atBottom && !following) setFollowing(true);
					}}
				>
					{shown.length === 0 ? (
						<p className="m-0 px-3 py-6 text-center font-body text-sm text-ink-2">
							{find === "invalid"
								? "That is not a valid regular expression."
								: "No lines match."}
						</p>
					) : null}
					<div
						className="relative"
						style={{ height: shown.length * rowHeight }}
					>
						{rows.map((line, at) => {
							const index = first + at;
							const picked = request !== null && line.requestId === request;
							return (
								<div
									key={line.id}
									className={cn(
										"absolute inset-x-0 flex items-center gap-3 px-3 whitespace-pre",
										picked && "bg-accent-tint",
										request !== null && !picked && "opacity-55",
									)}
									style={{ top: index * rowHeight, height: rowHeight }}
								>
									{/* Local change: the clock is local time, so the server's render (its own timezone) may differ. */}
									<span
										className="flex-none text-ink-2 tabular-nums"
										suppressHydrationWarning
									>
										{clock(line.time)}
									</span>
									<span
										className={cn(
											"w-10 flex-none font-medium",
											levelText[line.level],
										)}
									>
										{line.level}
									</span>
									{line.requestId ? (
										<button
											type="button"
											aria-pressed={picked}
											aria-label={`Pick out request ${line.requestId}`}
											onClick={() =>
												setRequest(picked ? null : (line.requestId ?? null))
											}
											className="flex-none cursor-pointer rounded-chip border-0 bg-hover px-1.5 py-px font-mono text-caption text-ink-2 hover:bg-hover-2 hover:text-ink"
										>
											{marked(line.requestId, find === "invalid" ? null : find)}
										</button>
									) : null}
									<span className="min-w-0 truncate text-ink">
										{marked(line.message, find === "invalid" ? null : find)}
									</span>
								</div>
							);
						})}
					</div>
				</div>
				{fresh > 0 ? (
					<Button
						type="button"
						variant="secondary"
						size="sm"
						onClick={resume}
						className="absolute bottom-3 left-1/2 -translate-x-1/2 text-xs shadow-floating not-disabled:hover:shadow-floating"
					>
						<ArrowDown size={14} strokeWidth={2} aria-hidden="true" />
						{fresh} new {fresh === 1 ? "line" : "lines"}
					</Button>
				) : null}
			</div>
			<p className="m-0 border-t border-line-soft px-3 py-1.5 text-caption text-ink-2 tabular-nums">
				{shown.length === lines.length
					? `${lines.length} lines`
					: `${shown.length} of ${lines.length} lines`}
				{following ? " · following" : " · paused"}
			</p>
		</div>
	);
}

export default LogStream;

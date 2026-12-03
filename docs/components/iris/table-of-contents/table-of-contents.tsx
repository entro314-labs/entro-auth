"use client";

import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { ChevronDown } from "lucide-react";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import type { MouseEvent, PointerEvent, ReactNode, RefObject } from "react";

import { motionTokens } from "../lib/motion-tokens";
import { cn } from "../lib/utils";

/**
 * One heading of the article: its element id, its text, and whether it is a section (2) or a
 * subsection (3).
 */
export interface TocHeading {
	id: string;
	text: string;
	level: 2 | 3;
}

export interface TableOfContentsProps {
	/**
	 * The article's headings in document order. Each `id` must match a heading element;
	 * `collectHeadings` builds this from the rendered article.
	 */
	headings: TocHeading[];
	/** The element the article scrolls in. Leave it out when the page itself scrolls. */
	scrollContainer?: RefObject<HTMLElement | null>;
	/** The article. It sits beside the list, or below the folded list in a narrow container. */
	children: ReactNode;
	/** Name of the list, shown above it and on the folded summary. */
	label?: string;
	/**
	 * `list` shows the headings beside the article; `minimap` shows a dash per heading that opens the
	 * list on hover or click.
	 */
	variant?: "list" | "minimap";
	className?: string;
}

interface TocSection extends TocHeading {
	children: TocHeading[];
}

/**
 * Share of the scrolling area, from its top, that a heading must pass to become current. Over the
 * last screen of scrolling the line slides down to the bottom, so the headings of a short last
 * section still become current in turn.
 */
const LINE = 0.2;

/**
 * Reads the article's `h2` and `h3` elements into headings. A heading without an id gets one made
 * from its text (lower case, words joined with hyphens, numbered when taken), which is written onto
 * the element so links can reach it.
 */
export function collectHeadings(container: ParentNode): TocHeading[] {
	const taken = new Set<string>();
	const headings: TocHeading[] = [];
	for (const element of container.querySelectorAll<HTMLHeadingElement>(
		"h2, h3",
	)) {
		const text = element.textContent?.trim() ?? "";
		if (!element.id) {
			const base =
				text
					.toLowerCase()
					.replace(/[^\p{L}\p{N}]+/gu, "-")
					.replace(/^-|-$/g, "") || "section";
			let id = base;
			for (
				let n = 2;
				taken.has(id) || element.ownerDocument.getElementById(id);
				n++
			)
				id = `${base}-${n}`;
			element.id = id;
		}
		taken.add(element.id);
		headings.push({
			id: element.id,
			text,
			level: element.tagName === "H3" ? 3 : 2,
		});
	}
	return headings;
}

/** Each h2 heads a section and the h3s after it nest under it; an h3 before any h2 heads its own. */
function toSections(headings: TocHeading[]): TocSection[] {
	const sections: TocSection[] = [];
	for (const heading of headings) {
		const last = sections.at(-1);
		if (heading.level === 3 && last) last.children.push(heading);
		else sections.push({ ...heading, children: [] });
	}
	return sections;
}

function findHeading(id: string, container: HTMLElement | null | undefined) {
	return container
		? container.querySelector<HTMLElement>(`#${CSS.escape(id)}`)
		: document.getElementById(id);
}

/**
 * How long the minimap's list stays open after the pointer leaves it, so the pointer can cross the
 * gap between the two.
 */
const MINIMAP_CLOSE_DELAY = 150;

/**
 * A dash per heading, the current one in full ink and subsections shorter and indented, that opens
 * the full list over the article: at once on hover, or on click, Enter or Space, which also moves
 * focus into the list.
 */
function TocMinimap({
	headings,
	sections,
	current,
	onPick,
	label,
}: {
	headings: TocHeading[];
	sections: TocSection[];
	current: string | null;
	onPick: (event: MouseEvent<HTMLAnchorElement>, id: string) => void;
	label: string;
}) {
	const [open, setOpen] = useState(false);
	const listId = useId();
	/**
	 * Whether the open list came from hover, so leaving closes it; a click or key keeps it until
	 * dismissed.
	 */
	const hovered = useRef(false);
	const list = useRef<HTMLDivElement>(null);
	const trigger = useRef<HTMLButtonElement>(null);
	const closeTimer = useRef(0);
	useEffect(() => () => window.clearTimeout(closeTimer.current), []);
	/** Focus goes to the entry being read, so the reader starts where they are. */
	const focusEntry = () =>
		(
			list.current?.querySelector<HTMLElement>("[aria-current]") ??
			list.current?.querySelector<HTMLElement>("a")
		)?.focus();
	const enter = (event: PointerEvent<HTMLElement>) => {
		if (event.pointerType === "touch") return;
		window.clearTimeout(closeTimer.current);
		if (!open) hovered.current = true;
		setOpen(true);
	};
	const leave = (event: PointerEvent<HTMLElement>) => {
		if (event.pointerType === "touch" || !hovered.current) return;
		window.clearTimeout(closeTimer.current);
		closeTimer.current = window.setTimeout(
			() => setOpen(false),
			MINIMAP_CLOSE_DELAY,
		);
	};
	return (
		<PopoverPrimitive.Root
			open={open}
			onOpenChange={(next, details) => {
				// The trigger's own click decides what a press on it does.
				if (
					!next &&
					details.reason === "outside-press" &&
					details.event.target instanceof Node &&
					trigger.current?.contains(details.event.target)
				) {
					details.cancel();
					return;
				}
				if (!next) hovered.current = false;
				setOpen(next);
			}}
		>
			{/* The dashes anchor the list; they are not a Base UI trigger, since hover and click have their own rules here. */}
			<button
				ref={trigger}
				type="button"
				aria-label={label}
				aria-expanded={open}
				aria-controls={open ? listId : undefined}
				data-state={open ? "open" : "closed"}
				onPointerEnter={enter}
				onPointerLeave={leave}
				onClick={() => {
					window.clearTimeout(closeTimer.current);
					// A click on a list that hover opened keeps it open and moves focus into it; otherwise a click toggles.
					if (open && hovered.current) {
						hovered.current = false;
						focusEntry();
					} else setOpen(!open);
				}}
				className="flex max-h-[50dvh] w-12 cursor-pointer flex-col items-end gap-3 overflow-hidden rounded-control border-0 bg-transparent px-3 py-3 transition-opacity duration-standard ease-standard data-[state=open]:opacity-0 motion-reduce:transition-none"
			>
				{headings.map((heading) => (
					<span
						key={heading.id}
						aria-hidden="true"
						className={cn(
							"h-0.5 flex-none rounded-full transition-colors duration-standard ease-standard motion-reduce:transition-none",
							heading.level === 3 ? "w-4" : "w-6",
							heading.id === current ? "bg-ink" : "bg-line-strong",
						)}
					/>
				))}
			</button>
			<PopoverPrimitive.Portal>
				<PopoverPrimitive.Positioner
					className="isolate z-60"
					anchor={trigger}
					side="left"
					align="start"
					// The list covers the dashes it opened from, so the two read as one surface.
					sideOffset={-48}
					collisionPadding={12}
				>
					<PopoverPrimitive.Popup
						ref={list}
						id={listId}
						onPointerEnter={enter}
						onPointerLeave={leave}
						// Opened by hover, the list leaves focus where it was; opened by a click or a key, focus moves into it.
						initialFocus={() => {
							if (!hovered.current) focusEntry();
							return false;
						}}
						className="max-h-[min(50dvh,var(--available-height))] w-60 overflow-y-auto overscroll-contain rounded-panel border border-line bg-surface p-1.5 shadow-floating transition-[opacity,translate] duration-standard ease-enter outline-none data-starting-style:translate-x-2 data-starting-style:opacity-0 motion-reduce:transition-none"
					>
						<nav aria-label={label}>
							<TocList
								sections={sections}
								current={current}
								onPick={(event, id) => {
									onPick(event, id);
									setOpen(false);
								}}
							/>
						</nav>
					</PopoverPrimitive.Popup>
				</PopoverPrimitive.Positioner>
			</PopoverPrimitive.Portal>
		</PopoverPrimitive.Root>
	);
}

/**
 * The highlight is one element per list that glides to the current entry; the text also turns from
 * quiet to full ink and medium weight.
 */
function TocList({
	sections,
	current,
	onPick,
}: {
	sections: TocSection[];
	current: string | null;
	onPick: (event: MouseEvent<HTMLAnchorElement>, id: string) => void;
}) {
	const reduced = useReducedMotion();
	const group = useId();
	const entry = (heading: TocHeading, nested: boolean) => {
		const active = heading.id === current;
		return (
			<a
				href={`#${heading.id}`}
				aria-current={active ? "location" : undefined}
				onClick={(event) => onPick(event, heading.id)}
				className={cn(
					"relative flex min-h-8 items-center rounded-control py-1.5 pr-2 text-label leading-snug text-ink-2 no-underline transition-colors duration-fast ease-standard hover:text-ink motion-reduce:transition-none",
					nested ? "pl-6" : "pl-3",
					active && "font-medium text-ink",
				)}
			>
				{active && (
					<motion.span
						aria-hidden="true"
						layoutId="current"
						layoutDependency={current}
						transition={reduced ? { duration: 0 } : motionTokens.spring.morph}
						className="absolute inset-0 -z-1 rounded-[inherit] bg-hover before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-accent"
					/>
				)}
				<span className="min-w-0">{heading.text}</span>
			</a>
		);
	};
	return (
		<LayoutGroup id={group}>
			<ol className="isolate m-0 grid list-none gap-px p-0">
				{sections.map((section) => (
					<li key={section.id}>
						{entry(section, false)}
						{section.children.length > 0 && (
							<ol className="m-0 grid list-none gap-px p-0">
								{section.children.map((child) => (
									<li key={child.id}>{entry(child, true)}</li>
								))}
							</ol>
						)}
					</li>
				))}
			</ol>
		</LayoutGroup>
	);
}

/**
 * An article with its table of contents: section headings with their subsections nested, the one
 * being read marked as current while the article scrolls, so a reader always sees where they are.
 * The current heading is the last one whose top has passed a line a fifth of the way down the
 * scrolling area, and a highlight glides to it. Choosing an entry scrolls to its heading (at once
 * under reduced motion) and puts it in the address. In a container narrower than 36rem the list
 * folds into an "On this page" disclosure above the article.
 */
export function TableOfContents({
	headings,
	scrollContainer,
	children,
	label = "On this page",
	variant = "list",
	className,
}: TableOfContentsProps) {
	const reduced = useReducedMotion();
	const [current, setCurrent] = useState<string | null>(
		headings[0]?.id ?? null,
	);
	const pinned = useRef(false);
	const sections = toSections(headings);

	useEffect(() => {
		const container = scrollContainer?.current;
		const targets = headings
			.map((heading) => findHeading(heading.id, container))
			.filter((node): node is HTMLElement => node !== null);
		const first = targets[0];
		if (!first) return;
		const pick = () => {
			if (pinned.current) return;
			const top = container ? container.getBoundingClientRect().top : 0;
			const height = container ? container.clientHeight : window.innerHeight;
			const remaining = container
				? container.scrollHeight - container.clientHeight - container.scrollTop
				: document.documentElement.scrollHeight -
					window.innerHeight -
					window.scrollY;
			const reach = (1 - LINE) * height;
			const share =
				LINE + (1 - LINE) * Math.max(0, 1 - Math.max(0, remaining) / reach);
			const line = top + height * share;
			let best = first;
			for (const target of targets) {
				if (target.getBoundingClientRect().top - line > 0.5) break;
				best = target;
			}
			setCurrent(best.id);
		};
		// A clicked entry stays current until the reader scrolls on their own: near the end its heading cannot reach the line.
		const release = () => {
			pinned.current = false;
		};
		pick();
		const source: HTMLElement | Window = container ?? window;
		source.addEventListener("scroll", pick, { passive: true });
		source.addEventListener("wheel", release, { passive: true });
		source.addEventListener("touchmove", release, { passive: true });
		window.addEventListener("keydown", release);
		window.addEventListener("resize", pick);
		return () => {
			source.removeEventListener("scroll", pick);
			source.removeEventListener("wheel", release);
			source.removeEventListener("touchmove", release);
			window.removeEventListener("keydown", release);
			window.removeEventListener("resize", pick);
		};
	}, [headings, scrollContainer]);

	const onPick = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
		// A modified click opens the link elsewhere, as any link would.
		if (
			event.button !== 0 ||
			event.metaKey ||
			event.ctrlKey ||
			event.shiftKey ||
			event.altKey
		)
			return;
		const container = scrollContainer?.current;
		const target = findHeading(id, container);
		if (!target) return;
		event.preventDefault();
		pinned.current = true;
		setCurrent(id);
		const behavior = reduced ? "auto" : "smooth";
		// Honour the heading's scroll-margin-top, so it lands below a sticky bar.
		const offset =
			target.getBoundingClientRect().top -
			(Number.parseFloat(getComputedStyle(target).scrollMarginTop) || 0);
		if (container) {
			container.scrollTo({
				top:
					container.scrollTop + offset - container.getBoundingClientRect().top,
				behavior,
			});
		} else {
			window.scrollTo({ top: window.scrollY + offset, behavior });
		}
		// A document loaded from a string (about:srcdoc) has no address to change.
		if (location.protocol !== "about:") history.pushState(null, "", `#${id}`);
	};

	return (
		<div className={cn("@container/toc min-w-0", className)}>
			<div
				className={cn(
					"grid gap-4",
					variant === "list"
						? "@min-[36rem]/toc:grid-cols-[minmax(0,1fr)_12rem] @min-[36rem]/toc:gap-6"
						: "@min-[36rem]/toc:grid-cols-[minmax(0,1fr)_3rem] @min-[36rem]/toc:gap-2",
				)}
			>
				<details className="group/toc rounded-card border border-line bg-surface @min-[36rem]/toc:hidden">
					<summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-card px-3 py-2.5 text-sm font-medium text-ink [&::-webkit-details-marker]:hidden">
						{label}
						<ChevronDown
							size={16}
							strokeWidth={1.75}
							aria-hidden="true"
							className="text-ink-3 transition-transform duration-standard ease-standard group-open/toc:rotate-180 motion-reduce:transition-none"
						/>
					</summary>
					<nav aria-label={label} className="px-1.5 pb-1.5">
						<TocList sections={sections} current={current} onPick={onPick} />
					</nav>
				</details>
				<div className="min-w-0">{children}</div>
				{/* The sticky offset reads --toc-top (1.5rem by default), so a page with a
            sticky bar can push the list below it. */}
				{variant === "list" ? (
					<nav
						aria-label={label}
						className="hidden self-start @min-[36rem]/toc:sticky @min-[36rem]/toc:top-(--toc-top,1.5rem) @min-[36rem]/toc:block"
					>
						<p className="m-0 mb-2 pl-3 text-xs font-medium text-ink-2">
							{label}
						</p>
						<TocList sections={sections} current={current} onPick={onPick} />
					</nav>
				) : (
					<div className="hidden self-start @min-[36rem]/toc:sticky @min-[36rem]/toc:top-(--toc-top,1.5rem) @min-[36rem]/toc:block">
						<TocMinimap
							headings={headings}
							sections={sections}
							current={current}
							onPick={onPick}
							label={label}
						/>
					</div>
				)}
			</div>
		</div>
	);
}

export default TableOfContents;

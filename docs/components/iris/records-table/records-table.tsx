"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { Button } from "../button/button";
import { Checkbox } from "../checkbox/checkbox";
import GlideMenu from "../glide-menu/glide-menu";
import { cn } from "../lib/utils";
import { Switch } from "../switch/switch";

/* ─────────────────────────────────────────────────────────
 * RECORDS TABLE — an AI spreadsheet grid. Columns are
 * *properties*: click a header to open its configuration
 * popover (type, tool, grounding, inputs, prompt, run), add
 * a new AI property from the + header, and watch cells
 * resolve row-by-row while it calculates.
 * ───────────────────────────────────────────────────────── */

type Strength = "strong" | "weak" | "veryweak" | "none";
type SortKey = "name" | "last" | "strength";
type ColumnKey =
	| "company"
	| "categories"
	| "last"
	| "strength"
	| "links"
	| "ai";

const DEFAULT_COLUMN_WIDTHS: Record<ColumnKey, number> = {
	company: 270,
	categories: 275,
	last: 190,
	strength: 210,
	links: 175,
	ai: 240,
};

const STRENGTH: Record<
	Strength,
	{ label: string; color: string; rank: number }
> = {
	strong: { label: "Very strong", color: "var(--green)", rank: 3 },
	weak: { label: "Weak", color: "var(--orange)", rank: 2 },
	veryweak: { label: "Very weak", color: "var(--red)", rank: 1 },
	none: { label: "No communication", color: "var(--ink-3)", rank: 0 },
};

// A single mid-lightness base hue per tag. Background, text, and border are
// derived from this via color-mix() against the theme tokens in Tag,
// so the chips adapt to light and dark automatically (same pattern as FilterTable).
interface TagColor {
	base: string;
}

const TAG_PALETTE: Record<string, TagColor> = {
	amber: { base: "var(--series-3)" },
	lime: { base: "var(--green)" },
	yellow: { base: "color-mix(in oklab, var(--series-3) 65%, var(--green))" },
	purple: { base: "var(--series-2)" },
	orange: { base: "var(--orange)" },
	cyan: { base: "var(--series-1)" },
	red: { base: "var(--red)" },
	magenta: { base: "color-mix(in oklab, var(--series-2) 50%, var(--red))" },
	green: { base: "var(--series-4)" },
	pink: { base: "color-mix(in oklab, var(--red) 70%, var(--series-2))" },
};

const TAG_COLORS: Record<string, TagColor> = {
	"Pre-seed": TAG_PALETTE.amber!,
	Seed: TAG_PALETTE.lime!,
	"Series A": TAG_PALETTE.purple!,
	"Series B+": TAG_PALETTE.magenta!,
	Growth: TAG_PALETTE.orange!,
	SaaS: TAG_PALETTE.cyan!,
	B2B: TAG_PALETTE.yellow!,
	Marketplaces: TAG_PALETTE.pink!,
	"Deep tech": TAG_PALETTE.red!,
	Climate: TAG_PALETTE.green!,
	Energy: TAG_PALETTE.yellow!,
	Fintech: TAG_PALETTE.cyan!,
	"AI/ML": TAG_PALETTE.purple!,
	DevTools: TAG_PALETTE.red!,
	Mobility: TAG_PALETTE.orange!,
	Generalist: TAG_PALETTE.green!,
};

export interface RecordRow {
	id: string;
	name: string;
	tags: string[];
	last: string;
	strength: Strength;
	website?: string;
}

/* a FundDaddy register: fictional investor firms with their stage and focus */
const INITIAL_ROWS: RecordRow[] = [
	{
		id: "halcyon-ridge",
		name: "Halcyon Ridge Ventures — Berlin",
		tags: ["Seed", "SaaS", "B2B"],
		last: "2 days ago",
		strength: "strong",
		website: "halcyonridge.example",
	},
	{
		id: "aegean-seed",
		name: "Aegean Seed Partners — Athens",
		tags: ["Seed", "B2B", "Deep tech"],
		last: "9 days ago",
		strength: "strong",
		website: "aegeanseed.example",
	},
	{
		id: "northlight",
		name: "Northlight Angels — Copenhagen",
		tags: ["Pre-seed", "Climate", "Energy"],
		last: "3 weeks ago",
		strength: "weak",
		website: "northlight.example",
	},
	{
		id: "ferrovia",
		name: "Ferrovia Growth — Milan",
		tags: ["Growth", "Fintech"],
		last: "2 months ago",
		strength: "veryweak",
		website: "ferrovia.example",
	},
	{
		id: "kiln-street",
		name: "Kiln Street Labs — Amsterdam",
		tags: ["Pre-seed", "Generalist"],
		last: "15 days ago",
		strength: "weak",
		website: "kilnstreet.example",
	},
	{
		id: "morrow",
		name: "Morrow Corporate Ventures — Paris",
		tags: ["Series A", "Mobility"],
		last: "No contact",
		strength: "none",
	},
	{
		id: "quayside",
		name: "Quayside Fund — Dublin",
		tags: ["Series A", "AI/ML", "DevTools"],
		last: "4 days ago",
		strength: "strong",
		website: "quayside.example",
	},
	{
		id: "tidewater-row",
		name: "Tidewater Row Capital — Rotterdam",
		tags: ["Seed", "Marketplaces"],
		last: "5 months ago",
		strength: "veryweak",
		website: "tidewaterrow.example",
	},
	{
		id: "saltmarsh",
		name: "Saltmarsh Seed — Lisbon",
		tags: ["Pre-seed", "Marketplaces"],
		last: "about 1 month ago",
		strength: "weak",
		website: "saltmarsh.example",
	},
	{
		id: "orchard-lane",
		name: "Orchard Lane Ventures — Vienna",
		tags: ["Seed", "Fintech", "B2B"],
		last: "6 days ago",
		strength: "strong",
		website: "orchardlane.example",
	},
	{
		id: "juniper-quay",
		name: "Juniper Quay Partners — Oslo",
		tags: ["Series A", "Climate"],
		last: "8 months ago",
		strength: "veryweak",
	},
	{
		id: "granite-hollow",
		name: "Granite Hollow Fund — Zürich",
		tags: ["Series B+", "Deep tech"],
		last: "over 1 year ago",
		strength: "veryweak",
		website: "granitehollow.example",
	},
	{
		id: "lanternfield",
		name: "Lanternfield Angels — Kraków",
		tags: ["Pre-seed", "DevTools"],
		last: "18 days ago",
		strength: "weak",
		website: "lanternfield.example",
	},
	{
		id: "olive-terrace",
		name: "Olive Terrace Seed — Thessaloniki",
		tags: ["Seed", "B2B", "SaaS"],
		last: "3 days ago",
		strength: "strong",
		website: "oliveterrace.example",
	},
	{
		id: "harbourline",
		name: "Harbourline Capital — Gothenburg",
		tags: ["Growth", "Energy"],
		last: "No contact",
		strength: "none",
		website: "harbourline.example",
	},
	{
		id: "cobalt-meadow",
		name: "Cobalt Meadow Ventures — Madrid",
		tags: ["Seed", "SaaS"],
		last: "2 months ago",
		strength: "weak",
		website: "cobaltmeadow.example",
	},
	{
		id: "ashgrove",
		name: "Ashgrove Labs — Brussels",
		tags: ["Pre-seed", "Generalist"],
		last: "almost 2 years ago",
		strength: "none",
	},
	{
		id: "northpine",
		name: "Northpine Seed — Helsinki",
		tags: ["Seed", "AI/ML"],
		last: "11 days ago",
		strength: "strong",
		website: "northpine.example",
	},
	{
		id: "sundial",
		name: "Sundial Ventures — Barcelona",
		tags: ["Series A", "Marketplaces", "Fintech"],
		last: "5 weeks ago",
		strength: "weak",
		website: "sundial.example",
	},
	{
		id: "pebble-coast",
		name: "Pebble Coast Capital — Porto",
		tags: ["Seed", "Fintech"],
		last: "10 months ago",
		strength: "veryweak",
		website: "pebblecoast.example",
	},
	{
		id: "ironleaf",
		name: "Ironleaf Partners — Munich",
		tags: ["Series A", "Mobility", "B2B"],
		last: "7 days ago",
		strength: "strong",
		website: "ironleaf.example",
	},
	{
		id: "tallow-street",
		name: "Tallow Street Angels — Warsaw",
		tags: ["Pre-seed", "B2B"],
		last: "about 1 month ago",
		strength: "weak",
	},
	{
		id: "kastro",
		name: "Kastro Seed — Heraklion",
		tags: ["Pre-seed", "Deep tech"],
		last: "5 days ago",
		strength: "strong",
		website: "kastroseed.example",
	},
	{
		id: "brickfield",
		name: "Brickfield Growth — Prague",
		tags: ["Growth", "SaaS", "B2B"],
		last: "over 1 year ago",
		strength: "veryweak",
		website: "brickfield.example",
	},
];

/* the AI column resolves to similar firms from the same register */
const AI_LABEL = "Similar firms";
const SIMILAR_POOL = [
	"Harbourline Capital",
	"Ironleaf Partners",
	"Olive Terrace Seed",
	"Cobalt Meadow Ventures",
	"Ashgrove Labs",
	"Pebble Coast Capital",
	"Sundial Ventures",
	"Northpine Seed",
];
const similarFirmsFor = (index: number) =>
	`${SIMILAR_POOL[index % 8]}, ${SIMILAR_POOL[(index + 3) % 8]}`;

/* ── grid styling ─────────────────────────────────────────
 * One quiet surface, precise rules, colour reserved for meaning. The first column stays an anchor (sticky left) while
 * both axes scroll inside the table viewport; the header sticks to the top and the calculation row to the bottom.
 * Row hover and selection tint every cell of the row; the column whose property is being configured ("colsel")
 * carries its own accent tint, one step stronger on hover and selection. */
const CELL = "h-[35px] overflow-hidden px-2 text-ellipsis whitespace-nowrap";
const STICKY_CELL =
	"sticky left-0 z-2 bg-surface shadow-[5px_0_8px_-10px_var(--scrim)]";
/** Head and foot sit on the tray: its fill, and a short rule between headings for a column line. */
const HEADER_CELL =
	"sticky top-0 z-5 h-[35px] bg-canvas p-0 text-label-sm font-medium text-ink-2 after:pointer-events-none after:absolute after:top-1/2 after:right-0 after:h-4 after:w-px after:-translate-y-1/2 after:bg-line-strong after:content-[''] last:after:hidden";
const HEADER_COLSEL =
	"bg-[color-mix(in_srgb,var(--accent)_8%,var(--canvas))] shadow-[inset_0_2px_0_var(--accent)]";
const FOOTER_CELL =
	"sticky bottom-0 z-4 bg-canvas text-sm leading-none font-medium text-ink-2";
const FOOTER_VALUE = "inline-flex h-[35px] items-center align-middle";
const STRENGTH_DOT = "inline-block size-2 flex-[0_0_8px] rounded-full";
const RESIZE_HANDLE =
	"absolute top-0 -right-1.5 z-12 h-full w-3 cursor-col-resize touch-none after:absolute after:top-[7px] after:bottom-[7px] after:left-[5px] after:w-0.5 after:scale-y-[0.65] after:rounded-full after:bg-accent after:opacity-0 after:content-[''] after:[transition:opacity_var(--duration-instant)_var(--ease-standard),scale_var(--duration-fast)_var(--ease-out-strong)] hover:after:scale-y-100 hover:after:opacity-100";

/**
 * Background tiers for a body cell: plain, row hovered, row selected, each tinted when its column
 * is selected.
 */
function rowCellClass(selectedRow: boolean, colsel: boolean, extra?: string) {
	return cn(
		CELL,
		"bg-surface",
		extra,
		"[transition:background-color_var(--duration-instant)_var(--ease-standard),color_var(--duration-instant)_var(--ease-standard)]",
		colsel && "bg-[color-mix(in_srgb,var(--accent)_4%,var(--surface))]",
		selectedRow
			? colsel
				? "bg-[color-mix(in_srgb,var(--accent)_10%,var(--surface))]"
				: "bg-[color-mix(in_srgb,var(--accent)_7%,var(--surface))]"
			: colsel
				? "group-hover/row:bg-[color-mix(in_srgb,var(--accent)_8%,var(--surface))]"
				: "group-hover/row:bg-hover",
	);
}

function Icon({
	children,
	size = 14,
	strokeWidth = 1.8,
}: {
	children: React.ReactNode;
	size?: number;
	strokeWidth?: number;
}) {
	return (
		<svg
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth={strokeWidth}
			strokeLinecap="round"
			strokeLinejoin="round"
			aria-hidden="true"
		>
			{children}
		</svg>
	);
}

/* glyph library for property types & tools */
const TYPE_GLYPHS: Record<string, React.ReactNode> = {
	Text: <path d="M4 6h16M4 12h10M4 18h7" />,
	File: (
		<g>
			<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
			<path d="M14 2v6h6" />
		</g>
	),
	Collection: (
		<g>
			<ellipse cx="12" cy="5" rx="8" ry="3" />
			<path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3" />
		</g>
	),
	"Single select": (
		<g>
			<circle cx="12" cy="12" r="9" />
			<path d="m8.5 12 2.4 2.4 4.6-4.9" />
		</g>
	),
	"Multi select": (
		<g>
			<path d="M11 6h9M11 12h9M11 18h9" />
			<path d="M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17" />
		</g>
	),
	URL: (
		<g>
			<path d="M10 13a5 5 0 0 0 7.1.1l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1" />
			<path d="M14 11a5 5 0 0 0-7.1-.1l-2 2A5 5 0 0 0 12 20l1.1-1.1" />
		</g>
	),
	Reference: <path d="M7 17 17 7M9 7h8v8" />,
	JSON: (
		<g>
			<path d="M8 4c-2 0-2 2-2 3s.5 3-2 3c2.5 0 2 2 2 3s0 3 2 3" />
			<path d="M16 4c2 0 2 2 2 3s-.5 3 2 3c-2.5 0-2 2-2 3s0 3-2 3" />
		</g>
	),
	"File splitter": (
		<g>
			<rect x="8" y="8" width="12" height="12" rx="2" />
			<path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
		</g>
	),
	Date: (
		<g>
			<rect x="3" y="5" width="18" height="16" rx="2.5" />
			<path d="M8 3v4M16 3v4M3 10h18" />
		</g>
	),
};

const TOOL_GLYPHS: Record<string, React.ReactNode> = {
	model: (
		<path d="M12 3l1.7 5.1a2 2 0 0 0 1.2 1.2L20 11l-5.1 1.7a2 2 0 0 0-1.2 1.2L12 19l-1.7-5.1a2 2 0 0 0-1.2-1.2L4 11l5.1-1.7a2 2 0 0 0 1.2-1.2z" />
	),
	web: (
		<g>
			<circle cx="12" cy="12" r="9" />
			<path d="M3 12h18M12 3a13.5 13.5 0 0 1 3.5 9 13.5 13.5 0 0 1-3.5 9 13.5 13.5 0 0 1-3.5-9A13.5 13.5 0 0 1 12 3z" />
		</g>
	),
	user: (
		<g>
			<circle cx="12" cy="8" r="4" />
			<path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" />
		</g>
	),
};

/* per-property configuration shown in the popover */
interface Prompt {
	before: string;
	chip?: string;
	after?: string;
}
type ToolKind = "model" | "web" | "user";
interface ColumnMeta {
	type: string;
	tool: string;
	toolKind: ToolKind;
	inputs?: string;
	prompt?: Prompt;
}

const COLUMN_META: Record<string, ColumnMeta> = {
	Firm: { type: "Text", tool: "User input", toolKind: "user" },
	Focus: {
		type: "Multi select",
		tool: "Large",
		toolKind: "model",
		inputs: "Firm",
		prompt: {
			before: "Tag each ",
			chip: "Firm",
			after: " with its stages and focus.",
		},
	},
	"Last interaction": { type: "Date", tool: "User input", toolKind: "user" },
	"Connection strength": {
		type: "Single select",
		tool: "Large",
		toolKind: "model",
		inputs: "Last interaction",
		prompt: {
			before: "Score the relationship from ",
			chip: "Last interaction",
			after: ".",
		},
	},
	Links: {
		type: "URL",
		tool: "Web search",
		toolKind: "web",
		inputs: "Firm",
		prompt: { before: "Find the website for ", chip: "Firm", after: "." },
	},
	[AI_LABEL]: {
		type: "Text",
		tool: "Web search",
		toolKind: "web",
		inputs: "Firm",
		prompt: { before: "Find firms similar to ", chip: "Firm" },
	},
};

const NEW_PROPERTY_TYPES = [
	"Text",
	"File",
	"Collection",
	"Single select",
	"Multi select",
	"URL",
	"Reference",
	"JSON",
	"File splitter",
];
const MODEL_OPTIONS = ["Large", "Standard", "Small"];
const INPUT_OPTIONS = [
	"Firm",
	"Focus",
	"Last interaction",
	"Connection strength",
	"Links",
];

function Tag({ name }: { name: string }) {
	const color = TAG_COLORS[name] ?? { base: "var(--ink-3)" };
	return (
		<span
			className="inline-flex h-[23px] max-w-[115px] shrink-0 cursor-pointer items-center overflow-hidden rounded-control border border-[color-mix(in_srgb,var(--tag-base)_32%,var(--surface))] bg-[color-mix(in_srgb,var(--tag-base)_18%,var(--surface))] px-[7px] text-label font-medium text-ellipsis whitespace-nowrap text-[color-mix(in_srgb,var(--tag-base)_92%,var(--ink))] dark:border-[color-mix(in_srgb,var(--tag-base)_34%,var(--surface))] dark:bg-[color-mix(in_srgb,var(--tag-base)_34%,var(--surface))] dark:text-[color-mix(in_srgb,var(--tag-base)_86%,var(--ink))]"
			style={{ "--tag-base": color.base } as React.CSSProperties}
		>
			{name}
		</span>
	);
}

const MORE_TAG =
	"inline-flex h-[23px] shrink-0 items-center rounded-chip border border-line-strong bg-inset px-[7px] text-caption font-medium text-ink-3";

function TagList({ tags }: { tags: string[] }) {
	const containerRef = useRef<HTMLDivElement>(null);
	const measureRef = useRef<HTMLDivElement>(null);
	const [visibleCount, setVisibleCount] = useState(tags.length);

	useLayoutEffect(() => {
		const container = containerRef.current;
		const measure = measureRef.current;
		if (!container || !measure) return;

		const update = () => {
			const available = container.clientWidth;
			const tagWidths = Array.from(
				measure.querySelectorAll<HTMLElement>("[data-tag-measure]"),
				(tag) => tag.offsetWidth,
			);
			const moreWidth =
				measure.querySelector<HTMLElement>("[data-more-measure]")
					?.offsetWidth ?? 0;
			let used = 0;
			let count = 0;

			for (let index = 0; index < tagWidths.length; index += 1) {
				const nextUsed = used + (count > 0 ? 4 : 0) + tagWidths[index]!;
				const hiddenAfter = tags.length - (index + 1);
				const totalWithOverflow =
					nextUsed + (hiddenAfter > 0 ? 4 + moreWidth : 0);
				if (totalWithOverflow > available) break;
				used = nextUsed;
				count += 1;
			}

			setVisibleCount(count);
		};

		update();
		const observer = new ResizeObserver(update);
		observer.observe(container);
		return () => observer.disconnect();
	}, [tags]);

	const hiddenCount = tags.length - visibleCount;

	return (
		<div
			ref={containerRef}
			className="relative flex w-full min-w-0 items-center gap-1 overflow-hidden"
			title={tags.join(", ")}
			aria-label={`Focus: ${tags.join(", ")}`}
		>
			<div
				ref={measureRef}
				className="pointer-events-none invisible absolute top-0 left-0 flex w-max gap-1 [&>span]:inline-flex"
				aria-hidden
			>
				{tags.map((tag) => (
					<span key={tag} data-tag-measure>
						<Tag name={tag} />
					</span>
				))}
				<span data-more-measure className={MORE_TAG}>
					+{tags.length}
				</span>
			</div>
			{tags.slice(0, visibleCount).map((tag) => (
				<Tag key={tag} name={tag} />
			))}
			{hiddenCount > 0 && <span className={MORE_TAG}>+{hiddenCount}</span>}
		</div>
	);
}

function CalcCell() {
	return (
		<span className="flex items-center justify-between gap-2">
			<span className="text-ink-3">Calculating…</span>
			<span className="size-2 flex-[0_0_8px] animate-records-table-pulse rounded-full bg-accent" />
		</span>
	);
}

/**
 * A property header: it opens the property's configuration; the selected column reads in the
 * accent.
 */
function headerButtonClass(selected: boolean) {
	return cn(
		"group/header flex h-[35px] w-full items-center gap-2 px-3 text-left [transition:background-color_var(--duration-instant)_var(--ease-standard),color_var(--duration-instant)_var(--ease-standard)] hover:bg-hover",
		selected ? "text-accent-ink" : "text-ink-2 hover:text-ink",
	);
}

/** The drag handle on a header's right edge; its accent bar shows on hover and while dragging. */
function ResizeHandle({
	label,
	resizing,
	onPointerDown,
}: {
	label: string;
	resizing: boolean;
	onPointerDown: (event: React.PointerEvent<HTMLElement>) => void;
}) {
	return (
		<hr
			aria-orientation="vertical"
			aria-label={`Resize ${label} column`}
			className={cn(
				"m-0 border-0",
				RESIZE_HANDLE,
				resizing && "after:scale-y-100 after:opacity-100",
			)}
			onPointerDown={onPointerDown}
		/>
	);
}

function HeaderCell({
	label,
	icon,
	sortKey,
	sort,
	onSort,
	onResizeStart,
	resizing = false,
	className = "",
	selected = false,
	onPick,
}: {
	label: string;
	icon: React.ReactNode;
	sortKey?: SortKey;
	sort: { key: SortKey; dir: 1 | -1 };
	onSort: (key: SortKey) => void;
	onResizeStart: (event: React.PointerEvent<HTMLElement>) => void;
	resizing?: boolean;
	className?: string;
	selected?: boolean;
	onPick?: (event: React.MouseEvent) => void;
}) {
	return (
		<th className={cn(HEADER_CELL, selected && HEADER_COLSEL, className)}>
			{/* the label opens the property config; the arrow beside it sorts */}
			<div className={headerButtonClass(selected)}>
				<button
					type="button"
					className="flex min-w-0 flex-1 items-center gap-2 self-stretch text-left"
					onClick={onPick}
				>
					<span
						className={cn(
							"inline-flex shrink-0",
							selected ? "text-accent-ink" : "text-ink-3",
						)}
					>
						{icon}
					</span>
					<span className="truncate">{label}</span>
				</button>
				{sortKey && (
					<button
						type="button"
						aria-label={`Sort by ${label}`}
						onClick={() => onSort(sortKey)}
						className={cn(
							"ml-auto inline-flex shrink-0 opacity-0 [transition:opacity_var(--duration-instant)_var(--ease-standard),transform_var(--duration-fast)_var(--ease-out-strong)] group-hover/header:opacity-100 focus-visible:opacity-100",
							sort.key === sortKey && "opacity-100",
						)}
						style={{
							transform:
								sort.key === sortKey && sort.dir === -1
									? "rotate(180deg)"
									: undefined,
						}}
					>
						<Icon size={12}>
							<path d="M12 5v14M5 12l7 7 7-7" />
						</Icon>
					</button>
				)}
			</div>
			<ResizeHandle
				label={label}
				resizing={resizing}
				onPointerDown={onResizeStart}
			/>
		</th>
	);
}

/* config row inside the property popover */
function ConfigRow({
	label,
	children,
}: {
	label: string;
	children: React.ReactNode;
}) {
	return (
		<div className="relative flex h-8 items-center justify-between">
			<span className="text-label text-ink-3">{label}</span>
			{children}
		</div>
	);
}

function ConfigPicker({
	label,
	options,
	selected,
	onSelect,
}: {
	label: string;
	options: Array<{ label: string; icon: React.ReactNode }>;
	selected: string;
	onSelect: (value: string) => void;
}) {
	return (
		<div
			role="menu"
			aria-label={label}
			className="absolute top-0 left-full z-30 ml-5 w-[210px] origin-top-left animate-records-table-picker-in rounded-panel bg-surface p-1.5 shadow-overlay"
		>
			<div className="px-2 pt-0.5 pb-1 text-caption font-medium text-ink-3">
				{label}
			</div>
			<GlideMenu className="flex flex-col gap-px">
				{options.map((option) => (
					<button
						key={option.label}
						data-menu-row
						type="button"
						role="menuitemradio"
						aria-checked={selected === option.label}
						onClick={() => onSelect(option.label)}
						className="relative z-10 flex h-8 w-full items-center gap-1.5 rounded-[calc(var(--radius-panel)-6px)] px-1.5 text-left text-label font-medium text-ink"
					>
						<span className="flex size-4 shrink-0 items-center justify-center text-ink-2">
							{option.icon}
						</span>
						<span className="min-w-0 flex-1 truncate">{option.label}</span>
						<span
							className={selected === option.label ? "text-ink" : "invisible"}
						>
							<Icon size={14} strokeWidth={2.2}>
								<path d="m5 12 4 4L19 6" />
							</Icon>
						</span>
					</button>
				))}
			</GlideMenu>
		</div>
	);
}

function InputPicker({
	options,
	selected,
	onToggle,
}: {
	options: string[];
	selected: string[];
	onToggle: (value: string) => void;
}) {
	return (
		<div
			role="menu"
			aria-label="Calculation inputs"
			className="absolute top-0 left-full z-30 ml-5 w-[220px] origin-top-left animate-records-table-picker-in rounded-panel bg-surface p-1.5 shadow-overlay"
		>
			<div className="px-2 pt-0.5 pb-1 text-caption font-medium text-ink-3">
				Use values from
			</div>
			<GlideMenu className="flex flex-col gap-px">
				{options.map((option) => {
					const checked = selected.includes(option);
					return (
						<button
							key={option}
							data-menu-row
							type="button"
							role="menuitemcheckbox"
							aria-checked={checked}
							onClick={() => onToggle(option)}
							className="relative z-10 flex h-8 w-full items-center gap-1.5 rounded-[calc(var(--radius-panel)-6px)] px-1.5 text-left text-label font-medium text-ink"
						>
							<span
								className={`flex size-4 shrink-0 items-center justify-center rounded-chip border ${checked ? "border-accent bg-accent text-on-accent" : "border-line-strong text-transparent"}`}
							>
								<Icon size={11} strokeWidth={2.4}>
									<path d="m5 12 4 4L19 6" />
								</Icon>
							</span>
							<span className="min-w-0 flex-1 truncate">{option}</span>
						</button>
					);
				})}
			</GlideMenu>
		</div>
	);
}

export default function RecordsTable({
	rows = INITIAL_ROWS,
	fill = false,
}: {
	rows?: RecordRow[];
	fill?: boolean;
	variant?: string;
}) {
	const [selected, setSelected] = useState<Set<string>>(new Set());
	const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({
		key: "name",
		dir: 1,
	});
	const [columnWidths, setColumnWidths] = useState(DEFAULT_COLUMN_WIDTHS);
	const [actionColumnWidth, setActionColumnWidth] = useState(100);
	const [columnWidthsLocked, setColumnWidthsLocked] = useState(false);
	const [resizingColumn, setResizingColumn] = useState<ColumnKey | null>(null);
	const initialColumnWidthsRef = useRef<Record<ColumnKey, number> | null>(null);
	const tableRef = useRef<HTMLTableElement>(null);

	/* property popover, anchored to the clicked header */
	const [prop, setProp] = useState<{
		col: string;
		x: number;
		y: number;
	} | null>(null);
	const [grounding, setGrounding] = useState(false);
	const [groundingHelpOpen, setGroundingHelpOpen] = useState(false);
	const [configMenu, setConfigMenu] = useState<
		"type" | "tool" | "inputs" | null
	>(null);
	const [columnOverrides, setColumnOverrides] = useState<
		Record<string, Partial<ColumnMeta>>
	>({});
	const [inputSelections, setInputSelections] = useState<
		Record<string, string[]>
	>({});
	const [pinnedColumns, setPinnedColumns] = useState<Set<string>>(new Set());
	const [moreSettingsOpen, setMoreSettingsOpen] = useState(false);
	const [advancedSettings, setAdvancedSettings] = useState({
		required: false,
		allowEmpty: true,
		confidence: false,
	});
	/* + new-property menu */
	const [addOpen, setAddOpen] = useState<{ x: number; y: number } | null>(null);
	const [tableMenuOpen, setTableMenuOpen] = useState<{
		x: number;
		y: number;
	} | null>(null);
	/* the added AI column and its lifecycle */
	const [aiAdded, setAiAdded] = useState(false);
	const [aiDone, setAiDone] = useState(false);
	const [pendingOpenAi, setPendingOpenAi] = useState(false);
	const aiThRef = useRef<HTMLTableCellElement>(null);
	/* programmatic scrolls (revealing the new column) shouldn't close popovers */
	const ignoreScrollRef = useRef(false);
	/* a running calculation resolves rows one by one */
	const [calc, setCalc] = useState<{ col: string; resolved: number } | null>(
		null,
	);

	/* Let the table fill its available space once, then capture those rendered
	 * widths before paint. From that point on every column is explicit, so a
	 * resize changes only the dragged column and the table's total width. */
	useLayoutEffect(() => {
		if (columnWidthsLocked || !tableRef.current) return;
		const headers = Array.from(
			tableRef.current.querySelectorAll<HTMLTableCellElement>("thead th"),
		);
		if (headers.length < 6) return;

		const measured: Record<ColumnKey, number> = {
			company: headers[0]!.getBoundingClientRect().width,
			categories: headers[1]!.getBoundingClientRect().width,
			last: headers[2]!.getBoundingClientRect().width,
			strength: headers[3]!.getBoundingClientRect().width,
			links: headers[4]!.getBoundingClientRect().width,
			ai: DEFAULT_COLUMN_WIDTHS.ai,
		};
		initialColumnWidthsRef.current = measured;
		setColumnWidths(measured);
		setActionColumnWidth(headers.at(-1)!.getBoundingClientRect().width);
		setColumnWidthsLocked(true);
	}, [columnWidthsLocked]);

	const visibleRows = useMemo(() => {
		return rows.toSorted((a, b) => {
			const value =
				sort.key === "name"
					? a.name.localeCompare(b.name)
					: sort.key === "last"
						? a.last.localeCompare(b.last)
						: STRENGTH[a.strength].rank - STRENGTH[b.strength].rank;
			return value * sort.dir;
		});
	}, [rows, sort]);

	/* stagger: one row resolves every beat */
	useEffect(() => {
		if (!calc) return;
		const t = setTimeout(() => {
			if (calc.resolved < visibleRows.length) {
				setCalc({ ...calc, resolved: calc.resolved + 1 });
				return;
			}
			if (calc.col === AI_LABEL) setAiDone(true);
			setCalc(null);
		}, 110);
		return () => clearTimeout(t);
	}, [calc, visibleRows.length]);

	/* after adding the AI column, scroll it into view and open its config
	 * anchored to the new header */
	useEffect(() => {
		if (!pendingOpenAi || !aiThRef.current) return;
		const scroller = aiThRef.current.closest("[data-records-scroll]");
		if (scroller) {
			ignoreScrollRef.current = true;
			scroller.scrollLeft = scroller.scrollWidth;
		}
		const rect = aiThRef.current.getBoundingClientRect();
		setProp({
			col: AI_LABEL,
			x: Math.min(rect.left, window.innerWidth - 336),
			y: rect.bottom + 6,
		});
		setPendingOpenAi(false);
	}, [pendingOpenAi, aiAdded]);

	/* click anywhere else closes popovers */
	useEffect(() => {
		if (!prop && !addOpen && !tableMenuOpen) return;
		const close = (event: PointerEvent) => {
			if (!(event.target as Element).closest("[data-recpop]")) {
				setProp(null);
				setConfigMenu(null);
				setGroundingHelpOpen(false);
				setMoreSettingsOpen(false);
				setAddOpen(null);
				setTableMenuOpen(null);
			}
		};
		document.addEventListener("pointerdown", close);
		return () => document.removeEventListener("pointerdown", close);
	}, [prop, addOpen, tableMenuOpen]);

	const openProp = (col: string) => (event: React.MouseEvent) => {
		const th = event.currentTarget.closest("th");
		if (!th) return;
		setAddOpen(null);
		setTableMenuOpen(null);
		setConfigMenu(null);
		setGroundingHelpOpen(false);
		setMoreSettingsOpen(false);
		setProp((current) => {
			if (current?.col === col) return null;
			const rect = th.getBoundingClientRect();
			return {
				col,
				x: Math.min(rect.left, window.innerWidth - 336),
				y: rect.bottom + 6,
			};
		});
	};

	const isCalc = (col: string, index: number) =>
		!!calc && calc.col === col && index >= calc.resolved;

	const allSelected =
		visibleRows.length > 0 && visibleRows.every((row) => selected.has(row.id));
	const partiallySelected =
		!allSelected && visibleRows.some((row) => selected.has(row.id));

	const toggleSort = (key: SortKey) =>
		setSort((current) =>
			current.key === key
				? { key, dir: (current.dir * -1) as 1 | -1 }
				: { key, dir: 1 },
		);
	const startColumnResize =
		(key: ColumnKey, minWidth = 120) =>
		(event: React.PointerEvent<HTMLElement>) => {
			event.preventDefault();
			event.stopPropagation();
			setProp(null);
			setConfigMenu(null);
			setGroundingHelpOpen(false);
			setMoreSettingsOpen(false);
			setAddOpen(null);
			setTableMenuOpen(null);

			const startX = event.clientX;
			const startWidth = columnWidths[key];
			const previousCursor = document.body.style.cursor;
			const previousSelection = document.body.style.userSelect;
			document.body.style.cursor = "col-resize";
			document.body.style.userSelect = "none";
			setResizingColumn(key);

			const move = (moveEvent: PointerEvent) => {
				const width = Math.max(
					minWidth,
					startWidth + moveEvent.clientX - startX,
				);
				setColumnWidths((current) => ({ ...current, [key]: width }));
			};
			const finish = () => {
				window.removeEventListener("pointermove", move);
				window.removeEventListener("pointerup", finish);
				window.removeEventListener("pointercancel", finish);
				document.body.style.cursor = previousCursor;
				document.body.style.userSelect = previousSelection;
				setResizingColumn(null);
			};

			window.addEventListener("pointermove", move);
			window.addEventListener("pointerup", finish);
			window.addEventListener("pointercancel", finish);
		};
	const toggleRow = (id: string) =>
		setSelected((current) => {
			const next = new Set(current);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	const toggleAll = () =>
		setSelected((current) => {
			const next = new Set(current);
			if (allSelected) visibleRows.forEach((row) => next.delete(row.id));
			else visibleRows.forEach((row) => next.add(row.id));
			return next;
		});

	const meta = prop
		? { ...COLUMN_META[prop.col], ...columnOverrides[prop.col] }
		: null;
	const selectedInputs =
		prop && meta
			? (inputSelections[prop.col] ?? (meta.inputs ? [meta.inputs] : []))
			: [];
	const tableWidth =
		columnWidths.company +
		columnWidths.categories +
		columnWidths.last +
		columnWidths.strength +
		columnWidths.links +
		(aiAdded ? columnWidths.ai : 0) +
		actionColumnWidth;

	return (
		<div
			className={cn(
				// A rounded tray: head and foot on it, the rows on a card inside it.
				"w-full min-w-0 rounded-window bg-canvas px-1 pb-1",
				fill && "flex h-full min-h-0 flex-1 flex-col rounded-none p-0",
			)}
		>
			<section
				data-records-scroll
				className={cn(
					"max-h-[438px] [scrollbar-color:var(--line-strong)_transparent] scrollbar-gutter-stable overflow-auto overscroll-none rounded-card [--focus-outline-offset:-2px]",
					fill && "max-h-none flex-1",
				)}
				// oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the scroll viewport must take keyboard focus so arrow keys can scroll it (WCAG 2.1.1)
				tabIndex={0}
				aria-label="Firms table. Scroll horizontally and vertically to view all columns and records."
				onScroll={() => {
					if (ignoreScrollRef.current) {
						ignoreScrollRef.current = false;
						return;
					}
					setProp(null);
					setConfigMenu(null);
					setGroundingHelpOpen(false);
					setMoreSettingsOpen(false);
					setAddOpen(null);
					setTableMenuOpen(null);
				}}
			>
				<table
					ref={tableRef}
					className="w-full min-w-[990px] table-fixed border-separate border-spacing-0 text-label font-medium text-ink [&_:is(th,td)]:text-left [&_:is(th,td)]:align-middle [&_tbody_td]:border-r [&_tbody_td]:border-b [&_tbody_td]:border-[color-mix(in_srgb,var(--line)_78%,transparent)] [&_tbody>tr:first-child>td:first-child]:rounded-tl-card [&_tbody>tr:first-child>td:last-child]:rounded-tr-card [&_tbody>tr:last-child>td]:border-b-0 [&_tbody>tr:last-child>td:first-child]:rounded-bl-card [&_tbody>tr:last-child>td:last-child]:rounded-br-card [&_tr>:last-child]:border-r-0"
					style={{
						width: columnWidthsLocked ? tableWidth : "100%",
						minWidth: tableWidth,
					}}
				>
					<colgroup>
						<col style={{ width: columnWidths.company }} />
						<col style={{ width: columnWidths.categories }} />
						<col style={{ width: columnWidths.last }} />
						<col style={{ width: columnWidths.strength }} />
						<col style={{ width: columnWidths.links }} />
						{aiAdded && <col style={{ width: columnWidths.ai }} />}
						<col style={{ width: 100 }} />
					</colgroup>
					<thead>
						<tr>
							<th
								className={cn(
									HEADER_CELL,
									STICKY_CELL,
									"z-7 bg-canvas",
									prop?.col === "Firm" && HEADER_COLSEL,
								)}
							>
								<div
									className={cn(
										"flex h-[35px] w-full items-center gap-2 pr-3 pl-1.5",
										prop?.col === "Firm" && "text-accent-ink",
									)}
								>
									<Checkbox
										checked={allSelected}
										indeterminate={partiallySelected}
										onCheckedChange={toggleAll}
										aria-label="Select all firms"
										title="Select all firms"
										className="size-6"
									/>
									<button
										type="button"
										className="flex-1 self-stretch text-left whitespace-nowrap"
										onClick={openProp("Firm")}
									>
										Firm
									</button>
								</div>
								<ResizeHandle
									label="Firm"
									resizing={resizingColumn === "company"}
									onPointerDown={startColumnResize("company", 180)}
								/>
							</th>
							<HeaderCell
								label="Focus"
								selected={prop?.col === "Focus"}
								onPick={openProp("Focus")}
								sort={sort}
								onSort={toggleSort}
								onResizeStart={startColumnResize("categories")}
								resizing={resizingColumn === "categories"}
								icon={<Icon size={15}>{TYPE_GLYPHS["Multi select"]}</Icon>}
							/>
							<HeaderCell
								label="Last interaction"
								selected={prop?.col === "Last interaction"}
								onPick={openProp("Last interaction")}
								sortKey="last"
								sort={sort}
								onSort={toggleSort}
								onResizeStart={startColumnResize("last")}
								resizing={resizingColumn === "last"}
								icon={<Icon size={15}>{TYPE_GLYPHS.Date}</Icon>}
							/>
							<HeaderCell
								label="Connection strength"
								selected={prop?.col === "Connection strength"}
								onPick={openProp("Connection strength")}
								sortKey="strength"
								sort={sort}
								onSort={toggleSort}
								onResizeStart={startColumnResize("strength")}
								resizing={resizingColumn === "strength"}
								icon={<Icon size={15}>{TYPE_GLYPHS["Single select"]}</Icon>}
							/>
							<HeaderCell
								label="Links"
								selected={prop?.col === "Links"}
								onPick={openProp("Links")}
								sort={sort}
								onSort={toggleSort}
								onResizeStart={startColumnResize("links")}
								resizing={resizingColumn === "links"}
								icon={<Icon size={15}>{TYPE_GLYPHS.URL}</Icon>}
							/>
							{aiAdded && (
								<th
									ref={aiThRef}
									className={cn(
										HEADER_CELL,
										prop?.col === AI_LABEL && HEADER_COLSEL,
									)}
								>
									<button
										type="button"
										className={headerButtonClass(prop?.col === AI_LABEL)}
										onClick={openProp(AI_LABEL)}
									>
										<span
											className={cn(
												"inline-flex shrink-0",
												prop?.col === AI_LABEL
													? "text-accent-ink"
													: "text-ink-3",
											)}
										>
											<Icon size={15}>{TYPE_GLYPHS.Text}</Icon>
										</span>
										<span className="truncate">{AI_LABEL}</span>
									</button>
									<ResizeHandle
										label={AI_LABEL}
										resizing={resizingColumn === "ai"}
										onPointerDown={startColumnResize("ai")}
									/>
								</th>
							)}
							<th className={HEADER_CELL}>
								<div className="flex h-[35px] items-center gap-1 px-2">
									<button
										type="button"
										aria-label="New property"
										data-recpop
										onClick={(event) => {
											setProp(null);
											setTableMenuOpen(null);
											const rect = (
												event.currentTarget as Element
											).getBoundingClientRect();
											setAddOpen((current) =>
												current
													? null
													: {
															x: Math.min(rect.left, window.innerWidth - 276),
															y: rect.bottom + 6,
														},
											);
										}}
										className="flex size-7 items-center justify-center rounded-button text-ink-2 transition-colors duration-instant hover:bg-hover hover:text-ink"
									>
										<Icon size={15} strokeWidth={2}>
											<path d="M12 5v14M5 12h14" />
										</Icon>
									</button>
									<button
										type="button"
										aria-label="Table options"
										aria-expanded={!!tableMenuOpen}
										data-recpop
										onClick={(event) => {
											setProp(null);
											setAddOpen(null);
											const rect = event.currentTarget.getBoundingClientRect();
											setTableMenuOpen((current) =>
												current
													? null
													: {
															x: Math.max(
																8,
																Math.min(
																	rect.right - 220,
																	window.innerWidth - 228,
																),
															),
															y: rect.bottom + 6,
														},
											);
										}}
										className="flex size-7 items-center justify-center rounded-button text-ink-3 transition-colors duration-instant hover:bg-hover hover:text-ink"
									>
										<svg
											width="15"
											height="15"
											viewBox="0 0 24 24"
											fill="currentColor"
											aria-hidden
										>
											<circle cx="5" cy="12" r="1.6" />
											<circle cx="12" cy="12" r="1.6" />
											<circle cx="19" cy="12" r="1.6" />
										</svg>
									</button>
								</div>
							</th>
						</tr>
					</thead>
					{/* data cells stay silent — the papery link/flick sound is too much when scanning rows */}
					<tbody data-sound-silent>
						{visibleRows.map((row, index) => {
							const selectedRow = selected.has(row.id);
							const strength = STRENGTH[row.strength];
							const colsel = (col: string) => prop?.col === col;
							return (
								<tr key={row.id} className="group/row">
									<td
										className={rowCellClass(
											selectedRow,
											colsel("Firm"),
											cn(
												STICKY_CELL,
												"flex items-center gap-1 overflow-visible pl-1.5",
											),
										)}
									>
										<span
											className={cn(
												"inline-flex size-6 flex-[0_0_24px] items-center justify-center text-caption text-ink-3 tabular-nums group-hover/row:hidden",
												selectedRow && "hidden",
											)}
										>
											{index + 1}
										</span>
										<span
											className={
												selectedRow
													? "inline-flex"
													: "hidden group-hover/row:inline-flex"
											}
										>
											<Checkbox
												checked={selectedRow}
												onCheckedChange={() => toggleRow(row.id)}
												aria-label={`Select ${row.name}`}
												title={`Select ${row.name}`}
												className="size-6"
											/>
										</span>
										<span className="inline-flex size-5 flex-[0_0_20px] items-center justify-center rounded-chip border-0 bg-field text-micro font-medium text-ink-2">
											{row.name.slice(0, 1).toUpperCase()}
										</span>
										<a
											href={row.website ? `https://${row.website}` : "#"}
											onClick={(event) =>
												!row.website && event.preventDefault()
											}
											title={row.name}
											className={cn(
												"min-w-0 truncate text-label font-medium text-ink",
												row.website &&
													"hover:text-accent-ink hover:underline hover:underline-offset-[3px] focus-visible:text-accent-ink focus-visible:underline focus-visible:underline-offset-[3px]",
											)}
										>
											{row.name}
										</a>
									</td>
									<td className={rowCellClass(selectedRow, colsel("Focus"))}>
										{isCalc("Focus", index) ? (
											<CalcCell />
										) : (
											<TagList tags={row.tags} />
										)}
									</td>
									<td
										className={rowCellClass(
											selectedRow,
											colsel("Last interaction"),
											row.last === "No contact" ? "text-ink-3" : undefined,
										)}
									>
										{isCalc("Last interaction", index) ? (
											<CalcCell />
										) : (
											row.last
										)}
									</td>
									<td
										className={rowCellClass(
											selectedRow,
											colsel("Connection strength"),
										)}
									>
										{isCalc("Connection strength", index) ? (
											<CalcCell />
										) : (
											<span className="inline-flex items-center gap-2 text-ink-2">
												<span
													className={STRENGTH_DOT}
													style={{ background: strength.color }}
												/>
												{strength.label}
											</span>
										)}
									</td>
									<td className={rowCellClass(selectedRow, colsel("Links"))}>
										{isCalc("Links", index) ? (
											<CalcCell />
										) : row.website ? (
											<a
												className="inline-flex max-w-full items-center gap-[5px] overflow-hidden text-ellipsis text-accent-ink underline decoration-[color-mix(in_srgb,currentColor_35%,transparent)] underline-offset-[3px] [transition:color_var(--duration-instant)_var(--ease-standard),text-decoration-color_var(--duration-instant)_var(--ease-standard)] hover:text-ink hover:decoration-current focus-visible:text-ink focus-visible:decoration-current [&_svg]:shrink-0"
												href={`https://${row.website}`}
												title={row.website}
												target="_blank"
												rel="noreferrer"
											>
												<span className="min-w-0 truncate">{row.website}</span>
												<Icon size={12}>
													<path d="M14 5h5v5M19 5l-8 8" />
												</Icon>
											</a>
										) : (
											<span className="text-ink-3">—</span>
										)}
									</td>
									{aiAdded && (
										<td className={rowCellClass(selectedRow, colsel(AI_LABEL))}>
											{calc?.col === AI_LABEL ? (
												index < calc.resolved ? (
													similarFirmsFor(index)
												) : (
													<CalcCell />
												)
											) : aiDone ? (
												similarFirmsFor(index)
											) : (
												<span className="text-ink-3">—</span>
											)}
										</td>
									)}
									<td
										aria-hidden="true"
										className={rowCellClass(selectedRow, false)}
									/>
								</tr>
							);
						})}
					</tbody>
					<tfoot>
						<tr>
							<td
								className={cn(CELL, FOOTER_CELL, STICKY_CELL, "z-6 bg-canvas")}
							>
								<span className={cn(FOOTER_VALUE, "font-medium text-ink-2")}>
									<span className="mr-[3px] text-ink tabular-nums">
										{rows.length}
									</span>{" "}
									count
								</span>
							</td>
							<td className={cn(CELL, FOOTER_CELL)}>
								<button
									type="button"
									className="inline-flex h-[35px] items-center gap-1.5 text-sm leading-none font-medium text-ink-3 [transition:color_var(--duration-instant)_var(--ease-standard),scale_var(--duration-instant)_var(--ease-out-strong)] hover:text-ink active:scale-[0.96]"
								>
									<Icon size={15}>
										<path d="M12 5v14M5 12h14" />
									</Icon>
									Add calculation
								</button>
							</td>
							<td className={cn(CELL, FOOTER_CELL)}>
								<span className={FOOTER_VALUE}>—</span>
							</td>
							<td className={cn(CELL, FOOTER_CELL)}>
								<span className={cn(FOOTER_VALUE, "gap-[7px] text-ink-2")}>
									<span
										className={STRENGTH_DOT}
										style={{ background: "var(--orange)" }}
									/>
									{Math.round(
										(rows.reduce(
											(sum, row) => sum + STRENGTH[row.strength].rank,
											0,
										) /
											rows.length /
											3) *
											100,
									)}
									% average
								</span>
							</td>
							<td className={cn(CELL, FOOTER_CELL)}>
								<span className={cn(FOOTER_VALUE, "text-ink-3")}>
									{rows.filter((row) => row.website).length} links
								</span>
							</td>
							{aiAdded && (
								<td className={cn(CELL, FOOTER_CELL)}>
									<span className={FOOTER_VALUE}>
										{aiDone ? `${rows.length} filled` : "—"}
									</span>
								</td>
							)}
							<td aria-hidden="true" className={cn(CELL, FOOTER_CELL)} />
						</tr>
					</tfoot>
				</table>
			</section>

			{/* ── property configuration popover ─────────────────── */}
			{prop && meta && (
				<div
					data-recpop
					className="fixed z-50 w-[320px] origin-top-left animate-records-table-popover-in rounded-panel bg-surface px-3 pt-3 pb-1.5 shadow-overlay"
					style={{ top: prop.y, left: prop.x }}
				>
					<div className="pb-2 text-label font-medium text-ink">{prop.col}</div>

					<ConfigRow label="Type">
						<button
							type="button"
							aria-haspopup="menu"
							aria-expanded={configMenu === "type"}
							onClick={() =>
								setConfigMenu((current) => (current === "type" ? null : "type"))
							}
							className="flex items-center gap-1.5 rounded-button px-2 py-1 text-label font-medium text-ink transition-colors duration-instant hover:bg-hover"
						>
							<span className="text-ink-2">
								<Icon size={14}>
									{TYPE_GLYPHS[meta.type!] ?? TYPE_GLYPHS.Text}
								</Icon>
							</span>
							{meta.type}
							<span className="text-ink-3">
								<Icon size={12} strokeWidth={2.2}>
									<path d="M9 6l6 6-6 6" />
								</Icon>
							</span>
						</button>
						{configMenu === "type" && (
							<ConfigPicker
								label="Property type"
								selected={meta.type!}
								options={NEW_PROPERTY_TYPES.map((type) => ({
									label: type,
									icon: <Icon size={15}>{TYPE_GLYPHS[type]}</Icon>,
								}))}
								onSelect={(type) => {
									setColumnOverrides((current) => ({
										...current,
										[prop.col]: { ...current[prop.col], type },
									}));
									setConfigMenu(null);
								}}
							/>
						)}
					</ConfigRow>
					<ConfigRow label="Tool">
						<button
							type="button"
							aria-haspopup="menu"
							aria-expanded={configMenu === "tool"}
							onClick={() =>
								setConfigMenu((current) => (current === "tool" ? null : "tool"))
							}
							className="flex items-center gap-1.5 rounded-button px-2 py-1 text-label font-medium text-ink transition-colors duration-instant hover:bg-hover"
						>
							<span
								className={
									meta.toolKind === "model" ? "text-accent" : "text-ink-2"
								}
							>
								{meta.toolKind === "model" ? (
									<svg
										width="14"
										height="14"
										viewBox="0 0 24 24"
										fill="currentColor"
										aria-hidden
									>
										{TOOL_GLYPHS.model}
									</svg>
								) : (
									<Icon size={14}>{TOOL_GLYPHS[meta.toolKind!]}</Icon>
								)}
							</span>
							{meta.tool}
							<span className="text-ink-3">
								<Icon size={12} strokeWidth={2.2}>
									<path d="M9 6l6 6-6 6" />
								</Icon>
							</span>
						</button>
						{configMenu === "tool" && (
							<ConfigPicker
								label="Model"
								selected={meta.tool!}
								options={MODEL_OPTIONS.map((model) => ({
									label: model,
									icon: (
										<svg
											width="14"
											height="14"
											viewBox="0 0 24 24"
											fill="currentColor"
											aria-hidden
										>
											{TOOL_GLYPHS.model}
										</svg>
									),
								}))}
								onSelect={(tool) => {
									setColumnOverrides((current) => ({
										...current,
										[prop.col]: {
											...current[prop.col],
											tool,
											toolKind: "model",
										},
									}));
									setConfigMenu(null);
								}}
							/>
						)}
					</ConfigRow>
					<ConfigRow label="Grounding">
						<span className="flex items-center gap-2">
							<Switch
								size="sm"
								aria-label="Grounding"
								checked={grounding}
								onCheckedChange={() => setGrounding((current) => !current)}
							/>
							<button
								type="button"
								aria-label="About grounding"
								aria-expanded={groundingHelpOpen}
								onClick={() => setGroundingHelpOpen((open) => !open)}
								className="flex size-6 items-center justify-center rounded-button text-ink-3 transition-colors duration-instant hover:bg-hover hover:text-ink"
							>
								<Icon size={13}>
									<g>
										<circle cx="12" cy="12" r="9" />
										<path d="M12 8h.01M11 12h1v4h1" />
									</g>
								</Icon>
							</button>
						</span>
						{groundingHelpOpen && (
							<output className="absolute top-[30px] right-0 z-30 w-[230px] rounded-control border border-tooltip-border bg-tooltip-bg px-3 py-2.5 text-xs leading-relaxed text-tooltip-fg shadow-floating">
								Grounding lets the model verify generated values against
								connected sources.
							</output>
						)}
					</ConfigRow>
					<ConfigRow label="Inputs">
						<button
							type="button"
							aria-haspopup="menu"
							aria-expanded={configMenu === "inputs"}
							onClick={() =>
								setConfigMenu((current) =>
									current === "inputs" ? null : "inputs",
								)
							}
							className="flex max-w-[220px] items-center gap-1.5 rounded-button px-2 py-1 text-label text-ink-2 transition-colors duration-instant hover:bg-hover hover:text-ink"
						>
							{selectedInputs.length ? (
								<span className="flex min-w-0 items-center gap-1">
									{selectedInputs.slice(0, 2).map((input) => (
										<span
											key={input}
											className="max-w-[92px] truncate rounded-chip bg-accent-tint px-1.5 py-0.5 text-xs leading-normal font-medium text-accent-ink"
										>
											{input}
										</span>
									))}
									{selectedInputs.length > 2 && (
										<span className="text-caption font-medium text-ink-3">
											+{selectedInputs.length - 2}
										</span>
									)}
								</span>
							) : (
								<span>Select inputs</span>
							)}
							<span className="shrink-0 text-ink-3">
								<Icon size={12} strokeWidth={2.2}>
									<path d="M9 6l6 6-6 6" />
								</Icon>
							</span>
						</button>
						{configMenu === "inputs" && (
							<InputPicker
								selected={selectedInputs}
								options={INPUT_OPTIONS.filter((input) => input !== prop.col)}
								onToggle={(input) => {
									setInputSelections((current) => {
										const existing =
											current[prop.col] ?? (meta.inputs ? [meta.inputs] : []);
										const next = existing.includes(input)
											? existing.filter((item) => item !== input)
											: [...existing, input];
										return { ...current, [prop.col]: next };
									});
								}}
							/>
						)}
					</ConfigRow>

					{/* prompt — @-mention chips inline */}
					<div
						contentEditable
						suppressContentEditableWarning
						role="textbox"
						aria-label={`${prop.col} calculation prompt`}
						aria-multiline="true"
						spellCheck
						className="mt-2 min-h-[88px] cursor-text rounded-control bg-inset p-3 text-label leading-relaxed shadow-hairline transition-shadow duration-fast outline-none focus:shadow-[0_0_0_2px_var(--accent)]"
					>
						{meta.prompt ? (
							<span className="text-ink">
								{meta.prompt.before}
								{meta.prompt.chip && (
									<span
										contentEditable={false}
										className="rounded-chip bg-accent-tint px-1.5 py-0.5 text-xs font-medium text-accent-ink"
									>
										{meta.prompt.chip}
									</span>
								)}
								{meta.prompt.after}
							</span>
						) : (
							<span className="text-ink-3">
								Set a prompt (press @ to mention an input)
							</span>
						)}
					</div>

					<Button
						type="button"
						variant="secondary"
						disabled={!!calc}
						onClick={() => {
							setCalc({ col: prop.col, resolved: 0 });
							setProp(null);
						}}
						className="mt-2.5 w-full"
					>
						<Icon size={14} strokeWidth={1.9}>
							<path d="M21 12a9 9 0 1 1-2.64-6.36M21 3v6h-6" />
						</Icon>
						Go calculate
					</Button>

					<GlideMenu
						className="mt-3 flex flex-col gap-0.5 border-t border-line pt-2"
						highlightClassName="-inset-x-1.5 rounded-control bg-hover"
					>
						<button
							data-menu-row
							type="button"
							aria-pressed={pinnedColumns.has(prop.col)}
							onClick={() =>
								setPinnedColumns((current) => {
									const next = new Set(current);
									if (next.has(prop.col)) next.delete(prop.col);
									else next.add(prop.col);
									return next;
								})
							}
							className="relative z-10 -mx-1.5 flex h-8 items-center gap-2.5 rounded-control px-1.5 text-left text-label leading-none text-ink transition-transform duration-fast active:scale-[0.96]"
						>
							<span
								className={
									pinnedColumns.has(prop.col) ? "text-accent" : "text-ink-2"
								}
							>
								<Icon size={15}>
									<path d="M12 17v5M8 3h8l-1 7 3 3H6l3-3-1-7z" />
								</Icon>
							</span>
							{pinnedColumns.has(prop.col) ? "Unpin" : "Pin"}
						</button>
						<button
							data-menu-row
							type="button"
							aria-expanded={moreSettingsOpen}
							onClick={() => setMoreSettingsOpen((open) => !open)}
							className="relative z-10 -mx-1.5 flex h-8 items-center gap-2.5 rounded-control px-1.5 text-left text-label leading-none text-ink transition-transform duration-fast active:scale-[0.96]"
						>
							<span className={moreSettingsOpen ? "text-ink" : "text-ink-2"}>
								<Icon size={15}>
									<g>
										<circle cx="12" cy="12" r="3" />
										<path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1" />
									</g>
								</Icon>
							</span>
							<span className="flex-1">More settings</span>
							<span
								className={`text-ink-3 transition-transform duration-fast ${moreSettingsOpen ? "rotate-90" : ""}`}
							>
								<Icon size={12} strokeWidth={2.2}>
									<path d="M9 6l6 6-6 6" />
								</Icon>
							</span>
						</button>
						{prop.col === AI_LABEL && (
							<button
								data-menu-row
								type="button"
								onClick={() => {
									setAiAdded(false);
									setAiDone(false);
									setProp(null);
								}}
								className="relative z-10 -mx-1.5 flex h-8 items-center gap-2.5 rounded-control px-1.5 text-left text-label leading-none text-ink transition-transform duration-fast active:scale-[0.96]"
							>
								<span className="text-ink-2">
									<Icon size={15}>
										<g>
											<path d="M10.6 5.1A9.8 9.8 0 0 1 12 5c7 0 10 7 10 7a16.3 16.3 0 0 1-2.1 3M6.6 6.6A16 16 0 0 0 2 12s3 7 10 7a9.7 9.7 0 0 0 5.4-1.6M3 3l18 18" />
											<path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
										</g>
									</Icon>
								</span>
								Hide from view
							</button>
						)}
					</GlideMenu>

					{moreSettingsOpen && (
						<div className="mt-2 animate-records-table-settings-in border-t border-line pt-2">
							<div className="pb-1 text-caption font-medium text-ink-3">
								Behavior
							</div>
							<ConfigRow label="Required value">
								<Switch
									size="sm"
									aria-label="Required value"
									checked={advancedSettings.required}
									onCheckedChange={() =>
										setAdvancedSettings((current) => ({
											...current,
											required: !current.required,
										}))
									}
								/>
							</ConfigRow>
							<ConfigRow label="Allow empty results">
								<Switch
									size="sm"
									aria-label="Allow empty results"
									checked={advancedSettings.allowEmpty}
									onCheckedChange={() =>
										setAdvancedSettings((current) => ({
											...current,
											allowEmpty: !current.allowEmpty,
										}))
									}
								/>
							</ConfigRow>
							<ConfigRow label="Show confidence">
								<Switch
									size="sm"
									aria-label="Show confidence"
									checked={advancedSettings.confidence}
									onCheckedChange={() =>
										setAdvancedSettings((current) => ({
											...current,
											confidence: !current.confidence,
										}))
									}
								/>
							</ConfigRow>
						</div>
					)}
				</div>
			)}

			{/* ── new property type menu ─────────────────────────── */}
			{addOpen && (
				<div
					data-recpop
					className="fixed z-50 w-[260px] origin-top-left animate-records-table-popover-in rounded-panel bg-surface p-1.5 shadow-overlay"
					style={{ top: addOpen.y, left: addOpen.x }}
				>
					<div className="px-2 pt-1 pb-1 text-xs leading-normal font-medium text-ink-3">
						New property
					</div>
					<GlideMenu className="flex flex-col gap-px">
						{NEW_PROPERTY_TYPES.map((type) => (
							<button
								key={type}
								data-menu-row
								type="button"
								onClick={() => {
									setAddOpen(null);
									setAiDone(false);
									setAiAdded(true);
									setPendingOpenAi(true);
								}}
								className="relative z-10 flex h-9 w-full items-center gap-2.5 rounded-[calc(var(--radius-panel)-6px)] px-2 text-left text-label text-ink"
							>
								<span className="text-ink-2">
									<Icon size={15}>{TYPE_GLYPHS[type]}</Icon>
								</span>
								{type}
							</button>
						))}
					</GlideMenu>
				</div>
			)}

			{/* ── table options menu ─────────────────────────────── */}
			{tableMenuOpen && (
				<div
					data-recpop
					className="fixed z-50 w-[220px] origin-top-right animate-records-table-popover-in rounded-panel bg-surface p-1.5 shadow-overlay"
					style={{ top: tableMenuOpen.y, left: tableMenuOpen.x }}
				>
					<div className="px-2 pt-1 pb-1 text-xs leading-normal font-medium text-ink-3">
						Table options
					</div>
					<GlideMenu className="flex flex-col gap-px">
						<button
							data-menu-row
							type="button"
							onClick={() => {
								const position = tableMenuOpen;
								setTableMenuOpen(null);
								setAddOpen({
									x: Math.min(position.x, window.innerWidth - 276),
									y: position.y,
								});
							}}
							className="relative z-10 flex h-9 w-full items-center gap-2.5 rounded-[calc(var(--radius-panel)-6px)] px-2 text-left text-label text-ink"
						>
							<span className="text-ink-2">
								<Icon size={15} strokeWidth={2}>
									<path d="M12 5v14M5 12h14" />
								</Icon>
							</span>
							Add property
						</button>
						<button
							data-menu-row
							type="button"
							onClick={() => {
								setColumnWidths({
									company: 220,
									categories: 220,
									last: 155,
									strength: 180,
									links: 160,
									ai: 200,
								});
								setTableMenuOpen(null);
							}}
							className="relative z-10 flex h-9 w-full items-center gap-2.5 rounded-[calc(var(--radius-panel)-6px)] px-2 text-left text-label text-ink"
						>
							<span className="text-ink-2">
								<Icon size={15}>
									<path d="M4 8h16M7 4 3 8l4 4M17 4l4 4-4 4M4 16h16" />
								</Icon>
							</span>
							Compact columns
						</button>
						<button
							data-menu-row
							type="button"
							onClick={() => {
								setColumnWidths({
									...(initialColumnWidthsRef.current ?? DEFAULT_COLUMN_WIDTHS),
								});
								setTableMenuOpen(null);
							}}
							className="relative z-10 flex h-9 w-full items-center gap-2.5 rounded-control px-2 text-left text-label text-ink"
						>
							<span className="text-ink-2">
								<Icon size={15}>
									<path d="M3 12a9 9 0 1 0 3-6.7M3 4v6h6" />
								</Icon>
							</span>
							Reset column widths
						</button>
						<div className="my-1 h-px bg-line" />
						<button
							data-menu-row
							type="button"
							onClick={() => {
								setSelected(new Set());
								setTableMenuOpen(null);
							}}
							className="relative z-10 flex h-9 w-full items-center gap-2.5 rounded-control px-2 text-left text-label text-ink"
						>
							<span className="text-ink-2">
								<Icon size={15}>
									<path d="M5 5l14 14M19 5 5 19" />
								</Icon>
							</span>
							Clear selection
						</button>
					</GlideMenu>
				</div>
			)}
		</div>
	);
}

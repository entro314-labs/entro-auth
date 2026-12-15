"use client";

import { ArrowUp } from "lucide-react";
import {
	AnimatePresence,
	animate,
	motion,
	useMotionValue,
	useReducedMotion,
} from "motion/react";
import type { Transition, Variants } from "motion/react";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type {
	KeyboardEvent,
	MouseEvent as ReactMouseEvent,
	ReactNode,
	RefObject,
} from "react";

import { Button } from "../button/button";
import { motionTokens } from "../lib/motion-tokens";
import { cn } from "../lib/utils";

export type SortDirection = "asc" | "desc";
export interface SortState {
	key: string;
	direction: SortDirection;
}

export interface DataColumn<T> {
	key: string;
	label: string;
	sortable?: boolean;
	render?: (value: unknown, row: T) => ReactNode;
	/** Right-aligns the column with tabular numerals. Detected when every value is a number. */
	numeric?: boolean;
	/**
	 * Fixed width such as 120 or "20%". Other columns are measured once and held, so sorting never
	 * reflows them.
	 */
	width?: number | string;
}

export interface SortableDataTableProps<T extends Record<string, unknown>> {
	rows: T[];
	columns: Array<DataColumn<T>>;
	rowKey: keyof T | ((row: T) => string);
	caption?: string;
	emptyMessage?: string;
	/** Sort applied on the first render. */
	defaultSort?: SortState;
	onSortChange?: (sort: SortState) => void;
	/** Adds a checkbox column, row click selection, and a count line with a clear action. */
	selectable?: boolean;
	selectedKeys?: string[];
	defaultSelectedKeys?: string[];
	onSelectionChange?: (keys: string[]) => void;
	/** Noun for the count line, as in "6 projects". */
	itemName?: { one: string; other: string };
	/**
	 * Adds a handle on each column's right edge to drag, or move with ← and →, to change its width;
	 * the next column gives or takes the difference. Columns with a fixed `width` keep it.
	 */
	resizable?: boolean;
}

/** No column narrower than this share of the table, so a drag can never hide one. */
const MIN_COLUMN = 6;

/**
 * The handle on a column's right edge: drag it, or focus it and press ← →. It reports each change
 * in pixels, 16px per key press. Shared with DataGrid.
 */
export function ColumnResizer({
	label,
	resizeLabel,
	value,
	min,
	max,
	onResize,
}: {
	label: string;
	/** The handle's accessible name; "Resize {label}" by default. */
	resizeLabel?: string;
	/** The column's current size, in whatever unit `min` and `max` use, for assistive tech. */
	value: number;
	min: number;
	max: number;
	onResize: (deltaPx: number) => void;
}) {
	const last = useRef<number | null>(null);
	const [dragging, setDragging] = useState(false);
	return (
		<span
			role="separator"
			aria-orientation="vertical"
			aria-label={resizeLabel ?? `Resize ${label}`}
			aria-valuenow={Math.round(value)}
			aria-valuemin={min}
			aria-valuemax={max}
			// oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a focusable separator with a value is a window splitter, an interactive widget in WAI-ARIA; the arrow keys resize the column
			tabIndex={0}
			data-dragging={dragging || undefined}
			className="group/resize absolute inset-y-0 -right-1.5 z-2 flex w-3 cursor-col-resize touch-none justify-center -outline-offset-2 max-[620px]:hidden"
			onClick={(event) => event.stopPropagation()}
			onPointerDown={(event) => {
				if (event.button !== 0) return;
				event.preventDefault();
				event.currentTarget.setPointerCapture(event.pointerId);
				last.current = event.clientX;
				setDragging(true);
			}}
			onPointerMove={(event) => {
				if (last.current === null) return;
				onResize(event.clientX - last.current);
				last.current = event.clientX;
			}}
			onPointerUp={() => {
				last.current = null;
				setDragging(false);
			}}
			onPointerCancel={() => {
				last.current = null;
				setDragging(false);
			}}
			onKeyDown={(event) => {
				if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
				event.preventDefault();
				// The table moves focus between header controls with the arrows; here they resize instead.
				event.stopPropagation();
				onResize(event.key === "ArrowRight" ? 16 : -16);
			}}
		>
			{/* At rest a short rule between headings; it runs the header's height while it is grabbed. */}
			<span
				aria-hidden="true"
				className="my-auto h-4 w-px bg-line-strong transition-[height,background-color] duration-fast ease-standard group-hover/resize:h-full group-data-dragging/resize:h-full group-data-dragging/resize:bg-accent motion-reduce:transition-none"
			/>
		</span>
	);
}

const collator = new Intl.Collator("en", {
	numeric: true,
	sensitivity: "base",
});
/**
 * Readable text for any cell value: primitives as written, dates in local form, other values as
 * JSON.
 */
function text(value: unknown): string {
	if (typeof value === "string") return value;
	if (
		typeof value === "number" ||
		typeof value === "boolean" ||
		typeof value === "bigint"
	)
		return String(value);
	if (value instanceof Date) return value.toString();
	return JSON.stringify(value) ?? "";
}
const isEmpty = (value: unknown) => value == null || value === "";
const comparable = (value: unknown) =>
	value instanceof Date ? value.getTime() : value;
const blur = (px: number) => `blur(${px}px)`;
const enter: Transition = {
	duration: motionTokens.duration.standard,
	ease: [...motionTokens.ease.enter],
};
const leave: Transition = {
	duration: motionTokens.duration.fast,
	ease: [...motionTokens.ease.standard],
};
const instant: Transition = { duration: motionTokens.duration.instant };
/** Changing text rises in from the side it is moving toward and lifts away on the other. */
const rise: Variants = {
	enter: (direction: number) => ({
		opacity: 0,
		y: `${0.3 * direction}em`,
		filter: blur(motionTokens.blur.soft),
	}),
	shown: { opacity: 1, y: "0em", filter: blur(0), transition: enter },
	gone: (direction: number) => ({
		opacity: 0,
		y: `${-0.3 * direction}em`,
		filter: blur(motionTokens.blur.subtle),
		transition: leave,
	}),
};
/**
 * Reduced motion keeps the same properties as rise (no travel, no blur) so the server and a
 * reduced-motion client render identical styles.
 */
const fade: Variants = {
	enter: { opacity: 0, y: "0em", filter: blur(0) },
	shown: { opacity: 1, y: "0em", filter: blur(0), transition: instant },
	gone: { opacity: 0, y: "0em", filter: blur(0), transition: instant },
};
const checkPath = "M4.25 9.25 L7.25 12.25 L13.75 5.75";
const dashPath = "M4.75 9 L9 9 L13.25 9";

/* Below 620px the table folds: the header becomes a scrolling strip of sort controls, so sorting stays one tap away on a phone,
 * and each row folds into two lines, the first column with its number, then the remaining details. */
/**
 * Cells are opaque so rows passing each other during a sort cover one another cleanly instead of
 * blending text.
 */
const cell = cn(
	"bg-(--cell-fill) transition-[background-color,color] duration-standard ease-standard [--cell-base:var(--surface)] [--cell-fill:var(--cell-base)] motion-reduce:transition-none!",
	"max-[620px]:block max-[620px]:h-auto max-[620px]:border-0 max-[620px]:bg-transparent max-[620px]:p-0",
);
const rowFold =
	"max-[620px]:relative max-[620px]:flex max-[620px]:w-full max-[620px]:min-h-16 max-[620px]:box-border max-[620px]:flex-wrap max-[620px]:items-baseline max-[620px]:content-center max-[620px]:gap-x-2 max-[620px]:gap-y-0.5 max-[620px]:border-b max-[620px]:border-line-soft max-[620px]:bg-(--row-fill) max-[620px]:px-4 max-[620px]:py-2.5 max-[620px]:[--row-fill:var(--surface)] max-[620px]:transition-[background-color] max-[620px]:duration-standard max-[620px]:ease-standard max-[620px]:last:border-b-0 max-[620px]:after:order-1 max-[620px]:after:basis-full max-[620px]:after:content-['']";
const numericCell = "text-right tabular-nums";
/** Check and dash share three points, so the header box morphs between all and some. */
/** Text that changes in place. The slot eases to the new width, so the words beside it never jump. */
function Swap({
	value,
	direction,
	reduced,
	className,
}: {
	value: string;
	direction: number;
	reduced: boolean;
	className?: string;
}) {
	const inner = useRef<HTMLSpanElement>(null);
	const width = useMotionValue<number | string>("auto");
	useLayoutEffect(() => {
		const node = inner.current;
		if (!node) return;
		let settled = false;
		const measure = () => {
			const next = node.getBoundingClientRect().width;
			if (settled && !reduced) animate(width, next, motionTokens.spring.morph);
			else width.jump(next);
			settled = true;
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(node);
		return () => observer.disconnect();
	}, [reduced, width]);
	return (
		<motion.span className={cn("inline-block", className)} style={{ width }}>
			<span ref={inner} className="relative inline-flex w-max">
				<AnimatePresence mode="popLayout" initial={false} custom={direction}>
					<motion.span
						key={value}
						className="inline-block whitespace-nowrap"
						custom={direction}
						variants={reduced ? fade : rise}
						initial="enter"
						animate="shown"
						exit="gone"
					>
						{value}
					</motion.span>
				</AnimatePresence>
			</span>
		</motion.span>
	);
}

/**
 * The arrow fades in where a column becomes sorted and flips on a spring when the direction
 * changes.
 */
function SortGlyph({
	active,
	descending,
	reduced,
}: {
	active: boolean;
	descending: boolean;
	reduced: boolean;
}) {
	const rotate = useMotionValue(descending ? 180 : 0);
	const seen = useRef({ active, hiddenAt: -Infinity });
	useLayoutEffect(() => {
		const state = seen.current;
		if (active) {
			// Turn only while the arrow is visible; a freshly shown arrow starts pointing the right way.
			const visible = state.active || performance.now() - state.hiddenAt < 160;
			if (visible && !reduced)
				animate(rotate, descending ? 180 : 0, motionTokens.spring.snappy);
			else rotate.jump(descending ? 180 : 0);
		} else if (state.active) state.hiddenAt = performance.now();
		state.active = active;
	}, [active, descending, reduced, rotate]);
	const transition: Transition = reduced
		? instant
		: active
			? { opacity: enter, filter: enter, scale: motionTokens.spring.snappy }
			: {
					duration: motionTokens.duration.instant,
					ease: [...motionTokens.ease.standard],
				};
	return (
		<span
			className="relative grid size-4 flex-none place-items-center"
			aria-hidden="true"
		>
			<ArrowUp
				className={cn(
					"absolute inset-0 grid place-items-center text-ink-3 opacity-0 transition-opacity duration-fast ease-standard motion-reduce:transition-none!",
					!active &&
						"group-hover/sort:opacity-60 group-focus-visible/sort:opacity-60",
				)}
				size={16}
				strokeWidth={1.75}
			/>
			<motion.span
				className="absolute inset-0 grid place-items-center text-ink"
				style={{ rotate }}
				initial={false}
				animate={
					active
						? { opacity: 1, scale: 1, filter: blur(0) }
						: { opacity: 0, scale: 0.6, filter: blur(motionTokens.blur.subtle) }
				}
				transition={transition}
			>
				<ArrowUp size={16} strokeWidth={1.75} />
			</motion.span>
		</span>
	);
}

function SelectBox({
	checked,
	mixed = false,
	label,
	nav,
	reduced,
	onToggle,
	inputRef,
}: {
	checked: boolean;
	mixed?: boolean;
	label: string;
	nav: "head" | "row";
	reduced: boolean;
	onToggle: (extend: boolean) => void;
	inputRef?: RefObject<HTMLInputElement | null>;
}) {
	const local = useRef<HTMLInputElement>(null);
	const ref = inputRef ?? local;
	const on = checked || mixed;
	useLayoutEffect(() => {
		if (ref.current) ref.current.indeterminate = mixed;
	}, [mixed, ref]);
	const opacity: Transition = {
		duration: on ? motionTokens.duration.instant : motionTokens.duration.fast,
		ease: [...motionTokens.ease.standard],
	};
	return (
		<label
			className={cn(
				"group/select relative flex h-11 w-full cursor-pointer items-center",
				nav === "head" ? "max-[620px]:h-8" : "max-[620px]:justify-center",
			)}
		>
			<input
				ref={ref}
				type="checkbox"
				className="peer absolute inset-0 m-0 size-full cursor-pointer opacity-0"
				checked={checked}
				aria-label={label}
				data-nav={nav}
				onChange={(event) =>
					onToggle((event.nativeEvent as MouseEvent).shiftKey)
				}
			/>
			{/* The native checkbox is hidden, so its keyboard focus outline is drawn on the visible box. */}
			<span
				className={cn(
					"pointer-events-none relative block size-[18px] flex-none rounded-chip border bg-surface text-control-glyph [transition:border-color_var(--duration-fast)_var(--ease-standard),transform_var(--duration-spring)_var(--ease-spring)] peer-focus-visible:[outline:var(--focus-outline-width,2px)_solid_var(--focus-outline,color-mix(in_oklab,var(--accent-ink)_72%,transparent))] peer-focus-visible:outline-offset-2 peer-active:transform-[scale(.95)] peer-active:[transition:border-color_var(--duration-fast)_var(--ease-standard),transform_var(--duration-instant)_var(--ease-standard)] motion-reduce:transition-none! motion-reduce:peer-active:transform-none",
					on
						? "border-control-on"
						: "border-line-strong group-hover/select:border-ink-3",
				)}
				data-on={on || undefined}
				aria-hidden="true"
			>
				<motion.span
					className="absolute -inset-px rounded-[inherit] bg-control-on"
					initial={false}
					animate={{ opacity: on ? 1 : 0, scale: on ? 1 : 0.6 }}
					transition={
						reduced
							? { duration: 0 }
							: { scale: motionTokens.spring.snappy, opacity }
					}
				/>
				<svg
					className="absolute -inset-px size-[18px] overflow-visible"
					viewBox="0 0 18 18"
					fill="none"
					focusable="false"
				>
					<motion.path
						initial={false}
						animate={{
							d: mixed ? dashPath : checkPath,
							pathLength: on ? 1 : 0,
							opacity: on ? 1 : 0,
						}}
						transition={
							reduced
								? { duration: 0 }
								: {
										d: motionTokens.spring.morph,
										pathLength: motionTokens.spring.snappy,
										opacity,
									}
						}
						stroke="currentColor"
						strokeWidth={1.75}
						strokeLinecap="round"
						strokeLinejoin="round"
					/>
				</svg>
			</span>
		</label>
	);
}

const DEFAULT_ITEM_NAME: NonNullable<
	SortableDataTableProps<never>["itemName"]
> = {
	one: "row",
	other: "rows",
};

export function SortableDataTable<T extends Record<string, unknown>>({
	rows,
	columns,
	rowKey,
	caption = "Data table",
	emptyMessage = "No rows to show",
	defaultSort,
	onSortChange,
	selectable = false,
	selectedKeys,
	defaultSelectedKeys,
	onSelectionChange,
	itemName = DEFAULT_ITEM_NAME,
	resizable = false,
}: SortableDataTableProps<T>) {
	const reduced = useReducedMotion() ?? false;
	const tableRef = useRef<HTMLTableElement>(null);
	const selectAllRef = useRef<HTMLInputElement>(null);
	const anchor = useRef<string | null>(null);
	const [sort, setSort] = useState<SortState | null>(defaultSort ?? null);
	const [announcement, setAnnouncement] = useState("");
	const [internalSelection, setInternalSelection] = useState<string[]>(
		defaultSelectedKeys ?? [],
	);
	const selection = useMemo(
		() => new Set(selectedKeys ?? internalSelection),
		[internalSelection, selectedKeys],
	);

	const sortedRows = useMemo(() => {
		if (!sort) return rows;
		return rows
			.map((row, index) => ({ row, index }))
			.toSorted((a, b) => {
				const left = comparable(a.row[sort.key]);
				const right = comparable(b.row[sort.key]);
				// Empty values stay at the bottom in both directions.
				if (isEmpty(left) || isEmpty(right))
					return isEmpty(left) === isEmpty(right)
						? a.index - b.index
						: isEmpty(left)
							? 1
							: -1;
				const result =
					typeof left === "number" && typeof right === "number"
						? left - right
						: collator.compare(text(left), text(right));
				return (
					(sort.direction === "asc" ? result : -result) || a.index - b.index
				);
			})
			.map((entry) => entry.row);
	}, [rows, sort]);

	const numeric = useMemo(
		() =>
			new Set(
				columns
					.filter(
						(column) =>
							column.numeric ??
							(rows.some((row) => typeof row[column.key] === "number") &&
								rows.every(
									(row) =>
										typeof row[column.key] === "number" ||
										isEmpty(row[column.key]),
								)),
					)
					.map((column) => column.key),
			),
		[columns, rows],
	);
	const getRowKey = (row: T) =>
		String(typeof rowKey === "function" ? rowKey(row) : row[rowKey]);
	const keys = sortedRows.map(getRowKey);
	const order = keys.join("\u0000");
	const selectedCount = keys.filter((key) => selection.has(key)).length;
	const allSelected = keys.length > 0 && selectedCount === keys.length;

	// Measure the natural column widths once, then hold them with a fixed layout so nothing reflows while rows move.
	const signature = [
		selectable ? "select" : "",
		...columns.map((column) => column.key),
	].join("\u0000");
	const [locked, setLocked] = useState<{
		signature: string;
		widths: Record<string, number>;
	} | null>(null);
	const widths = locked?.signature === signature ? locked.widths : null;
	useLayoutEffect(() => {
		const table = tableRef.current;
		if (!table || widths) return;
		const measure = () => {
			const total = table.getBoundingClientRect().width;
			if (!total || getComputedStyle(table).display !== "table") return false;
			const next: Record<string, number> = {};
			table
				.querySelectorAll<HTMLElement>("thead th[data-key]")
				.forEach((cell) => {
					next[cell.dataset.key ?? ""] =
						(cell.getBoundingClientRect().width / total) * 100;
				});
			setLocked({ signature, widths: next });
			return true;
		};
		if (measure()) return;
		const observer = new ResizeObserver(() => {
			if (measure()) observer.disconnect();
		});
		observer.observe(table);
		return () => observer.disconnect();
	}, [signature, widths]);

	// A drag moves the edge between a column and the next one: one grows by what the other gives up.
	const resize = (index: number, delta: number) => {
		setLocked((current) => {
			const a = columns[index]?.key;
			const b = columns[index + 1]?.key;
			if (
				!current ||
				current.signature !== signature ||
				a === undefined ||
				b === undefined
			)
				return current;
			const left = current.widths[a] ?? 0;
			const right = current.widths[b] ?? 0;
			const shift = Math.min(
				Math.max(delta, MIN_COLUMN - left),
				right - MIN_COLUMN,
			);
			if (!shift) return current;
			return {
				signature,
				widths: { ...current.widths, [a]: left + shift, [b]: right - shift },
			};
		});
	};

	// A still tint under the sorted column fills the gaps that open while rows pass each other.
	const [band, setBand] = useState<{ left: number; width: number } | null>(
		null,
	);
	const seenSort = useRef(false);
	useLayoutEffect(() => {
		const table = tableRef.current;
		const key = sort?.key;
		const update = () => {
			const cell = key
				? table?.querySelector<HTMLElement>(
						`thead th[data-key="${CSS.escape(key)}"]`,
					)
				: null;
			setBand((current) =>
				!cell
					? null
					: current?.left === cell.offsetLeft &&
						  current.width === cell.offsetWidth
						? current
						: { left: cell.offsetLeft, width: cell.offsetWidth },
			);
		};
		update();
		if (!table || !key) return;
		// On a phone the header is a scrolling strip of sort controls; keep the active one in view.
		const cell = table.querySelector<HTMLElement>(
			`thead th[data-key="${CSS.escape(key)}"]`,
		);
		const strip = cell?.parentElement;
		if (
			cell &&
			strip &&
			strip.scrollWidth > strip.clientWidth &&
			getComputedStyle(table).display !== "table"
		) {
			const bounds = strip.getBoundingClientRect(),
				target = cell.getBoundingClientRect(),
				inset = 8;
			const start =
				Math.max(
					bounds.left,
					strip.querySelector("th:not([data-key])")?.getBoundingClientRect()
						.right ?? bounds.left,
				) + inset;
			const shift =
				target.right > bounds.right - inset
					? target.right - bounds.right + inset
					: target.left < start
						? target.left - start
						: 0;
			if (shift)
				strip.scrollTo({
					left: strip.scrollLeft + shift,
					behavior: reduced || !seenSort.current ? "auto" : "smooth",
				});
		}
		seenSort.current = true;
		const observer = new ResizeObserver(update);
		observer.observe(table);
		return () => observer.disconnect();
	}, [reduced, sort?.key, widths]);

	const shownCount = selectedCount || keys.length;
	const noun = selectedCount
		? "selected"
		: keys.length === 1
			? itemName.one
			: itemName.other;
	const [lastCount, setLastCount] = useState(shownCount);
	const [countDirection, setCountDirection] = useState(1);
	if (shownCount !== lastCount) {
		setLastCount(shownCount);
		setCountDirection(shownCount > lastCount ? 1 : -1);
	}

	function sortBy(column: DataColumn<T>) {
		const next: SortState = {
			key: column.key,
			direction:
				sort?.key === column.key && sort.direction === "asc" ? "desc" : "asc",
		};
		setSort(next);
		onSortChange?.(next);
		setAnnouncement(
			`Sorted by ${column.label}, ${next.direction === "asc" ? "ascending" : "descending"}`,
		);
	}

	function commit(next: Set<string>) {
		const list = keys.filter((key) => next.has(key));
		if (selectedKeys === undefined) setInternalSelection(list);
		onSelectionChange?.(list);
		setAnnouncement(
			list.length
				? `${list.length} of ${keys.length} selected`
				: "Selection cleared",
		);
	}

	function toggleRow(key: string, extend: boolean) {
		const next = new Set(selection);
		const checked = !selection.has(key);
		const from = extend && anchor.current ? keys.indexOf(anchor.current) : -1;
		const to = keys.indexOf(key);
		(from < 0
			? [key]
			: keys.slice(Math.min(from, to), Math.max(from, to) + 1)
		).forEach((item) => (checked ? next.add(item) : next.delete(item)));
		anchor.current = key;
		commit(next);
	}

	function clearSelection() {
		commit(new Set());
		selectAllRef.current?.focus();
	}

	function onRowClick(
		event: ReactMouseEvent<HTMLTableRowElement>,
		key: string,
	) {
		if (
			!selectable ||
			(event.target as HTMLElement).closest(
				"a, button, input, label, select, textarea, [role='button'], [contenteditable='true']",
			) ||
			window.getSelection()?.toString()
		)
			return;
		toggleRow(key, event.shiftKey);
		// Keep the keyboard path where the pointer left off, so arrows continue from this row.
		event.currentTarget
			.querySelector<HTMLInputElement>("input[type='checkbox']")
			?.focus({ preventScroll: true });
	}

	/** Arrows walk the header controls and the row checkboxes; Escape clears the selection. */
	function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
		const target = event.target as HTMLElement;
		if (event.key === "Escape" && selectedCount) {
			event.preventDefault();
			event.stopPropagation();
			if (target.dataset.clear !== undefined) clearSelection();
			else commit(new Set());
			return;
		}
		const nav = target.dataset.nav;
		if (!nav) return;
		const list = (name: string) => [
			...event.currentTarget.querySelectorAll<HTMLElement>(
				`[data-nav="${name}"]`,
			),
		];
		const items = list(nav);
		const index = items.indexOf(target);
		const steps: Record<string, [HTMLElement[], number]> =
			nav === "head"
				? {
						ArrowRight: [items, index + 1],
						ArrowLeft: [items, index - 1],
						Home: [items, 0],
						End: [items, items.length - 1],
						...(target === selectAllRef.current
							? { ArrowDown: [list("row"), 0] }
							: {}),
					}
				: {
						ArrowDown: [items, index + 1],
						ArrowUp:
							index === 0 && selectAllRef.current
								? [[selectAllRef.current], 0]
								: [items, index - 1],
						Home: [items, 0],
						End: [items, items.length - 1],
					};
		const step = steps[event.key];
		const next = step?.[0][step[1]];
		if (!next) return;
		event.preventDefault();
		next.focus();
	}

	/** Selected rows take an accent tint; pointing at a row deepens whatever fill it has. */
	const fill = (selected: boolean) =>
		selected
			? "[--cell-fill:color-mix(in_oklab,var(--accent)_8%,var(--cell-base))] group-hover/row:[--cell-fill:color-mix(in_oklab,var(--accent)_11%,var(--cell-base))]"
			: "group-hover/row:[--cell-fill:color-mix(in_oklab,var(--ink)_3%,var(--cell-base))]";
	/** On a phone the sorted value lifts to full contrast, echoing the tinted column on wider screens. */
	const foldedCell = (
		columnIndex: number,
		isNumeric: boolean,
		sorted: boolean,
	) => {
		if (columnIndex === 0)
			return "max-[620px]:order-0 max-[620px]:flex-[1_1_0] max-[620px]:text-sm/[inherit] max-[620px]:font-medium max-[620px]:text-ink";
		if (
			isNumeric &&
			columns.slice(0, columnIndex).some((column) => numeric.has(column.key))
		)
			return "max-[620px]:order-2 max-[620px]:ml-0 max-[620px]:pl-0 max-[620px]:text-xs/[inherit] max-[620px]:text-ink-2";
		if (isNumeric)
			return "max-[620px]:order-0 max-[620px]:flex-none max-[620px]:ml-auto max-[620px]:pl-2 max-[620px]:text-sm/[inherit] max-[620px]:text-ink";
		return sorted ? "max-[620px]:text-ink" : "";
	};

	return (
		// oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- delegates arrow keys between the header controls and row checkboxes, and Escape to clear
		<div
			className="relative w-full max-w-full min-w-0 rounded-window bg-canvas px-1 pb-1 font-body text-ink [--column-tint:var(--hover)]"
			onKeyDown={onKeyDown}
		>
			{/* A rounded tray: the head and the selection footer sit on it, the rows on a card inside
          it. The scroller's rounded clip shapes the card's lower corners, the first row's corner
          cells its upper ones. */}
			<div className="relative overflow-x-auto overscroll-x-contain rounded-card max-[620px]:overflow-visible">
				{band ? (
					<span
						className="pointer-events-none absolute inset-y-0 bg-(--column-tint) max-[620px]:hidden"
						style={{ left: band.left, width: band.width }}
						aria-hidden="true"
					/>
				) : null}
				{/* The explicit table roles are deliberate: below 620px the table, rows and cells are laid out as blocks and flex rows, which strips their implicit roles. */}
				{/* oxlint-disable jsx-a11y/no-redundant-roles, jsx-a11y/no-interactive-element-to-noninteractive-role */}
				<table
					ref={tableRef}
					role="table"
					className={cn(
						"relative z-1 w-full min-w-[560px] border-separate border-spacing-0 text-left text-sm leading-body tracking-body [&>tbody>tr:first-child>td:first-child]:rounded-tl-card [&>tbody>tr:first-child>td:last-child]:rounded-tr-card",
						widths && "table-fixed",
						"max-[620px]:block max-[620px]:max-w-full max-[620px]:min-w-0",
					)}
					data-fixed={widths ? "" : undefined}
					data-selectable={selectable || undefined}
				>
					<caption className="sr-only">{caption}</caption>
					<colgroup>
						{selectable ? <col className="w-11" /> : null}
						{columns.map((column, index) => (
							<col
								key={column.key}
								style={{
									width:
										column.width !== undefined
											? typeof column.width === "number"
												? `${column.width}px`
												: column.width
											: widths && index > 0
												? `${widths[column.key]}%`
												: undefined,
								}}
							/>
						))}
					</colgroup>
					<thead role="rowgroup" className="max-[620px]:block">
						<tr
							role="row"
							className="max-[620px]:flex max-[620px]:scrollbar-none max-[620px]:items-center max-[620px]:gap-1 max-[620px]:overflow-x-auto max-[620px]:px-2 max-[620px]:py-1 max-[620px]:[&::-webkit-scrollbar]:hidden"
						>
							{/* On a phone select all stays pinned while the sort controls scroll beneath it; once the strip scrolls, a fade off the pinned cell hides the
              word sliding under it. Browsers without scroll-driven animations would play the fade once and leave it on, so they keep it off. */}
							{selectable ? (
								<th
									scope="col"
									role="columnheader"
									className={cn(
										cell,
										"h-11 w-11 py-0 pr-0 pl-4 [--cell-base:var(--canvas)]",
										"max-[620px]:sticky max-[620px]:-left-2 max-[620px]:z-1 max-[620px]:-ml-2 max-[620px]:w-10 max-[620px]:bg-canvas max-[620px]:py-0 max-[620px]:pr-0 max-[620px]:pl-3 max-[620px]:after:pointer-events-none max-[620px]:after:absolute max-[620px]:after:inset-y-0 max-[620px]:after:left-full max-[620px]:after:w-9 max-[620px]:after:bg-[linear-gradient(to_right,var(--canvas)_45%,transparent)] max-[620px]:after:opacity-0 max-[620px]:after:content-['']",
										"max-[620px]:supports-[animation-timeline:scroll()]:after:animate-sortable-data-table-strip-fade max-[620px]:supports-[animation-timeline:scroll()]:after:[animation-range:0_24px]! max-[620px]:supports-[animation-timeline:scroll()]:after:[animation-timeline:scroll(nearest_inline)]!",
									)}
								>
									<SelectBox
										inputRef={selectAllRef}
										checked={allSelected}
										mixed={selectedCount > 0 && !allSelected}
										label="Select all rows"
										nav="head"
										reduced={reduced}
										onToggle={() =>
											commit(allSelected ? new Set() : new Set(keys))
										}
									/>
								</th>
							) : null}
							{columns.map((column, index) => {
								const active = sort?.key === column.key;
								const sortable = column.sortable !== false;
								const isNumeric = numeric.has(column.key);
								const resizes =
									resizable &&
									widths &&
									column.width === undefined &&
									columns[index + 1] !== undefined &&
									columns[index + 1]?.width === undefined;
								return (
									<th
										key={column.key}
										scope="col"
										role="columnheader"
										className={cn(
											cell,
											"relative h-11 px-4 text-left text-sm/[inherit] font-medium whitespace-nowrap [--cell-base:var(--canvas)]",
											// On the tray a short rule ends each heading; a resize handle draws its own.
											!resizes &&
												index < columns.length - 1 &&
												"min-[620px]:after:absolute min-[620px]:after:top-1/2 min-[620px]:after:right-0 min-[620px]:after:h-4 min-[620px]:after:w-px min-[620px]:after:-translate-y-1/2 min-[620px]:after:bg-line-strong min-[620px]:after:content-['']",
											active ? "text-ink" : "text-ink-3",
											sortable && "p-0",
											isNumeric && numericCell,
											selectable && index === 0 && !sortable && "pl-2",
										)}
										data-key={column.key}
										data-primary={index === 0 || undefined}
										data-sorted={active || undefined}
										data-numeric={isNumeric || undefined}
										data-sortable={sortable || undefined}
										aria-sort={
											!sortable
												? undefined
												: active
													? sort.direction === "asc"
														? "ascending"
														: "descending"
													: "none"
										}
									>
										{sortable ? (
											<button
												className={cn(
													"group/sort flex h-11 w-full cursor-pointer items-center justify-start border-0 bg-transparent px-4 [-webkit-tap-highlight-color:transparent] motion-reduce:transition-none!",
													isNumeric && "justify-end",
													selectable && index === 0 && "pl-2",
													"max-[620px]:h-8 max-[620px]:w-auto max-[620px]:rounded-button max-[620px]:px-3 max-[620px]:transition-[background-color,color] max-[620px]:duration-standard max-[620px]:ease-standard max-[620px]:focus-visible:[--focus-outline-offset:1px]",
													active && "max-[620px]:bg-hover",
												)}
												type="button"
												data-nav="head"
												onClick={() => sortBy(column)}
												aria-label={`Sort by ${column.label}${active ? `, currently ${sort.direction === "asc" ? "ascending" : "descending"}` : ""}`}
											>
												{/* Right-aligned columns lead with the arrow so the label lines up with the digits below it. */}
												<span
													className={cn(
														"inline-flex items-center gap-1.5 rounded-control transition-[color] duration-fast ease-standard group-hover/sort:text-ink motion-reduce:transition-none!",
														isNumeric &&
															"flex-row-reverse max-[620px]:flex-row",
													)}
												>
													<span>{column.label}</span>
													<SortGlyph
														active={active}
														descending={active && sort.direction === "desc"}
														reduced={reduced}
													/>
												</span>
											</button>
										) : (
											column.label
										)}
										{resizes ? (
											<ColumnResizer
												label={column.label}
												value={widths[column.key] ?? 0}
												min={MIN_COLUMN}
												max={100 - MIN_COLUMN}
												onResize={(px) => {
													const total =
														tableRef.current?.getBoundingClientRect().width;
													if (total) resize(index, (px / total) * 100);
												}}
											/>
										) : null}
									</th>
								);
							})}
						</tr>
					</thead>
					<tbody
						role="rowgroup"
						className="max-[620px]:block max-[620px]:w-full max-[620px]:overflow-hidden max-[620px]:rounded-card"
					>
						{sortedRows.length ? (
							sortedRows.map((row, index) => {
								const key = keys[index]!;
								const selected = selectable && selection.has(key);
								return (
									<motion.tr
										key={key}
										role="row"
										className={cn(
											"group/row motion-reduce:transition-none!",
											selectable &&
												"cursor-pointer [-webkit-tap-highlight-color:transparent]",
											rowFold,
											selectable && "max-[620px]:pl-11",
											selected
												? "max-[620px]:[--row-fill:color-mix(in_oklab,var(--accent)_8%,var(--surface))] max-[620px]:hover:[--row-fill:color-mix(in_oklab,var(--accent)_11%,var(--surface))]"
												: "max-[620px]:hover:[--row-fill:color-mix(in_oklab,var(--ink)_3%,var(--surface))]",
										)}
										layout={reduced ? false : "position"}
										layoutDependency={order}
										transition={motionTokens.spring.smooth}
										data-selected={selected || undefined}
										onClick={(event) => onRowClick(event, key)}
										onMouseDown={(event) => {
											if (selectable && event.shiftKey) event.preventDefault();
										}}
									>
										{selectable ? (
											<td
												role="cell"
												className={cn(
													cell,
													"h-[52px] w-11 border-b border-line-soft py-0 pr-0 pl-4 align-middle group-last/row:border-b-0",
													fill(selected),
													"max-[620px]:absolute max-[620px]:inset-y-0 max-[620px]:left-1 max-[620px]:flex max-[620px]:w-9 max-[620px]:items-center max-[620px]:p-0",
												)}
											>
												<SelectBox
													checked={selected}
													label={`Select ${text((columns[0] ? row[columns[0].key] : undefined) ?? key)}`}
													nav="row"
													reduced={reduced}
													onToggle={(extend) => toggleRow(key, extend)}
												/>
											</td>
										) : null}
										{columns.map((column, columnIndex) => {
											const sorted = sort?.key === column.key;
											const isNumeric = numeric.has(column.key);
											return (
												<td
													key={column.key}
													role="cell"
													className={cn(
														cell,
														"h-[52px] border-b border-line-soft px-4 align-middle font-normal wrap-anywhere text-ink group-last/row:border-b-0",
														sorted && "[--cell-base:var(--column-tint)]",
														isNumeric && numericCell,
														selectable && columnIndex === 0 && "pl-2",
														fill(selected),
														"max-[620px]:order-2 max-[620px]:min-w-0 max-[620px]:text-left max-[620px]:text-xs/[inherit] max-[620px]:text-ink-2",
														foldedCell(columnIndex, isNumeric, sorted),
													)}
													data-label={column.label}
													data-primary={columnIndex === 0 || undefined}
													data-sorted={sorted || undefined}
													data-numeric={isNumeric || undefined}
												>
													{column.render
														? column.render(row[column.key], row)
														: text(row[column.key] ?? "–")}
												</td>
											);
										})}
									</motion.tr>
								);
							})
						) : (
							<tr
								role="row"
								className={cn(
									"group/row",
									rowFold,
									"max-[620px]:hover:[--row-fill:color-mix(in_oklab,var(--ink)_3%,var(--surface))]",
								)}
							>
								<td
									role="cell"
									className={cn(
										cell,
										"h-[120px] border-b border-line-soft px-4 text-center align-middle text-ink-3 group-last/row:border-b-0",
										"max-[620px]:h-auto max-[620px]:flex-[1_0_100%] max-[620px]:px-0 max-[620px]:py-6",
									)}
									colSpan={columns.length + (selectable ? 1 : 0)}
								>
									{emptyMessage}
								</td>
							</tr>
						)}
					</tbody>
				</table>
				{/* oxlint-enable jsx-a11y/no-redundant-roles, jsx-a11y/no-interactive-element-to-noninteractive-role */}
			</div>
			{selectable ? (
				<div className="flex h-11 items-center justify-between gap-3 pr-2 pl-4 text-sm leading-body tracking-body text-ink-3">
					<span className="sr-only">
						{shownCount} {noun}
					</span>
					<span
						className={cn(
							"inline-flex min-w-0 items-baseline gap-[.28em] whitespace-nowrap transition-[color] duration-standard ease-standard motion-reduce:transition-none!",
							selectedCount > 0 && "text-ink",
						)}
						data-active={selectedCount > 0 || undefined}
						aria-hidden="true"
					>
						<Swap
							className="tabular-nums"
							value={String(shownCount)}
							direction={countDirection}
							reduced={reduced}
						/>
						<Swap
							value={noun}
							direction={selectedCount ? 1 : -1}
							reduced={reduced}
						/>
					</span>
					<AnimatePresence initial={false}>
						{selectedCount ? (
							<motion.span
								key="clear"
								className="flex flex-none"
								initial={
									reduced
										? { opacity: 0 }
										: {
												opacity: 0,
												scale: 0.96,
												filter: blur(motionTokens.blur.soft),
											}
								}
								animate={{ opacity: 1, scale: 1, filter: blur(0) }}
								exit={
									reduced
										? { opacity: 0, transition: instant }
										: {
												opacity: 0,
												scale: 0.98,
												filter: blur(motionTokens.blur.subtle),
												transition: leave,
											}
								}
								transition={reduced ? instant : enter}
							>
								<Button
									type="button"
									variant="quiet"
									size="sm"
									data-clear=""
									onClick={clearSelection}
								>
									Clear selection
								</Button>
							</motion.span>
						) : null}
					</AnimatePresence>
				</div>
			) : null}
			<p className="sr-only" role="status">
				{announcement}
			</p>
		</div>
	);
}

export default SortableDataTable;

"use client";

import { ArrowUp } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, ReactNode } from "react";

import { Checkbox } from "../checkbox/checkbox";
import { cn } from "../lib/utils";
import { ColumnResizer } from "../sortable-data-table/sortable-data-table";

export interface DataGridColumn<T> {
	key: string;
	label: string;
	/** A short note after the label, such as the column's type. */
	hint?: string;
	/** Width in pixels. */
	width?: number;
	/** The narrowest a resize can make the column, in pixels. */
	minWidth?: number;
	/** Keeps the column in place while the grid scrolls sideways. Pinned columns come first. */
	pinned?: boolean;
	/** Takes the width the other columns leave free; `width` is then its least. Not with `pinned`. */
	grow?: boolean;
	sortable?: boolean;
	/** Right-aligns the column with tabular numerals, and sorts and edits it as a number. */
	numeric?: boolean;
	/** Lets the cell be edited: Enter, F2, a double click or typing starts, Enter keeps, Escape drops. */
	editable?: boolean;
	/** Draws the cell; the raw value is used by default. */
	render?: (row: T) => ReactNode;
	/**
	 * Makes the cell's content as wide as the cell, for a renderer that measures the room it has
	 * (such as `MiddleTruncation`). By default the content is as wide as it needs, up to the cell.
	 */
	stretch?: boolean;
}

export interface DataGridSort {
	key: string;
	direction: "asc" | "desc";
}

/** The grid's own words, for an interface that is not in English. */
export interface DataGridLabels {
	/** Shown in place of the rows when there are none and no `empty` is given. */
	empty: string;
	/** Names the header checkbox. */
	selectAll: string;
	/** Names a row's checkbox. */
	selectRow: string;
	/** Names a column's resize handle, given the column's label. */
	resize: (column: string) => string;
}

const defaultLabels: DataGridLabels = {
	empty: "No rows to show.",
	selectAll: "Select all rows",
	selectRow: "Select row",
	resize: (column) => `Resize ${column}`,
};

export interface DataGridProps<T extends object> {
	rows: T[];
	columns: Array<DataGridColumn<T>>;
	rowKey: keyof T | ((row: T) => string);
	/** Names the grid for screen readers. */
	label: string;
	/** Height of every row in pixels. Rows are virtualized, so they share one height. */
	rowHeight?: number;
	/** Height of the scrolling area in pixels, header included. Ignored with `fill`. */
	height?: number;
	/**
	 * Takes the height of its container instead of `height`, and follows it as it changes. The
	 * container needs a height of its own (a flex or grid cell, or a fixed one).
	 */
	fill?: boolean;
	/** Called when an edit is kept, with the text turned into a number for numeric columns. */
	onCellChange?: (
		rowKey: string,
		columnKey: string,
		value: string | number,
	) => void;
	/** Rows rendered beyond each edge of the view, so a fast scroll never shows a gap. */
	overscan?: number;
	/**
	 * Called when the scroll comes within `endReachedThreshold` of the last row, once per row count:
	 * load more, and it fires again once those rows have arrived and the end is near again.
	 */
	onEndReached?: () => void;
	/** How far from the last row `onEndReached` fires, in pixels. */
	endReachedThreshold?: number;
	/**
	 * The row being looked at, by key: tinted, with an accent bar on its leading edge, and the tab
	 * stop. It follows focus and the arrow keys through `onActiveRowChange`.
	 */
	activeRowKey?: string | null;
	onActiveRowChange?: (key: string, row: T) => void;
	/** Enter on a cell that is not editable: open the row. */
	onRowActivate?: (row: T) => void;
	/** Space on a cell that is not editable: peek at the row without leaving the grid. */
	onRowPreview?: (row: T) => void;
	/** A click on a row, outside any link, button or checkbox in it. */
	onRowClick?: (row: T) => void;
	/** Keys of the chosen rows. With `onSelectionChange` the grid gains a leading checkbox column. */
	selectedKeys?: string[];
	/** Called with the new selection: a box, Shift and a box for a range, Space in the box column. */
	onSelectionChange?: (keys: string[]) => void;
	/**
	 * Turns on letter keys on cells that do not take typing: `j` and `k` move down and up, and `x`
	 * flips the row's box when rows can be selected. Off by default, and an editable cell always
	 * keeps its letters for the editor.
	 */
	letterKeys?: boolean;
	/** Column widths by key, when the caller keeps them (to remember a resize). */
	columnWidths?: Record<string, number>;
	onColumnWidthsChange?: (widths: Record<string, number>) => void;
	/** Drawn after the last row inside the scrolling area, as wide as the view. */
	footer?: ReactNode;
	/** Drawn in place of the rows when there are none. */
	empty?: ReactNode;
	/** The rows shown are being replaced: they dim and the grid reports itself busy. */
	busy?: boolean;
	/** Scrolls back to the first row when this changes, for a new result set. */
	scrollResetKey?: string;
	labels?: Partial<DataGridLabels>;
	className?: string;
	/** The order the grid starts in when it sorts the rows itself. */
	defaultSort?: DataGridSort;
	/**
	 * The order of rows sorted elsewhere. When set, even to `null`, the grid never re-sorts them: it
	 * shows the arrow, and a header asks for ascending, then descending.
	 */
	sort?: DataGridSort | null;
	/** A header was chosen: the order asked for. */
	onSortChange?: (sort: DataGridSort) => void;
	/**
	 * With `sort`, a third choice of the same header asks for no order at all. Without this handler
	 * the header goes back to ascending.
	 */
	onSortClear?: () => void;
}

const HEADER = 40;
const DEFAULT_WIDTH = 160;
const DEFAULT_MIN = 72;
const SELECT_KEY = "__select";
const SELECT_WIDTH = 40;
/** The view height assumed with `fill` before the container is measured (on the server). */
const UNMEASURED = 900;
const collator = new Intl.Collator("en", {
	numeric: true,
	sensitivity: "base",
});

function text(value: unknown): string {
	if (value == null) return "";
	if (typeof value === "string") return value;
	if (
		typeof value === "number" ||
		typeof value === "boolean" ||
		typeof value === "bigint"
	)
		return String(value);
	if (value instanceof Date) return value.toLocaleString();
	return JSON.stringify(value) ?? "";
}

function compare(a: unknown, b: unknown) {
	if (typeof a === "number" && typeof b === "number") return a - b;
	if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
	return collator.compare(text(a), text(b));
}

/** A row's own controls: their Enter, Space and click belong to them, not to the row. */
function inControl(target: EventTarget, within: Element): boolean {
	if (!(target instanceof Element) || target === within) return false;
	const control = target.closest(
		"a, button, input, select, textarea, label, [role=checkbox]",
	);
	return control !== null && within.contains(control);
}

const valueOf = (row: object, key: string): unknown =>
	Reflect.get(row, key) as unknown;

/**
 * The rows to render for a scroll position: the ones in view plus `overscan` on each side. Shared
 * by DataGrid and LogStream, so both window their rows the same way.
 */
export function virtualRange(
	count: number,
	rowHeight: number,
	scrollTop: number,
	viewport: number,
	overscan: number,
): { first: number; last: number } {
	const top = Math.max(0, scrollTop);
	return {
		first: Math.max(0, Math.floor(top / rowHeight) - overscan),
		last: Math.min(
			count - 1,
			Math.ceil((top + viewport) / rowHeight) + overscan,
		),
	};
}

interface Active {
	row: number;
	column: number;
}

/**
 * A spreadsheet-like grid for long lists: only the rows in view are rendered, so thousands scroll
 * smoothly. Leading columns can be pinned while the rest scroll sideways, columns sort and resize,
 * and editable cells take typing in place. One cell is the tab stop; the arrow keys move between
 * cells. For a short table with animated sorting and row selection, use SortableDataTable.
 *
 * It also serves rows that live on a server: a controlled `sort`, `onEndReached` for the next page,
 * `fill` to take a page's height, an active row for a preview beside it, and a checkbox column.
 */
export function DataGrid<T extends object>(props: DataGridProps<T>) {
	const {
		rows,
		columns: givenColumns,
		rowKey,
		label,
		rowHeight = 36,
		height = 420,
		fill = false,
		defaultSort,
		sort: givenSort,
		onSortChange,
		onSortClear,
		onCellChange,
		overscan = 6,
		onEndReached,
		endReachedThreshold = 600,
		activeRowKey,
		onActiveRowChange,
		onRowActivate,
		onRowPreview,
		onRowClick,
		selectedKeys,
		onSelectionChange,
		letterKeys = false,
		columnWidths,
		onColumnWidthsChange,
		footer,
		empty,
		busy = false,
		scrollResetKey,
		labels: givenLabels,
		className,
	} = props;
	const labels = { ...defaultLabels, ...givenLabels };
	const scroller = useRef<HTMLDivElement>(null);
	const [scrollTop, setScrollTop] = useState(0);
	const [box, setBox] = useState<{ width: number; height: number } | null>(
		null,
	);
	const [ownSort, setOwnSort] = useState<DataGridSort | undefined>(defaultSort);
	const [ownWidths, setOwnWidths] = useState<Record<string, number>>({});
	const [active, setActive] = useState<Active>({ row: 0, column: 0 });
	const [editing, setEditing] = useState<{ draft: string } | null>(null);
	// Set once an edit is kept or dropped, so the blur that follows when the editor closes does not keep it again.
	const settled = useRef(false);
	// Where a Shift range starts: the row whose box was last changed.
	const anchor = useRef<number | null>(null);
	const shift = useRef(false);
	// The row count `onEndReached` last fired for, so one approach to the end asks once.
	const endFiredAt = useRef(-1);
	const startEditing = (draft: string) => {
		settled.current = false;
		setEditing({ draft });
	};

	const manual = givenSort !== undefined;
	const sort = manual ? (givenSort ?? undefined) : ownSort;
	const widths = columnWidths ?? ownWidths;
	const selectable = onSelectionChange !== undefined;
	const selected = useMemo(() => new Set(selectedKeys), [selectedKeys]);
	const columns = useMemo<Array<DataGridColumn<T>>>(
		() =>
			selectable
				? [
						{
							key: SELECT_KEY,
							label: "",
							width: SELECT_WIDTH,
							pinned: true,
							sortable: false,
						},
						...givenColumns,
					]
				: givenColumns,
		[selectable, givenColumns],
	);

	const keyOf = (row: T) =>
		String(typeof rowKey === "function" ? rowKey(row) : row[rowKey]);
	const sorted = useMemo(() => {
		if (manual || !sort) return rows;
		const factor = sort.direction === "asc" ? 1 : -1;
		return rows.toSorted(
			(a, b) => factor * compare(valueOf(a, sort.key), valueOf(b, sort.key)),
		);
	}, [rows, sort, manual]);

	const widthOf = (column: DataGridColumn<T>) =>
		column.key === SELECT_KEY
			? SELECT_WIDTH
			: (widths[column.key] ?? column.width ?? DEFAULT_WIDTH);
	const template = columns
		.map((column) =>
			column.grow && !column.pinned
				? `minmax(${widthOf(column)}px, 1fr)`
				: `${widthOf(column)}px`,
		)
		.join(" ");
	const total = columns.reduce((sum, column) => sum + widthOf(column), 0);
	// Pinned columns stick at the sum of the pinned widths before them.
	const offsets = columns.reduce<number[]>((list, _column, index) => {
		const before =
			index === 0 ? 0 : (list[index - 1] ?? 0) + widthOf(columns[index - 1]!);
		list.push(before);
		return list;
	}, []);
	const lastPinned = columns.reduce(
		(last, column, index) => (column.pinned ? index : last),
		-1,
	);

	// With `fill` the scrolling area is as tall as its container allows, and a footer is as wide as the
	// view; both read the size, never set it. Without either, nothing is observed.
	const hasFooter = footer != null && footer !== false;
	const measured = fill || hasFooter;
	useLayoutEffect(() => {
		const node = scroller.current;
		if (!measured || !node) return;
		const measure = () => {
			setBox((current) =>
				current?.width === node.clientWidth &&
				current.height === node.clientHeight
					? current
					: { width: node.clientWidth, height: node.clientHeight },
			);
		};
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(node);
		return () => observer.disconnect();
	}, [measured]);
	const viewport = fill ? (box?.height ?? UNMEASURED) : height;

	// A new result set starts at its first row.
	const lastReset = useRef(scrollResetKey);
	useLayoutEffect(() => {
		if (lastReset.current === scrollResetKey) return;
		lastReset.current = scrollResetKey;
		endFiredAt.current = -1;
		anchor.current = null;
		const node = scroller.current;
		if (node) node.scrollTop = 0;
		setScrollTop(0);
		setActive((current) => ({ row: 0, column: current.column }));
	}, [scrollResetKey]);

	// Asked after every render: a scroll, rows arriving and the view growing all cause one, so a view
	// taller than its rows keeps loading without a scroll.
	useEffect(() => {
		const node = scroller.current;
		if (!node || !onEndReached || sorted.length === 0) return;
		if (endFiredAt.current === sorted.length) return;
		const rest =
			HEADER + sorted.length * rowHeight - node.scrollTop - node.clientHeight;
		if (rest > endReachedThreshold) return;
		endFiredAt.current = sorted.length;
		onEndReached();
	});

	// The tab stop's row: the caller's active row when it is among the rows, else the last one focused,
	// clamped so a cell stays the tab stop when the rows become fewer.
	const controlledRow =
		activeRowKey == null
			? -1
			: sorted.findIndex((row) => keyOf(row) === activeRowKey);
	const activeRow = Math.min(
		controlledRow === -1 ? active.row : controlledRow,
		Math.max(0, sorted.length - 1),
	);
	// Only a caller's active row is drawn; the grid's own tab stop shows as focus alone.
	const markedRow = activeRowKey === undefined ? -1 : controlledRow;

	// The window of rows to render, plus the active row so focus survives a scroll away from it.
	const { first, last } = virtualRange(
		sorted.length,
		rowHeight,
		scrollTop - HEADER,
		viewport,
		overscan,
	);
	const indices = Array.from(
		{ length: Math.max(0, last - first + 1) },
		(_, i) => first + i,
	);
	if (activeRow < sorted.length && (activeRow < first || activeRow > last))
		indices.push(activeRow);

	const reportActive = (index: number) => {
		const row = sorted[index];
		if (!row || !onActiveRowChange) return;
		const key = keyOf(row);
		if (key !== activeRowKey) onActiveRowChange(key, row);
	};

	const cellId = (row: number, column: number) => `cell-${row}-${column}`;
	const focusCell = (next: Active) => {
		const row = Math.min(Math.max(0, next.row), sorted.length - 1);
		const column = Math.min(Math.max(0, next.column), columns.length - 1);
		setActive({ row, column });
		setEditing(null);
		reportActive(row);
		const node = scroller.current;
		if (!node) return;
		// Bring the row into view under the sticky header before focusing it.
		const top = HEADER + row * rowHeight;
		if (top - HEADER < node.scrollTop) node.scrollTop = top - HEADER;
		else if (top + rowHeight > node.scrollTop + node.clientHeight)
			node.scrollTop = top + rowHeight - node.clientHeight;
		requestAnimationFrame(() => {
			const cell = node.querySelector<HTMLElement>(
				`[data-cell="${cellId(row, column)}"]`,
			);
			cell?.focus({ preventScroll: true });
			// Sideways, keep the cell clear of the pinned columns.
			if (cell && !columns[column]?.pinned) {
				const pinnedWidth =
					lastPinned >= 0
						? (offsets[lastPinned] ?? 0) + widthOf(columns[lastPinned]!)
						: 0;
				const left = (offsets[column] ?? 0) - pinnedWidth;
				const right =
					(offsets[column] ?? 0) + widthOf(columns[column]!) - node.clientWidth;
				if (node.scrollLeft > left) node.scrollLeft = left;
				else if (node.scrollLeft < right) node.scrollLeft = right;
			}
		});
	};

	const commit = (row: T, column: DataGridColumn<T>, draft: string) => {
		if (settled.current) return;
		settled.current = true;
		setEditing(null);
		if (!onCellChange) return;
		if (column.numeric) {
			const number = Number(draft.replace(",", "."));
			if (draft.trim() !== "" && Number.isFinite(number))
				onCellChange(keyOf(row), column.key, number);
			return;
		}
		onCellChange(keyOf(row), column.key, draft);
	};

	/** Flip one row's box, or with `range` every row from the last one changed to this one. */
	const select = (index: number, range: boolean) => {
		const row = sorted[index];
		if (!row || !onSelectionChange) return;
		const next = new Set(selected);
		const on = !next.has(keyOf(row));
		const from = range && anchor.current !== null ? anchor.current : index;
		for (let i = Math.min(from, index); i <= Math.max(from, index); i++) {
			const item = sorted[i];
			if (!item) continue;
			if (on) next.add(keyOf(item));
			else next.delete(keyOf(item));
		}
		anchor.current = index;
		onSelectionChange([...next]);
	};
	const allSelected =
		sorted.length > 0 && sorted.every((row) => selected.has(keyOf(row)));
	const someSelected =
		!allSelected && sorted.some((row) => selected.has(keyOf(row)));

	const onCellKeyDown = (
		event: KeyboardEvent<HTMLDivElement>,
		row: T,
		column: DataGridColumn<T>,
	) => {
		if (editing) return;
		const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
		// A cell takes typing when it can be edited; its letters then belong to the editor.
		const editable = column.editable === true && onCellChange !== undefined;
		const page = Math.max(1, Math.floor((viewport - HEADER) / rowHeight) - 1);
		const down: Active = { row: activeRow + 1, column: active.column };
		const up: Active = { row: activeRow - 1, column: active.column };
		const moves: Record<string, Active> = {
			ArrowDown: down,
			ArrowUp: up,
			ArrowRight: { row: activeRow, column: active.column + 1 },
			ArrowLeft: { row: activeRow, column: active.column - 1 },
			PageDown: { row: activeRow + page, column: active.column },
			PageUp: { row: activeRow - page, column: active.column },
			Home:
				event.ctrlKey || event.metaKey
					? { row: 0, column: 0 }
					: { row: activeRow, column: 0 },
			End:
				event.ctrlKey || event.metaKey
					? { row: sorted.length - 1, column: columns.length - 1 }
					: { row: activeRow, column: columns.length - 1 },
		};
		if (letterKeys && !editable && plain && !event.shiftKey) {
			moves.j = down;
			moves.k = up;
		}
		const move = moves[event.key];
		if (move) {
			event.preventDefault();
			focusCell(move);
			return;
		}
		if (editable) {
			if (event.key === "Enter" || event.key === "F2") {
				event.preventDefault();
				startEditing(text(valueOf(row, column.key)));
			} else if (event.key.length === 1 && plain) {
				// Typing on a cell replaces its value, as in a spreadsheet.
				event.preventDefault();
				startEditing(event.key);
			}
			return;
		}
		if (!plain) return;
		// A link or a box inside the cell answers its own Enter and Space.
		const own = inControl(event.target, event.currentTarget);
		if (event.key === "x" && letterKeys && selectable) {
			event.preventDefault();
			select(activeRow, false);
		} else if (event.key === " " && !own && column.key === SELECT_KEY) {
			event.preventDefault();
			select(activeRow, event.shiftKey);
		} else if (event.key === " " && !own && onRowPreview) {
			event.preventDefault();
			onRowPreview(row);
		} else if (event.key === "Enter" && !own && onRowActivate) {
			event.preventDefault();
			onRowActivate(row);
		}
	};

	const sortBy = (column: DataGridColumn<T>) => {
		const current = sort?.key === column.key ? sort.direction : undefined;
		// Controlled: the caller sorts the rows and passes `sort` back; after descending it may clear.
		if (manual && current === "desc" && onSortClear) {
			onSortClear();
			return;
		}
		const next: DataGridSort = {
			key: column.key,
			direction: current === "asc" ? "desc" : "asc",
		};
		if (!manual) setOwnSort(next);
		onSortChange?.(next);
	};

	const resize = (column: DataGridColumn<T>, px: number) => {
		const next = {
			...widths,
			[column.key]: Math.max(
				column.minWidth ?? DEFAULT_MIN,
				widthOf(column) + px,
			),
		};
		if (columnWidths === undefined) setOwnWidths(next);
		onColumnWidthsChange?.(next);
	};

	const pinnedStyle = (index: number): CSSProperties | undefined =>
		columns[index]?.pinned
			? { position: "sticky", left: offsets[index], zIndex: 1 }
			: undefined;

	// A rounded tray: the sticky head sits on it, the rows on a card inside it.
	return (
		<div
			className={cn(
				"min-w-0 rounded-window bg-canvas px-1 pb-1",
				fill && "flex h-full min-h-0 flex-col",
				className,
			)}
		>
			<div
				ref={scroller}
				role="grid"
				aria-label={label}
				aria-rowcount={sorted.length + 1}
				aria-colcount={columns.length}
				aria-readonly={onCellChange ? undefined : true}
				aria-multiselectable={selectable ? true : undefined}
				aria-busy={busy ? true : undefined}
				className={cn(
					"relative overflow-auto overscroll-contain rounded-card font-body text-sm text-ink",
					fill && "min-h-0 flex-1",
				)}
				style={fill ? undefined : { height }}
				onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
			>
				<div
					role="row"
					aria-rowindex={1}
					className="sticky top-0 z-2 grid bg-canvas"
					style={{
						gridTemplateColumns: template,
						width: total,
						minWidth: "100%",
						height: HEADER,
					}}
				>
					{columns.map((column, index) => {
						const isSorted = sort?.key === column.key;
						const sortable = column.sortable !== false;
						if (column.key === SELECT_KEY)
							return (
								<div
									key={column.key}
									role="columnheader"
									aria-colindex={index + 1}
									className="flex items-center justify-center bg-canvas"
									style={pinnedStyle(index)}
								>
									<Checkbox
										aria-label={labels.selectAll}
										className="size-8"
										checked={allSelected}
										indeterminate={someSelected}
										onCheckedChange={() => {
											anchor.current = null;
											onSelectionChange?.(allSelected ? [] : sorted.map(keyOf));
										}}
									/>
								</div>
							);
						return (
							<div
								key={column.key}
								role="columnheader"
								aria-colindex={index + 1}
								aria-sort={
									sortable
										? isSorted
											? sort.direction === "asc"
												? "ascending"
												: "descending"
											: "none"
										: undefined
								}
								className={cn(
									"relative flex min-w-0 items-center bg-canvas font-medium",
									isSorted ? "text-ink" : "text-ink-2",
									index === lastPinned && "border-r border-line",
								)}
								style={pinnedStyle(index)}
							>
								{sortable ? (
									<button
										type="button"
										onClick={() => sortBy(column)}
										className={cn(
											"group/sort flex h-full w-full min-w-0 cursor-pointer items-center gap-1.5 border-0 bg-transparent px-3 text-left font-medium text-inherit transition-[color] duration-fast ease-standard [--focus-outline-offset:-2px] hover:text-ink motion-reduce:transition-none",
											column.numeric && "flex-row-reverse",
										)}
									>
										<span className="truncate">{column.label}</span>
										{column.hint ? (
											<span className="flex-none font-mono text-caption font-normal text-ink-2">
												{column.hint}
											</span>
										) : null}
										<ArrowUp
											size={14}
											strokeWidth={2}
											aria-hidden="true"
											className={cn(
												"flex-none transition-[opacity,rotate] duration-fast ease-standard motion-reduce:transition-none",
												isSorted
													? "opacity-100"
													: "opacity-0 group-hover/sort:opacity-40",
												isSorted && sort.direction === "desc" && "rotate-180",
											)}
										/>
									</button>
								) : (
									<span
										className={cn("truncate px-3", column.numeric && "ml-auto")}
									>
										{column.label}
									</span>
								)}
								<ColumnResizer
									label={column.label}
									resizeLabel={labels.resize(column.label)}
									value={widthOf(column)}
									min={column.minWidth ?? DEFAULT_MIN}
									max={2000}
									onResize={(px) => resize(column, px)}
								/>
							</div>
						);
					})}
				</div>
				{/* Clipped, not hidden, so the pinned cells still stick to the scroller. */}
				<div
					className="relative overflow-clip rounded-card bg-surface"
					style={{
						// The card runs to the foot of the scroller even when the rows end sooner.
						minHeight: `calc(100% - ${HEADER}px)`,
						width: total,
						minWidth: "100%",
					}}
				>
					<div
						role="rowgroup"
						className={cn(
							"relative transition-opacity duration-fast ease-standard motion-reduce:transition-none",
							busy && "opacity-55",
						)}
						style={{
							height: sorted.length ? sorted.length * rowHeight : undefined,
						}}
					>
						{indices.map((index) => {
							const row = sorted[index];
							if (!row) return null;
							const key = keyOf(row);
							const isSelected = selectable && selected.has(key);
							return (
								// The cells take the keys; the row only hears a click that no control in it claimed.
								// oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
								<div
									key={key}
									role="row"
									aria-rowindex={index + 2}
									aria-selected={selectable ? isSelected : undefined}
									data-active={index === markedRow || undefined}
									data-selected={isSelected || undefined}
									className={cn(
										"group/row absolute left-0 grid",
										// A chosen or active row is tinted to its end, past the last column.
										"data-active:bg-accent-tint data-selected:bg-[color-mix(in_oklab,var(--accent-tint)_45%,var(--surface))]",
										index < sorted.length - 1 && "border-b border-line-soft",
										onRowClick && "cursor-pointer",
									)}
									style={{
										top: index * rowHeight,
										height: rowHeight,
										gridTemplateColumns: template,
										width: total,
										minWidth: "100%",
									}}
									onClick={
										onRowClick
											? (event) => {
													if (!inControl(event.target, event.currentTarget))
														onRowClick(row);
												}
											: undefined
									}
								>
									{columns.map((column, columnIndex) => {
										const isActive =
											activeRow === index && active.column === columnIndex;
										const isEditing = isActive && editing !== null;
										return (
											<div
												key={column.key}
												role="gridcell"
												aria-colindex={columnIndex + 1}
												data-cell={cellId(index, columnIndex)}
												tabIndex={isActive && !isEditing ? 0 : -1}
												className={cn(
													"flex min-w-0 items-center bg-surface px-3 outline-none group-hover/row:bg-[color-mix(in_oklab,var(--hover)_60%,var(--surface))]",
													"group-data-active/row:bg-accent-tint group-data-selected/row:bg-[color-mix(in_oklab,var(--accent-tint)_45%,var(--surface))]",
													// The row being looked at carries an accent bar on its leading edge.
													columnIndex === 0 &&
														"group-data-active/row:shadow-[inset_2px_0_0_var(--accent)]",
													column.key === SELECT_KEY && "justify-center px-0",
													column.numeric && "justify-end tabular-nums",
													columnIndex === lastPinned && "border-r border-line",
													// The active cell carries an inset ring instead of the page's focus outline, so it never spills over its neighbours.
													"[--focus-outline-width:0px] focus-visible:shadow-[inset_0_0_0_2px_var(--focus-outline)]",
												)}
												style={pinnedStyle(columnIndex)}
												onFocus={() => {
													if (!isActive)
														setActive({ row: index, column: columnIndex });
													reportActive(index);
												}}
												onClick={() =>
													setActive({ row: index, column: columnIndex })
												}
												onDoubleClick={() => {
													if (column.editable && onCellChange)
														startEditing(text(valueOf(row, column.key)));
												}}
												onKeyDown={(event) => onCellKeyDown(event, row, column)}
											>
												{column.key === SELECT_KEY ? (
													// Shift is read on the way down, so a Shift and click on a box selects a range.
													<span
														className="contents"
														onClickCapture={(event) => {
															shift.current = event.shiftKey;
														}}
													>
														<Checkbox
															aria-label={labels.selectRow}
															className="size-8"
															tabIndex={-1}
															checked={isSelected}
															onCheckedChange={() => {
																select(index, shift.current);
																shift.current = false;
															}}
														/>
													</span>
												) : isEditing ? (
													<input
														// The editor opens where the person asked for it.
														// oxlint-disable-next-line jsx-a11y/no-autofocus
														autoFocus
														aria-label={`${column.label}, ${text(valueOf(row, givenColumns[0]?.key ?? ""))}`}
														inputMode={column.numeric ? "decimal" : undefined}
														value={editing.draft}
														onChange={(event) =>
															setEditing({ draft: event.target.value })
														}
														onBlur={() => commit(row, column, editing.draft)}
														onKeyDown={(event) => {
															if (event.key === "Enter") {
																event.preventDefault();
																commit(row, column, editing.draft);
																focusCell({ row: index, column: columnIndex });
															} else if (event.key === "Escape") {
																event.preventDefault();
																settled.current = true;
																setEditing(null);
																focusCell({ row: index, column: columnIndex });
															} else if (event.key === "Tab") {
																event.preventDefault();
																commit(row, column, editing.draft);
																focusCell({
																	row: index,
																	column:
																		columnIndex + (event.shiftKey ? -1 : 1),
																});
															}
														}}
														className={cn(
															"-mx-1.5 h-[calc(100%-6px)] w-[calc(100%+12px)] min-w-0 rounded-chip border border-line-strong bg-surface px-1.5 text-sm text-ink outline-none",
															column.numeric && "text-right tabular-nums",
														)}
													/>
												) : (
													<span
														className={cn(
															"min-w-0 truncate",
															column.stretch && "flex-1",
															column.stretch && column.numeric && "text-right",
														)}
													>
														{column.render
															? column.render(row)
															: text(valueOf(row, column.key))}
													</span>
												)}
											</div>
										);
									})}
								</div>
							);
						})}
					</div>
					{sorted.length === 0
						? (empty ?? (
								<p className="m-0 px-3 py-6 text-ink-2">{labels.empty}</p>
							))
						: null}
					{hasFooter ? (
						// Stays in view while the columns scroll sideways under it.
						<div
							className="sticky left-0"
							style={{ width: box?.width ?? "100%" }}
						>
							{footer}
						</div>
					) : null}
				</div>
			</div>
		</div>
	);
}

export default DataGrid;

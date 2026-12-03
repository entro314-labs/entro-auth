"use client";

import {
	Check,
	ChevronDown,
	ChevronRight,
	ChevronUp,
	ChevronsDownUp,
	ChevronsUpDown,
	Copy,
	Link2,
	Search,
	X,
} from "lucide-react";
import {
	AnimatePresence,
	LayoutGroup,
	animate,
	motion,
	useReducedMotion,
} from "motion/react";
import type { AnimationPlaybackControls, Transition } from "motion/react";
import {
	forwardRef,
	useCallback,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
} from "react";
import type {
	CSSProperties,
	KeyboardEvent as ReactKeyboardEvent,
	ReactNode,
} from "react";

import { motionTokens } from "../lib/motion-tokens";
import { cn } from "../lib/utils";

export type JsonValueType =
	| "object"
	| "array"
	| "string"
	| "number"
	| "boolean"
	| "null"
	| "other";

export interface JsonViewerCopyDetail {
	kind: "value" | "path";
	path: string;
	text: string;
}

/**
 * A collapsible tree for JSON. Values are colored by type, branches unfold row by row, search
 * highlights every match and opens the branches that hold them, long arrays and objects load in
 * pages, and each row can copy its value or path. The tree follows the WAI-ARIA tree pattern:
 * arrows move and open, Home and End jump, Enter toggles, and the modifier key with C copies the
 * focused value.
 */
export interface JsonViewerProps {
	data: unknown;
	/** Name of the root in paths, as in `root.users[0].name`. Defaults to "root". */
	rootName?: string;
	/**
	 * Levels open on first render when `defaultExpanded` is not set. Defaults to 1, which opens the
	 * root.
	 */
	defaultExpandDepth?: number;
	/** Paths of open branches. */
	expanded?: string[];
	defaultExpanded?: string[];
	onExpandedChange?: (paths: string[]) => void;
	/** Show the search field. Defaults to true. */
	searchable?: boolean;
	query?: string;
	defaultQuery?: string;
	onQueryChange?: (query: string) => void;
	/** Children shown per page in a long array or object. Defaults to 50. */
	pageSize?: number;
	/** Show copy value and copy path actions. Defaults to true. */
	copyable?: boolean;
	onCopy?: (detail: JsonViewerCopyDetail) => void;
	/** Called when a row becomes the current one. */
	onSelect?: (detail: {
		path: string;
		value: unknown;
		type: JsonValueType;
	}) => void;
	/** Show the path of the current row under the tree. Defaults to true. */
	showPath?: boolean;
	/** Height of the scrolling tree area. Defaults to 420px. */
	maxHeight?: number | string;
	/** Accessible name of the tree. */
	label?: string;
	className?: string;
}

interface Row {
	id: string;
	kind: "node" | "more";
	level: number;
	name: string | number | null;
	value: unknown;
	type: JsonValueType;
	count: number;
	open: boolean;
	parent: string | null;
	posinset: number;
	setsize: number;
	/** For "more" rows: how many children are still hidden. */
	hidden?: number;
}

const ROW = 30;
/** Type colours use the syntax roles, so both themes stay legible. */
const valueTone: Record<JsonValueType, string> = {
	string: "text-syntax-string",
	number: "text-syntax-number tabular-nums",
	boolean: "text-syntax-keyword",
	null: "text-ink-3",
	other: "text-ink-3",
	object: "",
	array: "",
};
const IDENT = /^[A-Za-z_$][\w$]*$/;

function typeOf(value: unknown): JsonValueType {
	if (value === null) return "null";
	if (Array.isArray(value)) return "array";
	switch (typeof value) {
		case "object":
			return "object";
		case "string":
			return "string";
		case "number":
		case "bigint":
			return "number";
		case "boolean":
			return "boolean";
		default:
			return "other";
	}
}
const isBranch = (type: JsonValueType) => type === "object" || type === "array";
function entries(value: unknown): Array<[string | number, unknown]> {
	if (Array.isArray(value)) return value.map((item, index) => [index, item]);
	if (value && typeof value === "object")
		return Object.entries(value as Record<string, unknown>);
	return [];
}
const childPath = (parent: string, key: string | number) =>
	typeof key === "number"
		? `${parent}[${key}]`
		: IDENT.test(key)
			? `${parent}.${key}`
			: `${parent}[${JSON.stringify(key)}]`;
const within = (ancestor: string, id: string) =>
	id === ancestor ||
	id.startsWith(`${ancestor}.`) ||
	id.startsWith(`${ancestor}[`);

function primitiveText(value: unknown, type: JsonValueType) {
	if (type === "string") return value as string;
	if (type === "null") return "null";
	return String(value);
}
function copyText(value: unknown, type: JsonValueType) {
	if (type === "string") return value as string;
	if (isBranch(type)) return JSON.stringify(value, null, 2);
	return primitiveText(value, type);
}
const plural = (count: number, one: string, many: string) =>
	`${count} ${count === 1 ? one : many}`;
const countLabel = (row: { type: JsonValueType; count: number }) =>
	row.type === "array"
		? plural(row.count, "item", "items")
		: plural(row.count, "key", "keys");

/** Every container path, for expand all. */
function allBranches(data: unknown, rootName: string) {
	const out: string[] = [];
	const visit = (value: unknown, id: string) => {
		if (!isBranch(typeOf(value))) return;
		out.push(id);
		for (const [key, child] of entries(value)) visit(child, childPath(id, key));
	};
	visit(data, rootName);
	return out;
}
function branchesToDepth(data: unknown, rootName: string, depth: number) {
	const out: string[] = [];
	const visit = (value: unknown, id: string, level: number) => {
		if (level >= depth || !isBranch(typeOf(value))) return;
		out.push(id);
		for (const [key, child] of entries(value))
			visit(child, childPath(id, key), level + 1);
	};
	visit(data, rootName, 0);
	return out;
}

interface SearchResult {
	matches: string[];
	ancestors: Set<string>;
	needed: Map<string, number>;
}
/**
 * Finds keys and primitive values that contain the query, the branches that hold them, and how far
 * each page must reach.
 */
function searchJson(
	data: unknown,
	rootName: string,
	needle: string,
): SearchResult {
	const matches: string[] = [];
	const ancestors = new Set<string>();
	const needed = new Map<string, number>();
	const frames: Array<[string, number]> = [];
	const visit = (value: unknown, id: string, name: string | number | null) => {
		if (matches.length >= 2000) return;
		const type = typeOf(value);
		const keyHit =
			typeof name === "string" && name.toLowerCase().includes(needle);
		const valueHit =
			!isBranch(type) &&
			primitiveText(value, type).toLowerCase().includes(needle);
		if (keyHit || valueHit) {
			matches.push(id);
			for (const [frame, index] of frames) {
				ancestors.add(frame);
				needed.set(frame, Math.max(needed.get(frame) ?? 0, index + 1));
			}
		}
		if (!isBranch(type)) return;
		entries(value).forEach(([key, child], index) => {
			frames.push([id, index]);
			visit(child, childPath(id, key), key);
			frames.pop();
		});
	};
	visit(data, rootName, null);
	return { matches, ancestors, needed };
}

function Highlight({
	text,
	needle,
	current,
}: {
	text: string;
	needle: string;
	current: boolean;
}) {
	if (!needle) return <>{text}</>;
	const lower = text.toLowerCase();
	const parts: ReactNode[] = [];
	let from = 0,
		at = lower.indexOf(needle);
	while (at !== -1) {
		if (at > from) parts.push(text.slice(from, at));
		parts.push(
			<mark
				key={at}
				className={cn(
					"rounded-mark text-inherit shadow-[0_0_0_1px_color-mix(in_oklab,var(--orange)_22%,transparent)] transition-[background-color] duration-fast ease-standard motion-reduce:transition-none",
					current
						? "bg-[color-mix(in_oklab,var(--orange)_48%,transparent)]"
						: "bg-[color-mix(in_oklab,var(--orange)_22%,transparent)]",
				)}
				data-current={current || undefined}
			>
				{text.slice(at, at + needle.length)}
			</mark>,
		);
		from = at + needle.length;
		at = lower.indexOf(needle, from);
	}
	if (from < text.length) parts.push(text.slice(from));
	return <>{parts}</>;
}

type CopyState = "idle" | "done" | "error";
/**
 * Row and path-bar copy buttons. The settled glyph keeps its colour on hover; a failed one gives
 * way to the hover ink.
 */
const actionClass =
	"relative inline-grid size-[26px] cursor-pointer place-items-center rounded-button border-0 bg-transparent p-0 text-ink-2 [-webkit-tap-highlight-color:transparent] transition-[color,background-color] duration-fast ease-standard hover:bg-hover hover:text-ink active:bg-[color-mix(in_oklab,var(--ink)_8%,transparent)] motion-reduce:transition-none";
const actionTone: Record<CopyState, string> = {
	idle: "",
	done: "text-green hover:text-green",
	error: "text-red",
};
/** Toolbar buttons: expand and collapse all, and the match steppers inside the search field. */
const toolClass =
	"inline-grid flex-none cursor-pointer place-items-center border-0 bg-transparent p-0 text-ink-2 [-webkit-tap-highlight-color:transparent] transition-[color,background-color,opacity] duration-fast ease-standard disabled:cursor-default disabled:opacity-40 hover:not-disabled:text-ink active:not-disabled:text-ink motion-reduce:transition-none";
const toolbarTool = cn(
	toolClass,
	"size-[34px] rounded-button hover:not-disabled:bg-hover active:not-disabled:bg-hover",
);
const searchTool = cn(
	toolClass,
	"size-[26px] rounded-button hover:not-disabled:bg-surface active:not-disabled:bg-surface",
);
/** Icon-only copy action. The glyph swaps in place, so the button never changes width. */
function CopyButton({
	label,
	icon,
	onCopy,
	reduced,
	className,
	focusable = false,
}: {
	label: string;
	icon: ReactNode;
	onCopy: () => Promise<void>;
	reduced: boolean;
	className?: string;
	focusable?: boolean;
}) {
	const [state, setState] = useState<CopyState>("idle");
	const timer = useRef(0);
	useEffect(() => () => window.clearTimeout(timer.current), []);
	const run = async () => {
		window.clearTimeout(timer.current);
		try {
			await onCopy();
			setState("done");
		} catch {
			setState("error");
		}
		timer.current = window.setTimeout(() => setState("idle"), 1400);
	};
	const glyph =
		state === "done" ? (
			<Check size={14} strokeWidth={2} aria-hidden="true" />
		) : state === "error" ? (
			<X size={14} strokeWidth={2} aria-hidden="true" />
		) : (
			icon
		);
	return (
		<button
			type="button"
			tabIndex={focusable ? undefined : -1}
			className={cn(actionClass, actionTone[state], className)}
			data-state={state}
			aria-label={
				state === "done" ? "Copied" : state === "error" ? "Copy failed" : label
			}
			title={label}
			onClick={(event) => {
				event.stopPropagation();
				void run();
			}}
		>
			<AnimatePresence initial={false} mode="popLayout">
				<motion.span
					key={state}
					className="grid place-items-center"
					initial={
						reduced
							? { opacity: 0 }
							: {
									opacity: 0,
									scale: 0.6,
									filter: `blur(${motionTokens.blur.subtle}px)`,
								}
					}
					animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
					exit={
						reduced
							? { opacity: 0 }
							: {
									opacity: 0,
									scale: 0.6,
									filter: `blur(${motionTokens.blur.subtle}px)`,
								}
					}
					transition={
						reduced
							? { duration: motionTokens.duration.instant }
							: {
									...motionTokens.spring.snappy,
									opacity: { duration: motionTokens.duration.instant },
									filter: { duration: motionTokens.duration.instant },
								}
					}
				>
					{glyph}
				</motion.span>
			</AnimatePresence>
		</button>
	);
}

async function writeClipboard(text: string) {
	if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
	await navigator.clipboard.writeText(text);
}

/* Scroll, row heights and the current-row highlight share one critically damped spring, so a highlight that moves while
 * the tree scrolls travels straight to its row instead of overshooting the viewport. */
const scrollSpring: Transition = motionTokens.spring.smooth;

export const JsonViewer = forwardRef<HTMLDivElement, JsonViewerProps>(
	function JsonViewer(
		{
			data,
			rootName = "root",
			defaultExpandDepth = 1,
			expanded: expandedProp,
			defaultExpanded,
			onExpandedChange,
			searchable = true,
			query: queryProp,
			defaultQuery = "",
			onQueryChange,
			pageSize = 50,
			copyable = true,
			onCopy,
			onSelect,
			showPath = true,
			maxHeight = 420,
			label = "JSON",
			className,
		},
		ref,
	) {
		const reduced = !!useReducedMotion();
		const uid = useId();
		const treeRef = useRef<HTMLDivElement>(null);
		const searchRef = useRef<HTMLInputElement>(null);
		const rowRefs = useRef(new Map<string, HTMLDivElement>());

		/* Open branches. */
		const [expandedInternal, setExpandedInternal] = useState<string[]>(
			() =>
				defaultExpanded ?? branchesToDepth(data, rootName, defaultExpandDepth),
		);
		const expandedList = expandedProp ?? expandedInternal;
		const base = useMemo(() => new Set(expandedList), [expandedList]);
		const setExpanded = useCallback(
			(next: Set<string>) => {
				const list = [...next];
				if (expandedProp === undefined) setExpandedInternal(list);
				onExpandedChange?.(list);
			},
			[expandedProp, onExpandedChange],
		);

		/* Search. Branches holding a match open on their own; closing one while searching is remembered until the query changes. */
		const [queryInternal, setQueryInternal] = useState(defaultQuery);
		const query = queryProp ?? queryInternal;
		const needle = query.trim().toLowerCase();
		const setQuery = (next: string) => {
			if (queryProp === undefined) setQueryInternal(next);
			onQueryChange?.(next);
		};
		const search = useMemo<SearchResult | null>(
			() => (needle ? searchJson(data, rootName, needle) : null),
			[data, needle, rootName],
		);
		const [closedWhileSearching, setClosedWhileSearching] = useState<{
			needle: string;
			ids: Set<string>;
		}>({
			needle: "",
			ids: new Set(),
		});
		const closed =
			closedWhileSearching.needle === needle ? closedWhileSearching.ids : null;
		const [matchIndex, setMatchIndex] = useState(0);
		const matchCount = search?.matches.length ?? 0;
		const matchSet = useMemo(() => new Set(search?.matches), [search]);
		const currentMatch =
			search && matchCount
				? search.matches[Math.min(matchIndex, matchCount - 1)]
				: null;

		const isOpen = useCallback(
			(id: string) => {
				if (search?.ancestors?.has(id)) return !closed?.has(id);
				return base.has(id);
			},
			[base, closed, search],
		);

		/* Pages for long branches. */
		const [pages, setPages] = useState<Record<string, number>>({});
		const limitOf = useCallback(
			(id: string) =>
				Math.max((pages[id] ?? 1) * pageSize, search?.needed.get(id) ?? 0),
			[pageSize, pages, search],
		);

		/* The visible rows, flat. Each row unfolds its own height, so nested branches, pages, and expand all share one motion. */
		const rows = useMemo(() => {
			const out: Row[] = [];
			const visit = (
				value: unknown,
				id: string,
				name: string | number | null,
				level: number,
				parent: string | null,
				posinset: number,
				setsize: number,
			) => {
				const type = typeOf(value);
				const list = isBranch(type) ? entries(value) : [];
				const open = isBranch(type) && isOpen(id);
				out.push({
					id,
					kind: "node",
					level,
					name,
					value,
					type,
					count: list.length,
					open,
					parent,
					posinset,
					setsize,
				});
				if (!open) return;
				const limit = limitOf(id);
				const shown = list.slice(0, limit);
				const more = list.length - shown.length;
				const size = shown.length + (more > 0 ? 1 : 0);
				shown.forEach(([key, child], index) =>
					visit(child, childPath(id, key), key, level + 1, id, index + 1, size),
				);
				if (more > 0)
					out.push({
						id: `${id}::more`,
						kind: "more",
						level: level + 1,
						name: null,
						value: null,
						type: "other",
						count: 0,
						open: false,
						parent: id,
						posinset: size,
						setsize: size,
						hidden: more,
					});
			};
			visit(data, rootName, null, 1, null, 1, 1);
			return out;
		}, [data, isOpen, limitOf, rootName]);

		/* The current row. When it is folded away, the nearest visible branch that holds it takes over. */
		const [activeRaw, setActiveRaw] = useState(rootName);
		const active = useMemo(() => {
			if (rows.some((row) => row.id === activeRaw)) return activeRaw;
			let best = rootName;
			for (const row of rows)
				if (
					row.kind === "node" &&
					within(row.id, activeRaw) &&
					row.id.length > best.length
				)
					best = row.id;
			return best;
		}, [activeRaw, rootName, rows]);
		const activeIndex = Math.max(
			0,
			rows.findIndex((row) => row.id === active),
		);
		/* The current row folded away and a branch above took over. The highlight lands there directly instead of flying from a row that is collapsing out of view. */
		const folded = active !== activeRaw;
		const activeRow = rows[activeIndex];

		const onSelectRef = useRef(onSelect);
		useEffect(() => {
			onSelectRef.current = onSelect;
		}, [onSelect]);
		const lastReported = useRef<string | null>(null);
		useEffect(() => {
			if (activeRow?.kind !== "node" || lastReported.current === activeRow.id)
				return;
			lastReported.current = activeRow.id;
			onSelectRef.current?.({
				path: activeRow.id,
				value: activeRow.value,
				type: activeRow.type,
			});
		}, [activeRow]);

		/* Scrolling keeps the current row in view, springing to where it will sit once rows finish unfolding. */
		const scrollFlight = useRef<AnimationPlaybackControls | null>(null);
		const reveal = useCallback(
			(index: number, center: boolean) => {
				const tree = treeRef.current;
				if (!tree) return;
				const top = index * ROW,
					bottom = top + ROW,
					view = tree.clientHeight,
					now = tree.scrollTop;
				let target = now;
				if (center) target = top - view / 2 + ROW / 2;
				else if (top < now + 4) target = top - 4;
				else if (bottom > now + view - 4) target = bottom - view + 4;
				target = Math.max(0, target);
				if (Math.abs(target - now) < 1) return;
				scrollFlight.current?.stop();
				if (reduced) {
					tree.scrollTop = target;
					return;
				}
				scrollFlight.current = animate(now, target, {
					...scrollSpring,
					onUpdate: (value) => {
						tree.scrollTop = value;
					},
				});
			},
			[reduced],
		);
		useEffect(() => () => scrollFlight.current?.stop(), []);

		const pendingFocus = useRef(false);
		const pendingReveal = useRef<"nearest" | "center" | null>(null);
		/* Bumped on every navigation, so moving to the row that is already current still focuses and reveals it. */
		const [navigation, setNavigation] = useState(0);
		useEffect(() => {
			if (pendingFocus.current) {
				pendingFocus.current = false;
				rowRefs.current.get(active)?.focus({ preventScroll: true });
			}
			if (pendingReveal.current) {
				reveal(activeIndex, pendingReveal.current === "center");
				pendingReveal.current = null;
			}
		}, [active, activeIndex, reveal, navigation]);

		const moveTo = (
			id: string,
			focus = true,
			how: "nearest" | "center" = "nearest",
		) => {
			pendingFocus.current = focus;
			pendingReveal.current = how;
			setActiveRaw(id);
			setNavigation((count) => count + 1);
		};

		const toggle = (id: string, next?: boolean) => {
			const open = isOpen(id);
			const want = next ?? !open;
			if (want === open) return;
			if (search?.ancestors.has(id)) {
				const ids = new Set(closed);
				if (want) ids.delete(id);
				else ids.add(id);
				setClosedWhileSearching({ needle, ids });
				if (want && !base.has(id)) setExpanded(new Set(base).add(id));
				return;
			}
			const nextSet = new Set(base);
			if (want) nextSet.add(id);
			else nextSet.delete(id);
			setExpanded(nextSet);
		};

		const expandAll = () => {
			setExpanded(new Set(allBranches(data, rootName)));
			setClosedWhileSearching({ needle, ids: new Set() });
			// Branches above the current row unfold and push it down; follow it to where it settles.
			moveTo(active, false, "nearest");
		};
		const collapseAll = () => {
			const rootOpen = isBranch(typeOf(data)) ? [rootName] : [];
			setExpanded(new Set(rootOpen));
			setClosedWhileSearching({
				needle,
				ids: new Set(
					[...(search?.ancestors ?? [])].filter((id) => id !== rootName),
				),
			});
			setPages({});
			moveTo(rootName, false, "nearest");
		};
		const showMore = (parent: string) =>
			setPages((current) => ({
				...current,
				[parent]: Math.ceil(limitOf(parent) / pageSize) + 1,
			}));

		/* Copy. */
		const [announcement, setAnnouncement] = useState("");
		const copy = async (row: Row, kind: "value" | "path") => {
			const text = kind === "path" ? row.id : copyText(row.value, row.type);
			try {
				await writeClipboard(text);
				setAnnouncement(
					`Copied ${kind === "path" ? "path" : "value of"} ${row.id}`,
				);
				onCopy?.({ kind, path: row.id, text });
			} catch (err) {
				setAnnouncement("Copy failed");
				throw err;
			}
		};

		/* Search navigation. */
		const stepMatch = (step: number) => {
			if (!search || !matchCount) return;
			const next =
				(((Math.min(matchIndex, matchCount - 1) + step) % matchCount) +
					matchCount) %
				matchCount;
			setMatchIndex(next);
			moveTo(search.matches[next]!, false, "center");
		};
		const onQuery = (next: string) => {
			setQuery(next);
			setMatchIndex(0);
			const trimmed = next.trim().toLowerCase();
			if (trimmed) {
				const first = searchJson(data, rootName, trimmed).matches[0];
				if (first) moveTo(first, false, "center");
			} else if (needle) {
				// Clearing folds the branches search opened. Aim the scroll at where the current row settles, so it stays in view.
				moveTo(activeRaw, false, "nearest");
			}
		};

		const onSearchKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
			if (event.key === "Enter") {
				event.preventDefault();
				stepMatch(event.shiftKey ? -1 : 1);
			} else if (event.key === "Escape" && query) {
				event.preventDefault();
				event.stopPropagation();
				onQuery("");
			} else if (event.key === "ArrowDown" && !event.altKey) {
				event.preventDefault();
				moveTo(active, true);
			}
		};

		const onTreeKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
			const row = rows[activeIndex];
			if (!row || event.altKey) return;
			const mod = event.metaKey || event.ctrlKey;
			if (mod && event.key.toLowerCase() === "c") {
				if (row.kind === "node" && !window.getSelection()?.toString()) {
					event.preventDefault();
					void copy(row, event.shiftKey ? "path" : "value").catch(() => {});
				}
				return;
			}
			if (mod) return;
			const go = (index: number) => {
				event.preventDefault();
				const target = rows[Math.max(0, Math.min(rows.length - 1, index))];
				if (target) moveTo(target.id);
			};
			switch (event.key) {
				case "ArrowDown":
					go(activeIndex + 1);
					break;
				case "ArrowUp":
					go(activeIndex - 1);
					break;
				case "Home":
					go(0);
					break;
				case "End":
					go(rows.length - 1);
					break;
				case "ArrowRight":
					event.preventDefault();
					if (row.kind === "node" && isBranch(row.type)) {
						if (!row.open) toggle(row.id, true);
						else if (row.count) go(activeIndex + 1);
					}
					break;
				case "ArrowLeft":
					event.preventDefault();
					if (row.kind === "node" && row.open) toggle(row.id, false);
					else if (row.parent) moveTo(row.parent);
					break;
				case "Enter":
				case " ":
					event.preventDefault();
					if (row.kind === "more") showMore(row.parent!);
					else if (isBranch(row.type)) toggle(row.id);
					break;
				case "/":
					if (searchable) {
						event.preventDefault();
						searchRef.current?.focus();
						searchRef.current?.select();
					}
					break;
				default:
			}
		};

		const heightStyle = {
			"--json-max-height":
				typeof maxHeight === "number" ? `${maxHeight}px` : maxHeight,
		} as CSSProperties;
		const bulk = rows.length > 400;
		const rowTransition: Transition =
			reduced || bulk
				? { duration: 0 }
				: {
						height: motionTokens.spring.smooth,
						opacity: {
							duration: motionTokens.duration.fast,
							ease: [...motionTokens.ease.standard],
						},
					};

		const describe = (row: Row) => {
			const name = row.name === null ? rootName : String(row.name);
			if (row.kind === "more")
				return `Show ${Math.min(pageSize, row.hidden ?? 0)} more, ${row.hidden} hidden`;
			return isBranch(row.type)
				? `${name}, ${row.type}, ${countLabel(row)}`
				: `${name}: ${primitiveText(row.value, row.type)}`;
		};

		return (
			<div
				ref={ref}
				className={cn(
					"grid min-w-0 grid-cols-[minmax(0,1fr)] overflow-hidden rounded-panel border border-line bg-surface font-body tracking-body text-ink [--indent:16px]",
					className,
				)}
				style={heightStyle}
			>
				{/* Toolbar: search with a match counter, then expand and collapse all. */}
				{searchable || rows.length > 1 ? (
					<div className="flex items-center gap-0.5 border-b border-line-soft p-1.5">
						{searchable ? (
							<label className="relative flex min-h-[34px] min-w-0 flex-1 cursor-text items-center gap-1 rounded-card bg-hover pr-1 pl-2.5">
								<Search
									size={15}
									strokeWidth={1.75}
									aria-hidden="true"
									className="flex-none text-ink-3"
								/>
								<input
									ref={searchRef}
									type="search"
									className="h-[34px] min-w-0 flex-1 border-0 bg-transparent px-1 text-(length:--text-sm) text-ink outline-none placeholder:text-ink-3 [&::-webkit-search-cancel-button]:hidden"
									value={query}
									placeholder="Search keys and values"
									aria-label="Search JSON"
									aria-controls={`${uid}-tree`}
									onChange={(event) => onQuery(event.target.value)}
									onKeyDown={onSearchKeyDown}
									spellCheck={false}
									autoComplete="off"
								/>
								<AnimatePresence initial={false}>
									{needle ? (
										<motion.span
											key="matches"
											className="inline-flex flex-none items-center gap-0"
											initial={reduced ? { opacity: 0 } : { opacity: 0, x: 6 }}
											animate={{ opacity: 1, x: 0 }}
											exit={reduced ? { opacity: 0 } : { opacity: 0, x: 6 }}
											transition={{
												duration: motionTokens.duration.fast,
												ease: [...motionTokens.ease.enter],
											}}
										>
											<span
												className="min-w-[3.5ch] px-1 text-right text-(length:--text-xs) text-ink-3 tabular-nums"
												aria-live="polite"
											>
												{matchCount
													? `${Math.min(matchIndex, matchCount - 1) + 1}/${matchCount}`
													: "0/0"}
											</span>
											<button
												type="button"
												className={searchTool}
												aria-label="Previous match"
												disabled={!matchCount}
												onClick={() => stepMatch(-1)}
											>
												<ChevronUp
													size={15}
													strokeWidth={1.75}
													aria-hidden="true"
												/>
											</button>
											<button
												type="button"
												className={searchTool}
												aria-label="Next match"
												disabled={!matchCount}
												onClick={() => stepMatch(1)}
											>
												<ChevronDown
													size={15}
													strokeWidth={1.75}
													aria-hidden="true"
												/>
											</button>
										</motion.span>
									) : null}
								</AnimatePresence>
							</label>
						) : (
							<span className="flex-1" />
						)}
						<span
							className="mx-1 h-[18px] w-px bg-line-soft"
							aria-hidden="true"
						/>
						<button
							type="button"
							className={toolbarTool}
							aria-label="Expand all"
							title="Expand all"
							onClick={expandAll}
						>
							<ChevronsUpDown size={15} strokeWidth={1.75} aria-hidden="true" />
						</button>
						<button
							type="button"
							className={toolbarTool}
							aria-label="Collapse all"
							title="Collapse all"
							onClick={collapseAll}
						>
							<ChevronsDownUp size={15} strokeWidth={1.75} aria-hidden="true" />
						</button>
					</div>
				) : null}

				<LayoutGroup id={uid}>
					{/* Rows are one fixed height, so scrolling can aim at where a row will settle. */}
					<motion.div
						ref={treeRef}
						layoutScroll
						id={`${uid}-tree`}
						role="tree"
						aria-label={label}
						className="relative max-h-(--json-max-height,420px) scrollbar-thin overflow-auto overscroll-contain p-1.5 font-code text-label tracking-normal [font-variant-ligatures:none] [overflow-anchor:none] max-[420px]:[--indent:12px]"
						onKeyDown={onTreeKeyDown}
					>
						<AnimatePresence initial={false}>
							{rows.map((row) => {
								const isActive = row.id === active;
								const branch = isBranch(row.type);
								const matched =
									!!search && row.kind === "node" && matchSet.has(row.id);
								const isCurrentMatch = row.id === currentMatch;
								const mark = matched ? needle : "";
								return (
									<motion.div
										key={row.id}
										ref={(node: HTMLDivElement | null) => {
											if (node) rowRefs.current.set(row.id, node);
											else rowRefs.current.delete(row.id);
										}}
										role="treeitem"
										tabIndex={isActive ? 0 : -1}
										aria-level={row.level}
										aria-posinset={row.posinset}
										aria-setsize={row.setsize}
										aria-expanded={
											row.kind === "node" && branch ? row.open : undefined
										}
										aria-selected={isActive}
										aria-label={describe(row)}
										// Hover takes the current row's inset and corner, so hover and selection share one shape.
										className={cn(
											"group/row relative cursor-default rounded-control outline-none [-webkit-tap-highlight-color:transparent]",
											row.kind === "more" && "cursor-pointer",
											!isActive &&
												"hover:[--row-hover:color-mix(in_oklab,var(--ink)_3.5%,var(--surface))] hover:before:pointer-events-none hover:before:absolute hover:before:inset-x-0 hover:before:inset-y-px hover:before:rounded-control hover:before:bg-(--row-hover) hover:before:content-['']",
										)}
										data-kind={row.kind}
										data-active={isActive || undefined}
										style={{ "--level": row.level - 1 } as CSSProperties}
										initial={{ height: 0, opacity: 0, overflow: "hidden" }}
										animate={{
											height: ROW,
											opacity: 1,
											transitionEnd: { overflow: "visible" },
										}}
										exit={{ height: 0, opacity: 0, overflow: "hidden" }}
										transition={rowTransition}
										onFocus={(event) => {
											if (
												event.target === event.currentTarget &&
												row.id !== active
											)
												setActiveRaw(row.id);
										}}
										onClick={() => {
											if (row.kind === "more") {
												showMore(row.parent!);
												moveTo(row.id);
												return;
											}
											if (branch) toggle(row.id);
											moveTo(row.id);
										}}
									>
										{isActive ? (
											<motion.span
												layoutId="json-active"
												className="absolute inset-x-0 inset-y-px rounded-control bg-hover"
												transition={
													reduced || folded ? { duration: 0 } : scrollSpring
												}
												aria-hidden="true"
											/>
										) : null}
										<span
											className={cn(
												"relative flex h-[30px] min-w-0 items-center gap-1.5 pr-1.5 pl-[calc(4px+var(--level,0)*var(--indent))] whitespace-nowrap",
												row.kind === "node" && "cursor-pointer",
											)}
										>
											{row.kind === "more" ? (
												<span className="inline-flex items-baseline gap-2.5 pl-5 font-body text-(length:--text-sm)">
													<span className="font-medium text-ink">
														Show {Math.min(pageSize, row.hidden ?? 0)} more
													</span>
													<span className="text-(length:--text-xs) text-ink-3 tabular-nums">
														{row.hidden} hidden
													</span>
												</span>
											) : (
												<>
													<span
														className={cn(
															"inline-grid size-3.5 flex-none place-items-center [transition:transform_var(--duration-spring)_var(--ease-spring),color_var(--duration-fast)_var(--ease-standard)] motion-reduce:transition-none",
															row.open && "transform-[rotate(90deg)]",
															branch && isActive ? "text-ink" : "text-ink-3",
															branch && "group-hover/row:text-ink",
														)}
														data-open={row.open || undefined}
														data-branch={branch || undefined}
														aria-hidden="true"
													>
														{branch ? (
															<ChevronRight size={14} strokeWidth={1.75} />
														) : null}
													</span>
													<span
														className={
															typeof row.name === "number"
																? "flex-none text-ink-3 tabular-nums"
																: "max-w-[45%] flex-none truncate text-ink max-[420px]:max-w-[40%]"
														}
													>
														{row.name === null ? (
															rootName
														) : typeof row.name === "number" ? (
															row.name
														) : (
															<Highlight
																text={row.name}
																needle={mark}
																current={isCurrentMatch}
															/>
														)}
													</span>
													<span
														className="ml-[-5px] flex-none text-ink-3"
														aria-hidden="true"
													>
														{row.name === null && branch ? "" : ":"}
													</span>
													{branch ? (
														<span className="inline-flex min-w-0 items-baseline gap-2 overflow-hidden">
															{!row.open ? (
																<span className="min-w-0 truncate text-ink-3">
																	{row.type === "array"
																		? "[…]"
																		: `{ ${entries(row.value)
																				.slice(0, 3)
																				.map(([key]) => key)
																				.join(
																					", ",
																				)}${row.count > 3 ? ", …" : ""} }`}
																</span>
															) : null}
															<span className="flex-none font-body text-(length:--text-xs) text-ink-3 tabular-nums">
																{countLabel(row)}
															</span>
														</span>
													) : (
														<span
															className={cn(
																"min-w-0 truncate",
																valueTone[row.type],
															)}
															data-type={row.type}
															title={
																row.type === "string" &&
																(row.value as string).length > 40
																	? (row.value as string)
																	: undefined
															}
														>
															{row.type === "string" ? (
																<>
																	&quot;
																	<Highlight
																		text={row.value as string}
																		needle={mark}
																		current={isCurrentMatch}
																	/>
																	&quot;
																</>
															) : (
																<Highlight
																	text={primitiveText(row.value, row.type)}
																	needle={mark}
																	current={isCurrentMatch}
																/>
															)}
														</span>
													)}
													{copyable ? (
														<span
															className={cn(
																"pointer-events-none absolute top-px right-0 bottom-px flex items-center gap-0 rounded-r-control pr-px pl-6 opacity-0 transition-opacity duration-fast ease-standard group-focus-within/row:pointer-events-auto group-focus-within/row:opacity-100 group-hover/row:pointer-events-auto group-hover/row:opacity-100 motion-reduce:transition-none",
																isActive
																	? "pointer-events-auto bg-[linear-gradient(to_right,transparent,var(--hover)_22px)] opacity-100"
																	: "bg-[linear-gradient(to_right,transparent,var(--surface)_22px)] group-hover/row:bg-[linear-gradient(to_right,transparent,var(--row-hover)_22px)]",
															)}
														>
															<CopyButton
																label="Copy value"
																icon={
																	<Copy
																		size={14}
																		strokeWidth={1.75}
																		aria-hidden="true"
																	/>
																}
																reduced={reduced}
																onCopy={async () => copy(row, "value")}
															/>
															<CopyButton
																label="Copy path"
																icon={
																	<Link2
																		size={14}
																		strokeWidth={1.75}
																		aria-hidden="true"
																	/>
																}
																reduced={reduced}
																onCopy={async () => copy(row, "path")}
															/>
														</span>
													) : null}
												</>
											)}
										</span>
									</motion.div>
								);
							})}
						</AnimatePresence>
					</motion.div>
				</LayoutGroup>

				{/* The current path, always readable in full through its copy action. */}
				{showPath && activeRow ? (
					<div className="flex min-w-0 items-center gap-2.5 border-t border-line-soft py-1.5 pr-1.5 pl-3.5">
						<code
							className="min-w-0 flex-1 truncate font-code text-(length:--text-xs) tracking-normal text-ink-2"
							title={
								activeRow.kind === "node"
									? activeRow.id
									: (activeRow.parent ?? "")
							}
						>
							{activeRow.kind === "node" ? activeRow.id : activeRow.parent}
						</code>
						<span className="flex-none text-(length:--text-xs) text-ink-3 max-[420px]:hidden">
							{activeRow.kind === "node"
								? isBranch(activeRow.type)
									? `${activeRow.type}, ${countLabel(activeRow)}`
									: activeRow.type
								: "page"}
						</span>
						{copyable && activeRow.kind === "node" ? (
							<CopyButton
								key={activeRow.id}
								focusable
								className="size-[30px]"
								label="Copy path"
								icon={<Copy size={14} strokeWidth={1.75} aria-hidden="true" />}
								reduced={reduced}
								onCopy={async () => copy(activeRow, "path")}
							/>
						) : null}
					</div>
				) : null}
				<span className="sr-only" role="status">
					{announcement}
				</span>
			</div>
		);
	},
);

export default JsonViewer;

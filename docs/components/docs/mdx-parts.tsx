"use client";

import { Accordion as AccordionPrimitive } from "@base-ui/react/accordion";
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import {
	ChevronRight,
	FileText,
	Folder as FolderIcon,
	FolderOpen,
} from "lucide-react";
import type { ReactNode } from "react";
import {
	Children,
	cloneElement,
	isValidElement,
	useState,
	useSyncExternalStore,
} from "react";
import { cn } from "@/components/iris/lib/utils";

/*
 * Tabs that share a groupId (code tabs with `persist`, e.g. the npm/pnpm/yarn/bun picker) remember the
 * reader's choice across the page and visits.
 */
const groupListeners = new Set<() => void>();
function readGroup(groupId: string | undefined) {
	if (!groupId) return null;
	try {
		return localStorage.getItem(`tabs:${groupId}`);
	} catch {
		return null;
	}
}
function writeGroup(groupId: string | undefined, value: string) {
	if (!groupId) return;
	try {
		localStorage.setItem(`tabs:${groupId}`, value);
	} catch {
		// Storage blocked: the choice lasts for this page only.
	}
	for (const listener of groupListeners) listener();
}
function useGroupValue(
	groupId: string | undefined,
	values: string[],
	fallback: string,
) {
	const stored = useSyncExternalStore(
		(listener) => {
			groupListeners.add(listener);
			return () => groupListeners.delete(listener);
		},
		() => readGroup(groupId),
		() => null,
	);
	const [local, setLocal] = useState(fallback);
	const value = stored !== null && values.includes(stored) ? stored : local;
	const set = (next: string) => {
		setLocal(next);
		writeGroup(groupId, next);
	};
	return [value, set] as const;
}

const listClass = "flex gap-1 overflow-x-auto border-b border-line px-2 pt-2";
const tabClass =
	"relative cursor-pointer rounded-t-control px-3 pt-1.5 pb-2 text-label whitespace-nowrap text-ink-2 transition-colors duration-fast hover:text-ink data-active:text-ink data-active:after:absolute data-active:after:inset-x-2 data-active:after:-bottom-px data-active:after:h-0.5 data-active:after:rounded-full data-active:after:bg-accent";

/** `<Tabs items={[...]}>` with `<Tab value="...">` children, as the MDX pages write them. */
export function Tabs({
	items,
	defaultValue,
	default: defaultItem,
	groupId,
	children,
}: {
	items: string[];
	defaultValue?: string;
	default?: string;
	groupId?: string;
	persist?: boolean;
	children: ReactNode;
}) {
	const first = defaultValue ?? defaultItem ?? items[0] ?? "";
	const [value, setValue] = useGroupValue(groupId, items, first);
	return (
		<TabsPrimitive.Root
			value={value}
			onValueChange={(next) => setValue(String(next))}
			className="not-prose my-5 overflow-hidden rounded-card border border-line bg-surface"
		>
			<TabsPrimitive.List className={listClass}>
				{items.map((item) => (
					<TabsPrimitive.Tab key={item} value={item} className={tabClass}>
						{item}
					</TabsPrimitive.Tab>
				))}
			</TabsPrimitive.List>
			{Children.map(children, (child, index) =>
				isValidElement<{ value?: string }>(child)
					? cloneElement(child, { value: child.props.value ?? items[index] })
					: child,
			)}
		</TabsPrimitive.Root>
	);
}

/** One panel of `<Tabs>`. Its content keeps prose styles. */
export function Tab({
	value,
	children,
}: {
	value?: string;
	children: ReactNode;
}) {
	return (
		<TabsPrimitive.Panel
			value={value}
			className="iris-prose px-5 text-[15px] [&>figure]:-mx-5 [&>figure]:rounded-none [&>figure]:border-x-0 [&>figure:first-child]:mt-0 [&>figure:first-child]:border-t-0 [&>figure:last-child]:mb-0 [&>figure:last-child]:border-b-0"
		>
			{children}
		</TabsPrimitive.Panel>
	);
}

/** Code-block tabs generated from ```npm fences and `tab="..."` meta (fumadocs remarkNpm / remarkCodeTab). */
export function CodeBlockTabs({
	defaultValue,
	groupId,
	children,
}: {
	defaultValue?: string;
	groupId?: string;
	persist?: boolean;
	children: ReactNode;
}) {
	const values: string[] = [];
	Children.forEach(children, (child) => {
		if (
			isValidElement<{ value?: string }>(child) &&
			typeof child.props.value === "string"
		)
			values.push(child.props.value);
	});
	const [value, setValue] = useGroupValue(
		groupId,
		values,
		defaultValue ?? values[0] ?? "",
	);
	return (
		<TabsPrimitive.Root
			value={value}
			onValueChange={(next) => setValue(String(next))}
			className="not-prose my-5 overflow-hidden rounded-card border border-line bg-inset [&_figure]:my-0 [&_figure]:rounded-none [&_figure]:border-0"
		>
			{children}
		</TabsPrimitive.Root>
	);
}

export function CodeBlockTabsList({ children }: { children: ReactNode }) {
	return (
		<TabsPrimitive.List className={cn(listClass, "bg-surface")}>
			{children}
		</TabsPrimitive.List>
	);
}

export function CodeBlockTabsTrigger({
	value,
	children,
}: {
	value: string;
	children: ReactNode;
}) {
	return (
		<TabsPrimitive.Tab
			value={value}
			className={cn(tabClass, "voice text-code-sm")}
		>
			{children}
		</TabsPrimitive.Tab>
	);
}

export function CodeBlockTab({
	value,
	children,
}: {
	value: string;
	children: ReactNode;
}) {
	return <TabsPrimitive.Panel value={value}>{children}</TabsPrimitive.Panel>;
}

/** `<Accordions>` with `<Accordion title>` children. */
export function Accordions({
	type,
	children,
}: {
	type?: "single" | "multiple";
	children: ReactNode;
}) {
	return (
		<AccordionPrimitive.Root
			multiple={type === "multiple"}
			className="not-prose my-5 divide-y divide-line overflow-hidden rounded-card border border-line bg-surface"
		>
			{children}
		</AccordionPrimitive.Root>
	);
}

export function Accordion({
	title,
	id,
	children,
}: {
	title: ReactNode;
	id?: string;
	children: ReactNode;
}) {
	return (
		<AccordionPrimitive.Item
			id={id}
			value={id ?? (typeof title === "string" ? title : undefined)}
		>
			<AccordionPrimitive.Header>
				<AccordionPrimitive.Trigger className="group flex w-full cursor-pointer items-center gap-3 px-5 py-3.5 text-left text-[15px] font-medium text-ink hover:bg-hover">
					<ChevronRight
						size={15}
						aria-hidden="true"
						className="shrink-0 text-ink-3 transition-transform duration-fast group-data-panel-open:rotate-90"
					/>
					{title}
				</AccordionPrimitive.Trigger>
			</AccordionPrimitive.Header>
			<AccordionPrimitive.Panel className="iris-prose h-(--accordion-panel-height) overflow-hidden px-5 pl-12 text-[15px] transition-[height] duration-standard ease-standard data-ending-style:h-0 data-starting-style:h-0">
				<div className="pb-4">{children}</div>
			</AccordionPrimitive.Panel>
		</AccordionPrimitive.Item>
	);
}

/** `<Files>`, `<Folder name>` and `<File name>`: a small file tree. */
export function Files({ children }: { children: ReactNode }) {
	return (
		<div className="not-prose voice my-5 rounded-card border border-line bg-surface p-3 text-code text-ink">
			{children}
		</div>
	);
}

export function Folder({
	name,
	defaultOpen = false,
	children,
}: {
	name: string;
	defaultOpen?: boolean;
	children?: ReactNode;
}) {
	const [open, setOpen] = useState(defaultOpen);
	return (
		<div>
			<button
				type="button"
				aria-expanded={open}
				onClick={() => setOpen((value) => !value)}
				className="flex w-full cursor-pointer items-center gap-2 rounded-control px-2 py-1 text-left hover:bg-hover"
			>
				{open ? (
					<FolderOpen size={15} aria-hidden="true" className="text-mark-blue" />
				) : (
					<FolderIcon size={15} aria-hidden="true" className="text-mark-blue" />
				)}
				{name}
			</button>
			{open ? (
				<div className="ml-4 border-l border-line pl-2">{children}</div>
			) : null}
		</div>
	);
}

export function File({ name, icon }: { name: string; icon?: ReactNode }) {
	return (
		<div className="flex items-center gap-2 px-2 py-1 text-ink-2">
			{icon ?? <FileText size={15} aria-hidden="true" className="text-ink-3" />}
			{name}
		</div>
	);
}

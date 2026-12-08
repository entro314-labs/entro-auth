"use client";

import { Dialog } from "@base-ui/react/dialog";
import { useDocsSearch } from "fumadocs-core/search/client";
import { AlignLeft, FileText, Hash, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { createContext, use, useEffect, useMemo, useState } from "react";
import { usePages } from "@/components/docs/provider";
import { useChrome, useLang } from "@/components/i18n-provider";
import { CommandPalette } from "@/components/iris/command-palette/command-palette";
import type { CommandItem } from "@/components/iris/command-palette/command-palette";
import { cn } from "@/components/iris/lib/utils";
import { localizePath } from "@/lib/i18n";
import { searchIndexSource } from "@/lib/search-index";

const SearchContext = createContext<{
	open: boolean;
	setOpen: (open: boolean) => void;
} | null>(null);

function useSearchDialog() {
	const context = use(SearchContext);
	if (!context)
		throw new Error("useSearchDialog must be used inside SearchProvider");
	return context;
}

/** Opens docs search from ⌘K / Ctrl K and `/`, and renders the dialog. */
export function SearchProvider({ children }: { children: ReactNode }) {
	const [open, setOpen] = useState(false);
	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			const target = event.target;
			const typing =
				target instanceof HTMLElement &&
				(target.isContentEditable ||
					["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
			if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
				event.preventDefault();
				setOpen((value) => !value);
			} else if (event.key === "/" && !typing) {
				event.preventDefault();
				setOpen(true);
			}
		};
		document.addEventListener("keydown", onKey);
		return () => document.removeEventListener("keydown", onKey);
	}, []);
	const value = useMemo(() => ({ open, setOpen }), [open]);
	return (
		<SearchContext value={value}>
			{children}
			<SearchDialog open={open} onOpenChange={setOpen} />
		</SearchContext>
	);
}

/** A field-shaped button that opens search. */
export function SearchTrigger({ className }: { className?: string }) {
	const { setOpen } = useSearchDialog();
	const { search: t } = useChrome();
	return (
		<button
			type="button"
			onClick={() => setOpen(true)}
			className={cn(
				"flex h-9 w-56 cursor-pointer items-center gap-2 rounded-button bg-field px-3 text-sm text-ink-3 transition-colors duration-fast hover:bg-hover max-[760px]:w-9 max-[760px]:justify-center max-[760px]:px-0",
				className,
			)}
		>
			<Search size={15} aria-hidden="true" className="shrink-0 text-ink-2" />
			<span className="flex-1 text-left max-[760px]:sr-only">{t.trigger}</span>
			<kbd className="voice rounded-chip border border-line bg-surface px-1.5 text-micro text-ink-2 max-[760px]:hidden">
				⌘K
			</kbd>
		</button>
	);
}

const kindIcon = {
	page: <FileText size={15} aria-hidden="true" />,
	heading: <Hash size={15} aria-hidden="true" />,
	text: <AlignLeft size={15} aria-hidden="true" />,
} as const;

/** Suggestions before anything is typed: the pages most people start from. */
const starters = [
	"/docs/introduction",
	"/docs/installation",
	"/docs/basic-usage",
	"/docs/concepts/database",
	"/docs/plugins",
];

function SearchDialog({
	open,
	onOpenChange,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const router = useRouter();
	const pages = usePages();
	const lang = useLang();
	const { search: t } = useChrome();
	const { search, setSearch, query } = useDocsSearch({
		type: "static",
		...searchIndexSource(lang, process.env.NODE_ENV === "production"),
	});
	const starterUrls = useMemo(
		() => starters.map((url) => localizePath(url, lang)),
		[lang],
	);

	const items = useMemo<CommandItem[]>(() => {
		if (search.trim() === "" || query.data === "empty") {
			return pages
				.filter((page) => starterUrls.includes(page.url))
				.map((page) => ({
					id: page.url,
					label: page.name,
					description: page.url,
					group: t.startHere,
					icon: kindIcon.page,
				}));
		}
		return (query.data ?? []).slice(0, 40).map((record) => ({
			id: record.id,
			label: record.content.replaceAll("`", ""),
			// The root folder ("Get Started") opens every trail; leave it out.
			description: record.breadcrumbs?.slice(1).join(" / ") || record.url,
			group:
				record.type === "page"
					? t.pages
					: record.type === "heading"
						? t.sections
						: t.content,
			icon: kindIcon[record.type],
			keywords: [record.url],
		}));
	}, [pages, query.data, search, starterUrls, t]);

	const urls = useMemo(() => {
		const map = new Map<string, string>();
		for (const record of query.data === "empty" ? [] : (query.data ?? []))
			map.set(record.id, record.url);
		return map;
	}, [query.data]);

	return (
		<Dialog.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
			<Dialog.Portal>
				<Dialog.Backdrop className="fixed inset-0 z-90 bg-scrim transition-opacity duration-fast data-ending-style:opacity-0 data-starting-style:opacity-0" />
				<Dialog.Popup
					aria-label={t.dialog}
					className="fixed top-[12vh] left-1/2 z-90 w-[min(640px,calc(100vw-24px))] -translate-x-1/2 transition-[opacity,transform] duration-fast ease-enter data-ending-style:opacity-0 data-starting-style:translate-y-[-6px] data-starting-style:opacity-0"
				>
					<CommandPalette
						autoFocus
						shortcut={false}
						filter={false}
						items={items}
						query={search}
						onQueryChange={setSearch}
						placeholder={t.placeholder}
						label={t.results}
						onClose={() => onOpenChange(false)}
						onSelect={(item) => {
							onOpenChange(false);
							router.push(urls.get(item.id) ?? item.id);
						}}
						labels={{
							emptyTitle: query.isLoading ? t.searching : t.noMatches,
							emptyHint: query.isLoading ? t.loading : t.tryAnother,
							group: t.group,
							clear: t.clear,
							close: t.close,
							results: t.results,
						}}
					/>
				</Dialog.Popup>
			</Dialog.Portal>
		</Dialog.Root>
	);
}

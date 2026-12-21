import {
	BookOpen,
	CornerDownLeft,
	Moon,
	Plus,
	Search,
	Sun,
} from "lucide-react";
import { useState } from "react";
import { searchProviders } from "./api";
import type { Provider } from "./api";
import { CommandPalette } from "./components/iris/command-palette/command-palette";
import type { CommandItem } from "./components/iris/command-palette/command-palette";
import { Dialog, DialogContent } from "./components/iris/dialog/dialog";
import { useApi, useDebounced } from "./hooks";
import { navigate } from "./router";
import { routeHref } from "./routes";
import type { Theme } from "./theme";

const ICON = { size: 16, strokeWidth: 1.75, "aria-hidden": true } as const;

/**
 * The ⌘K palette: listings matching what is typed (from the directory's own
 * search), plus the pages and the theme. Opens in a dialog; Escape or a
 * press outside closes it.
 */
export default function Palette({
	open,
	onOpenChange,
	theme,
	onTheme,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	theme: Theme;
	onTheme: (theme: Theme) => void;
}) {
	const [query, setQuery] = useState("");
	const settled = useDebounced(query.trim(), 180);
	const [results] = useApi(
		settled === "" ? null : `palette:${settled}`,
		(signal) => searchProviders(settled, 6, signal),
	);
	const providers: Provider[] =
		results.status === "done"
			? results.value
			: results.status === "loading"
				? (results.previous ?? [])
				: [];

	const words = query.trim().toLowerCase();
	const listings: CommandItem[] = providers.map((provider) => ({
		id: `listing:${provider.directory.host}`,
		label: provider.provider_name,
		description: provider.directory.host,
		group: "Verified listings (names are their own; check the host)",
		icon: <CornerDownLeft {...ICON} />,
	}));
	const actions: CommandItem[] = [
		...(words
			? [
					{
						id: "search",
						label: `Search for “${query.trim()}”`,
						group: "Go to",
						icon: <Search {...ICON} />,
					},
				]
			: []),
		{
			id: "submit",
			label: "List a service",
			group: "Go to",
			keywords: ["add", "submit", "verify"],
			icon: <Plus {...ICON} />,
		},
		{
			id: "about",
			label: "How it works",
			group: "Go to",
			keywords: ["api", "docs", "remove"],
			icon: <BookOpen {...ICON} />,
		},
		{
			id: "theme",
			label: theme === "dark" ? "Switch to light" : "Switch to dark",
			group: "Appearance",
			keywords: ["theme", "dark", "light"],
			icon: theme === "dark" ? <Sun {...ICON} /> : <Moon {...ICON} />,
		},
	];
	const items = [
		...listings,
		...actions.filter(
			(item) =>
				item.id === "search" ||
				!words ||
				item.label.toLowerCase().includes(words) ||
				(item.keywords ?? []).some((keyword) => keyword.includes(words)),
		),
	];

	function select(item: CommandItem) {
		onOpenChange(false);
		if (item.id.startsWith("listing:")) {
			navigate(
				routeHref({ name: "listing", host: item.id.slice("listing:".length) }),
			);
		} else if (item.id === "search") {
			navigate(routeHref({ name: "search", query: query.trim() }));
		} else if (item.id === "submit") {
			navigate(routeHref({ name: "submit", origin: "" }));
		} else if (item.id === "about") {
			navigate(routeHref({ name: "about" }));
		} else if (item.id === "theme") {
			onTheme(theme === "dark" ? "light" : "dark");
		}
	}

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				bare
				size="lg"
				title="Search the directory"
				description="Find a listing by what it does or by its host."
			>
				<CommandPalette
					items={items}
					query={query}
					onQueryChange={setQuery}
					onSelect={select}
					onClose={() => onOpenChange(false)}
					filter={false}
					shortcut={false}
					autoFocus
					label="Search the directory"
					placeholder="Search by intent or host"
					labels={{
						emptyTitle: "No matches",
						emptyHint: "Try other words, or a host such as example.com.",
					}}
				/>
			</DialogContent>
		</Dialog>
	);
}

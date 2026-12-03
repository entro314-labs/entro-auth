"use client";

import { useMemo, useState } from "react";
import { Avatar } from "@/components/iris/avatar/avatar";
import { SearchField } from "@/components/iris/search-field/search-field";
import { SortableDataTable } from "@/components/iris/sortable-data-table/sortable-data-table";
import type { DataColumn } from "@/components/iris/sortable-data-table/sortable-data-table";
import { communityPlugins } from "@/lib/community-plugins-data";

interface PluginRow extends Record<string, unknown> {
	name: string;
	url: string;
	description: string;
	author: string;
	authorUrl: string;
	avatar: string;
}

const rows: PluginRow[] = communityPlugins.map((plugin) => ({
	name: plugin.name,
	url: plugin.url,
	description: plugin.description,
	author: plugin.author.name,
	authorUrl: `https://github.com/${plugin.author.github}`,
	avatar: plugin.author.avatar,
}));

const columns: Array<DataColumn<PluginRow>> = [
	{
		key: "name",
		label: "Plugin",
		sortable: true,
		width: "30%",
		render: (_, row) => (
			<a
				href={row.url}
				target="_blank"
				rel="noopener noreferrer"
				className="voice text-xs text-accent-ink no-underline hover:underline"
			>
				{row.name}
			</a>
		),
	},
	{
		key: "description",
		label: "What it does",
		render: (_, row) => (
			<span className="text-sm leading-body text-ink-2">{row.description}</span>
		),
	},
	{
		key: "author",
		label: "Author",
		sortable: true,
		width: "22%",
		render: (_, row) => (
			<a
				href={row.authorUrl}
				target="_blank"
				rel="noopener noreferrer"
				className="inline-flex items-center gap-2 text-sm text-ink-2 no-underline hover:text-ink"
			>
				<Avatar
					name={row.author}
					src={row.avatar}
					size="sm"
					aria-hidden="true"
				/>
				{row.author}
			</a>
		),
	},
];

/**
 * Community plugins from `lib/community-plugins-data.ts`, searchable by name, description or author and
 * sortable by plugin or author. The packages were written for Better Auth, which the table says above the rows.
 */
export function CommunityPluginsTable() {
	const [query, setQuery] = useState("");
	const shown = useMemo(() => {
		const needle = query.trim().toLowerCase();
		if (!needle) return rows;
		return rows.filter((row) =>
			[row.name, row.description, row.author].some((field) =>
				field.toLowerCase().includes(needle),
			),
		);
	}, [query]);

	return (
		<div className="not-prose grid gap-3">
			<p className="max-w-[68ch] text-sm leading-body text-ink-2">
				These are community packages written for Better Auth. They may need
				changes to work with Entro Auth.
			</p>
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="w-full max-w-[360px]">
					<SearchField
						label="Search community plugins"
						labelHidden
						size="sm"
						value={query}
						onValueChange={setQuery}
						placeholder="Search plugins, descriptions or authors"
					/>
				</div>
				<p className="voice text-xs text-ink-2" aria-live="polite">
					{shown.length} of {rows.length} plugins
				</p>
			</div>
			<SortableDataTable
				rows={shown}
				columns={columns}
				rowKey="url"
				caption="Community plugins"
				emptyMessage="No plugins match your search"
				itemName={{ one: "plugin", other: "plugins" }}
			/>
		</div>
	);
}

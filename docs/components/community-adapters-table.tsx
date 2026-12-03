"use client";

import { useMemo, useState } from "react";
import { Avatar } from "@/components/iris/avatar/avatar";
import { SearchField } from "@/components/iris/search-field/search-field";
import { SortableDataTable } from "@/components/iris/sortable-data-table/sortable-data-table";
import type { DataColumn } from "@/components/iris/sortable-data-table/sortable-data-table";
import { communityAdapters } from "@/lib/community-adapters-data";

interface AdapterRow extends Record<string, unknown> {
	name: string;
	url: string;
	database: string;
	databaseUrl: string;
	author: string;
	authorUrl: string;
	avatar: string;
}

const rows: AdapterRow[] = communityAdapters.map((adapter) => ({
	name: adapter.name,
	url: adapter.url,
	database: adapter.database,
	databaseUrl: adapter.databaseUrl,
	author: adapter.author.name,
	authorUrl: adapter.author.url,
	avatar: adapter.author.avatar,
}));

const columns: Array<DataColumn<AdapterRow>> = [
	{
		key: "name",
		label: "Adapter",
		sortable: true,
		width: "40%",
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
		key: "database",
		label: "Database",
		sortable: true,
		render: (_, row) => (
			<a
				href={row.databaseUrl}
				target="_blank"
				rel="noopener noreferrer"
				className="text-sm text-ink-2 no-underline hover:text-ink"
			>
				{row.database}
			</a>
		),
	},
	{
		key: "author",
		label: "Author",
		sortable: true,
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
 * Community database adapters from `lib/community-adapters-data.ts`, searchable by adapter, database or
 * author and sortable by each. The packages were written for Better Auth, which the table says above the rows.
 */
export function CommunityAdaptersTable() {
	const [query, setQuery] = useState("");
	const shown = useMemo(() => {
		const needle = query.trim().toLowerCase();
		if (!needle) return rows;
		return rows.filter((row) =>
			[row.name, row.database, row.author].some((field) =>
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
						label="Search community adapters"
						labelHidden
						size="sm"
						value={query}
						onValueChange={setQuery}
						placeholder="Search adapters, databases or authors"
					/>
				</div>
				<p className="voice text-xs text-ink-2" aria-live="polite">
					{shown.length} of {rows.length} adapters
				</p>
			</div>
			<SortableDataTable
				rows={shown}
				columns={columns}
				rowKey="url"
				caption="Community adapters"
				emptyMessage="No adapters match your search"
				itemName={{ one: "adapter", other: "adapters" }}
			/>
		</div>
	);
}

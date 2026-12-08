"use client";

import type { ReactNode } from "react";

import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@/components/iris/tabs/tabs";

/** One server-highlighted code panel displayed inside `CodeShowcase`. */
export interface CodeShowcaseTab {
	id: string;
	label: string;
	caption: string;
	panel: ReactNode;
}

/**
 * Interactive tab switcher for server-rendered Shiki code blocks (`auth.ts`, `proxy.ts`, and
 * copy-in Iris UI handlers). Receives pre-rendered panels from a Server Component.
 */
export function CodeShowcase({
	tabs,
	label,
}: {
	tabs: readonly CodeShowcaseTab[];
	/** Names the tab list. */
	label: string;
}) {
	return (
		<Tabs
			defaultValue={tabs[0]?.id ?? "auth"}
			variant="pill"
			className="min-w-0"
		>
			<div className="flex flex-wrap items-center justify-between gap-3">
				<TabsList aria-label={label}>
					{tabs.map((tab) => (
						<TabsTrigger key={tab.id} value={tab.id}>
							<span className="voice text-code-sm">{tab.label}</span>
						</TabsTrigger>
					))}
				</TabsList>
			</div>
			{tabs.map((tab) => (
				<TabsContent
					key={tab.id}
					value={tab.id}
					className="mt-3 [&_figure]:my-0"
				>
					<p className="mb-2.5 text-xs leading-body text-ink-2">
						{tab.caption}
					</p>
					{tab.panel}
				</TabsContent>
			))}
		</Tabs>
	);
}

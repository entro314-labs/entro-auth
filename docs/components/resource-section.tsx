"use client";

import { useState } from "react";
import { cn } from "@/components/iris/lib/utils";
import { ResourceCard } from "./resource-card";

interface ResourceEntry {
	title: string;
	description: string;
	href: string;
	tags: string[];
}

/** Links to talks, articles and tools, filterable by tag (used by the resources docs page). */
export function Resource({
	className,
	resources,
}: {
	resources: ResourceEntry[];
	className?: string;
}) {
	const [activeTag, setActiveTag] = useState<string | null>(null);
	const tags = Array.from(
		new Set(resources.flatMap((resource) => resource.tags)),
	);
	const shown = activeTag
		? resources.filter((resource) => resource.tags.includes(activeTag))
		: resources;
	const chip = (active: boolean) =>
		cn(
			"inline-flex h-7 cursor-pointer items-center rounded-button px-3 text-label transition-colors duration-fast",
			active
				? "bg-accent text-on-accent"
				: "bg-field text-ink-2 hover:bg-hover hover:text-ink",
		);
	return (
		<div className={cn("not-prose my-5", className)}>
			<div
				className="flex flex-wrap gap-2"
				role="group"
				aria-label="Filter by tag"
			>
				<button
					type="button"
					aria-pressed={activeTag === null}
					onClick={() => setActiveTag(null)}
					className={chip(activeTag === null)}
				>
					All
				</button>
				{tags.map((tag) => (
					<button
						key={tag}
						type="button"
						aria-pressed={activeTag === tag}
						onClick={() => setActiveTag(tag)}
						className={chip(activeTag === tag)}
					>
						{tag}
					</button>
				))}
			</div>
			<div className="mt-4 grid grid-cols-2 gap-3 max-[640px]:grid-cols-1">
				{shown.map((resource) => (
					<ResourceCard key={resource.href} {...resource} />
				))}
			</div>
		</div>
	);
}

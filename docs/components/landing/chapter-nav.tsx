"use client";

import { useEffect, useState } from "react";

/** One destination in the sticky chapter wayfinder bar. */
export interface ChapterNavItem {
	id: string;
	index?: string;
	label: string;
}

/**
 * Sticky horizontal wayfinder that tracks the chapter currently in view and lets evaluators jump
 * straight to any part of the lifecycle or to the live components.
 */
export function ChapterNav({
	items,
	label,
}: {
	items: readonly ChapterNavItem[];
	/** Names the navigation landmark. */
	label: string;
}) {
	const [activeId, setActiveId] = useState(items[0]?.id ?? "");

	useEffect(() => {
		const nodes = items
			.map((item) => document.getElementById(item.id))
			.filter((node): node is HTMLElement => node !== null);
		if (!nodes.length || typeof IntersectionObserver === "undefined") return;

		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (entry.isIntersecting) {
						setActiveId(entry.target.id);
					}
				}
			},
			{ rootMargin: "-22% 0px -65% 0px", threshold: 0 },
		);

		for (const node of nodes) {
			observer.observe(node);
		}
		return () => observer.disconnect();
	}, [items]);

	return (
		<nav
			aria-label={label}
			className="sticky top-16 z-10 border-y border-line bg-page/85 backdrop-blur-md"
		>
			<div className="scrollbar-none mx-auto flex max-w-[1120px] items-center gap-1 overflow-x-auto px-8 py-2 max-[900px]:px-5 [&::-webkit-scrollbar]:hidden">
				{items.map((item) => {
					const active = activeId === item.id;
					return (
						<a
							key={item.id}
							href={`#${item.id}`}
							aria-current={active ? "location" : undefined}
							className={
								active
									? "inline-flex min-h-8 flex-none items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-xs font-medium whitespace-nowrap text-ink no-underline shadow-resting ring-1 ring-line-strong transition-colors duration-fast"
									: "inline-flex min-h-8 flex-none items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap text-ink-2 no-underline transition-colors duration-fast hover:bg-hover hover:text-ink"
							}
						>
							<span className="voice text-micro text-record">
								{item.index ?? "●"}
							</span>
							{item.label}
						</a>
					);
				})}
			</div>
		</nav>
	);
}

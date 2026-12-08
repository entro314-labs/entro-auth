"use client";

import type { ReactNode } from "react";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/iris/button/button";
import { cn } from "@/components/iris/lib/utils";

/**
 * A release's notes. Long notes start folded to their first screen, with a button that shows the
 * rest; folding them again returns to the top of the release.
 */
export function ReleaseNotes({
	collapsible,
	labels,
	children,
}: {
	/** Fold the notes until the reader asks for all of them. */
	collapsible: boolean;
	/** The button's two labels. */
	labels: { showAll: string; fold: string };
	children: ReactNode;
}) {
	const [open, setOpen] = useState(false);
	const ref = useRef<HTMLDivElement>(null);
	const id = useId();
	const folded = collapsible && !open;

	function toggle() {
		if (open)
			ref.current?.closest("article")?.scrollIntoView({ block: "start" });
		setOpen(!open);
	}

	return (
		<div ref={ref}>
			<div className="relative">
				<div id={id} className={cn(folded && "max-h-[420px] overflow-hidden")}>
					{children}
				</div>
				{folded ? (
					<div
						aria-hidden="true"
						className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-linear-to-t from-page to-transparent"
					/>
				) : null}
			</div>
			{collapsible ? (
				<Button
					variant="secondary"
					size="sm"
					aria-expanded={open}
					aria-controls={id}
					onClick={toggle}
					className="mt-5"
				>
					{open ? labels.fold : labels.showAll}
				</Button>
			) : null}
		</div>
	);
}

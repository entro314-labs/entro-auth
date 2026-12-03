"use client";

import { useRef, useState } from "react";
import type { ReactNode } from "react";

interface GlideMenuProps {
	children: ReactNode;
	className?: string;
	highlightClassName?: string;
	rowSelector?: string;
}

/** A single hover layer that glides between interactive menu rows. */
export default function GlideMenu({
	children,
	className = "",
	highlightClassName = "inset-x-0 rounded-control bg-hover",
	rowSelector = "[data-menu-row]",
}: GlideMenuProps) {
	const ref = useRef<HTMLDivElement>(null);
	const [box, setBox] = useState<{ top: number; height: number } | null>(null);
	const [visible, setVisible] = useState(false);

	const moveTo = (target: EventTarget | null) => {
		const container = ref.current;
		if (!(target instanceof Element) || !container) return;
		const row = target.closest(rowSelector);
		if (!(row instanceof HTMLElement) || !container.contains(row)) return;
		const containerRect = container.getBoundingClientRect();
		const rowRect = row.getBoundingClientRect();
		setBox({ top: rowRect.top - containerRect.top, height: rowRect.height });
		setVisible(true);
	};

	return (
		<div
			ref={ref}
			onMouseOver={(event) => moveTo(event.target)}
			onMouseLeave={() => setVisible(false)}
			onFocus={(event) => moveTo(event.target)}
			onBlur={(event) => {
				if (!ref.current?.contains(event.relatedTarget)) setVisible(false);
			}}
			className={`group/glide-menu relative ${className}`}
		>
			<span
				aria-hidden
				className={`pointer-events-none absolute ${highlightClassName}`}
				style={{
					top: box?.top ?? 0,
					height: box?.height ?? 0,
					opacity: box && visible ? 1 : 0,
					transition:
						"top var(--duration-standard) var(--ease-standard), height var(--duration-standard) var(--ease-standard), opacity var(--duration-fast) var(--ease-standard)",
				}}
			/>
			{children}
		</div>
	);
}

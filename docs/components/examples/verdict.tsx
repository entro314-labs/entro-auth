"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

import { cn } from "@/components/iris/lib/utils";

import { riseAt } from "./variants";

/**
 * The line that closes a study's timeline: rises in and comes into focus `at` seconds after the card starts.
 * Inherits the idle/active variants from the illustration's root. A status dot leads it unless
 * `icon` replaces the dot.
 */
export function Verdict({
	at,
	tone = "accent",
	icon,
	className,
	children,
}: {
	at: number;
	tone?: "accent" | "red";
	icon?: ReactNode;
	className?: string;
	children: ReactNode;
}) {
	return (
		<motion.p
			className={cn(
				"voice flex items-center gap-1.5 text-micro tracking-[0.1em] whitespace-nowrap text-ink-2 uppercase",
				className,
			)}
			variants={riseAt(at)}
		>
			{icon ?? (
				<span
					className={
						tone === "red"
							? "size-1.5 rounded-full bg-red shadow-[0_0_6px_var(--red)]"
							: "size-1.5 rounded-full bg-accent shadow-[0_0_6px_var(--accent)]"
					}
				/>
			)}
			{children}
		</motion.p>
	);
}

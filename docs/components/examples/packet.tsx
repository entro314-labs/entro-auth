"use client";

import { motion } from "motion/react";

import { motionTokens } from "@/components/iris/lib/motion-tokens";

/**
 * A glowing dot that travels a wire from `from` to `to` (px, relative to its positioned parent),
 * leaving `at` seconds into the card's timeline and arriving `travel` seconds later. It fades in at
 * the start and out on arrival. Inherits the idle/active variants from the illustration's root.
 */
export function Packet({
	from,
	to,
	at,
	travel = 0.55,
	tone = "accent",
}: {
	from: [number, number];
	to: [number, number];
	at: number;
	travel?: number;
	tone?: "accent" | "red";
}) {
	return (
		<motion.span
			className={
				tone === "red"
					? "absolute top-0 left-0 -mt-[3px] -ml-[3px] size-1.5 rounded-full bg-red shadow-[0_0_8px_2px_var(--red)]"
					: "absolute top-0 left-0 -mt-[3px] -ml-[3px] size-1.5 rounded-full bg-accent shadow-[0_0_8px_2px_var(--accent)]"
			}
			variants={{
				idle: {
					x: from[0],
					y: from[1],
					opacity: 0,
					transition: { duration: 0 },
				},
				active: {
					x: [from[0], to[0]],
					y: [from[1], to[1]],
					opacity: [0, 1, 1, 0],
					transition: {
						delay: at,
						duration: travel,
						ease: motionTokens.ease.inOut,
						opacity: { delay: at, duration: travel, times: [0, 0.1, 0.85, 1] },
					},
				},
			}}
		/>
	);
}

import type { Variants } from "motion/react";

import { motionTokens } from "@/components/iris/lib/motion-tokens";

/** Fades to `to` `delay` seconds after the card starts; snaps back quickly on reset. */
export function fadeAt(delay: number, duration = 0.3, to = 1): Variants {
	return {
		idle: { opacity: 0, transition: { duration: 0.2 } },
		active: { opacity: to, transition: { delay, duration } },
	};
}

/** Rises a few px and comes into focus `delay` seconds after the card starts: text and rows arriving. */
export function riseAt(delay: number, from = 6): Variants {
	return {
		idle: {
			opacity: 0,
			y: from,
			filter: "blur(4px)",
			transition: { duration: 0.15 },
		},
		active: {
			opacity: 1,
			y: 0,
			filter: "blur(0px)",
			transition: { delay, duration: 0.3, ease: motionTokens.ease.enter },
		},
	};
}

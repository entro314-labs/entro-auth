import type { TargetAndTransition, Variants } from "motion/react";

import { motionTokens } from "./motion-tokens";

/*
 * Shared by Accordion and Disclosure, so their panels open and close on the same motion. Put
 * `panel*` on the clipping wrapper and `content*` on the child inside it, and drive both with
 * `animate={open ? 'open' : 'closed'}`.
 */

/**
 * Height follows the content on a spring that never overshoots; closed panels leave the
 * accessibility tree once they finish collapsing.
 */
const panelOpen: TargetAndTransition = {
	height: "auto",
	opacity: 1,
	visibility: "visible",
};
const panelClosed: TargetAndTransition = {
	height: 0,
	opacity: 0,
	transitionEnd: { visibility: "hidden" },
};
/** The answer settles down into place with a brief focus pull as the panel opens. */
const contentOpen: TargetAndTransition = {
	y: 0,
	filter: "blur(0px)",
	transitionEnd: { filter: "none" },
};
const contentClosed: TargetAndTransition = {
	y: -6,
	filter: `blur(${motionTokens.blur.subtle}px)`,
};
export const panelMotion: Variants = {
	open: {
		...panelOpen,
		transition: {
			height: motionTokens.spring.smooth,
			opacity: {
				duration: motionTokens.duration.standard,
				ease: [...motionTokens.ease.enter],
			},
		},
	},
	closed: {
		...panelClosed,
		transition: {
			height: motionTokens.spring.smooth,
			opacity: {
				duration: motionTokens.duration.fast,
				ease: [...motionTokens.ease.standard],
			},
		},
	},
};
export const contentMotion: Variants = {
	open: {
		...contentOpen,
		transition: {
			y: motionTokens.spring.smooth,
			filter: {
				duration: motionTokens.duration.standard,
				ease: [...motionTokens.ease.enter],
			},
		},
	},
	closed: {
		...contentClosed,
		transition: {
			duration: motionTokens.duration.fast,
			ease: [...motionTokens.ease.standard],
		},
	},
};
/** Reduced motion: same end states in one step, so server and client render identical styles. */
export const panelStill: Variants = {
	open: { ...panelOpen, transition: { duration: 0 } },
	closed: { ...panelClosed, transition: { duration: 0 } },
};
export const contentStill: Variants = {
	open: { ...contentOpen, transition: { duration: 0 } },
	closed: { ...contentClosed, transition: { duration: 0 } },
};

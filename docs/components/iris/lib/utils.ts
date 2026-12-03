import { clsx } from "clsx";
import type { ClassValue } from "clsx";
import type { PointerEvent } from "react";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * Tailwind-merge taught Iris UI's theme names (src/styles/theme.css), so `cn("rounded-control",
 * "rounded-full")` keeps the last radius and `cn("text-sm", "text-ink")` keeps both.
 */
const twMerge = extendTailwindMerge<"font-size-only">({
	extend: {
		theme: {
			radius: [
				"mark",
				"chip",
				"control",
				"button",
				"card",
				"panel",
				"window",
				"surface",
			],
			shadow: [
				"hairline",
				"btn",
				"inset-field",
				"card",
				"raised",
				"overlay",
				"resting",
				"floating",
				"thumb",
			],
			leading: ["body", "display"],
			tracking: ["body", "display"],
			ease: [
				"enter",
				"standard",
				"exit",
				"spring",
				"out-strong",
				"in-out-strong",
				"link",
			],
			spacing: ["control-sm", "control-md", "control-lg"],
		},
		classGroups: {
			duration: [
				{ duration: ["instant", "fast", "standard", "considered", "spring"] },
			],
			// The interface sizes set font-size only, so unlike text-sm they leave an earlier leading-* in place.
			"font-size-only": [
				{ text: ["micro", "caption", "label-sm", "label", "heading", "title"] },
			],
		},
		conflictingClassGroups: {
			"font-size-only": ["font-size"],
			"font-size": ["font-size-only"],
		},
	},
});

/** Merge class names, letting later Tailwind classes win over conflicting earlier ones. */
export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

/**
 * A pointerdown handler that takes focus without a focus ring. Primitives that call focus() from
 * their mousedown handler (tabs, select) would otherwise draw one on a page's first click: Chromium
 * treats script focus with nothing focused before as keyboard focus. Keyboard focus still draws the
 * ring.
 */
export function focusFromPointer(event: PointerEvent<HTMLElement>) {
	if (event.button === 0 && !event.defaultPrevented)
		event.currentTarget.focus({ focusVisible: false });
}

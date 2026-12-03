"use client";

import { createContext, useContext } from "react";
import type { KeyboardEvent } from "react";

/*
 * What a tab list needs so that groups (TabGroups) can sit inside it: a label each grouped tab is
 * described by, and arrow-key travel that takes in the group chips.
 */

const TabGroupLabelContext = createContext<string | undefined>(undefined);
export const TabGroupLabelProvider = TabGroupLabelContext.Provider;
/** The id of the enclosing group or section label, joined with the tab's own `aria-describedby`. */
export function useTabGroupLabel(own: string | undefined) {
	const label = useContext(TabGroupLabelContext);
	return [own, label].filter(Boolean).join(" ") || undefined;
}

const CHIP = "[data-tab-chip]";

/**
 * Moves focus with the arrow keys across tabs and group chips alike, and from a chip with Home and
 * End. It acts only when the move starts or ends on a chip; every other move is left to the tab
 * list's own roving focus, which keeps its rules for disabled tabs and wrapping. Collapsed tabs are
 * inert and skipped. In automatic activation a tab is selected as it takes focus.
 */
export function stripKeyDown(
	event: KeyboardEvent<HTMLElement>,
	vertical: boolean,
) {
	const arrows = vertical
		? ["ArrowUp", "ArrowDown"]
		: ["ArrowLeft", "ArrowRight"];
	const step = arrows.indexOf(event.key);
	const home = event.key === "Home";
	const end = event.key === "End";
	if (step === -1 && !home && !end) return;
	const list = event.currentTarget;
	const target = event.target;
	if (!(target instanceof HTMLElement)) return;
	const items = Array.from(
		list.querySelectorAll<HTMLElement>(`[role="tab"], ${CHIP}`),
	).filter(
		(item) =>
			!item.closest("[inert]") &&
			!item.matches('[disabled], [aria-disabled="true"]'),
	);
	const from = items.indexOf(target);
	if (from === -1) return;
	let to: number;
	if (home) to = 0;
	else if (end) to = items.length - 1;
	else {
		const rtl = !vertical && getComputedStyle(list).direction === "rtl";
		const forward = (step === 1) !== rtl;
		to = (from + (forward ? 1 : -1) + items.length) % items.length;
	}
	const next = items[to];
	if (!next || (!target.matches(CHIP) && !next.matches(CHIP))) return;
	event.preventDefault();
	event.stopPropagation();
	next.focus();
}

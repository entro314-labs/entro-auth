"use client";

import { useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";

/** What an illustration needs to know to draw itself. */
export interface TimelineState {
	/** True while the timeline plays and while the pointer stays on the card afterwards. */
	active: boolean;
	/** With reduced motion the illustration starts in its end state and nothing moves. */
	reduced: boolean;
}

/**
 * Plays a card's timeline for `duration` ms when a mouse enters the card or `play()` runs (the Play
 * button, for touch and keyboard). The card stays active until the timeline has finished and the
 * pointer has left, so a quick pass over the card still plays to the end. `run` changes on every
 * play: key the illustration on it so a replay starts from the idle state.
 */
export function useHoverTimeline(duration: number) {
	const reduced = useReducedMotion() ?? false;
	const [hovered, setHovered] = useState(false);
	const [running, setRunning] = useState(false);
	const [run, setRun] = useState(0);
	const timer = useRef<number | undefined>(undefined);

	const play = useCallback(() => {
		window.clearTimeout(timer.current);
		setRunning(true);
		setRun((n) => n + 1);
		timer.current = window.setTimeout(() => setRunning(false), duration);
	}, [duration]);

	useEffect(() => () => window.clearTimeout(timer.current), []);

	return {
		state: { active: reduced || hovered || running, reduced },
		run,
		play,
		hoverProps: {
			onPointerEnter: (event: PointerEvent) => {
				if (event.pointerType !== "mouse") return;
				setHovered(true);
				if (!running) play();
			},
			onPointerLeave: () => setHovered(false),
		},
	};
}

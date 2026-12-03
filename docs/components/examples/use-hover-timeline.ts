"use client";

import { useInView, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";

/** What an illustration needs to know to draw itself. */
export interface TimelineState {
	/** True from the first play on: the illustration plays to its end state and holds it. */
	active: boolean;
	/** With reduced motion the illustration starts in its end state and nothing moves. */
	reduced: boolean;
}

/**
 * Runs a card's timeline once when the card scrolls into view, again whenever a mouse enters it, and
 * on `play()` (the Play button, for touch and keyboard). After the first play the card holds its end
 * state. `run` changes on every play: key the illustration on it so a replay starts from idle.
 * `running` stays true for `duration` ms, so a pointer passing over a playing card does not restart it.
 */
export function useHoverTimeline(duration: number) {
	const prefersReduced = useReducedMotion() ?? false;
	// The server cannot know the preference; reading it only after mount keeps the first render identical.
	const [mounted, setMounted] = useState(false);
	useEffect(() => setMounted(true), []);
	const reduced = mounted && prefersReduced;
	const ref = useRef<HTMLElement>(null);
	const inView = useInView(ref, { once: true, amount: 0.5 });
	const [played, setPlayed] = useState(false);
	const [running, setRunning] = useState(false);
	const [run, setRun] = useState(0);
	const timer = useRef<number | undefined>(undefined);

	const play = useCallback(() => {
		window.clearTimeout(timer.current);
		setPlayed(true);
		setRunning(true);
		setRun((n) => n + 1);
		timer.current = window.setTimeout(() => setRunning(false), duration);
	}, [duration]);

	useEffect(() => {
		if (inView && !reduced) play();
	}, [inView, reduced, play]);

	useEffect(() => () => window.clearTimeout(timer.current), []);

	return {
		ref,
		state: { active: reduced || played, reduced },
		run,
		play,
		hoverProps: {
			onPointerEnter: (event: PointerEvent) => {
				if (event.pointerType === "mouse" && !running && !reduced) play();
			},
		},
	};
}

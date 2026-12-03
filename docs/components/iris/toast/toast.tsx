"use client";
import { X } from "lucide-react";
import {
	AnimatePresence,
	animate,
	motion,
	useIsPresent,
	useMotionValue,
	useReducedMotion,
} from "motion/react";
import type {
	AnimationPlaybackControls,
	HTMLMotionProps,
	MotionProps,
	PanInfo,
	TargetAndTransition,
	Transition,
	Variants,
} from "motion/react";
import {
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import type { ReactNode } from "react";

import { Button } from "../button/button";
import { motionTokens } from "../lib/motion-tokens";

export interface ToastProps {
	title: string;
	description?: string;
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
	duration?: number;
	/**
	 * Draws a thin bar along the bottom edge that drains as the time runs out and holds while the
	 * timer pauses. Hidden with reduced motion.
	 */
	timerBar?: boolean;
}

const subscribeHydration = () => () => {};
const subscribeVisibility = (listener: () => void) => {
	document.addEventListener("visibilitychange", listener);
	return () => document.removeEventListener("visibilitychange", listener);
};
const exitFast: Transition = {
	duration: motionTokens.duration.fast,
	ease: [...motionTokens.ease.standard],
};
const enter: Transition = {
	duration: motionTokens.duration.standard,
	ease: [...motionTokens.ease.enter],
};
const textIn: TargetAndTransition = {
	opacity: 0,
	y: "0.3em",
	filter: `blur(${motionTokens.blur.soft}px)`,
};
const textOut: TargetAndTransition = {
	opacity: 0,
	y: "-0.3em",
	filter: `blur(${motionTokens.blur.subtle}px)`,
	transition: exitFast,
};
const textShown: TargetAndTransition = {
	opacity: 1,
	y: "0em",
	filter: "blur(0px)",
};
const fadeOut: TargetAndTransition = {
	opacity: 0,
	transition: { duration: motionTokens.duration.instant },
};
/**
 * A swipe past this distance (px) or speed (px/s) dismisses the toast in the direction it was
 * thrown.
 */
const swipe = { distance: 80, velocity: 480 };

/**
 * Outgoing copies are hidden from assistive tech while they fade, so the live region reads only the
 * current text.
 */
function Swap(props: HTMLMotionProps<"span">) {
	const present = useIsPresent();
	return (
		<motion.span
			{...props}
			aria-hidden={present ? props["aria-hidden"] : true}
		/>
	);
}

/**
 * Follows its content height. After `morphKey` changes, the height springs from the old size to the
 * new one and then returns to auto, so passive reflows (a resize, a font swap) follow instantly. It
 * clips only while moving, so focus rings stay visible at rest.
 */
function HeightFrame({
	reduce,
	morphKey,
	children,
}: {
	reduce: boolean | null;
	morphKey: string;
	children: ReactNode;
}) {
	const frame = useRef<HTMLDivElement>(null);
	const content = useRef<HTMLDivElement>(null);
	const height = useMotionValue<number | "auto">("auto");
	const changedAt = useRef(0);
	useLayoutEffect(() => {
		changedAt.current = performance.now();
	}, [morphKey]);
	useEffect(() => {
		const node = content.current;
		if (!node || typeof ResizeObserver === "undefined") return;
		let last: number | undefined;
		let controls: AnimationPlaybackControls | undefined;
		const settle = () => {
			height.jump("auto");
			if (frame.current)
				Object.assign(frame.current.style, { overflow: "", height: "auto" });
		};
		const observer = new ResizeObserver(([entry]) => {
			if (!entry) return;
			const next = entry.borderBoxSize?.[0]?.blockSize ?? node.offsetHeight;
			const current = height.get();
			const from = typeof current === "number" ? current : last;
			last = next;
			controls?.stop();
			if (
				reduce ||
				from === undefined ||
				from === next ||
				performance.now() - changedAt.current > 120
			) {
				settle();
				return;
			}
			// Pin the old height before this frame paints, then spring to the new one.
			if (frame.current)
				Object.assign(frame.current.style, {
					overflow: "hidden",
					height: `${from}px`,
				});
			controls = animate(height, [from, next], {
				...motionTokens.spring.smooth,
				onComplete: settle,
			});
		});
		observer.observe(node);
		return () => {
			observer.disconnect();
			controls?.stop();
		};
	}, [height, reduce]);
	return (
		<motion.div ref={frame} className="block min-w-0 flex-1" style={{ height }}>
			{/* The top padding centers the title's first line on the 30px status icon. */}
			<div ref={content} className="relative grid min-w-0 gap-0.5 pt-1.25">
				{children}
			</div>
		</motion.div>
	);
}

export default function Toast({
	title,
	description,
	open = true,
	onOpenChange,
	duration = 4500,
	timerBar = false,
}: ToastProps) {
	const reduce = useReducedMotion();
	// Toasts that mount after hydration rise in from their edge; server-rendered ones start settled.
	const hydrated = useSyncExternalStore(
		subscribeHydration,
		() => true,
		() => false,
	);
	const [enterOnMount] = useState(hydrated);
	const [dismissed, setDismissed] = useState(false);
	const [throwX, setThrowX] = useState(0);
	const [lastOpen, setLastOpen] = useState(open);
	const [hovered, setHovered] = useState(false);
	const [focused, setFocused] = useState(false);
	const [dragging, setDragging] = useState(false);
	if (open !== lastOpen) {
		setLastOpen(open);
		if (open) {
			setDismissed(false);
			setThrowX(0);
			// A toast closed under the pointer never saw it leave; a fresh one starts unpaused.
			setHovered(false);
			setFocused(false);
			setDragging(false);
		}
	}
	const visible = open && !dismissed;
	const pageHidden = useSyncExternalStore(
		subscribeVisibility,
		() => document.visibilityState === "hidden",
		() => false,
	);
	// Reading, focusing, or holding the toast stops its clock, and so does a hidden tab.
	const paused = hovered || focused || dragging || pageHidden;
	const remaining = useRef(duration);
	/** Share of the time still left, drawn by the timer bar. */
	const timeLeft = useMotionValue(1);
	const surface = useRef<HTMLDivElement>(null);
	// The drag offset is owned here, so a release hands its velocity straight to the spring home or to the throw.
	const x = useMotionValue(0);
	const releaseVelocity = useRef(0);

	/**
	 * Closing tells the parent at once, while the exit plays out here, so a new toast can be raised
	 * mid-exit and simply turns back.
	 */
	function dismiss(to: number) {
		setThrowX(to);
		setDismissed(true);
		onOpenChange?.(false);
	}

	// Raising the toast or changing its duration restarts the clock; pausing keeps whatever time is left.
	useEffect(() => {
		if (!visible) return;
		remaining.current = duration;
		timeLeft.jump(1);
	}, [visible, duration, timeLeft]);
	useEffect(() => {
		if (!visible || !onOpenChange || duration <= 0 || paused) return;
		const started = performance.now();
		const timer = window.setTimeout(
			() => {
				setThrowX(0);
				setDismissed(true);
				onOpenChange(false);
			},
			Math.max(remaining.current, 0),
		);
		// The bar drains over exactly the time left, so a pause freezes it where the clock stopped.
		const drain =
			timerBar && !reduce
				? animate(timeLeft, 0, {
						duration: Math.max(remaining.current, 0) / 1000,
						ease: "linear",
					})
				: null;
		return () => {
			window.clearTimeout(timer);
			drain?.stop();
			remaining.current -= performance.now() - started;
		};
	}, [visible, onOpenChange, duration, paused, timerBar, reduce, timeLeft]);

	function handleDragEnd(
		_: PointerEvent | MouseEvent | TouchEvent,
		info: PanInfo,
	) {
		setDragging(false);
		const direction = Math.sign(info.offset.x || info.velocity.x);
		// A short swipe springs back with its release velocity and a slight settle instead of drifting home.
		if (
			Math.abs(info.offset.x) < swipe.distance &&
			Math.abs(info.velocity.x) < swipe.velocity
		) {
			animate(x, 0, {
				...motionTokens.spring.snappy,
				velocity: info.velocity.x,
			});
			return;
		}
		releaseVelocity.current = info.velocity.x;
		dismiss(direction * ((surface.current?.offsetWidth ?? 320) + 48));
	}

	const variants: Variants = reduce
		? {
				hidden: { opacity: 0 },
				shown: {
					opacity: 1,
					transition: { duration: motionTokens.duration.instant },
				},
				exit: fadeOut,
			}
		: {
				// x resets here because the drag value outlives a thrown toast; the next one must rise from the center.
				hidden: { opacity: 0, x: 0, y: 16, scale: 0.96 },
				// x returns to center too, in case the toast is raised again while a throw is still leaving.
				shown: {
					opacity: 1,
					x: 0,
					y: 0,
					scale: 1,
					transition: { ...motionTokens.spring.morph, opacity: enter },
				},
				// A thrown toast keeps its release velocity; a closed one sinks back toward the edge it came from.
				// The throw settles loosely: it is invisible once the fade ends, so no long unseen tail keeps it mounted.
				exit: (to: number) =>
					to
						? {
								x: to,
								opacity: 0,
								transition: {
									x: {
										type: "spring",
										visualDuration: 0.3,
										bounce: 0,
										velocity: releaseVelocity.current,
										restDelta: 2,
										restSpeed: 40,
									},
									opacity: { duration: motionTokens.duration.exit },
								},
							}
						: {
								opacity: 0,
								y: 8,
								scale: 0.97,
								transition: {
									duration: motionTokens.duration.exit,
									ease: [...motionTokens.ease.standard],
								},
							},
			};
	const swap: MotionProps = {
		initial: reduce ? { opacity: 0 } : textIn,
		animate: textShown,
		exit: reduce ? fadeOut : textOut,
		transition: reduce ? { duration: motionTokens.duration.instant } : enter,
	};

	return (
		<AnimatePresence initial={enterOnMount} custom={throwX}>
			{visible && (
				<motion.div
					key="toast"
					ref={surface}
					className="relative flex w-[min(100%,26rem)] min-w-0 items-start gap-3 rounded-panel border border-line bg-[color-mix(in_oklab,var(--surface)_94%,var(--page))] py-3.5 pr-3.5 pl-4 tracking-body text-ink shadow-floating"
					role="status"
					aria-live="polite"
					aria-atomic="true"
					custom={throwX}
					variants={variants}
					initial="hidden"
					animate="shown"
					exit="exit"
					style={{ x }}
					// Drag writes touch-action into the markup, so the reduced motion switch waits for hydration to keep server and client in step.
					drag={reduce && hydrated ? false : "x"}
					dragMomentum={false}
					onDragStart={() => setDragging(true)}
					onDragEnd={handleDragEnd}
					onPointerEnter={(event) => {
						if (event.pointerType === "mouse") setHovered(true);
					}}
					onPointerLeave={(event) => {
						if (event.pointerType === "mouse") setHovered(false);
					}}
					onFocus={() => setFocused(true)}
					onBlur={(event) => {
						if (
							!(event.relatedTarget instanceof Node) ||
							!event.currentTarget.contains(event.relatedTarget)
						)
							setFocused(false);
					}}
					onKeyDown={(event) => {
						if (event.key !== "Escape") return;
						event.stopPropagation();
						dismiss(0);
					}}
				>
					<span
						className="grid size-7.5 flex-[0_0_auto] place-items-center rounded-full border border-[color-mix(in_oklab,var(--green)_24%,var(--line))] bg-[color-mix(in_oklab,var(--green)_10%,var(--surface))] text-green"
						aria-hidden="true"
					>
						<svg
							width={16}
							height={16}
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth={2.25}
							strokeLinecap="round"
							strokeLinejoin="round"
						>
							<motion.path
								d="M4 12.5l5 5L20 6.5"
								initial={reduce ? false : { pathLength: 0 }}
								animate={{ pathLength: 1 }}
								transition={{
									duration: motionTokens.duration.standard,
									ease: [...motionTokens.ease.enter],
									delay: 0.12,
								}}
							/>
						</svg>
					</span>
					{/* The copy column follows its content height, so a longer message grows the toast instead of snapping it. */}
					<HeightFrame
						reduce={reduce}
						morphKey={`${title}\n${description ?? ""}`}
					>
						<strong className="relative block min-w-0 text-(length:--text-sm) leading-body font-medium">
							<AnimatePresence mode="popLayout" initial={false}>
								<Swap
									key={title}
									className="block overflow-hidden text-ellipsis whitespace-nowrap"
									{...swap}
								>
									{title}
								</Swap>
							</AnimatePresence>
						</strong>
						<AnimatePresence mode="popLayout" initial={false}>
							{description ? (
								<Swap
									key={description}
									className="block text-(length:--text-sm) leading-body text-ink-2"
									{...swap}
								>
									{description}
								</Swap>
							) : null}
						</AnimatePresence>
					</HeightFrame>
					<Button
						type="button"
						variant="ghost"
						size="sm"
						className="-mt-px -mr-0.5 flex-[0_0_auto] text-ink-3"
						aria-label="Dismiss notification"
						onClick={() => dismiss(0)}
					>
						<X width={16} height={16} strokeWidth={2} aria-hidden="true" />
					</Button>
					{timerBar && !reduce && onOpenChange && duration > 0 ? (
						// Clipped to the card's corners, sitting just inside the hairline.
						<span
							aria-hidden="true"
							className="pointer-events-none absolute inset-0 overflow-hidden rounded-panel"
						>
							<motion.span
								className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-green"
								style={{ scaleX: timeLeft }}
							/>
						</span>
					) : null}
				</motion.div>
			)}
		</AnimatePresence>
	);
}

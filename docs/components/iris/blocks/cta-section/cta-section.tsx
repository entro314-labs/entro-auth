"use client";

import { ArrowRight, Check, X } from "lucide-react";
import {
	AnimatePresence,
	animate,
	motion,
	useInView,
	useMotionValue,
	useReducedMotion,
} from "motion/react";
import {
	forwardRef,
	useEffect,
	useId,
	useLayoutEffect,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import type { ReactNode } from "react";

import { Button } from "../../button/button";
import { motionTokens } from "../../lib/motion-tokens";
import { ProvidedLink } from "../../lib/provider";
import { cn } from "../../lib/utils";
import SegmentedControl from "../../segmented-control/segmented-control";

import { ctaCopy, ctaFaces, ctaSetup } from "./cta-section-data";
import type { CtaAction } from "./cta-section-data";

export type { CtaAction } from "./cta-section-data";
export type CtaVariant = "centered" | "split" | "banner" | "horizon";

export interface CtaSectionProps {
	/**
	 * `centered` is a closing section, `split` sits beside a product visual, `banner` is one
	 * dismissible line, and `horizon` is a closing band that stays dark in both themes, over an arc
	 * drawn across its foot.
	 */
	variant?: CtaVariant;
	/** Horizon only: a short sentence-case label above the title. */
	eyebrow?: string;
	title?: string;
	description?: string;
	primaryAction?: CtaAction;
	/** Not shown in the banner variant. Pass null to hide it. */
	secondaryAction?: CtaAction | null;
	/** Small print under the actions in the centered variant, such as "No credit card required". */
	note?: string;
	/** Faces beside the note in the centered variant. Pass an empty array to hide them. */
	faces?: string[];
	/** Short benefit lines in the split variant. */
	points?: string[];
	/** Replaces the split variant's setup card. */
	visual?: ReactNode;
	/** Banner only: shows a dismiss button and calls this after it closes. */
	onDismiss?: () => void;
	className?: string;
}

type Bezier = [number, number, number, number];
const enter = [...motionTokens.ease.enter] as Bezier;
const standard = [...motionTokens.ease.standard] as Bezier;

/* Container breakpoints of the `cta` container, matching the old 860 px and 560 px steps. */
const title =
	"m-0 font-display text-[clamp(1.875rem,1rem+3.4cqi,var(--text-4xl))] font-medium leading-display tracking-display text-balance";
const description =
	"m-0 text-lg leading-body text-ink-2 text-pretty @max-[560px]/cta:text-base";
const actions =
	"flex flex-wrap gap-3 @max-[560px]/cta:w-full @max-[560px]/cta:flex-col @max-[560px]/cta:*:w-full";
/** The arrow leans forward while its action is hovered. */
const arrowClass =
	"transition-transform duration-fast ease-standard group-hover/action:translate-x-[3px] motion-reduce:transition-none";
/** Faces overlap a little and sit on a ring of the surface they rest on. */
const faceImage =
	"-ml-1.5 block rounded-full border-2 border-surface object-cover";

/**
 * A link, a callback, or (with neither) a button that confirms in place, so previews always answer
 * a click.
 */
function Action({
	action,
	variant,
	size = "lg",
	arrow,
}: {
	action: CtaAction;
	variant: "primary" | "secondary";
	size?: "sm" | "md" | "lg";
	arrow?: boolean;
}) {
	const [confirmed, setConfirmed] = useState(false);
	if (action.href) {
		return (
			<ProvidedLink
				className={cn(
					"group/action inline-flex h-control-lg items-center justify-center gap-2 rounded-button border border-transparent px-5 text-sm/[inherit] font-medium no-underline",
					"[transition:background-color_var(--duration-fast)_var(--ease-standard),border-color_var(--duration-fast)_var(--ease-standard),transform_var(--duration-instant)_var(--ease-standard)] active:transform-[scale(.97)]",
					size === "sm" && "h-control-sm px-3.5",
					variant === "primary"
						? "bg-accent text-on-accent"
						: "border-line bg-surface text-ink",
				)}
				data-variant={variant}
				data-size={size}
				href={action.href}
			>
				{action.label}
				{arrow && (
					<ArrowRight
						className={arrowClass}
						size={16}
						strokeWidth={2}
						aria-hidden="true"
					/>
				)}
			</ProvidedLink>
		);
	}
	const simulated = !action.onClick;
	return (
		<Button
			className="group/action"
			variant={variant}
			size={size}
			aria-live={simulated ? "polite" : undefined}
			onClick={() => {
				if (action.onClick) action.onClick();
				else setConfirmed((value) => !value);
			}}
		>
			{confirmed ? (
				<>
					<Check size={16} strokeWidth={2.25} aria-hidden="true" />
					{action.confirmedLabel ?? action.label}
				</>
			) : (
				<>
					{action.label}
					{arrow && (
						<ArrowRight
							className={arrowClass}
							size={16}
							strokeWidth={2}
							aria-hidden="true"
						/>
					)}
				</>
			)}
		</Button>
	);
}

/** The setup card's two status words share one grid cell and cross-fade with a small rise. */
const status = (on: boolean) =>
	cn(
		"[grid-area:1/1] [transition:opacity_var(--duration-fast)_var(--ease-standard),transform_var(--duration-standard)_var(--ease-enter),filter_var(--duration-fast)_var(--ease-standard)] motion-reduce:transition-none",
		on
			? "transform-none opacity-100 filter-[blur(0)]"
			: "transform-[translateY(4px)] opacity-0 filter-[blur(2px)]",
	);

/** A setup card that ticks through its steps once it scrolls into view. */
function SetupVisual({ reduced }: { reduced: boolean }) {
	const ref = useRef<HTMLDivElement>(null);
	const inView = useInView(ref, { once: true, amount: 0.5 });
	const total = ctaSetup.steps.length;
	const [step, setStep] = useState(0);
	const shown = reduced ? total : step;
	const ready = shown === total;

	useEffect(() => {
		if (!inView || reduced) return;
		const timers = ctaSetup.steps.map((_, index) =>
			window.setTimeout(() => setStep(index + 1), 520 + index * 620),
		);
		return () => timers.forEach(window.clearTimeout);
	}, [inView, reduced]);

	return (
		<div
			ref={ref}
			className="w-[min(100%,360px)] overflow-hidden rounded-panel border border-line bg-surface shadow-raised"
			aria-hidden="true"
			data-done={ready ? "" : undefined}
		>
			<div className="flex items-center gap-2.5 px-[18px] pt-4 pb-3.5">
				<span className="grid size-7 flex-none place-items-center rounded-control bg-ink text-sm/[inherit] font-medium text-page">
					{ctaSetup.workspace.charAt(0)}
				</span>
				<span className="text-sm/[inherit] font-medium">
					{ctaSetup.workspace}
				</span>
				<span className="ml-auto inline-grid justify-items-end text-xs/[inherit] text-ink-3">
					<span className={status(!ready)} data-shown={!ready ? "" : undefined}>
						Setting up
					</span>
					<span
						className={cn(status(ready), ready && "font-medium text-green")}
						data-shown={ready ? "" : undefined}
					>
						Ready
					</span>
				</span>
			</div>
			<div className="mx-[18px] h-0.5 overflow-hidden rounded-mark bg-line">
				<span
					className="block h-full origin-left bg-green transition-transform duration-considered ease-in-out-strong motion-reduce:transition-none"
					style={{ transform: `scaleX(${shown / total})` }}
				/>
			</div>
			<ol className="m-0 grid list-none gap-0.5 px-2 pt-2.5 pb-3">
				{ctaSetup.steps.map((label, index) => {
					const done = index < shown;
					const active = index === shown;
					return (
						<li
							key={label}
							className={cn(
								"flex min-h-11 items-center gap-3 rounded-card px-2.5 text-sm/[inherit] transition-[color,background-color] duration-standard ease-standard motion-reduce:transition-none",
								active ? "bg-hover text-ink" : done ? "text-ink" : "text-ink-3",
							)}
							data-done={done ? "" : undefined}
							data-active={active ? "" : undefined}
						>
							<span
								className={cn(
									"relative grid size-5 flex-none place-items-center rounded-full border-[1.5px] transition-[border-color,background-color,color] duration-standard ease-standard motion-reduce:transition-none",
									done
										? "border-solid border-green bg-green text-on-status"
										: active
											? "border-solid border-ink-3 text-transparent"
											: "border-dashed border-line-strong text-transparent",
								)}
							>
								<Check
									className={cn(
										"[transition:transform_var(--duration-spring)_var(--ease-spring),opacity_var(--duration-fast)_var(--ease-standard)] motion-reduce:transition-none",
										done
											? "transform-[scale(1)] opacity-100"
											: "transform-[scale(.5)] opacity-0",
									)}
									size={12}
									strokeWidth={2.75}
								/>
							</span>
							<span className="min-w-0 truncate">{label}</span>
							{index === total - 1 && (
								<span className="ml-auto flex pl-1.5">
									{ctaSetup.faces.map((src, face) => (
										// oxlint-disable-next-line nextjs/no-img-element -- tiny inline SVG avatars; next/image adds nothing for data URIs
										<img
											key={src}
											className={cn(
												faceImage,
												"size-[22px] [transition:opacity_var(--duration-standard)_var(--ease-standard),transform_var(--duration-spring)_var(--ease-spring)] motion-reduce:transition-none",
												done || active
													? "transform-none opacity-100"
													: "transform-[translateX(-6px)_scale(.9)] opacity-0",
											)}
											src={src}
											alt=""
											width={22}
											height={22}
											style={{ transitionDelay: `${face * 60}ms` }}
										/>
									))}
								</span>
							)}
						</li>
					);
				})}
			</ol>
		</div>
	);
}

const subscribeHydration = () => () => {};
/**
 * Matches the delay of the stylesheet fallback: scripts that arrive later find the horizon drawn
 * and leave it.
 */
const FALLBACK_MS = 2400;
const lateBoot =
	typeof window !== "undefined" && performance.now() > FALLBACK_MS;
/**
 * Server rendered horizons start undrawn; if scripts are late, the stylesheet draws them after
 * 2.4s. Dropped on hydration.
 */
const PENDING = "animate-cta-section-settle motion-reduce:animate-none";

/**
 * The horizon variant's backdrop: a soft accent glow rising from the foot of the band, an arc
 * across it that draws itself the first time it scrolls into view, and a small dot that rises above
 * the arc once it is drawn. Decorative only.
 */
function HorizonArt({ reduced }: { reduced: boolean }) {
	const ref = useRef<SVGSVGElement>(null);
	const inView = useInView(ref, { once: true, amount: 0.4 });
	const hydrated = useSyncExternalStore(
		subscribeHydration,
		() => true,
		() => false,
	);
	const [serverRendered] = useState(!hydrated);
	const instant = hydrated && (reduced || (serverRendered && lateBoot));
	const shown = instant || inView;
	return (
		<div
			aria-hidden="true"
			className="pointer-events-none absolute inset-x-0 bottom-0 h-72 @max-[560px]/cta:h-48"
		>
			<div className="absolute inset-0 bg-[radial-gradient(60%_100%_at_50%_100%,color-mix(in_oklab,var(--accent)_22%,transparent),transparent)]" />
			<svg
				ref={ref}
				viewBox="0 0 1200 320"
				preserveAspectRatio="xMidYMax slice"
				className="absolute inset-0 size-full"
				fill="none"
			>
				<motion.path
					d="M 240 320 A 560 560 0 0 1 960 320"
					pathLength={1}
					strokeDasharray="1 2"
					vectorEffect="non-scaling-stroke"
					className={cn(
						"stroke-accent stroke-2 motion-reduce:[stroke-dashoffset:0]!",
						!hydrated && PENDING,
					)}
					initial={false}
					animate={{ strokeDashoffset: shown ? 0 : 1 }}
					transition={
						instant
							? { duration: 0 }
							: { duration: 1.4, delay: 0.1, ease: enter }
					}
				/>
				<motion.circle
					cx={600}
					cy={172}
					r={5}
					className={cn(
						"fill-ink motion-reduce:transform-none! motion-reduce:opacity-100!",
						!hydrated && PENDING,
					)}
					initial={false}
					animate={shown ? { opacity: 1, y: 0 } : { opacity: 0, y: 28 }}
					transition={
						instant ? { duration: 0 } : { duration: 0.9, delay: 1, ease: enter }
					}
				/>
			</svg>
		</div>
	);
}

function Faces({ faces }: { faces: string[] }) {
	if (!faces.length) return null;
	return (
		<span className="flex pl-1.5" aria-hidden="true">
			{faces.slice(0, 4).map((src) => (
				// oxlint-disable-next-line nextjs/no-img-element -- avatar URLs come from the consumer and may be on any origin, which next/image would reject
				<img
					key={src}
					className={cn(faceImage, "size-[26px]")}
					src={src}
					alt=""
					width={26}
					height={26}
				/>
			))}
		</span>
	);
}

/**
 * A call to action in four shapes: a centered closing section, a split layout beside a setup card
 * that completes itself in view, a compact banner that closes its gap when dismissed, and a closing
 * band that stays dark in both themes over a horizon arc that draws itself in view.
 */
export const CtaSection = forwardRef<HTMLElement, CtaSectionProps>(
	function CtaSection(
		{
			variant = "centered",
			eyebrow,
			title: titleProp,
			description: descriptionProp,
			primaryAction,
			secondaryAction,
			note,
			faces = ctaFaces,
			points,
			visual,
			onDismiss,
			className,
		},
		ref,
	) {
		const id = useId();
		const reduced = !!useReducedMotion();
		const [open, setOpen] = useState(true);
		const copy = ctaCopy[variant];
		const heading = titleProp ?? copy.title;
		const text = descriptionProp ?? copy.description;
		const primary = primaryAction ?? copy.primary;
		const secondary =
			secondaryAction === null
				? null
				: (secondaryAction ??
					("secondary" in copy ? copy.secondary : undefined));
		const classes = cn(
			"@container/cta bg-page font-body tracking-body text-ink",
			className,
		);

		if (variant === "banner") {
			return (
				<section
					ref={ref}
					className={classes}
					data-variant="banner"
					aria-labelledby={`${id}-title`}
				>
					<AnimatePresence initial={false} onExitComplete={onDismiss}>
						{open && (
							<motion.div
								key="banner"
								className="overflow-hidden"
								exit={
									reduced
										? {
												opacity: 0,
												transition: { duration: motionTokens.duration.instant },
											}
										: {
												opacity: 0,
												height: 0,
												transition: {
													height: motionTokens.spring.smooth,
													opacity: {
														duration: motionTokens.duration.fast,
														ease: standard,
													},
												},
											}
								}
							>
								<div className="mx-auto max-w-[calc(1120px+2*var(--space-8))] px-8 py-6 @max-[560px]/cta:p-4">
									<div className="flex items-center justify-between gap-4 rounded-window border border-line bg-surface py-2.5 pr-2.5 pl-5 @max-[560px]/cta:flex-col @max-[560px]/cta:items-start @max-[560px]/cta:p-4">
										<p className="m-0 flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm leading-body">
											<strong id={`${id}-title`} className="font-medium">
												{heading}
											</strong>
											<span className="text-ink-2">{text}</span>
										</p>
										<div className="flex flex-none items-center gap-1 @max-[560px]/cta:w-full @max-[560px]/cta:justify-between">
											<Action
												action={primary}
												variant="primary"
												size="sm"
												arrow
											/>
											{onDismiss !== undefined && (
												<Button
													variant="ghost"
													size="sm"
													className="text-ink-3"
													aria-label="Dismiss"
													onClick={() => setOpen(false)}
												>
													<X size={16} strokeWidth={1.75} aria-hidden="true" />
												</Button>
											)}
										</div>
									</div>
								</div>
							</motion.div>
						)}
					</AnimatePresence>
				</section>
			);
		}

		if (variant === "horizon") {
			const label = eyebrow ?? ctaCopy.horizon.eyebrow;
			return (
				<section
					ref={ref}
					data-theme="dark"
					className={cn(classes, "relative overflow-hidden")}
					data-variant="horizon"
					aria-labelledby={`${id}-title`}
				>
					<HorizonArt reduced={reduced} />
					<div className="relative mx-auto max-w-[1120px] px-8 pt-28 pb-44 @max-[560px]/cta:px-4 @max-[560px]/cta:pt-16 @max-[560px]/cta:pb-32">
						<div className="grid max-w-160 justify-items-start gap-4">
							{label && (
								<p className="m-0 text-sm leading-body text-ink-2">{label}</p>
							)}
							<h2 id={`${id}-title`} className={cn(title, "max-w-[18ch]")}>
								{heading}
							</h2>
							<p className={cn(description, "max-w-136")}>{text}</p>
							<div className={cn(actions, "mt-4")}>
								<Action action={primary} variant="primary" arrow />
								{secondary && <Action action={secondary} variant="secondary" />}
							</div>
						</div>
					</div>
				</section>
			);
		}

		if (variant === "split") {
			const list = points ?? ctaCopy.split.points;
			return (
				<section
					ref={ref}
					className={classes}
					data-variant="split"
					aria-labelledby={`${id}-title`}
				>
					<div className="mx-auto grid max-w-[1120px] grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-center gap-16 px-8 py-24 @max-[860px]/cta:grid-cols-[minmax(0,1fr)] @max-[860px]/cta:gap-10 @max-[860px]/cta:py-16 @max-[560px]/cta:px-4 @max-[560px]/cta:py-12">
						<div className="grid justify-items-start gap-4">
							<h2 id={`${id}-title`} className={title}>
								{heading}
							</h2>
							<p className={description}>{text}</p>
							{list.length > 0 && (
								<ul className="mt-2 mb-0 grid list-none gap-2 p-0">
									{list.map((point) => (
										<li
											key={point}
											className="flex items-center gap-3 text-sm/[inherit] text-ink-2"
										>
											<Check
												className="flex-none text-green"
												size={16}
												strokeWidth={2}
												aria-hidden="true"
											/>
											{point}
										</li>
									))}
								</ul>
							)}
							<div className={cn(actions, "mt-4")}>
								<Action action={primary} variant="primary" arrow />
								{secondary && <Action action={secondary} variant="secondary" />}
							</div>
						</div>
						<motion.div
							className="grid min-h-[380px] place-items-center rounded-surface border border-line bg-[color-mix(in_oklab,var(--hover)_55%,var(--surface))] p-8 @max-[860px]/cta:min-h-[320px] @max-[560px]/cta:rounded-surface @max-[560px]/cta:p-5"
							initial={reduced ? false : { opacity: 0, y: 24 }}
							whileInView={{ opacity: 1, y: 0 }}
							viewport={{ once: true, amount: 0.35 }}
							transition={{
								duration: motionTokens.duration.considered,
								ease: enter,
							}}
						>
							{visual ?? <SetupVisual reduced={reduced} />}
						</motion.div>
					</div>
				</section>
			);
		}

		const small = note ?? ctaCopy.centered.note;
		return (
			<section
				ref={ref}
				className={classes}
				data-variant="centered"
				aria-labelledby={`${id}-title`}
			>
				<div className="mx-auto max-w-[1120px] px-8 py-16 @max-[560px]/cta:px-4 @max-[560px]/cta:py-10">
					<div className="grid justify-items-center gap-4 rounded-surface border border-line bg-[color-mix(in_oklab,var(--hover)_45%,var(--surface))] px-8 py-24 text-center @max-[560px]/cta:rounded-surface @max-[560px]/cta:px-5 @max-[560px]/cta:py-16">
						<h2 id={`${id}-title`} className={cn(title, "max-w-[18ch]")}>
							{heading}
						</h2>
						<p className={cn(description, "max-w-136")}>{text}</p>
						<div className={cn(actions, "mt-4 justify-center")}>
							<Action action={primary} variant="primary" arrow />
							{secondary && <Action action={secondary} variant="secondary" />}
						</div>
						{(small || faces.length > 0) && (
							<p className="mt-3 mb-0 inline-flex flex-wrap items-center justify-center gap-3 text-sm/[inherit] text-ink-3">
								<Faces faces={faces} />
								{small}
							</p>
						)}
					</div>
				</div>
			</section>
		);
	},
);

CtaSection.displayName = "CtaSection";

const variantOptions = [
	{ value: "centered", label: "Centered" },
	{ value: "split", label: "Split" },
	{ value: "banner", label: "Banner" },
	{ value: "horizon", label: "Horizon" },
];

/**
 * Springs the frame to its content's height after a discrete change (a new layout, a dismissed
 * banner), so the preview never snaps. Other resizes, such as the banner's own collapse or a parent
 * reflow, follow at once so nothing lags.
 */
function useFrameHeight(key: string, reduced: boolean) {
	const content = useRef<HTMLDivElement>(null);
	const height = useMotionValue<number | "auto">("auto");
	const lastKey = useRef(key),
		armedUntil = useRef(0);
	useLayoutEffect(() => {
		if (lastKey.current === key) return;
		lastKey.current = key;
		armedUntil.current = performance.now() + 700;
	}, [key]);
	useEffect(() => {
		const node = content.current;
		if (!node || typeof ResizeObserver === "undefined") return;
		let measured = false;
		const observer = new ResizeObserver(() => {
			const next = node.offsetHeight;
			if (!measured || reduced || performance.now() > armedUntil.current) {
				measured = next > 0;
				height.jump(next || "auto");
				return;
			}
			animate(height, next, motionTokens.spring.smooth);
		});
		observer.observe(node);
		return () => observer.disconnect();
	}, [height, reduced]);
	return { content, height };
}

/** Preview: all four shapes. Buttons confirm in place; nothing is sent. */
export function CtaSectionBlock() {
	const reduced = !!useReducedMotion();
	const [variant, setVariant] = useState<CtaVariant>("centered");
	const [dismissed, setDismissed] = useState(false);
	const showRestore = variant === "banner" && dismissed;
	const view = showRestore ? "restore" : variant;
	const { content, height } = useFrameHeight(view, reduced);
	// The first layout appears as is; later layouts fade in while the frame springs to their height.
	const [changed, setChanged] = useState(false);
	return (
		<div className="grid w-full justify-items-center gap-4">
			<SegmentedControl
				label="Call to action layout"
				options={variantOptions}
				value={variant}
				onValueChange={(next) => {
					setChanged(true);
					setVariant(next as CtaVariant);
					setDismissed(false);
				}}
			/>
			<motion.div
				className="w-full overflow-hidden rounded-window border border-line bg-page"
				style={{ height }}
			>
				<div ref={content}>
					<motion.div
						key={view}
						initial={reduced || !changed ? false : { opacity: 0 }}
						animate={{ opacity: 1 }}
						transition={{
							duration: motionTokens.duration.standard,
							ease: standard,
						}}
					>
						{showRestore ? (
							<div className="grid min-h-[104px] place-items-center p-6">
								<Button
									variant="secondary"
									size="sm"
									onClick={() => setDismissed(false)}
								>
									Show the banner again
								</Button>
							</div>
						) : (
							<CtaSection
								variant={variant}
								onDismiss={
									variant === "banner"
										? () => {
												setChanged(true);
												setDismissed(true);
											}
										: undefined
								}
							/>
						)}
					</motion.div>
				</div>
			</motion.div>
		</div>
	);
}

export default CtaSectionBlock;

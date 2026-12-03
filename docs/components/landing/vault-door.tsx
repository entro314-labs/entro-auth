"use client";

import { motion, useInView, useReducedMotion } from "motion/react";
import type { Transition, Variants } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";

import { motionTokens } from "@/components/iris/lib/motion-tokens";

type Phase =
	| "locked"
	| "verifying"
	| "verified"
	| "unbolting"
	| "opening"
	| "open";

const ORDER: Phase[] = [
	"locked",
	"verifying",
	"verified",
	"unbolting",
	"opening",
	"open",
];

/**
 * The unlock sequence, in ms after the door scrolls into view. Heaviness comes from the timing: the
 * ring checks in, the shackle lifts, the bolts pull back one after another, the door shudders, then
 * the leaves crack a few pixels, hold, and slide away slowly with no bounce.
 */
const START_DELAY = 700;
const SCHEDULE: [Phase, number][] = [
	["verifying", 0],
	["verified", 950],
	["unbolting", 1300],
	["opening", 2200],
	["open", 4100],
];

/** Gap between the leaves, in px. */
const SEAM = 4;
/** Diameter of the locking ring, in px. */
const HUB = 172;

const STATUS: Record<Phase, string> = {
	locked: "Locked",
	verifying: "Verifying",
	verified: "Session ok",
	unbolting: "Unbolting",
	opening: "Open",
	open: "Open",
};

/** Crack open a few pixels, hold, then a long slide that starts slow, like something that weighs a lot. */
const HEAVY: Transition = {
	duration: 1.8,
	times: [0, 0.1, 0.24, 1],
	ease: ["easeOut", "linear", [0.62, 0, 0.18, 1]],
};

type Corner = "tl" | "tr" | "bl" | "br";

/** Each leaf is one quadrant of the padlock body: a 10 px inner corner, and it leaves along its diagonal. */
const LEAVES: { corner: Corner; sx: -1 | 1; sy: -1 | 1; index: string }[] = [
	{ corner: "tl", sx: -1, sy: -1, index: "01" },
	{ corner: "tr", sx: 1, sy: -1, index: "02" },
	{ corner: "bl", sx: -1, sy: 1, index: "03" },
	{ corner: "br", sx: 1, sy: 1, index: "04" },
];

/**
 * Four bolts cross the seams in a pinwheel; each belongs to one leaf, pulls back into it, then leaves
 * with it. Positions are in % of the door, the bar centred on the seam.
 */
const BOLTS: {
	owner: Corner;
	axis: "x" | "y";
	at: number;
	pull: number;
}[] = [
	{ owner: "tl", axis: "x", at: 26, pull: -32 },
	{ owner: "tr", axis: "y", at: 74, pull: -32 },
	{ owner: "br", axis: "x", at: 74, pull: 32 },
	{ owner: "bl", axis: "y", at: 26, pull: 32 },
];

const steel =
	"repeating-linear-gradient(90deg, oklch(1 0 0 / 0.018) 0 1px, transparent 1px 3px), linear-gradient(160deg, color-mix(in oklch, var(--line-strong) 80%, var(--ink-3)), var(--surface) 45%, var(--inset))";

function arc(r: number, from: number, to: number) {
	const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
	const [x0, y0] = [r * Math.cos(rad(from)), r * Math.sin(rad(from))];
	const [x1, y1] = [r * Math.cos(rad(to)), r * Math.sin(rad(to))];
	return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

const TICKS = Array.from({ length: 72 }, (_, i) => i * 5);
const SEGMENTS = [0, 1, 2, 3].map((i) => arc(70, i * 90 + 6, i * 90 + 84));
const LUGS = Array.from({ length: 8 }, (_, i) => i * 45);

/** The locking ring. Each leaf draws a copy centred on the door's middle, clipped to its quadrant. */
function Ring({ lit }: { lit: boolean }) {
	return (
		<svg viewBox="-100 -100 200 200" width={HUB} height={HUB}>
			<circle
				r={97}
				fill="var(--inset)"
				stroke="oklch(0 0 0 / 0.55)"
				strokeWidth={2}
			/>
			<circle r={94} fill="none" stroke="oklch(1 0 0 / 0.07)" />
			{TICKS.map((deg) => (
				<line
					key={deg}
					x1={0}
					y1={deg % 30 === 0 ? -91 : -88}
					x2={0}
					y2={-81}
					stroke="var(--ink-3)"
					strokeOpacity={deg % 30 === 0 ? 0.9 : 0.4}
					strokeWidth={deg % 30 === 0 ? 1.4 : 1}
					transform={`rotate(${deg})`}
				/>
			))}
			{SEGMENTS.map((d, i) => (
				<g key={d}>
					<path
						d={d}
						fill="none"
						stroke="var(--line-strong)"
						strokeWidth={5}
						strokeLinecap="round"
					/>
					<motion.path
						d={d}
						fill="none"
						stroke="var(--accent)"
						strokeWidth={5}
						strokeLinecap="round"
						style={{ filter: "drop-shadow(0 0 4px var(--accent))" }}
						initial={false}
						animate={{ opacity: lit ? 1 : 0 }}
						transition={{ delay: lit ? i * 0.2 : 0, duration: 0.18 }}
					/>
				</g>
			))}
			<circle
				r={60}
				fill="var(--page)"
				stroke="oklch(0 0 0 / 0.6)"
				strokeWidth={2}
			/>
			<circle r={57} fill="none" stroke="oklch(1 0 0 / 0.05)" />
			{LUGS.map((deg) => (
				<rect
					key={deg}
					x={-3.5}
					y={-66}
					width={7}
					height={11}
					rx={1.5}
					fill="var(--line-strong)"
					stroke="oklch(0 0 0 / 0.5)"
					transform={`rotate(${deg})`}
				/>
			))}
		</svg>
	);
}

/** The padlock at the centre: grey while locked, the mark's colours and a lifted shackle once verified. */
function Core({ verified }: { verified: boolean }) {
	const body = [
		{
			d: "M128 272A36 36 0 0 1 164 236H250V308.83A22 22 0 0 0 234.83 324H128Z",
			fill: "var(--mark-ink)",
		},
		{
			d: "M384 272A36 36 0 0 0 348 236H262V308.83A22 22 0 0 1 277.17 324H384Z",
			fill: "var(--mark-amber)",
		},
		{
			d: "M128 388A36 36 0 0 0 164 424H250V351.17A22 22 0 0 1 234.83 336H128Z",
			fill: "var(--mark-deep)",
		},
		{
			d: "M384 388A36 36 0 0 1 348 424H262V351.17A22 22 0 0 0 277.17 336H384Z",
			fill: "var(--mark-blue)",
		},
	];
	return (
		<svg viewBox="112 60 288 376" width={34} height={44}>
			<motion.path
				d="M168 244V196a88 88 0 0 1 176 0v48h-40v-48a48 48 0 0 0-96 0v48z"
				fill={verified ? "var(--ink)" : "var(--ink-3)"}
				initial={false}
				animate={{ y: verified ? -34 : 0 }}
				transition={{ duration: 0.32, ease: motionTokens.ease.standard }}
			/>
			{body.map((q) => (
				<g key={q.d}>
					<path d={q.d} fill="var(--ink-3)" />
					<motion.path
						d={q.d}
						fill={q.fill}
						initial={false}
						animate={{ opacity: verified ? 1 : 0 }}
						transition={{ duration: 0.28 }}
					/>
				</g>
			))}
		</svg>
	);
}

function Leaf({
	corner,
	sx,
	sy,
	index,
	phase,
	reached,
}: (typeof LEAVES)[number] & { phase: Phase; reached: (p: Phase) => boolean }) {
	const half = `calc(50% - ${SEAM / 2}px)`;
	const inner = {
		tl: "borderBottomRightRadius",
		tr: "borderBottomLeftRadius",
		bl: "borderTopRightRadius",
		br: "borderTopLeftRadius",
	}[corner];
	const style: CSSProperties = {
		width: half,
		height: half,
		[sx < 0 ? "left" : "right"]: 0,
		[sy < 0 ? "top" : "bottom"]: 0,
		[inner]: 10,
		background: steel,
		boxShadow:
			"inset 0 1px 0 oklch(1 0 0 / 0.08), inset 0 0 0 1px oklch(0 0 0 / 0.4)",
	};
	// The ring copy sits with its centre on the door's middle, which is past this leaf's inner corner by half a seam.
	const centre = (s: -1 | 1) =>
		s < 0
			? `calc(100% + ${SEAM / 2}px - ${HUB / 2}px)`
			: `calc(${-SEAM / 2}px - ${HUB / 2}px)`;
	const variants: Variants = {
		closed: { x: "0%", y: "0%" },
		open: {
			x: ["0%", `${sx * 1.5}%`, `${sx * 1.5}%`, `${sx * 104}%`],
			y: ["0%", `${sy * 1.5}%`, `${sy * 1.5}%`, `${sy * 104}%`],
			transition: HEAVY,
		},
	};
	const label =
		"voice absolute text-[10px] leading-none tracking-[0.12em] uppercase";
	const edge = {
		[sx < 0 ? "left" : "right"]: 18,
		[sy < 0 ? "top" : "bottom"]: 16,
	};
	return (
		<motion.div
			className="absolute"
			style={style}
			variants={variants}
			initial={false}
			animate={reached("opening") ? "open" : "closed"}
		>
			<div className="absolute inset-0 overflow-hidden" style={{ [inner]: 10 }}>
				<div
					className="absolute inset-[14px] rounded-[6px] border border-white/[0.045]"
					style={{ [inner]: 3 }}
				/>
				<motion.div
					className="absolute"
					style={{ width: HUB, height: HUB, left: centre(sx), top: centre(sy) }}
					initial={false}
					animate={{ rotate: reached("unbolting") ? -45 : 0 }}
					transition={{ duration: 0.62, ease: motionTokens.ease.inOut }}
				>
					<Ring lit={reached("verifying")} />
				</motion.div>
			</div>
			<span className={`${label} text-record`} style={edge}>
				{index}
			</span>
			{corner === "tl" && (
				<span className={`${label} text-ink-3`} style={{ left: 18, top: 34 }}>
					/api/auth
				</span>
			)}
			{corner === "tr" && (
				<span
					className={`${label} flex items-center gap-1.5 text-ink-2`}
					style={{ right: 18, top: 34 }}
				>
					<span
						className={
							reached("verifying")
								? "size-1.5 rounded-full bg-accent shadow-[0_0_6px_var(--accent)]"
								: "size-1.5 rounded-full bg-ink-3"
						}
					/>
					{STATUS[phase]}
				</span>
			)}
			{corner === "bl" && (
				<div
					className="absolute flex gap-[5px]"
					style={{ left: 18, bottom: 36 }}
				>
					{[0, 1, 2, 3, 4, 5].map((i) => (
						<span
							key={i}
							className="h-4 w-[3px] rounded-full bg-black/45 shadow-[0_1px_0_oklch(1_0_0/0.06)]"
						/>
					))}
				</div>
			)}
		</motion.div>
	);
}

/**
 * The landing page's door: a four-leaf vault door, drawn in the dark theme whatever the page's theme,
 * that checks a credential, unbolts and slides open onto `children` once it scrolls into view. The
 * door is decorative (aria-hidden); `children` stay in the DOM the whole time. With reduced motion
 * the door starts open.
 */
export function VaultDoor({ children }: { children: ReactNode }) {
	const ref = useRef<HTMLDivElement>(null);
	const inView = useInView(ref, { once: true, amount: 0.5 });
	const reduced = useReducedMotion();
	const [phase, setPhase] = useState<Phase>("locked");

	useEffect(() => {
		if (reduced) {
			setPhase("open");
			return;
		}
		if (!inView) return;
		const timers = SCHEDULE.map(([next, ms]) =>
			window.setTimeout(() => setPhase(next), START_DELAY + ms),
		);
		return () => timers.forEach((t) => window.clearTimeout(t));
	}, [inView, reduced]);

	const reached = (p: Phase) => ORDER.indexOf(phase) >= ORDER.indexOf(p);

	const thunk: Variants = {
		still: { x: 0 },
		thunk: {
			x: [0, -2.5, 2, -1, 0],
			transition: { delay: 0.72, duration: 0.3, ease: "easeOut" },
		},
	};

	return (
		<motion.div
			ref={ref}
			className="relative rounded-[32px] p-3"
			variants={thunk}
			initial={false}
			animate={reached("unbolting") ? "thunk" : "still"}
		>
			<div
				data-theme="dark"
				aria-hidden="true"
				className="absolute inset-0 rounded-[32px]"
				style={{
					background: steel,
					boxShadow:
						"inset 0 1px 0 oklch(1 0 0 / 0.12), inset 0 -1px 0 oklch(0 0 0 / 0.45), 0 28px 56px -20px oklch(0 0 0 / 0.5), 0 2px 6px oklch(0 0 0 / 0.18)",
				}}
			>
				{[
					"left-[9px] top-[9px]",
					"right-[9px] top-[9px]",
					"bottom-[9px] left-[9px]",
					"right-[9px] bottom-[9px]",
				].map((at) => (
					<span
						key={at}
						className={`absolute size-[5px] rounded-full bg-black/50 shadow-[0_1px_0_oklch(1_0_0/0.1)] ${at}`}
					/>
				))}
			</div>
			<div className="relative overflow-hidden rounded-window">
				{children}
				{phase !== "open" && (
					<div
						data-theme="dark"
						aria-hidden="true"
						className="absolute inset-0"
					>
						<motion.div
							className="absolute inset-0 bg-[color-mix(in_oklch,var(--page)_55%,black)]"
							initial={false}
							animate={{ opacity: reached("opening") ? 0 : 1 }}
							transition={{ delay: 0.45, duration: 0.6 }}
						/>
						{LEAVES.map((leaf) => (
							<Leaf
								key={leaf.corner}
								{...leaf}
								phase={phase}
								reached={reached}
							/>
						))}
						{BOLTS.map((bolt) => {
							const owner =
								LEAVES.find((l) => l.corner === bolt.owner) ?? LEAVES[0];
							const carrier: Variants = {
								closed: { x: "0%", y: "0%" },
								open: {
									x: [
										"0%",
										`${owner.sx * 0.75}%`,
										`${owner.sx * 0.75}%`,
										`${owner.sx * 53}%`,
									],
									y: [
										"0%",
										`${owner.sy * 0.75}%`,
										`${owner.sy * 0.75}%`,
										`${owner.sy * 53}%`,
									],
									transition: HEAVY,
								},
							};
							const horizontal = bolt.axis === "x";
							const order = BOLTS.indexOf(bolt);
							return (
								<motion.div
									key={bolt.owner}
									className="pointer-events-none absolute inset-0"
									variants={carrier}
									initial={false}
									animate={reached("opening") ? "open" : "closed"}
								>
									<motion.div
										className="absolute rounded-[3px] bg-[linear-gradient(180deg,var(--ink-2),var(--line-strong))] shadow-[0_2px_3px_oklch(0_0_0/0.55),inset_0_1px_0_oklch(1_0_0/0.35)]"
										style={
											horizontal
												? {
														width: 46,
														height: 12,
														left: "calc(50% - 23px)",
														top: `calc(${bolt.at}% - 6px)`,
													}
												: {
														width: 12,
														height: 46,
														top: "calc(50% - 23px)",
														left: `calc(${bolt.at}% - 6px)`,
													}
										}
										initial={false}
										animate={{
											[bolt.axis]: reached("unbolting") ? bolt.pull : 0,
										}}
										transition={{
											delay: order * 0.09,
											duration: 0.36,
											ease: motionTokens.ease.inOut,
										}}
									/>
								</motion.div>
							);
						})}
						<motion.div
							className="absolute top-1/2 left-1/2 -mt-[42px] -ml-[42px] grid size-[84px] place-items-center rounded-full shadow-[0_6px_14px_oklch(0_0_0/0.55),inset_0_1px_0_oklch(1_0_0/0.12),inset_0_0_0_1px_oklch(0_0_0/0.5)]"
							style={{ background: steel }}
							initial={false}
							animate={
								reached("opening")
									? { scale: 0.7, opacity: 0 }
									: { scale: 1, opacity: 1 }
							}
							transition={{ duration: 0.3, ease: motionTokens.ease.exit }}
						>
							<Core verified={reached("verified")} />
						</motion.div>
					</div>
				)}
			</div>
			<div
				aria-hidden="true"
				className="pointer-events-none absolute inset-3 rounded-window shadow-[inset_0_0_0_1px_oklch(0_0_0/0.55),inset_0_3px_8px_oklch(0_0_0/0.35)]"
			/>
		</motion.div>
	);
}

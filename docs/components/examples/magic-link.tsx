"use client";

import { motion } from "motion/react";

import { motionTokens } from "@/components/iris/lib/motion-tokens";

import { ExampleCard } from "./example-card";
import type { CardCopy } from "./example-card";
import type { TimelineState } from "./use-hover-timeline";
import { fadeAt, riseAt } from "./variants";
import { Verdict } from "./verdict";

/** A fixed pseudo-random sequence, so the server and the browser draw the same wall. */
function seeded(seed: number) {
	let s = seed;
	return () => {
		s = (s * 1664525 + 1013904223) % 4294967296;
		return s / 4294967296;
	};
}
// cspell:disable-next-line -- every letter and digit except the look-alikes (I, l, O, o, 0, 1)
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
const rand = seeded(314);
const line = (n: number) =>
	Array.from(
		{ length: n },
		() => ALPHABET[Math.floor(rand() * ALPHABET.length)],
	).join("");
const ROWS = 9;
const TOKEN_ROW = 3;
const WALL = Array.from({ length: ROWS }, () => line(46));
const TOKEN = "eK7wQ2mZp9Lx4N";
/** Columns of noise either side of the token on its row. */
const SIDE = (46 - TOKEN.length) / 2;

/** Seconds: the token is read, then the person it belongs to is drawn in and confirmed. */
const AT = {
	read: 0.2,
	readFor: 1.1,
	avatar: 1.35,
	draw: 0.7,
	name: 1.9,
	badge: 2.2,
};
const DURATION_MS = 3200;

function MagicLink({ active, reduced }: TimelineState) {
	const tokenRow = WALL[TOKEN_ROW] ?? "";
	return (
		<motion.div
			className="absolute inset-0"
			initial={reduced ? false : "idle"}
			animate={active ? "active" : "idle"}
		>
			<motion.div
				className="voice absolute inset-x-0 top-5 text-center text-[10px] leading-[15px] tracking-[0.18em] whitespace-pre text-ink-3 mask-[radial-gradient(ellipse_60%_80%_at_50%_45%,#000_20%,transparent_80%)]"
				variants={{
					idle: { opacity: 0.45, transition: { duration: 0.3 } },
					active: {
						opacity: [0.45, 0.45, 0.2],
						transition: { duration: AT.avatar + 0.4, times: [0, 0.75, 1] },
					},
				}}
			>
				{WALL.map((row, i) =>
					i === TOKEN_ROW ? (
						<div key={i}>
							{tokenRow.slice(0, SIDE)}
							<span className="relative inline-block">
								{TOKEN}
								{/* The token, lit as the reader passes over it. */}
								<motion.span
									className="absolute -inset-x-1 -inset-y-px rounded-[3px] bg-accent-tint px-1 text-accent-ink shadow-[inset_0_0_0_1px_color-mix(in_oklch,var(--accent)_45%,transparent)]"
									variants={{
										idle: {
											clipPath: "inset(0 100% 0 0)",
											transition: { duration: 0 },
										},
										active: {
											clipPath: "inset(0 0% 0 0)",
											transition: {
												delay: AT.read,
												duration: AT.readFor,
												ease: "linear",
											},
										},
									}}
								>
									{TOKEN}
								</motion.span>
								<motion.span
									className="absolute -top-1 -bottom-1 w-px bg-accent shadow-[0_0_6px_var(--accent)]"
									variants={{
										idle: {
											left: "0%",
											opacity: 0,
											transition: { duration: 0 },
										},
										active: {
											left: ["0%", "100%"],
											opacity: [0, 1, 1, 0],
											transition: {
												delay: AT.read,
												duration: AT.readFor,
												ease: "linear",
												opacity: {
													delay: AT.read,
													duration: AT.readFor + 0.2,
													times: [0, 0.05, 0.9, 1],
												},
											},
										},
									}}
								/>
							</span>
							{tokenRow.slice(SIDE + TOKEN.length)}
						</div>
					) : (
						<div key={i}>{row}</div>
					),
				)}
			</motion.div>

			<div className="absolute inset-x-0 top-[88px] flex flex-col items-center">
				<motion.div
					variants={fadeAt(AT.avatar - 0.1, 0.4)}
					className="grid size-[62px] place-items-center rounded-[16px] bg-[oklch(0.22_0.004_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.06),0_0_0_1px_oklch(0_0_0/0.5),0_8px_20px_oklch(0_0_0/0.4)]"
				>
					<svg viewBox="-16 -16 32 32" className="size-9" fill="none">
						{[
							"M0 -11a6 6 0 1 1 0 12a6 6 0 1 1 0-12",
							"M-11 14c0-7 4.9-10 11-10s11 3 11 10",
						].map((d) => (
							<g key={d}>
								<path
									d={d}
									stroke="oklch(1 0 0 / 0.12)"
									strokeWidth={1.5}
									strokeLinecap="round"
								/>
								<motion.path
									d={d}
									stroke="var(--accent)"
									strokeWidth={1.5}
									strokeLinecap="round"
									style={{ filter: "drop-shadow(0 0 3px var(--accent))" }}
									variants={{
										idle: {
											pathLength: 0,
											opacity: 0,
											transition: { duration: 0.15 },
										},
										active: {
											pathLength: 1,
											opacity: 1,
											transition: {
												delay: AT.avatar,
												duration: AT.draw,
												ease: motionTokens.ease.inOut,
												opacity: { delay: AT.avatar, duration: 0.01 },
											},
										},
									}}
								/>
							</g>
						))}
					</svg>
				</motion.div>
				<motion.p
					variants={riseAt(AT.name, 4)}
					className="mt-3 flex items-center gap-1.5 text-[13px] font-medium text-ink"
				>
					Ana Ruiz
					<motion.svg
						viewBox="0 0 12 12"
						className="size-3"
						variants={{
							idle: { scale: 0.4, opacity: 0, transition: { duration: 0.1 } },
							active: {
								scale: 1,
								opacity: 1,
								transition: {
									delay: AT.badge,
									type: "spring",
									visualDuration: 0.3,
									bounce: 0.35,
								},
							},
						}}
					>
						<circle cx={6} cy={6} r={6} fill="var(--accent)" />
						<path
							d="M3.6 6.2 5.3 7.9 8.4 4.3"
							stroke="var(--page)"
							strokeWidth={1.4}
							fill="none"
							strokeLinecap="round"
							strokeLinejoin="round"
						/>
					</motion.svg>
				</motion.p>
				<motion.p
					variants={riseAt(AT.name + 0.1, 4)}
					className="voice mt-0.5 text-[11px] text-ink-3"
				>
					ana@example.com
				</motion.p>
			</div>

			<Verdict
				at={AT.badge + 0.15}
				className="absolute bottom-5 left-1/2 -translate-x-1/2"
			>
				Single use · expires in 5 min
			</Verdict>
		</motion.div>
	);
}

/** The magic-link study: a reader passes over the token, then the person it belongs to is drawn in. */
export function MagicLinkCard(copy: CardCopy) {
	return (
		<ExampleCard
			index="06"
			title="Magic link"
			description="A reader passes over a single-use token in a wall of noise, then the account it opens is drawn in line by line."
			{...copy}
			duration={DURATION_MS}
		>
			{(state) => <MagicLink {...state} />}
		</ExampleCard>
	);
}

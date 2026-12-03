"use client";

import { motion } from "motion/react";
import type { Variants } from "motion/react";

import { motionTokens } from "@/components/iris/lib/motion-tokens";

import { ExampleCard } from "./example-card";
import type { CardCopy } from "./example-card";
import type { TimelineState } from "./use-hover-timeline";
import { fadeAt } from "./variants";
import { Verdict } from "./verdict";

/** Seconds: the request leaves the client, the key is checked, the request reaches the servers. */
const AT = {
	out: 0.15,
	travel: 0.5,
	check: 0.65,
	valid: 1.45,
	on: 1.55,
	rack: 1.95,
	verdict: 2.3,
};
const DURATION_MS = 3200;
/** Horizontal layout in px from the centre of the illustration. */
const X = {
	client: -176,
	clientEdge: -146,
	chipLeft: -84,
	chipRight: 84,
	rack: 128,
};

/** A request dot travelling along a wire from `from` to `to`, starting `at` seconds in. */
function Packet({ from, to, at }: { from: number; to: number; at: number }) {
	return (
		<motion.span
			className="absolute top-0 -mt-[3px] -ml-[3px] size-1.5 rounded-full bg-accent shadow-[0_0_8px_2px_var(--accent)]"
			variants={{
				idle: { x: from, opacity: 0, transition: { duration: 0 } },
				active: {
					x: [from, to],
					opacity: [0, 1, 1, 0],
					transition: {
						delay: at,
						duration: AT.travel,
						ease: motionTokens.ease.inOut,
						opacity: {
							delay: at,
							duration: AT.travel,
							times: [0, 0.1, 0.85, 1],
						},
					},
				},
			}}
		/>
	);
}

/** The lit stretch of wire behind a packet. */
const wire = (at: number): Variants => ({
	idle: { scaleX: 0, transition: { duration: 0.2 } },
	active: {
		scaleX: 1,
		transition: {
			delay: at,
			duration: AT.travel,
			ease: motionTokens.ease.inOut,
		},
	},
});

function ApiKey({ active, reduced }: TimelineState) {
	return (
		<motion.div
			className="absolute inset-0"
			initial={reduced ? false : "idle"}
			animate={active ? "active" : "idle"}
		>
			<div className="absolute top-[44%] left-1/2">
				{/* Wires */}
				<span
					className="absolute top-0 h-px bg-line-strong"
					style={{ left: X.clientEdge, width: X.chipLeft - X.clientEdge }}
				/>
				<span
					className="absolute top-0 h-px bg-line-strong"
					style={{ left: X.chipRight, width: X.rack - X.chipRight }}
				/>
				<motion.span
					variants={wire(AT.out)}
					className="absolute top-0 h-px origin-left bg-accent"
					style={{ left: X.clientEdge, width: X.chipLeft - X.clientEdge }}
				/>
				<motion.span
					variants={wire(AT.on)}
					className="absolute top-0 h-px origin-left bg-accent"
					style={{ left: X.chipRight, width: X.rack - X.chipRight }}
				/>
				<Packet from={X.clientEdge} to={X.chipLeft} at={AT.out} />
				<Packet from={X.chipRight} to={X.rack} at={AT.on} />

				{/* The client holding the key. */}
				<div
					className="absolute -top-7 grid size-14 place-items-center rounded-[14px] bg-[oklch(0.25_0.005_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.07),0_0_0_1px_oklch(0_0_0/0.45)]"
					style={{ left: X.client - 28 }}
				>
					<svg
						viewBox="0 0 24 24"
						className="size-6"
						fill="none"
						stroke="currentColor"
						strokeWidth={1.6}
						strokeLinecap="round"
						strokeLinejoin="round"
					>
						<motion.g
							variants={{
								idle: { color: "var(--ink-3)", transition: { duration: 0.2 } },
								active: {
									color: "var(--accent)",
									transition: { delay: 0, duration: 0.2 },
								},
							}}
						>
							<circle cx={8} cy={15} r={4} />
							<path d="m10.8 12.2 8.2-8.2M16 7l2.5 2.5M13.5 9.5 15.5 11.5" />
						</motion.g>
					</svg>
					<span className="voice absolute top-full mt-2 text-[10px] whitespace-nowrap text-ink-3">
						ea_live_••••3f9a
					</span>
				</div>

				{/* The check: a spinner while the key is looked up, then the verdict on the key. */}
				<div
					className="absolute -top-4 flex h-8 items-center rounded-control bg-[oklch(0.22_0.004_265)] px-3 shadow-[inset_0_0_0_1px_var(--line-strong),0_6px_14px_oklch(0_0_0/0.35)]"
					style={{ left: X.chipLeft, width: X.chipRight - X.chipLeft }}
				>
					<motion.div
						className="voice absolute inset-0 flex items-center gap-2 px-3 text-[11px] text-ink-2"
						variants={{
							idle: { opacity: 1, transition: { duration: 0.2 } },
							active: {
								opacity: [1, 1, 0],
								transition: { duration: AT.valid, times: [0, 0.92, 1] },
							},
						}}
					>
						<motion.svg
							viewBox="0 0 16 16"
							className="size-3.5 flex-none"
							fill="none"
							variants={{
								idle: { rotate: 0, transition: { duration: 0 } },
								active: {
									rotate: 360 * 2,
									transition: {
										delay: AT.check,
										duration: AT.valid - AT.check,
										ease: "linear",
									},
								},
							}}
						>
							<circle
								cx={8}
								cy={8}
								r={6}
								stroke="var(--line-strong)"
								strokeWidth={1.6}
							/>
							<path
								d="M8 2a6 6 0 0 1 6 6"
								stroke="var(--accent)"
								strokeWidth={1.6}
								strokeLinecap="round"
							/>
						</motion.svg>
						Verifying key…
					</motion.div>
					<motion.div
						variants={fadeAt(AT.valid, 0.2)}
						className="voice absolute inset-0 flex items-center gap-2 rounded-[inherit] px-3 text-[11px] whitespace-nowrap text-ink shadow-[inset_0_0_0_1px_var(--accent)]"
					>
						<svg viewBox="0 0 12 12" className="size-3 flex-none">
							<circle cx={6} cy={6} r={6} fill="var(--accent)" />
							<path
								d="M3.6 6.2 5.3 7.9 8.4 4.3"
								stroke="var(--page)"
								strokeWidth={1.4}
								fill="none"
								strokeLinecap="round"
								strokeLinejoin="round"
							/>
						</svg>
						Key ok · 118 left
					</motion.div>
				</div>

				{/* The servers: three units whose lights come on as the request arrives. */}
				<div
					className="absolute -top-[42px] grid gap-[5px]"
					style={{ left: X.rack }}
				>
					{[0, 1, 2].map((i) => (
						<div
							key={i}
							className="relative flex h-[24px] w-[110px] items-center gap-2 rounded-[5px] bg-linear-to-b from-[oklch(0.28_0.005_265)] to-[oklch(0.24_0.005_265)] px-2 shadow-[inset_0_1px_0_oklch(1_0_0/0.06),0_0_0_1px_oklch(0_0_0/0.5)]"
						>
							<span className="relative size-1.5 rounded-full bg-[oklch(0.4_0.006_265)]">
								<motion.span
									variants={fadeAt(AT.rack + i * 0.1, 0.15)}
									className="absolute inset-0 rounded-full bg-accent shadow-[0_0_6px_var(--accent)]"
								/>
							</span>
							<span className="h-2.5 flex-1 rounded-[2px] bg-[repeating-linear-gradient(90deg,oklch(0_0_0/0.45)_0_1px,transparent_1px_3px)]" />
							<span className="size-2.5 rounded-[2px] bg-black/50" />
						</div>
					))}
				</div>
			</div>

			<Verdict
				at={AT.verdict}
				className="absolute bottom-5 left-1/2 -translate-x-1/2"
			>
				200 OK · permission users:read
			</Verdict>
		</motion.div>
	);
}

/** The API-key study: a request carries its key to a check, then on to the servers. */
export function ApiKeyCard(copy: CardCopy) {
	return (
		<ExampleCard
			index="08"
			title="API keys"
			description="A request leaves the client, waits at the key check while it spins, and lights the servers once the key is good."
			{...copy}
			duration={DURATION_MS}
		>
			{(state) => <ApiKey {...state} />}
		</ExampleCard>
	);
}

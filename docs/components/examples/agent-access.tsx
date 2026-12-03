"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

import { EntroMark } from "@/components/brand/entro-mark";
import { motionTokens } from "@/components/iris/lib/motion-tokens";

import { ExampleCard } from "./example-card";
import type { CardCopy } from "./example-card";
import type { TimelineState } from "./use-hover-timeline";
import { fadeAt, riseAt } from "./variants";

/** Horizontal positions in px from the centre: the agent, the middle of the wire, the app. */
const X = { agent: -170, mid: 0, app: 170 };
/**
 * Seconds: the agent asks for a capability, the person approves it, then the agent calls it with a
 * short-lived JWT, and a capability it was not granted is refused.
 */
const AT = {
	ask: 0.1,
	travel: 0.55,
	request: 0.45,
	prompt: 0.75,
	press: 1.45,
	call: 1.65,
	result: 2.05,
	ran: 2.3,
	refused: 2.75,
};
const DURATION_MS = 3600;

function Node({ children, lit }: { children: ReactNode; lit: number }) {
	return (
		<div className="absolute -mt-7 -ml-7 grid size-14 place-items-center rounded-full bg-black/45 p-1">
			<div className="relative grid size-full place-items-center rounded-full bg-linear-to-b from-[oklch(0.31_0.006_265)] to-[oklch(0.25_0.005_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.08)]">
				<motion.span
					variants={fadeAt(lit, 0.2)}
					className="absolute -inset-1 rounded-full shadow-[0_0_0_1.5px_var(--accent),0_0_12px_var(--accent)]"
				/>
				{children}
			</div>
		</div>
	);
}

/** A dot travelling the wire between two x positions, starting `at` seconds in. */
function Packet({ from, to, at }: { from: number; to: number; at: number }) {
	return (
		<motion.span
			className="absolute -mt-[3px] -ml-[3px] size-1.5 rounded-full bg-accent shadow-[0_0_8px_2px_var(--accent)]"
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

function Mark({ ok }: { ok: boolean }) {
	return (
		<svg viewBox="0 0 12 12" className="size-3 flex-none" fill="none">
			<circle cx={6} cy={6} r={6} fill={ok ? "var(--accent)" : "var(--red)"} />
			<path
				d={ok ? "M3.6 6.2 5.3 7.9 8.4 4.3" : "m4 4 4 4M8 4 4 8"}
				stroke="var(--page)"
				strokeWidth={1.4}
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
		</svg>
	);
}

function AgentAccess({ active, reduced }: TimelineState) {
	return (
		<motion.div
			className="absolute inset-0"
			initial={reduced ? false : "idle"}
			animate={active ? "active" : "idle"}
		>
			<div className="absolute top-[64px] left-1/2">
				<span
					className="absolute top-0 h-px bg-line-strong"
					style={{ left: X.agent, width: X.app - X.agent }}
				/>
				<Packet from={X.agent + 30} to={X.mid} at={AT.ask} />
				<Packet from={X.agent + 30} to={X.app - 30} at={AT.call} />

				<div className="absolute" style={{ left: X.agent }}>
					<Node lit={0}>
						<svg
							viewBox="0 0 24 24"
							className="size-6"
							fill="none"
							stroke="var(--ink-2)"
							strokeWidth={1.6}
							strokeLinecap="round"
							strokeLinejoin="round"
						>
							<rect x={5} y={8} width={14} height={11} rx={3} />
							<path d="M12 8V5M9.5 13h.01M14.5 13h.01M3 12.5v2M21 12.5v2" />
						</svg>
					</Node>
					<span className="voice absolute top-9 left-1/2 -translate-x-1/2 text-[10px] whitespace-nowrap text-ink-3">
						atlas-agent
					</span>
				</div>
				<div className="absolute" style={{ left: X.app }}>
					<Node lit={AT.call + AT.travel}>
						<EntroMark size={22} />
					</Node>
					<span className="voice absolute top-9 left-1/2 -translate-x-1/2 text-[10px] whitespace-nowrap text-ink-3">
						your app
					</span>
				</div>

				<motion.span
					variants={riseAt(AT.request, 4)}
					className="voice absolute -top-[30px] left-0 -translate-x-1/2 rounded-full bg-accent-tint px-2 py-0.5 text-[10.5px] whitespace-nowrap text-accent-ink shadow-[inset_0_0_0_1px_color-mix(in_oklch,var(--accent)_40%,transparent)]"
				>
					grant request · deploy_project
				</motion.span>
			</div>

			{/* The approval, which becomes the agent's calls once granted. */}
			<motion.div
				className="absolute top-[100px] left-1/2 h-[96px] w-[260px] -translate-x-1/2 overflow-hidden rounded-[14px] bg-[oklch(0.25_0.005_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.06),0_0_0_1px_oklch(0_0_0/0.5),0_12px_26px_oklch(0_0_0/0.45)]"
				variants={{
					idle: {
						opacity: 0,
						y: 10,
						scale: 0.96,
						transition: { duration: 0.2 },
					},
					active: {
						opacity: 1,
						y: 0,
						scale: 1,
						transition: {
							delay: AT.prompt,
							type: "spring",
							visualDuration: 0.4,
							bounce: 0.2,
						},
					},
				}}
			>
				<motion.div
					className="absolute inset-0 p-3.5"
					variants={{
						idle: { opacity: 1, transition: { duration: 0.2 } },
						active: {
							opacity: [1, 1, 0],
							transition: { duration: AT.result, times: [0, 0.94, 1] },
						},
					}}
				>
					<p className="text-[12px] text-ink">
						<span className="font-medium">atlas-agent</span> asks to run{" "}
						<span className="voice">deploy_project</span>
					</p>
					<p className="mt-0.5 text-[10.5px] text-ink-3">
						Approve here, or on another device with CIBA
					</p>
					<div className="mt-3 flex justify-end gap-2 text-[11px]">
						<span className="rounded-control px-2.5 py-1 text-ink-3 shadow-[inset_0_0_0_1px_var(--line-strong)]">
							Deny
						</span>
						<motion.span
							className="relative rounded-control px-2.5 py-1 text-ink shadow-[inset_0_0_0_1px_var(--line-strong)]"
							variants={{
								idle: { scale: 1, transition: { duration: 0.1 } },
								active: {
									scale: [1, 0.93, 1],
									transition: { delay: AT.press, duration: 0.25 },
								},
							}}
						>
							<motion.span
								variants={fadeAt(AT.press + 0.08, 0.15)}
								className="absolute inset-0 rounded-[inherit] bg-accent"
							/>
							<motion.span
								className="relative"
								variants={{
									idle: { color: "var(--ink)", transition: { duration: 0.1 } },
									active: {
										color: "var(--on-accent)",
										transition: { delay: AT.press + 0.08, duration: 0.15 },
									},
								}}
							>
								Approve
							</motion.span>
						</motion.span>
					</div>
				</motion.div>

				<motion.div
					variants={fadeAt(AT.result, 0.25)}
					className="voice absolute inset-0 grid content-center gap-2 p-3.5 text-[11px]"
				>
					<p className="text-[10px] text-ink-3">
						short-lived JWT · aud /capability/execute
					</p>
					<motion.p
						variants={riseAt(AT.ran, 4)}
						className="flex items-center gap-2 text-ink"
					>
						<Mark ok />
						deploy_project
						<span className="ml-auto text-ink-3">granted · ran</span>
					</motion.p>
					<motion.p
						variants={riseAt(AT.refused, 4)}
						className="flex items-center gap-2 text-ink"
					>
						<Mark ok={false} />
						delete_project
						<span className="ml-auto text-ink-3">not granted</span>
					</motion.p>
				</motion.div>
			</motion.div>
		</motion.div>
	);
}

/** The agent-access study: an agent asks for one capability, the person approves it, the agent runs only that. */
export function AgentAccessCard(copy: CardCopy) {
	return (
		<ExampleCard
			index="12"
			title="Agent access"
			description="An agent asks for one capability, the person approves it, and only that capability runs; anything else is refused."
			{...copy}
			duration={DURATION_MS}
		>
			{(state) => <AgentAccess {...state} />}
		</ExampleCard>
	);
}

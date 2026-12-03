"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

import { EntroMark } from "@/components/brand/entro-mark";
import { motionTokens } from "@/components/iris/lib/motion-tokens";

import { ExampleCard } from "./example-card";
import type { TimelineState } from "./use-hover-timeline";
import { fadeAt, riseAt } from "./variants";

/** Horizontal positions in px from the centre: the agent, the middle of the wire, the app. */
const X = { agent: -170, mid: 0, app: 170 };
/**
 * Seconds: the agent asks for a scope, the person allows it, the token is issued and runs down
 * its lifetime, then expires.
 */
const AT = {
	ask: 0.1,
	travel: 0.55,
	scope: 0.45,
	consent: 0.75,
	press: 1.45,
	grant: 1.65,
	token: 2.05,
	ttl: 2.2,
	ttlFor: 1.5,
};
const DURATION_MS = 4000;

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
				<Packet from={X.mid} to={X.app - 30} at={AT.grant} />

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
					<Node lit={AT.grant + AT.travel}>
						<EntroMark size={22} />
					</Node>
					<span className="voice absolute top-9 left-1/2 -translate-x-1/2 text-[10px] whitespace-nowrap text-ink-3">
						your app
					</span>
				</div>

				<motion.span
					variants={riseAt(AT.scope, 4)}
					className="voice absolute -top-[30px] left-0 -translate-x-1/2 rounded-full bg-accent-tint px-2 py-0.5 text-[10.5px] whitespace-nowrap text-accent-ink shadow-[inset_0_0_0_1px_color-mix(in_oklch,var(--accent)_40%,transparent)]"
				>
					read:calendar · 15 min
				</motion.span>
			</div>

			{/* The consent prompt, which becomes the issued token. */}
			<motion.div
				className="absolute top-[100px] left-1/2 h-[96px] w-[250px] -translate-x-1/2 overflow-hidden rounded-[14px] bg-[oklch(0.25_0.005_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.06),0_0_0_1px_oklch(0_0_0/0.5),0_12px_26px_oklch(0_0_0/0.45)]"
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
							delay: AT.consent,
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
							transition: { duration: AT.token, times: [0, 0.94, 1] },
						},
					}}
				>
					<p className="text-[12px] text-ink">
						<span className="font-medium">atlas-agent</span> wants to read your
						calendar
					</p>
					<p className="mt-0.5 text-[10.5px] text-ink-3">
						For 15 minutes, on behalf of Ana Ruiz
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
								Allow
							</motion.span>
						</motion.span>
					</div>
				</motion.div>

				<motion.div
					variants={fadeAt(AT.token, 0.25)}
					className="absolute inset-0 grid content-center gap-2 p-3.5"
				>
					<p className="flex items-center justify-between text-[11px]">
						<span className="voice text-ink">ea_agt_7Qx2…k9Lm</span>
						<span className="relative text-ink-3">
							<motion.span
								className="inline-block"
								variants={{
									idle: { opacity: 1, transition: { duration: 0 } },
									active: {
										opacity: [1, 1, 0],
										transition: {
											duration: AT.ttl + AT.ttlFor,
											times: [0, 0.97, 1],
										},
									},
								}}
							>
								scoped token
							</motion.span>
							<motion.span
								variants={fadeAt(AT.ttl + AT.ttlFor, 0.2)}
								className="absolute right-0 whitespace-nowrap text-ink-2"
							>
								expired · ask again
							</motion.span>
						</span>
					</p>
					<div className="h-1.5 overflow-hidden rounded-full bg-black/40">
						<motion.div
							className="h-full origin-left rounded-full bg-accent shadow-[0_0_6px_var(--accent)]"
							variants={{
								idle: { scaleX: 1, transition: { duration: 0 } },
								active: {
									scaleX: [1, 1, 0],
									transition: {
										duration: AT.ttl + AT.ttlFor,
										times: [0, AT.ttl / (AT.ttl + AT.ttlFor), 1],
										ease: "linear",
									},
								},
							}}
						/>
					</div>
					<p className="voice flex justify-between text-[10px] text-ink-3">
						<span>read:calendar</span>
						<span>15 min → 0</span>
					</p>
				</motion.div>
			</motion.div>
		</motion.div>
	);
}

/** The agent-access study: an agent asks for one scope, the person allows it, the token runs out. */
export function AgentAccessCard() {
	return (
		<ExampleCard
			index="12"
			title="Agent access"
			description="An agent asks for one scope, the person allows it, and the token it gets runs down its lifetime and expires."
			duration={DURATION_MS}
		>
			{(state) => <AgentAccess {...state} />}
		</ExampleCard>
	);
}

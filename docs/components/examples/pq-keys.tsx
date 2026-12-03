"use client";

import { motion } from "motion/react";

import { ExampleCard } from "./example-card";
import type { CardCopy } from "./example-card";
import { Packet } from "./packet";
import type { TimelineState } from "./use-hover-timeline";
import { fadeAt, riseAt } from "./variants";
import { Verdict } from "./verdict";

/** The services that verify your tokens, each moving to ML-DSA on its own schedule. */
const SERVICES = ["api", "billing", "mcp"] as const;
/** Seconds: the ML-DSA key joins the JWKS beside EdDSA, then each service switches in turn. */
const AT = { publish: 0.35, first: 1, step: 0.5, verdict: 2.6 };
const DURATION_MS = 3300;
const ROW = 36;

function PqKeys({ active, reduced }: TimelineState) {
	return (
		<motion.div
			className="absolute inset-0"
			initial={reduced ? false : "idle"}
			animate={active ? "active" : "idle"}
		>
			<div className="absolute top-[34px] left-[34px] w-[196px] rounded-[12px] bg-[oklch(0.24_0.005_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.06),0_0_0_1px_oklch(0_0_0/0.45),0_8px_18px_oklch(0_0_0/0.35)] p-3">
				<p className="voice text-[10px] tracking-[0.08em] text-ink-3 uppercase">
					/api/auth/jwks
				</p>
				<div className="voice mt-2 grid gap-1.5 text-[11px]">
					<p className="flex items-center justify-between rounded-[6px] bg-black/25 px-2 py-1.5 text-ink-2">
						EdDSA <span className="text-ink-3">kty OKP</span>
					</p>
					<motion.p
						variants={riseAt(AT.publish, 6)}
						className="flex items-center justify-between rounded-[6px] bg-accent-tint px-2 py-1.5 text-accent-ink shadow-[inset_0_0_0_1px_color-mix(in_oklch,var(--accent)_40%,transparent)]"
					>
						ML-DSA-65 <span>kty AKP</span>
					</motion.p>
				</div>
			</div>

			{/* Wires from the key set to each service. */}
			<svg
				viewBox="0 0 480 240"
				className="absolute inset-0 size-full"
				fill="none"
			>
				{SERVICES.map((s, i) => (
					<path
						key={s}
						d={`M230 88 C 262 88, 262 ${64 + i * ROW}, 296 ${64 + i * ROW}`}
						stroke="var(--line-strong)"
						strokeDasharray="2 4"
					/>
				))}
			</svg>

			<div className="absolute top-[52px] left-[296px] grid gap-[12px]">
				{SERVICES.map((s, i) => (
					<div
						key={s}
						className="relative flex h-6 w-[150px] items-center justify-between rounded-control bg-[oklch(0.22_0.004_265)] px-2.5 shadow-[inset_0_0_0_1px_var(--line-strong)]"
					>
						<span className="text-[11px] text-ink">{s}</span>
						<span className="voice relative h-4 w-[70px] text-right text-[10px]">
							<motion.span
								className="absolute inset-0 text-ink-3"
								variants={{
									idle: { opacity: 1, transition: { duration: 0.2 } },
									active: {
										opacity: 0,
										transition: {
											delay: AT.first + i * AT.step,
											duration: 0.15,
										},
									},
								}}
							>
								EdDSA
							</motion.span>
							<motion.span
								className="absolute inset-0 text-accent-ink"
								variants={{
									idle: { opacity: 0, y: 4, transition: { duration: 0.2 } },
									active: {
										opacity: 1,
										y: 0,
										transition: {
											delay: AT.first + i * AT.step + 0.1,
											duration: 0.25,
										},
									},
								}}
							>
								ML-DSA-65
							</motion.span>
						</span>
						<motion.span
							variants={fadeAt(AT.first + i * AT.step, 0.25)}
							className="absolute -inset-px rounded-[inherit] shadow-[inset_0_0_0_1px_var(--accent),0_0_8px_color-mix(in_oklch,var(--accent)_25%,transparent)]"
						/>
					</div>
				))}
				{SERVICES.map((s, i) => (
					<Packet
						key={s}
						from={[-66, 36]}
						to={[0, 12 + i * ROW]}
						at={AT.first + i * AT.step - 0.35}
						travel={0.35}
					/>
				))}
			</div>

			<Verdict
				at={AT.verdict}
				className="absolute bottom-5 left-1/2 -translate-x-1/2"
			>
				Both keys published · services move one at a time
			</Verdict>
		</motion.div>
	);
}

/** The post-quantum study: an ML-DSA key joins the JWKS beside EdDSA and verifiers switch one by one. */
export function PqKeysCard(copy: CardCopy) {
	return (
		<ExampleCard
			index="13"
			title="Post-quantum signatures"
			description="An ML-DSA key joins the key set beside EdDSA, and the services that verify your tokens switch over one at a time."
			href="/docs/plugins/jwt#ml-dsa-44-ml-dsa-65-ml-dsa-87"
			{...copy}
			duration={DURATION_MS}
		>
			{(state) => <PqKeys {...state} />}
		</ExampleCard>
	);
}

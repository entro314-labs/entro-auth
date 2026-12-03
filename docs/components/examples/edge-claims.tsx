"use client";

import { motion } from "motion/react";

import { ExampleCard } from "./example-card";
import type { CardCopy } from "./example-card";
import { Packet } from "./packet";
import type { TimelineState } from "./use-hover-timeline";
import { fadeAt, riseAt } from "./variants";
import { Verdict } from "./verdict";

/** Seconds: the request reaches the proxy, the cookie's claims are read, the route is allowed. */
const AT = {
	request: 0.15,
	travel: 0.45,
	cookie: 0.55,
	claims: 0.75,
	line: 0.12,
	allow: 1.3,
	onward: 1.45,
	skip: 1.4,
	verdict: 2,
};
const DURATION_MS = 2800;

function EdgeClaims({ active, reduced }: TimelineState) {
	return (
		<motion.div
			className="absolute inset-0"
			initial={reduced ? false : "idle"}
			animate={active ? "active" : "idle"}
		>
			<div className="absolute top-[92px] left-0 w-full">
				<span className="absolute top-0 left-[60px] h-px w-[360px] bg-line-strong" />
				<Packet
					from={[100, 0]}
					to={[130, 0]}
					at={AT.request}
					travel={AT.travel}
				/>
				<Packet
					from={[350, 0]}
					to={[400, 0]}
					at={AT.onward}
					travel={AT.travel}
				/>

				<div className="voice absolute -top-[26px] left-[20px] grid h-[52px] w-[80px] place-items-center rounded-[12px] bg-[oklch(0.24_0.005_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.06),0_0_0_1px_oklch(0_0_0/0.45),0_8px_18px_oklch(0_0_0/0.35)] text-[10.5px] text-ink-2">
					GET /admin
				</div>
				<div className="voice absolute -top-[26px] left-[400px] grid h-[52px] w-[64px] place-items-center rounded-[12px] bg-[oklch(0.24_0.005_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.06),0_0_0_1px_oklch(0_0_0/0.45),0_8px_18px_oklch(0_0_0/0.35)] text-[10.5px] text-ink-2">
					<motion.span
						variants={fadeAt(AT.onward + AT.travel, 0.2)}
						className="absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_var(--accent)]"
					/>
					route
				</div>

				{/* The proxy, reading the signed cookie. */}
				<div className="absolute -top-[52px] left-[130px] w-[220px] rounded-[12px] bg-[oklch(0.24_0.005_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.06),0_0_0_1px_oklch(0_0_0/0.45),0_8px_18px_oklch(0_0_0/0.35)] p-2.5">
					<p className="voice text-[10px] text-ink-3">
						proxy.ts · getCookieCache
					</p>
					<motion.div
						variants={riseAt(AT.cookie, 4)}
						className="voice mt-1.5 rounded-[6px] bg-black/30 px-2 py-1.5 text-[10.5px] leading-[15px] text-ink-2"
					>
						<motion.p variants={riseAt(AT.claims, 3)}>
							claims.org.id <span className="text-ink">"acme"</span>
						</motion.p>
						<motion.p variants={riseAt(AT.claims + AT.line, 3)}>
							claims.org.role <span className="text-accent-ink">"admin"</span>
						</motion.p>
					</motion.div>
					<motion.p
						variants={riseAt(AT.allow, 3)}
						className="mt-1.5 flex items-center gap-1.5 text-[10.5px] text-ink"
					>
						<svg viewBox="0 0 12 12" className="size-3 flex-none" fill="none">
							<circle cx={6} cy={6} r={6} fill="var(--accent)" />
							<path
								d="M3.6 6.2 5.3 7.9 8.4 4.3"
								stroke="var(--page)"
								strokeWidth={1.4}
								strokeLinecap="round"
								strokeLinejoin="round"
							/>
						</svg>
						role admin · allowed
					</motion.p>
					<motion.p
						variants={riseAt(AT.skip, 3)}
						className="voice mt-1 flex items-center gap-1.5 text-[10px] text-ink-3"
					>
						<svg
							viewBox="0 0 28 30"
							className="h-3 w-3 flex-none"
							fill="none"
							stroke="currentColor"
							strokeWidth={2}
						>
							<ellipse cx={14} cy={6} rx={11} ry={4} />
							<path d="M3 6v18c0 2.2 4.9 4 11 4s11-1.8 11-4V6" />
						</svg>
						database · not queried
					</motion.p>
				</div>
			</div>

			<Verdict
				at={AT.verdict}
				className="absolute bottom-5 left-1/2 -translate-x-1/2"
			>
				Decided before your routes · no request, no query
			</Verdict>
		</motion.div>
	);
}

/** The edge study: a proxy reads the organization role from the signed cookie cache and decides. */
export function EdgeClaimsCard(copy: CardCopy) {
	return (
		<ExampleCard
			index="15"
			title="Claims in the cookie"
			description="The signed cookie cache carries derived claims such as the organization role, so the proxy decides without asking the database."
			href="/docs/concepts/session-management#claims-in-the-cookie-cache"
			{...copy}
			duration={DURATION_MS}
		>
			{(state) => <EdgeClaims {...state} />}
		</ExampleCard>
	);
}

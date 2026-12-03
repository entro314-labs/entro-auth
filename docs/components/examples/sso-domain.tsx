"use client";

import { motion } from "motion/react";

import { EntroMark } from "@/components/brand/entro-mark";

import { ExampleCard } from "./example-card";
import type { CardCopy } from "./example-card";
import { Packet } from "./packet";
import type { TimelineState } from "./use-hover-timeline";
import { fadeAt, riseAt } from "./variants";
import { Verdict } from "./verdict";

const EMAIL = "ana@acme.com";
/** Seconds: the address is typed, its domain is matched to a verified provider, the round trip runs. */
const AT = {
	type: 0.1,
	char: 0.045,
	domain: 0.85,
	idp: 1.15,
	out: 1.25,
	back: 1.85,
	travel: 0.5,
	verdict: 2.4,
};
const DURATION_MS = 3100;

function SsoDomain({ active, reduced }: TimelineState) {
	return (
		<motion.div
			className="absolute inset-0"
			initial={reduced ? false : "idle"}
			animate={active ? "active" : "idle"}
		>
			<div className="absolute top-[26px] left-1/2 w-[250px] -translate-x-1/2">
				<p className="text-[10.5px] text-ink-3">Work email</p>
				<div className="voice mt-1 flex h-8 items-center rounded-control bg-[oklch(0.2_0.004_265)] px-2.5 text-[12px] text-ink shadow-[inset_0_0_0_1px_var(--line-strong)]">
					{EMAIL.split("").map((c, i) => (
						<motion.span key={i} variants={fadeAt(AT.type + i * AT.char, 0.05)}>
							{c}
						</motion.span>
					))}
				</div>
				<motion.p
					variants={riseAt(AT.domain, 4)}
					className="mt-2 flex items-center gap-1.5 text-[10.5px] text-ink-2"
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
					acme.com · verified over DNS · SAML 2.0
				</motion.p>
			</div>

			<div className="absolute top-[150px] left-0 w-full">
				<span className="absolute top-0 left-[150px] h-px w-[180px] bg-line-strong" />
				<Packet from={[150, 0]} to={[330, 0]} at={AT.out} travel={AT.travel} />
				<Packet from={[330, 0]} to={[150, 0]} at={AT.back} travel={AT.travel} />
				<div className="absolute -top-6 left-[102px] grid size-12 place-items-center rounded-full bg-[oklch(0.24_0.005_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.06),0_0_0_1px_oklch(0_0_0/0.45),0_8px_18px_oklch(0_0_0/0.35)]">
					<motion.span
						variants={fadeAt(AT.back + AT.travel, 0.2)}
						className="absolute -inset-1 rounded-full shadow-[0_0_0_1.5px_var(--accent),0_0_12px_var(--accent)]"
					/>
					<EntroMark size={18} />
				</div>
				<div className="absolute -top-[22px] left-[330px] w-[118px] rounded-[12px] bg-[oklch(0.24_0.005_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.06),0_0_0_1px_oklch(0_0_0/0.45),0_8px_18px_oklch(0_0_0/0.35)] px-2.5 py-1.5">
					<motion.span
						variants={fadeAt(AT.idp, 0.2)}
						className="absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_var(--accent)]"
					/>
					<p className="text-[11px] font-medium text-ink">Acme IdP</p>
					<p className="voice text-[10px] text-ink-3">their SAML 2.0</p>
				</div>
			</div>

			<Verdict
				at={AT.verdict}
				className="absolute bottom-5 left-1/2 -translate-x-1/2"
			>
				Signed in to Acme through its own provider
			</Verdict>
		</motion.div>
	);
}

/** The SSO study: a work address finds its organization's verified provider and signs in through it. */
export function SsoDomainCard(copy: CardCopy) {
	return (
		<ExampleCard
			index="17"
			title="Single sign-on per organization"
			description="A work address is matched to its organization's provider, its domain proven over DNS, and the person signs in through that provider."
			href="/docs/plugins/sso"
			{...copy}
			duration={DURATION_MS}
		>
			{(state) => <SsoDomain {...state} />}
		</ExampleCard>
	);
}

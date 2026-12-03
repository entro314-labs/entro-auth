"use client";

import { motion } from "motion/react";

import { EntroMark } from "@/components/brand/entro-mark";

import { ExampleCard } from "./example-card";
import type { CardCopy } from "./example-card";
import type { TimelineState } from "./use-hover-timeline";
import { fadeAt } from "./variants";
import { Verdict } from "./verdict";

const STEPS = [
	"Pushed authorization request",
	"Consent · openid profile",
	"Code exchanged for tokens",
	"Access token bound to the client's DPoP key",
] as const;
/** Seconds: the partner app starts sign-in, each step of the flow lights in turn, the token lands. */
const AT = { press: 0.25, first: 0.55, step: 0.42, verdict: 2.45 };
const DURATION_MS = 3200;
const STEP_H = 34;

function OauthProvider({ active, reduced }: TimelineState) {
	return (
		<motion.div
			className="absolute inset-0"
			initial={reduced ? false : "idle"}
			animate={active ? "active" : "idle"}
		>
			{/* The partner app, signing in with yours. */}
			<div className="absolute top-[44px] left-[30px] w-[136px] rounded-[12px] bg-[oklch(0.24_0.005_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.06),0_0_0_1px_oklch(0_0_0/0.45),0_8px_18px_oklch(0_0_0/0.35)] p-3">
				<p className="text-[11px] font-medium text-ink">Partner app</p>
				<p className="mt-0.5 text-[10px] text-ink-3">
					wants to know who you are
				</p>
				<motion.div
					className="relative mt-3 flex items-center justify-center gap-1.5 rounded-control py-1.5 text-[10.5px] text-ink shadow-[inset_0_0_0_1px_var(--line-strong)]"
					variants={{
						idle: { scale: 1, transition: { duration: 0.1 } },
						active: {
							scale: [1, 0.94, 1],
							transition: { delay: AT.press, duration: 0.25 },
						},
					}}
				>
					<motion.span
						variants={fadeAt(AT.press + 0.05, 0.15)}
						className="absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_var(--accent)]"
					/>
					<EntroMark size={11} />
					Sign in with Acme
				</motion.div>
			</div>

			{/* The flow on your server, step by step. */}
			<div className="absolute top-[38px] left-[200px]">
				<span
					className="absolute top-2 left-[5px] w-px bg-line-strong"
					style={{ height: STEP_H * (STEPS.length - 1) }}
				/>
				<motion.span
					className="absolute top-2 left-[5px] w-px origin-top bg-accent"
					style={{ height: STEP_H * (STEPS.length - 1) }}
					variants={{
						idle: { scaleY: 0, transition: { duration: 0.2 } },
						active: {
							scaleY: 1,
							transition: {
								delay: AT.first,
								duration: AT.step * (STEPS.length - 1),
								ease: "linear",
							},
						},
					}}
				/>
				{STEPS.map((s, i) => (
					<div
						key={s}
						className="relative flex items-center gap-3"
						style={{ height: STEP_H }}
					>
						<span className="relative size-[11px] rounded-full bg-[oklch(0.3_0.005_265)] shadow-[inset_0_0_0_1px_var(--line-strong)]">
							<motion.span
								variants={fadeAt(AT.first + i * AT.step, 0.15)}
								className="absolute inset-0 rounded-full bg-accent shadow-[0_0_8px_var(--accent)]"
							/>
						</span>
						<motion.span
							className="text-[11.5px] whitespace-nowrap"
							variants={{
								idle: { color: "var(--ink-3)", transition: { duration: 0.2 } },
								active: {
									color: "var(--ink)",
									transition: { delay: AT.first + i * AT.step, duration: 0.2 },
								},
							}}
						>
							{s}
						</motion.span>
					</div>
				))}
			</div>

			<Verdict
				at={AT.verdict}
				className="absolute bottom-5 left-1/2 -translate-x-1/2"
			>
				Signed in with your app · OAuth 2.1 and OpenID Connect
			</Verdict>
		</motion.div>
	);
}

/** The OAuth-provider study: a partner app signs in with yours, through PAR, consent and a DPoP-bound token. */
export function OauthProviderCard(copy: CardCopy) {
	return (
		<ExampleCard
			index="14"
			title="Your own OAuth provider"
			description="A partner app signs in with yours: a pushed request, consent, a code exchanged for tokens, and a token bound to the client's key."
			href="/docs/plugins/oauth-provider"
			{...copy}
			duration={DURATION_MS}
		>
			{(state) => <OauthProvider {...state} />}
		</ExampleCard>
	);
}

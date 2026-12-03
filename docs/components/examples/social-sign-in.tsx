"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

import { EntroMark } from "@/components/brand/entro-mark";
import { authenticationIcons } from "@/components/icons/authentication";
import { motionTokens } from "@/components/iris/lib/motion-tokens";

import { ExampleCard } from "./example-card";
import type { CardCopy } from "./example-card";
import type { TimelineState } from "./use-hover-timeline";
import { Verdict } from "./verdict";

/** Providers on an arc above the app, in px from the app's centre. The first is the one chosen. */
const PROVIDERS: { name: string; icon: ReactNode; at: [number, number] }[] = [
	{
		name: "GitHub",
		icon: <authenticationIcons.authenticationGitHub />,
		at: [-168, -18],
	},
	{
		name: "Google",
		icon: <authenticationIcons.authenticationGoogle />,
		at: [-118, -78],
	},
	{
		name: "Apple",
		icon: <authenticationIcons.authenticationApple />,
		at: [-42, -104],
	},
	{
		name: "Discord",
		icon: <authenticationIcons.authenticationDiscord />,
		at: [42, -104],
	},
	{
		name: "Microsoft",
		icon: <authenticationIcons.authenticationMicrosoft />,
		at: [118, -78],
	},
	{
		name: "GitLab",
		icon: <authenticationIcons.authenticationGitLab />,
		at: [168, -18],
	},
];
const CHOSEN = 0;
/** Seconds: the arc wakes, the chosen provider sends its token down the wire, the app accepts it. */
const AT = {
	wake: 0,
	wakeStep: 0.05,
	send: 0.45,
	travel: 0.6,
	land: 1.05,
	verdict: 1.35,
};
const DURATION_MS = 2600;

function SocialSignIn({ active, reduced }: TimelineState) {
	const chosen = PROVIDERS[CHOSEN]?.at ?? [0, 0];
	return (
		<motion.div
			className="absolute inset-0"
			initial={reduced ? false : "idle"}
			animate={active ? "active" : "idle"}
		>
			<div className="absolute top-[58%] left-1/2">
				<svg
					viewBox="-200 -130 400 160"
					className="absolute -top-[130px] -left-[200px] h-[160px] w-[400px] overflow-visible"
					fill="none"
				>
					{PROVIDERS.map((p, i) => (
						<g key={p.name}>
							<line
								x1={p.at[0]}
								y1={p.at[1]}
								x2={0}
								y2={0}
								stroke="var(--line-strong)"
								strokeDasharray="2 4"
							/>
							{i === CHOSEN && (
								<motion.line
									x1={p.at[0]}
									y1={p.at[1]}
									x2={0}
									y2={0}
									stroke="var(--accent)"
									strokeWidth={1.5}
									variants={{
										idle: {
											pathLength: 0,
											opacity: 0,
											transition: { duration: 0.2 },
										},
										active: {
											pathLength: 1,
											opacity: 1,
											transition: {
												delay: AT.send,
												duration: AT.travel,
												ease: motionTokens.ease.inOut,
												opacity: { delay: AT.send, duration: 0.01 },
											},
										},
									}}
								/>
							)}
						</g>
					))}
				</svg>

				{/* The token, riding the chosen wire. */}
				<motion.span
					className="absolute -mt-[3px] -ml-[3px] size-1.5 rounded-full bg-accent shadow-[0_0_8px_2px_var(--accent)]"
					variants={{
						idle: {
							x: chosen[0],
							y: chosen[1],
							opacity: 0,
							transition: { duration: 0 },
						},
						active: {
							x: [chosen[0], 0],
							y: [chosen[1], 0],
							opacity: [0, 1, 1, 0],
							transition: {
								delay: AT.send,
								duration: AT.travel,
								ease: motionTokens.ease.inOut,
								opacity: {
									delay: AT.send,
									duration: AT.travel,
									times: [0, 0.1, 0.85, 1],
								},
							},
						},
					}}
				/>

				{PROVIDERS.map((p, i) => (
					<motion.div
						key={p.name}
						className="absolute -mt-5 -ml-5 grid size-10 place-items-center rounded-full bg-[oklch(0.25_0.005_265)] text-[16px] text-ink shadow-[inset_0_1px_0_oklch(1_0_0/0.07),0_0_0_1px_oklch(0_0_0/0.45)]"
						style={{ left: p.at[0], top: p.at[1] }}
						variants={{
							idle: { opacity: 0.55, scale: 1, transition: { duration: 0.3 } },
							active:
								i === CHOSEN
									? {
											opacity: 1,
											scale: [1, 1.12, 1],
											transition: {
												delay: AT.wake + i * AT.wakeStep,
												duration: 0.45,
												times: [0, 0.4, 1],
											},
										}
									: {
											opacity: [0.55, 1, 0.35],
											transition: {
												delay: AT.wake + i * AT.wakeStep,
												duration: 1.1,
												times: [0, 0.25, 1],
											},
										},
						}}
					>
						{i === CHOSEN && (
							<motion.span
								className="absolute -inset-px rounded-full shadow-[0_0_0_1px_var(--accent),0_0_10px_var(--accent)]"
								variants={{
									idle: { opacity: 0, transition: { duration: 0.2 } },
									active: {
										opacity: 1,
										transition: { delay: AT.send - 0.1, duration: 0.2 },
									},
								}}
							/>
						)}
						{p.icon}
					</motion.div>
				))}

				{/* The app. */}
				<div className="absolute -mt-8 -ml-8 grid size-16 place-items-center rounded-full bg-black/45 p-1">
					<div className="relative grid size-full place-items-center rounded-full bg-linear-to-b from-[oklch(0.31_0.006_265)] to-[oklch(0.25_0.005_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.08)]">
						<motion.span
							className="absolute -inset-1 rounded-full shadow-[0_0_0_1.5px_var(--accent),0_0_14px_var(--accent)]"
							variants={{
								idle: { opacity: 0, transition: { duration: 0.2 } },
								active: {
									opacity: 1,
									transition: { delay: AT.land, duration: 0.2 },
								},
							}}
						/>
						<motion.span
							className="absolute -inset-1 rounded-full border border-accent"
							variants={{
								idle: { opacity: 0, scale: 1, transition: { duration: 0 } },
								active: {
									opacity: [0, 0.8, 0],
									scale: [1, 1.7],
									transition: {
										delay: AT.land,
										duration: 0.8,
										ease: "easeOut",
									},
								},
							}}
						/>
						<EntroMark size={26} />
					</div>
				</div>
			</div>

			<Verdict
				at={AT.verdict}
				className="absolute bottom-5 left-1/2 -translate-x-1/2"
			>
				Signed in with GitHub · account linked
			</Verdict>
		</motion.div>
	);
}

/** The social sign-in study: one provider's token travels down its wire into the app. */
export function SocialSignInCard(copy: CardCopy) {
	return (
		<ExampleCard
			index="09"
			title="Social sign-in"
			description="The providers wake in a ripple; the chosen one sends its token down its wire and the app takes it in."
			{...copy}
			duration={DURATION_MS}
		>
			{(state) => <SocialSignIn {...state} />}
		</ExampleCard>
	);
}

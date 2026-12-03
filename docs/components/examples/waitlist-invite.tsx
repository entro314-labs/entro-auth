"use client";

import { motion } from "motion/react";

import { ExampleCard } from "./example-card";
import type { CardCopy } from "./example-card";
import type { TimelineState } from "./use-hover-timeline";
import { fadeAt, riseAt } from "./variants";
import { Verdict } from "./verdict";

const ASKED = [
	"mia@example.test",
	"noor@example.test",
	"ravi@example.test",
] as const;
const PICKED = 1;
/** Seconds: an uninvited sign-up is refused; the app invites one person from the list, who then signs up. */
const AT = {
	attempt: 0.15,
	refused: 0.6,
	invite: 1.2,
	invited: 1.4,
	joined: 2,
	verdict: 2.45,
};
const DURATION_MS = 3100;

function WaitlistInvite({ active, reduced }: TimelineState) {
	return (
		<motion.div
			className="absolute inset-0"
			initial={reduced ? false : "idle"}
			animate={active ? "active" : "idle"}
		>
			{/* A sign-up from someone who was not invited. */}
			<motion.div
				variants={riseAt(AT.attempt, 4)}
				className="absolute top-[14px] left-1/2 flex w-[340px] -translate-x-1/2 items-center justify-between rounded-[12px] bg-[oklch(0.24_0.005_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.06),0_0_0_1px_oklch(0_0_0/0.45),0_8px_18px_oklch(0_0_0/0.35)] px-3 py-2 text-[11px]"
			>
				<span className="text-ink-2">
					<span className="voice text-ink">lee@example.test</span> · Continue
					with Google
				</span>
				<motion.span
					variants={fadeAt(AT.refused, 0.2)}
					className="rounded-control bg-[oklch(0.3_0.07_25)] px-2 py-0.5 text-[10.5px] text-red"
				>
					Not invited
				</motion.span>
			</motion.div>

			<div className="absolute top-[62px] left-1/2 w-[340px] -translate-x-1/2 rounded-[12px] bg-[oklch(0.24_0.005_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.06),0_0_0_1px_oklch(0_0_0/0.45),0_8px_18px_oklch(0_0_0/0.35)] px-3 py-1.5">
				<p className="voice py-1 text-[10px] text-ink-3">Asked to be invited</p>
				{ASKED.map((email, i) => (
					<div
						key={email}
						className="flex h-7 items-center justify-between border-t border-line text-[11px]"
					>
						<span className="voice text-ink">{email}</span>
						{i === PICKED ? (
							<span className="relative h-5 w-[110px] text-right">
								<motion.span
									className="absolute right-0 rounded-control px-2 py-0.5 text-[10.5px] text-ink-2 shadow-[inset_0_0_0_1px_var(--line-strong)]"
									variants={{
										idle: {
											opacity: 1,
											scale: 1,
											transition: { duration: 0.1 },
										},
										active: {
											opacity: [1, 1, 0],
											scale: [1, 0.92, 0.92],
											transition: {
												delay: AT.invite,
												duration: AT.invited - AT.invite + 0.05,
												times: [0, 0.4, 1],
											},
										},
									}}
								>
									Invite
								</motion.span>
								<motion.span
									className="absolute right-0 rounded-control bg-accent-tint px-2 py-0.5 text-[10.5px] text-accent-ink"
									variants={{
										idle: { opacity: 0, transition: { duration: 0.1 } },
										active: {
											opacity: [0, 1, 1, 0],
											transition: {
												delay: AT.invited,
												duration: AT.joined - AT.invited + 0.1,
												times: [0, 0.1, 0.85, 1],
											},
										},
									}}
								>
									Invitation sent
								</motion.span>
								<motion.span
									variants={fadeAt(AT.joined, 0.2)}
									className="absolute right-0 flex items-center gap-1 text-[10.5px] text-ink"
								>
									<svg
										viewBox="0 0 12 12"
										className="size-3 flex-none"
										fill="none"
									>
										<circle cx={6} cy={6} r={6} fill="var(--accent)" />
										<path
											d="M3.6 6.2 5.3 7.9 8.4 4.3"
											stroke="var(--page)"
											strokeWidth={1.4}
											strokeLinecap="round"
											strokeLinejoin="round"
										/>
									</svg>
									Account created
								</motion.span>
							</span>
						) : (
							<span className="text-[10.5px] text-ink-3">waiting</span>
						)}
					</div>
				))}
			</div>

			<Verdict
				at={AT.verdict}
				className="absolute bottom-5 left-1/2 -translate-x-1/2"
			>
				One rule for every way to sign up
			</Verdict>
		</motion.div>
	);
}

/** The waitlist study: an uninvited sign-up is refused, and an invitation opens the door for one address. */
export function WaitlistInviteCard(copy: CardCopy) {
	return (
		<ExampleCard
			index="20"
			title="Waitlist and invitations"
			description="Sign-up is closed: an uninvited attempt is refused by any method, and an invitation lets one address create its account."
			href="/docs/plugins/waitlist"
			{...copy}
			duration={DURATION_MS}
		>
			{(state) => <WaitlistInvite {...state} />}
		</ExampleCard>
	);
}

"use client";

import { motion } from "motion/react";

import { EntroMark } from "@/components/brand/entro-mark";

import { ExampleCard } from "./example-card";
import type { CardCopy } from "./example-card";
import { Packet } from "./packet";
import type { TimelineState } from "./use-hover-timeline";
import { fadeAt, riseAt } from "./variants";
import { Verdict } from "./verdict";

/** Seconds: the event goes out and fails, waits in the outbox, and the scheduled retry lands. */
const AT = {
	event: 0.15,
	first: 0.4,
	travel: 0.5,
	fail: 0.95,
	kept: 1.15,
	tick: 1.6,
	retry: 1.75,
	ok: 2.3,
	headers: 2.45,
	verdict: 2.75,
};
const DURATION_MS = 3400;

function WebhookOutbox({ active, reduced }: TimelineState) {
	return (
		<motion.div
			className="absolute inset-0"
			initial={reduced ? false : "idle"}
			animate={active ? "active" : "idle"}
		>
			<div className="absolute top-[54px] left-0 w-full">
				<span className="absolute top-0 left-[86px] h-px w-[300px] bg-line-strong" />
				<Packet from={[86, 0]} to={[386, 0]} at={AT.first} travel={AT.travel} />
				<Packet
					from={[218, 48]}
					to={[386, 0]}
					at={AT.retry}
					travel={AT.travel}
				/>

				<div className="absolute -top-7 left-[30px] grid size-14 place-items-center rounded-full bg-[oklch(0.24_0.005_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.06),0_0_0_1px_oklch(0_0_0/0.45),0_8px_18px_oklch(0_0_0/0.35)]">
					<EntroMark size={22} />
				</div>
				<motion.span
					variants={riseAt(AT.event, 4)}
					className="voice absolute -top-[30px] left-[110px] rounded-full bg-accent-tint px-2 py-0.5 text-[10.5px] text-accent-ink shadow-[inset_0_0_0_1px_color-mix(in_oklch,var(--accent)_40%,transparent)]"
				>
					session.ended
				</motion.span>

				{/* The receiver: refuses the first delivery, takes the retry. */}
				<div className="voice absolute -top-[24px] left-[386px] grid h-12 w-[72px] place-items-center rounded-[12px] bg-[oklch(0.24_0.005_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.06),0_0_0_1px_oklch(0_0_0/0.45),0_8px_18px_oklch(0_0_0/0.35)] text-[10.5px] text-ink-2">
					receiver
					<motion.span
						className="absolute -top-5 text-[10.5px] text-red"
						variants={{
							idle: { opacity: 0, transition: { duration: 0.1 } },
							active: {
								opacity: [0, 1, 1, 0],
								transition: {
									delay: AT.fail,
									duration: AT.ok - AT.fail,
									times: [0, 0.1, 0.8, 1],
								},
							},
						}}
					>
						503
					</motion.span>
					<motion.span
						variants={fadeAt(AT.ok, 0.2)}
						className="absolute -top-5 text-[10.5px] text-accent-ink"
					>
						200
					</motion.span>
					<motion.span
						variants={fadeAt(AT.ok, 0.2)}
						className="absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_var(--accent)]"
					/>
				</div>

				{/* The outbox, keeping the delivery until the scheduled run tries it again. */}
				<div className="absolute top-[48px] left-[130px] w-[176px] rounded-[12px] bg-[oklch(0.24_0.005_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.06),0_0_0_1px_oklch(0_0_0/0.45),0_8px_18px_oklch(0_0_0/0.35)] px-3 py-2">
					<p className="voice text-[10px] text-ink-3">outbox</p>
					<motion.p
						className="voice mt-1 text-[10.5px] text-ink"
						variants={{
							idle: { opacity: 0, y: -6, transition: { duration: 0.1 } },
							active: {
								opacity: [0, 1, 1, 0.35],
								y: 0,
								transition: {
									delay: AT.kept,
									duration: AT.ok - AT.kept,
									times: [0, 0.15, 0.85, 1],
								},
							},
						}}
					>
						session.ended · kept
					</motion.p>
					<motion.p
						variants={riseAt(AT.tick, 3)}
						className="voice mt-0.5 text-[10px] text-ink-3"
					>
						deliverOutbox() on a schedule
					</motion.p>
				</div>
			</div>

			<motion.div
				variants={riseAt(AT.headers, 4)}
				className="voice absolute top-[112px] left-[318px] grid gap-0.5 text-[10px] text-ink-3"
			>
				<p>
					webhook-id <span className="text-ink">same</span>
				</p>
				<p>
					signature, timestamp <span className="text-ink">new</span>
				</p>
			</motion.div>

			<Verdict
				at={AT.verdict}
				className="absolute bottom-5 left-1/2 -translate-x-1/2"
			>
				Standard Webhooks · retried from the outbox
			</Verdict>
		</motion.div>
	);
}

/** The account-events study: a webhook fails, waits in the outbox, and the retry goes through. */
export function WebhookOutboxCard(copy: CardCopy) {
	return (
		<ExampleCard
			index="16"
			title="Account events and the outbox"
			description="A session.ended webhook is refused, waits in the outbox, and the scheduled retry lands under the same webhook-id."
			href="/docs/plugins/account-events"
			{...copy}
			duration={DURATION_MS}
		>
			{(state) => <WebhookOutbox {...state} />}
		</ExampleCard>
	);
}

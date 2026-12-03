"use client";

import { motion } from "motion/react";

import { ExampleCard } from "./example-card";
import type { CardCopy } from "./example-card";
import type { TimelineState } from "./use-hover-timeline";
import { fadeAt } from "./variants";
import { Verdict } from "./verdict";

const USERS = [
	{ initials: "AR", name: "Ana Ruiz", sessions: 2 },
	{ initials: "BO", name: "Bo Lind", sessions: 3 },
	{ initials: "CY", name: "Cy Park", sessions: 1 },
] as const;
const BANNED = 1;
const IMPERSONATED = 0;
/** Seconds: Bo is banned and their sessions end one by one; then an admin views the app as Ana. */
const AT = {
	ban: 0.45,
	revoke: 0.75,
	revokeStep: 0.14,
	banned: 1.25,
	impersonate: 1.75,
	banner: 2,
	verdict: 2.5,
};
const DURATION_MS = 3200;

function AdminBan({ active, reduced }: TimelineState) {
	return (
		<motion.div
			className="absolute inset-0"
			initial={reduced ? false : "idle"}
			animate={active ? "active" : "idle"}
		>
			{/* Shown while an admin is signed in as someone else. */}
			<motion.div
				className="absolute inset-x-[60px] top-[16px] flex h-7 items-center justify-between rounded-control bg-[color-mix(in_oklch,var(--accent)_16%,var(--canvas))] px-3 text-[10.5px] text-ink shadow-[inset_0_0_0_1px_color-mix(in_oklch,var(--accent)_50%,transparent)]"
				variants={{
					idle: { opacity: 0, y: -10, transition: { duration: 0.15 } },
					active: {
						opacity: 1,
						y: 0,
						transition: {
							delay: AT.banner,
							type: "spring",
							visualDuration: 0.35,
							bounce: 0.2,
						},
					},
				}}
			>
				<span>
					Viewing as <span className="font-medium">Ana Ruiz</span>
				</span>
				<span className="text-ink-2">ends with the browser or after 1 h</span>
			</motion.div>

			<div className="absolute top-[56px] left-1/2 w-[360px] -translate-x-1/2 rounded-[12px] bg-[oklch(0.24_0.005_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.06),0_0_0_1px_oklch(0_0_0/0.45),0_8px_18px_oklch(0_0_0/0.35)] px-3 py-1">
				{USERS.map((u, row) => (
					<div
						key={u.name}
						className="flex h-10 items-center gap-2.5 border-b border-line text-[11.5px] last:border-b-0"
					>
						<span className="grid size-6 place-items-center rounded-full bg-[oklch(0.33_0.006_265)] text-[9px] font-semibold text-ink-2">
							{u.initials}
						</span>
						<span className="w-[72px] text-ink">{u.name}</span>
						<span className="flex flex-1 gap-1">
							{Array.from({ length: u.sessions }, (_, i) => (
								<motion.span
									key={i}
									className="size-1.5 rounded-full bg-accent shadow-[0_0_4px_var(--accent)]"
									variants={
										row === BANNED
											? {
													idle: {
														opacity: 1,
														scale: 1,
														transition: { duration: 0.1 },
													},
													active: {
														opacity: 0,
														scale: 0.3,
														transition: {
															delay: AT.revoke + i * AT.revokeStep,
															duration: 0.2,
														},
													},
												}
											: undefined
									}
								/>
							))}
						</span>
						{row === BANNED && (
							<span className="relative w-[78px] text-right">
								<motion.span
									className="relative inline-block rounded-control px-2 py-0.5 text-[10.5px] text-ink-2 shadow-[inset_0_0_0_1px_var(--line-strong)]"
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
												delay: AT.ban,
												duration: AT.banned - AT.ban,
												times: [0, 0.2, 1],
											},
										},
									}}
								>
									Ban
								</motion.span>
								<motion.span
									variants={fadeAt(AT.banned, 0.2)}
									className="absolute right-0 rounded-control bg-[oklch(0.3_0.07_25)] px-2 py-0.5 text-[10.5px] text-red"
								>
									Banned
								</motion.span>
							</span>
						)}
						{row === IMPERSONATED && (
							<span className="w-[78px] text-right">
								<motion.span
									className="inline-block rounded-control px-2 py-0.5 text-[10.5px] text-ink-2 shadow-[inset_0_0_0_1px_var(--line-strong)]"
									variants={{
										idle: { scale: 1, transition: { duration: 0.1 } },
										active: {
											scale: [1, 0.92, 1],
											transition: { delay: AT.impersonate, duration: 0.25 },
										},
									}}
								>
									Impersonate
								</motion.span>
							</span>
						)}
						{row !== BANNED && row !== IMPERSONATED && (
							<span className="w-[78px]" />
						)}
					</div>
				))}
			</div>

			<Verdict
				at={AT.verdict}
				className="absolute bottom-5 left-1/2 -translate-x-1/2"
			>
				Ban ends every session · impersonation is time-boxed
			</Verdict>
		</motion.div>
	);
}

/** The admin study: banning a user ends their sessions; impersonating another shows a banner. */
export function AdminBanCard(copy: CardCopy) {
	return (
		<ExampleCard
			index="19"
			title="Admin: bans and impersonation"
			description="Banning a user ends each of their sessions; impersonating another opens a session as them that ends with the browser or after an hour."
			href="/docs/plugins/admin"
			{...copy}
			duration={DURATION_MS}
		>
			{(state) => <AdminBan {...state} />}
		</ExampleCard>
	);
}

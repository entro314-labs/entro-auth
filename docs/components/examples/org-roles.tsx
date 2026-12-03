"use client";

import { motion } from "motion/react";

import { motionTokens } from "@/components/iris/lib/motion-tokens";

import { ExampleCard } from "./example-card";
import type { CardCopy } from "./example-card";
import type { TimelineState } from "./use-hover-timeline";
import { fadeAt } from "./variants";
import { Verdict } from "./verdict";

const ROLES = ["Owner", "Admin", "Member"] as const;
const PERMISSIONS: {
	name: string;
	grants: Record<(typeof ROLES)[number], boolean>;
}[] = [
	{
		name: "project:create",
		grants: { Owner: true, Admin: true, Member: true },
	},
	{
		name: "member:invite",
		grants: { Owner: true, Admin: true, Member: false },
	},
	{ name: "billing:read", grants: { Owner: true, Admin: true, Member: false } },
	{ name: "org:delete", grants: { Owner: true, Admin: false, Member: false } },
];
const JOINS = "Admin";
/** Grid geometry in px. */
const LABEL_W = 112;
const COL_W = 66;
const ROW_H = 28;
const HEAD_H = 26;
/** Seconds: the member moves to their role, the column lights, its grants fill in. */
const AT = {
	move: 0.15,
	moveFor: 0.8,
	column: 0.85,
	first: 1.05,
	step: 0.12,
	verdict: 1.8,
};
const DURATION_MS = 3000;

function OrgRoles({ active, reduced }: TimelineState) {
	const joinCol = ROLES.indexOf(JOINS);
	const colX = LABEL_W + joinCol * COL_W;
	return (
		<motion.div
			className="absolute inset-0"
			initial={reduced ? false : "idle"}
			animate={active ? "active" : "idle"}
		>
			<div
				className="absolute top-[50px] left-1/2 -translate-x-1/2"
				style={{ width: LABEL_W + ROLES.length * COL_W }}
			>
				{/* The joining column's highlight. */}
				<motion.span
					variants={fadeAt(AT.column, 0.3)}
					className="absolute top-0 rounded-[10px] bg-[color-mix(in_oklch,var(--accent)_8%,transparent)] shadow-[inset_0_0_0_1px_color-mix(in_oklch,var(--accent)_35%,transparent)]"
					style={{
						left: colX + 4,
						width: COL_W - 8,
						height: HEAD_H + PERMISSIONS.length * ROW_H + 4,
					}}
				/>

				{/* The member, travelling from the edge to the role they join. */}
				<motion.div
					className="absolute -top-[40px] flex h-7 items-center gap-1.5 rounded-full bg-[oklch(0.27_0.006_265)] py-1 pr-2.5 pl-1 shadow-[inset_0_1px_0_oklch(1_0_0/0.07),0_6px_14px_oklch(0_0_0/0.4)]"
					style={{ left: colX + COL_W / 2, translateX: "-50%" }}
					variants={{
						idle: {
							x: -colX - 6,
							transition: { duration: 0.4, ease: motionTokens.ease.standard },
						},
						active: {
							x: 0,
							transition: {
								delay: AT.move,
								duration: AT.moveFor,
								ease: motionTokens.ease.inOut,
							},
						},
					}}
				>
					<span className="grid size-5 place-items-center rounded-full bg-mark-amber text-[9px] font-semibold text-black/80">
						MK
					</span>
					<span className="text-[11px] font-medium whitespace-nowrap text-ink">
						Mira K.
					</span>
				</motion.div>

				<div className="relative flex" style={{ height: HEAD_H }}>
					<span style={{ width: LABEL_W }} />
					{ROLES.map((role) => (
						<motion.span
							key={role}
							className="grid place-items-center text-[11px]"
							style={{ width: COL_W }}
							variants={
								role === JOINS
									? {
											idle: {
												color: "var(--ink-3)",
												transition: { duration: 0.2 },
											},
											active: {
												color: "var(--accent-ink)",
												transition: { delay: AT.column, duration: 0.3 },
											},
										}
									: undefined
							}
						>
							<span className={role === JOINS ? "" : "text-ink-3"}>{role}</span>
						</motion.span>
					))}
				</div>

				{PERMISSIONS.map((p, row) => (
					<div
						key={p.name}
						className="relative flex items-center border-t border-line"
						style={{ height: ROW_H }}
					>
						<span
							className="voice text-[10.5px] text-ink-2"
							style={{ width: LABEL_W }}
						>
							{p.name}
						</span>
						{ROLES.map((role) => {
							const granted = p.grants[role];
							const joining = role === JOINS;
							return (
								<span
									key={role}
									className="grid place-items-center"
									style={{ width: COL_W }}
								>
									<span className="relative grid size-[18px] place-items-center rounded-[6px] bg-[oklch(0.18_0.004_265)] shadow-[inset_0_1px_2px_oklch(0_0_0/0.5)]">
										{granted && !joining && (
											<span className="size-1.5 rounded-full bg-ink-3/60" />
										)}
										{joining && (
											<motion.span
												className={
													granted
														? "absolute inset-0 grid place-items-center rounded-[inherit] bg-accent"
														: "absolute inset-0 grid place-items-center text-[11px] text-ink-3"
												}
												variants={{
													idle: {
														opacity: 0,
														scale: 0.5,
														transition: { duration: 0.15 },
													},
													active: {
														opacity: 1,
														scale: 1,
														transition: {
															delay: AT.first + row * AT.step,
															type: "spring",
															visualDuration: 0.3,
															bounce: 0.3,
														},
													},
												}}
											>
												{granted ? (
													<svg
														viewBox="0 0 12 12"
														className="size-3"
														fill="none"
													>
														<path
															d="M3.2 6.2 5.1 8.1 8.8 4"
															stroke="var(--page)"
															strokeWidth={1.6}
															strokeLinecap="round"
															strokeLinejoin="round"
														/>
													</svg>
												) : (
													"–"
												)}
											</motion.span>
										)}
									</span>
								</span>
							);
						})}
					</div>
				))}
			</div>

			<Verdict
				at={AT.verdict}
				className="absolute bottom-5 left-1/2 -translate-x-1/2"
			>
				Mira joined Acme as admin · 3 of 4 granted
			</Verdict>
		</motion.div>
	);
}

/** The organizations study: a member moves onto a role and that role's grants fill in. */
export function OrgRolesCard(copy: CardCopy) {
	return (
		<ExampleCard
			index="11"
			title="Organizations and roles"
			description="A new member slides onto their role; the column lights and its permissions fill in top to bottom."
			{...copy}
			duration={DURATION_MS}
		>
			{(state) => <OrgRoles {...state} />}
		</ExampleCard>
	);
}

"use client";

import { useId, useRef, useState } from "react";
import type { ReactNode } from "react";

import { KeyholeUnlockCard } from "@/components/examples/keyhole-unlock";
import { MagicLinkCard } from "@/components/examples/magic-link";
import { SmsCodeCard } from "@/components/examples/sms-code";
import { SocialSignInCard } from "@/components/examples/social-sign-in";

interface StandardMethod {
	id: string;
	index: string;
	label: string;
	plugin: string;
	summary: string;
	card: ReactNode;
}

const METHODS: readonly StandardMethod[] = [
	{
		id: "passwords",
		index: "01.3",
		label: "Passwords & breach check",
		plugin: "haveIBeenPwned()",
		summary: "Email and password with breached passwords refused on submit.",
		card: (
			<KeyholeUnlockCard
				index="01.3"
				title="Passwords"
				description="Email and password with breached credentials refused automatically through Have I Been Pwned."
				href="/docs/authentication/email-password"
			/>
		),
	},
	{
		id: "magic-link",
		index: "01.4",
		label: "Magic links",
		plugin: "magicLink()",
		summary: "Single-use email links, valid for five minutes by default.",
		card: (
			<MagicLinkCard
				index="01.4"
				title="Magic links"
				description="Single-use sign-in links delivered by email, expiring after five minutes by default."
				href="/docs/plugins/magic-link"
			/>
		),
	},
	{
		id: "codes",
		index: "01.5",
		label: "Email & SMS codes",
		plugin: "emailOTP() · phoneNumber()",
		summary: "Six-digit sign-in and verification codes by email or text.",
		card: (
			<SmsCodeCard
				index="01.5"
				title="Email & SMS codes"
				description="Six-digit verification and sign-in codes over email or text message."
				href="/docs/plugins/email-otp"
			/>
		),
	},
	{
		id: "social",
		index: "01.6",
		label: "35+ OAuth providers",
		plugin: "socialProviders",
		summary: "GitHub, Google, Apple, and 30+ more linked to one user record.",
		card: (
			<SocialSignInCard
				index="01.6"
				title="35+ OAuth providers"
				description="GitHub, Google, Apple, Microsoft, Discord, and 30+ more—linked cleanly to a single user record."
				href="/docs/concepts/oauth"
			/>
		),
	},
];

/**
 * Interactive 2-column selector rack that consolidates the four standard sign-in methods
 * (`01.3`–`01.6`) without stretching or stacking four extra full-size cards in Chapter 01.
 */
export function SignInMethodsRack() {
	const baseId = useId();
	const [activeId, setActiveId] = useState(METHODS[0].id);
	const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
	const active = METHODS.find((m) => m.id === activeId) ?? METHODS[0];

	const selectByIndex = (nextIndex: number) => {
		const wrapped = (nextIndex + METHODS.length) % METHODS.length;
		const target = METHODS[wrapped];
		if (!target) return;
		setActiveId(target.id);
		tabRefs.current[wrapped]?.focus();
	};

	return (
		<div className="grid grid-cols-2 items-stretch gap-4 max-[900px]:grid-cols-1">
			<div className="flex flex-col justify-between gap-4 rounded-surface border border-line bg-surface p-6 max-[900px]:p-5">
				<div className="grid gap-1.5">
					<p className="voice text-micro tracking-[0.1em] text-ink-3 uppercase">
						01.3–01.6 · Every standard method, built in
					</p>
					<p className="text-sm leading-body text-ink-2">
						Select a sign-in method to preview how Entro Auth handles it out of
						the box.
					</p>
				</div>
				<div
					role="tablist"
					aria-label="Standard sign-in methods"
					aria-orientation="vertical"
					className="grid gap-1.5"
				>
					{METHODS.map((method, i) => {
						const selected = method.id === active.id;
						const tabId = `${baseId}-tab-${method.id}`;
						const panelId = `${baseId}-panel-${method.id}`;
						return (
							<button
								key={method.id}
								ref={(node) => {
									tabRefs.current[i] = node;
								}}
								id={tabId}
								type="button"
								role="tab"
								aria-selected={selected}
								aria-controls={panelId}
								tabIndex={selected ? 0 : -1}
								onClick={() => setActiveId(method.id)}
								onKeyDown={(event) => {
									if (event.key === "ArrowDown" || event.key === "ArrowRight") {
										event.preventDefault();
										selectByIndex(i + 1);
									} else if (
										event.key === "ArrowUp" ||
										event.key === "ArrowLeft"
									) {
										event.preventDefault();
										selectByIndex(i - 1);
									} else if (event.key === "Home") {
										event.preventDefault();
										selectByIndex(0);
									} else if (event.key === "End") {
										event.preventDefault();
										selectByIndex(METHODS.length - 1);
									}
								}}
								className={
									selected
										? "grid min-h-12 w-full cursor-pointer grid-cols-[40px_1fr_auto] items-baseline gap-x-3 gap-y-0.5 rounded-card border border-line-strong bg-hover px-3.5 py-2.5 text-left text-ink transition-colors duration-fast focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-[500px]:grid-cols-[36px_1fr]"
										: "grid min-h-12 w-full cursor-pointer grid-cols-[40px_1fr_auto] items-baseline gap-x-3 gap-y-0.5 rounded-card border border-transparent bg-transparent px-3.5 py-2.5 text-left text-ink-2 transition-colors duration-fast hover:bg-hover/60 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-[500px]:grid-cols-[36px_1fr]"
								}
							>
								<span className="voice text-micro text-record">
									{method.index}
								</span>
								<span className="grid gap-0.5">
									<span className="text-sm font-medium text-ink">
										{method.label}
									</span>
									<span className="text-xs leading-body text-ink-2">
										{method.summary}
									</span>
								</span>
								<code className="voice rounded-chip border border-line bg-inset px-1.5 py-0.5 text-[11px] text-ink-2 max-[500px]:hidden">
									{method.plugin}
								</code>
							</button>
						);
					})}
				</div>
			</div>
			<div
				key={active.id}
				id={`${baseId}-panel-${active.id}`}
				role="tabpanel"
				aria-labelledby={`${baseId}-tab-${active.id}`}
				className="min-w-0"
			>
				{active.card}
			</div>
		</div>
	);
}

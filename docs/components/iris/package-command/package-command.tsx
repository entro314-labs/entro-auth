"use client";

import {
	AnimatePresence,
	LayoutGroup,
	motion,
	useReducedMotion,
} from "motion/react";
import { useId, useSyncExternalStore } from "react";

import { CopyButton } from "../copy-button/copy-button";
import { motionTokens } from "../lib/motion-tokens";
import { cn } from "../lib/utils";

export const packageManagers = ["pnpm", "npm", "yarn", "bun"] as const;
export type PackageManager = (typeof packageManagers)[number];

export interface PackageCommandProps {
	/** The command as npm writes it: `npm install …`, `npx …`, `npm create …` or `npm run …`. */
	command: string;
	/** Commands to use instead of the converted ones, for managers whose form differs. */
	commands?: Partial<Record<PackageManager, string>>;
	/** Managers offered, in order. */
	managers?: readonly PackageManager[];
	/** Accessible name of the manager switch. */
	label?: string;
	className?: string;
}

/**
 * The npm form of a command in every package manager's own words. Commands that need no change
 * (plain scripts, other tools) come back as they are.
 */
export function convertNpmCommand(
	command: string,
): Record<PackageManager, string> {
	const same = { pnpm: command, npm: command, yarn: command, bun: command };
	// A global install is `yarn global add` in Yarn, not `yarn add -g`; the flag may sit anywhere.
	const globalFlag = /(?:^|\s)(?:-g|--global)(?=\s|$)/g;
	const install = /^npm (?:install|i)(\s.*)$/.exec(command);
	if (install?.[1] && globalFlag.test(install[1])) {
		const packages = install[1].replace(globalFlag, "").trim();
		return {
			...same,
			pnpm: `pnpm add -g ${packages}`,
			yarn: `yarn global add ${packages}`,
			bun: `bun add -g ${packages}`,
		};
	}
	if (command.startsWith("npm install"))
		return {
			...same,
			pnpm: command.replace("npm install", "pnpm add"),
			yarn: command.replace("npm install", "yarn add"),
			bun: command.replace("npm install", "bun add"),
		};
	// Checked before plain npx: `npx create-next-app` is `pnpm create next-app`.
	if (command.startsWith("npx create-"))
		return {
			...same,
			pnpm: command.replace("npx create-", "pnpm create "),
			yarn: command.replace("npx create-", "yarn create "),
			bun: command.replace("npx", "bunx --bun"),
		};
	if (command.startsWith("npm create"))
		return {
			...same,
			pnpm: command.replace("npm create", "pnpm create"),
			yarn: command.replace("npm create", "yarn create"),
			bun: command.replace("npm create", "bun create"),
		};
	if (command.startsWith("npx "))
		return {
			...same,
			pnpm: command.replace("npx", "pnpm dlx"),
			yarn: command.replace("npx", "yarn dlx"),
			bun: command.replace("npx", "bunx --bun"),
		};
	if (command.startsWith("npm run"))
		return {
			...same,
			pnpm: command.replace("npm run", "pnpm"),
			yarn: command.replace("npm run", "yarn"),
			bun: command.replace("npm run", "bun"),
		};
	return same;
}

const KEY = "iris-package-manager";
const EVENT = "iris-package-manager";
const isManager = (value: unknown): value is PackageManager =>
	(packageManagers as readonly unknown[]).includes(value);

/** One choice for the whole page, remembered in this browser and kept in step across tabs. */
const subscribe = (notify: () => void) => {
	window.addEventListener(EVENT, notify);
	window.addEventListener("storage", notify);
	return () => {
		window.removeEventListener(EVENT, notify);
		window.removeEventListener("storage", notify);
	};
};
const read = (): PackageManager | null => {
	try {
		const stored = localStorage.getItem(KEY);
		return isManager(stored) ? stored : null;
	} catch {
		return null; // Storage blocked (private mode, site data off): fall back to the first manager.
	}
};
const choose = (manager: PackageManager) => {
	try {
		localStorage.setItem(KEY, manager);
	} catch {
		// Not remembered when storage is blocked; the choice still applies on this page.
	}
	window.dispatchEvent(new Event(EVENT));
};

const { duration, ease, spring } = motionTokens;

/**
 * A command line with a switch between pnpm, npm, yarn and bun and a copy button. Picking a manager
 * changes every package command on the page and is remembered; the server renders npm.
 */
export function PackageCommand({
	command,
	commands,
	managers = packageManagers,
	label = "Package manager",
	className,
}: PackageCommandProps) {
	const id = useId();
	const reduced = useReducedMotion() ?? false;
	const stored = useSyncExternalStore(subscribe, read, () => null);
	const fallback: PackageManager = managers.includes("npm")
		? "npm"
		: (managers[0] ?? "npm");
	const manager = stored && managers.includes(stored) ? stored : fallback;
	const shown = { ...convertNpmCommand(command), ...commands }[manager];

	return (
		<div
			className={cn(
				"min-w-0 overflow-hidden rounded-panel border border-line bg-surface text-ink",
				className,
			)}
		>
			<div className="flex items-center justify-between gap-2 border-b border-line-soft py-1.5 pr-1.5 pl-2">
				<LayoutGroup id={id}>
					<div role="radiogroup" aria-label={label} className="flex gap-0.5">
						{managers.map((entry) => {
							const on = entry === manager;
							return (
								<button
									key={entry}
									type="button"
									role="radio"
									aria-checked={on}
									tabIndex={on ? 0 : -1}
									onClick={() => choose(entry)}
									onKeyDown={(event) => {
										const step =
											event.key === "ArrowRight" || event.key === "ArrowDown"
												? 1
												: event.key === "ArrowLeft" || event.key === "ArrowUp"
													? -1
													: 0;
										if (!step) return;
										event.preventDefault();
										const at = managers.indexOf(entry);
										const next =
											managers[(at + step + managers.length) % managers.length];
										if (!next) return;
										choose(next);
										const group = event.currentTarget.parentElement;
										requestAnimationFrame(() =>
											group
												?.querySelector<HTMLButtonElement>(
													`[data-manager="${next}"]`,
												)
												?.focus(),
										);
									}}
									data-manager={entry}
									className={cn(
										"relative h-7 cursor-pointer rounded-button border-0 bg-transparent px-2.5 font-code text-xs transition-colors duration-fast ease-standard motion-reduce:transition-none",
										on ? "text-ink" : "text-ink-2 hover:text-ink",
									)}
								>
									{on ? (
										<motion.span
											layoutId="manager"
											className="absolute inset-0 rounded-[inherit] bg-hover"
											transition={reduced ? { duration: 0 } : spring.morph}
											aria-hidden="true"
										/>
									) : null}
									<span className="relative">{entry}</span>
								</button>
							);
						})}
					</div>
				</LayoutGroup>
				<CopyButton value={shown} iconOnly label="Copy command" />
			</div>
			<pre className="m-0 overflow-x-auto px-4 py-3 font-code text-label leading-6">
				<span className="text-ink-3 select-none" aria-hidden="true">
					${" "}
				</span>
				<span className="relative inline-grid">
					<AnimatePresence initial={false} mode="popLayout">
						<motion.code
							key={shown}
							className="[grid-area:1/1]"
							initial={
								reduced
									? { opacity: 0 }
									: {
											opacity: 0,
											y: 4,
											filter: `blur(${motionTokens.blur.subtle}px)`,
										}
							}
							animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
							exit={
								reduced
									? { opacity: 0, transition: { duration: 0 } }
									: {
											opacity: 0,
											y: -4,
											transition: { duration: duration.instant },
										}
							}
							transition={
								reduced
									? { duration: 0 }
									: { duration: duration.fast, ease: [...ease.enter] }
							}
						>
							{shown}
						</motion.code>
					</AnimatePresence>
				</span>
			</pre>
		</div>
	);
}

export default PackageCommand;

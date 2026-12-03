"use client";

import { CircleCheck, CircleX, Info, TriangleAlert } from "lucide-react";
import { motion, useInView, useReducedMotion } from "motion/react";
import {
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import type { FormEvent, KeyboardEvent, ReactNode } from "react";

import { motionTokens } from "../lib/motion-tokens";
import { cn } from "../lib/utils";

/** The colour and default glyph of a status line. */
export type TerminalTone = "success" | "warning" | "danger" | "info";

/**
 * One line of a terminal transcript. A `command` follows the prompt, `output` is plain text, and a
 * `status` line carries a tone and a glyph, so its state reads without colour. `delay` is how long
 * to wait, in ms, after the previous line.
 */
export type TerminalLine =
	| { kind: "command"; text: string; delay?: number }
	| { kind: "output"; text: string; delay?: number }
	| {
			kind: "status";
			text: string;
			tone: TerminalTone;
			icon?: ReactNode;
			delay?: number;
	  };

/** What a command prints: fixed lines, or lines built from the words typed after the command name. */
export type TerminalCommand = string[] | ((args: string[]) => string[]);

export interface TerminalProps {
	/** Text in the title bar, and the name of the output log. */
	title?: string;
	/** Prompt shown before every command, such as "~/capydb $". */
	prompt?: string;
	/** The transcript, typed out once, line by line, the first time the terminal scrolls into view. */
	lines?: TerminalLine[];
	/**
	 * Makes the terminal interactive: once the transcript has played, an input line runs these
	 * commands. Keys are command names. `help` (listing the names) and `clear` are built in unless
	 * you define them.
	 */
	commands?: Record<string, TerminalCommand>;
	/** Accessible name of the input line. */
	inputLabel?: string;
	/**
	 * Fixed height of the body, in px or any CSS length. The body scrolls and follows the newest
	 * line. Grows with its content when unset.
	 */
	height?: number | string;
	className?: string;
}

type Entry = TerminalLine & { key: string };

const demoLines: TerminalLine[] = [
	{ kind: "command", text: "capydb projects list" },
	{ kind: "output", text: "NAME   POSTGRES  PLAN  STATE", delay: 520 },
	{ kind: "output", text: "shop   17        Ship  Ready" },
	{ kind: "output", text: "api    17        Ship  Ready" },
	{ kind: "output", text: "blog   16        Vibe  Paused" },
	{
		kind: "command",
		text: "capydb preview create --mode clone --name pr-142",
		delay: 900,
	},
	{
		kind: "output",
		text: "Created preview pr-142 for project shop",
		delay: 1100,
	},
	{
		kind: "status",
		tone: "success",
		text: "Cell ready in eu-north-1 · Postgres 17",
	},
	{ kind: "command", text: "capydb backups list", delay: 900 },
	{
		kind: "status",
		tone: "success",
		text: "Nightly · 02:00 · 3.1 GiB · Verified",
		delay: 600,
	},
	{
		kind: "status",
		tone: "warning",
		text: "Before migration 0042 · Verification pending",
	},
];

/**
 * Default pause before a line, by kind, when the line sets no `delay`. The first line appears at
 * once.
 */
const pause = { command: 700, output: 160, status: 360 } as const;
const toneClass: Record<TerminalTone, string> = {
	success: "text-green",
	warning: "text-orange",
	danger: "text-red",
	info: "text-accent-ink",
};
const glyphs: Record<TerminalTone, ReactNode> = {
	success: <CircleCheck size={14} strokeWidth={2} />,
	warning: <TriangleAlert size={14} strokeWidth={2} />,
	danger: <CircleX size={14} strokeWidth={2} />,
	info: <Info size={14} strokeWidth={2} />,
};

const subscribeHydration = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;
/**
 * Matches the stylesheet fallback: scripts that arrive later than this find the transcript already
 * shown, so it stays put.
 */
const FALLBACK_MS = 2400;
const lateBoot =
	typeof window !== "undefined" && performance.now() > FALLBACK_MS;
const enter = [...motionTokens.ease.enter] as [number, number, number, number];
/**
 * Server rendered lines start hidden; if scripts are late, the stylesheet shows them after 2.4s.
 * Dropped on hydration.
 */
const PENDING = "animate-terminal-settle motion-reduce:animate-none";
/**
 * Lines keep their spaces so columns line up, and wrap like a terminal: a long command continues
 * under its prompt.
 */
const lineClass = "min-w-0 whitespace-pre-wrap wrap-break-word";

function delayOf(line: TerminalLine | undefined, index: number) {
	if (!line || index === 0) return 0;
	return line.delay ?? pause[line.kind];
}

/**
 * The names Tab completes and `help` lists: the consumer's commands plus the built-ins they did not
 * replace.
 */
function commandNames(commands: Record<string, TerminalCommand>) {
	return [...new Set([...Object.keys(commands), "help", "clear"])];
}

/** The longest start every match shares, so Tab can fill in as much as is certain. */
function sharedStart(words: string[]) {
	return words.reduce((common, word) => {
		let end = 0;
		while (end < common.length && common[end] === word[end]) end++;
		return common.slice(0, end);
	});
}

/**
 * A terminal window: a title bar with three neutral window dots, then a monospace transcript of
 * commands, output and status lines. The transcript types out once, line by line, when the terminal
 * scrolls into view, with a caret blinking after the latest command until it ends; it never loops.
 * With reduced motion every line is there from the start. Pass `commands` to add an input line
 * afterwards, with history on the arrow keys, Tab completion, `help` and `clear`.
 */
export function Terminal({
	title = "capydb",
	prompt = "~/capydb $",
	lines = demoLines,
	commands,
	inputLabel = "Command",
	height,
	className,
}: TerminalProps) {
	const rootRef = useRef<HTMLDivElement>(null);
	const bodyRef = useRef<HTMLDivElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const inView = useInView(rootRef, { once: true, amount: 0.3 });
	const hydrated = useSyncExternalStore(
		subscribeHydration,
		clientSnapshot,
		serverSnapshot,
	);
	const [serverRendered] = useState(!hydrated);
	const reduced = useReducedMotion() ?? false;
	const instant = hydrated && (reduced || (serverRendered && lateBoot));
	const [played, setPlayed] = useState(0);
	const shown = instant ? lines.length : played;
	const done = shown >= lines.length;
	const [extra, setExtra] = useState<Entry[]>([]);
	const [cleared, setCleared] = useState(false);
	const [input, setInput] = useState("");
	const history = useRef<string[]>([]);
	const historyAt = useRef(0);
	const nextKey = useRef(0);

	// Reveal the next line after its pause. Starts when the terminal is first in view and stops at the last line.
	useEffect(() => {
		if (hydrated && !instant && inView && played < lines.length) {
			const timer = setTimeout(
				() => setPlayed((count) => count + 1),
				delayOf(lines[played], played),
			);
			return () => clearTimeout(timer);
		}
		return;
	}, [hydrated, instant, inView, played, lines]);

	// After every render, keep the newest visible line in view inside a fixed-height body. Lines still to come already hold their space.
	useLayoutEffect(() => {
		const body = bodyRef.current;
		if (!body || body.scrollHeight <= body.clientHeight) return;
		const visible = body.querySelectorAll<HTMLElement>("[data-shown]");
		// A NodeList has no .at().
		// oxlint-disable-next-line unicorn/prefer-at
		const last = visible[visible.length - 1];
		const bottom = done
			? body.scrollHeight
			: last
				? last.offsetTop + last.offsetHeight + 16
				: 0;
		body.scrollTop = Math.max(0, bottom - body.clientHeight);
	});

	const transcript: Entry[] = cleared
		? []
		: lines.map((line, index) => ({ ...line, key: `line-${index}` }));
	const entries = [...transcript, ...extra];
	const interactive = commands !== undefined;
	let caretAt = -1;
	if (!done)
		for (let index = 0; index < shown; index++)
			if (lines[index]?.kind === "command") caretAt = index;

	const add = (next: TerminalLine[]) =>
		setExtra((current) => [
			...current,
			...next.map((line) => ({ ...line, key: `run-${nextKey.current++}` })),
		]);

	function run(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!commands) return;
		const typed = input.trim();
		setInput("");
		if (typed) history.current.push(typed);
		historyAt.current = history.current.length;
		const [name = "", ...args] = typed.split(/\s+/);
		const echo: TerminalLine = { kind: "command", text: typed };
		const command = name ? commands[name] : undefined;
		if (command) {
			add([
				echo,
				...(Array.isArray(command) ? command : command(args)).map(textLine),
			]);
			return;
		}
		if (name === "clear") {
			setCleared(true);
			setExtra([]);
			return;
		}
		if (name === "help") {
			add([
				echo,
				textLine("Commands:"),
				...commandNames(commands).map((n) => textLine(`  ${n}`)),
			]);
			return;
		}
		if (!name) {
			add([echo]);
			return;
		}
		add([
			echo,
			{ kind: "status", tone: "danger", text: `Command not found: ${name}` },
			textLine("Type help to list the commands."),
		]);
	}

	function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
		if (!commands) return;
		if (event.key === "ArrowUp" || event.key === "ArrowDown") {
			const past = history.current;
			if (!past.length) return;
			event.preventDefault();
			const at = Math.min(
				past.length,
				Math.max(0, historyAt.current + (event.key === "ArrowUp" ? -1 : 1)),
			);
			historyAt.current = at;
			setInput(past[at] ?? "");
			return;
		}
		// Tab completes a command name. With nothing to complete it moves focus as usual, so the input never traps the keyboard.
		if (event.key === "Tab" && !event.shiftKey && input && !/\s/.test(input)) {
			const matches = commandNames(commands).filter((n) => n.startsWith(input));
			if (!matches.length) return;
			const completed =
				matches.length === 1 ? `${matches[0]} ` : sharedStart(matches);
			if (completed === input) return;
			event.preventDefault();
			setInput(completed);
		}
	}

	function focusInput() {
		// A click that ends a text selection keeps the selection instead of moving focus.
		if (!interactive || !done || window.getSelection()?.toString()) return;
		inputRef.current?.focus({ preventScroll: true });
	}

	return (
		<div
			ref={rootRef}
			className={cn(
				"w-full max-w-full min-w-0 overflow-hidden rounded-panel border border-line bg-surface font-code text-ink shadow-card",
				interactive &&
					"transition-[border-color] duration-fast ease-standard focus-within:border-ink motion-reduce:transition-none",
				className,
			)}
		>
			<div className="flex h-10 items-center gap-3 border-b border-line-soft px-4">
				<span className="flex flex-none gap-1.5" aria-hidden="true">
					<span className="size-2.5 rounded-full bg-line-strong" />
					<span className="size-2.5 rounded-full bg-line-strong" />
					<span className="size-2.5 rounded-full bg-line-strong" />
				</span>
				<span className="min-w-0 truncate font-body text-xs font-medium text-ink-2">
					{title}
				</span>
			</div>
			{/* Clicking anywhere in the body focuses the input line; the input itself is the keyboard path. */}
			{/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- a pointer shortcut to the input, which is focusable on its own */}
			<div
				ref={bodyRef}
				className={cn(
					"relative overflow-y-auto overscroll-contain p-4 text-label leading-relaxed [font-variant-ligatures:none]",
					interactive && done && "cursor-text",
				)}
				style={height !== undefined ? { height } : undefined}
				onClick={focusInput}
			>
				<div
					role="log"
					aria-live="polite"
					aria-label={`${title} output`}
					// oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a fixed-height log scrolls, so keyboard users can focus it to scroll
					tabIndex={height !== undefined && !interactive ? 0 : undefined}
				>
					{entries.map((entry, index) => {
						const fromTranscript = !cleared && index < lines.length;
						const visible = !fromTranscript || index < shown;
						return (
							<motion.div
								key={entry.key}
								data-shown={visible ? "" : undefined}
								className={cn(
									lineClass,
									entry.kind === "output" && "text-ink-2",
									entry.kind === "status" &&
										cn("flex gap-2", toneClass[entry.tone]),
									fromTranscript &&
										"motion-reduce:transform-none! motion-reduce:opacity-100!",
									fromTranscript && !hydrated && PENDING,
								)}
								initial={fromTranscript ? { opacity: 0, y: 4 } : { opacity: 0 }}
								animate={visible ? { opacity: 1, y: 0 } : { opacity: 0, y: 4 }}
								transition={
									instant || reduced
										? { duration: 0 }
										: { duration: motionTokens.duration.standard, ease: enter }
								}
							>
								{entry.kind === "command" && (
									<span className="text-ink-3 select-none">{`${prompt} `}</span>
								)}
								{entry.kind === "status" && (
									<span
										className="flex h-lh flex-none items-center"
										aria-hidden="true"
									>
										{entry.icon ?? glyphs[entry.tone]}
									</span>
								)}
								<span className="min-w-0">
									{entry.text}
									{index === caretAt && (
										<span
											className="ml-1 inline-block h-[1.15em] w-[0.6em] translate-y-[0.2em] animate-terminal-caret bg-ink-2 motion-reduce:animate-none"
											aria-hidden="true"
										/>
									)}
								</span>
							</motion.div>
						);
					})}
				</div>
				{interactive && (
					<form
						className={cn(
							lineClass,
							"flex items-baseline gap-2",
							!done && "invisible",
						)}
						onSubmit={run}
						inert={!done}
					>
						<span
							className="flex-none text-ink-3 select-none"
							aria-hidden="true"
						>
							{prompt}
						</span>
						<input
							ref={inputRef}
							type="text"
							value={input}
							onChange={(event) => setInput(event.target.value)}
							onKeyDown={onKeyDown}
							aria-label={inputLabel}
							autoComplete="off"
							autoCapitalize="off"
							autoCorrect="off"
							spellCheck={false}
							enterKeyHint="send"
							className="m-0 min-w-0 flex-1 border-0 bg-transparent p-0 font-code text-[length:inherit] leading-[inherit] text-ink caret-accent outline-none"
						/>
					</form>
				)}
			</div>
		</div>
	);
}

function textLine(text: string): TerminalLine {
	return { kind: "output", text };
}

export default Terminal;

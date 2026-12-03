"use client";

import { ArrowRight, Bell, Check, ChevronDown } from "lucide-react";
import {
	AnimatePresence,
	motion,
	useAnimate,
	useReducedMotion,
} from "motion/react";
import type { Transition, Variants } from "motion/react";
import Image from "next/image";
import type { StaticImageData } from "next/image";
import {
	useCallback,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
} from "react";
import type { FocusEvent, FormEvent, KeyboardEvent } from "react";

import { Button } from "../../button/button";
import { CopyButton } from "../../copy-button/copy-button";
import { motionTokens } from "../../lib/motion-tokens";
import { cn } from "../../lib/utils";

export type ChangelogKind = "new" | "improved" | "fixed";
type Kind = ChangelogKind;
export type ChangelogMedia =
	| {
			type: "photo";
			src: StaticImageData | string;
			alt: string;
			caption: string;
			/** Pixel size, needed when `src` is a URL rather than an imported image. */ width?: number;
			height?: number;
	  }
	| { type: "code"; file: string; code: string };
type Media = ChangelogMedia;
export interface ChangelogEntry {
	id: string;
	month: string;
	date: string;
	iso: string;
	version: string;
	kind: Kind;
	title: string;
	summary: string;
	details: string[];
	media?: Media;
}
export interface ChangelogMonth {
	key: string;
	label: string;
	short: string;
}
type Entry = ChangelogEntry;
type Month = ChangelogMonth;

const kinds: Array<{ id: Kind; label: string }> = [
	{ id: "new", label: "New" },
	{ id: "improved", label: "Improved" },
	{ id: "fixed", label: "Fixed" },
];

/**
 * Sample pictures are one flat inline SVG of panels in muted blue-grey, so the block installs
 * without image files.
 */
const art = {
	src: "data:image/svg+xml,%3Csvg class='iris-placeholder' xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 750'%3E%3Crect width='1200' height='750' fill='%23e3e8f0'/%3E%3Crect x='80' y='80' width='300' height='590' rx='18' fill='%23cdd5e1'/%3E%3Crect x='420' y='80' width='700' height='270' rx='18' fill='%23d6dde8'/%3E%3Crect x='420' y='390' width='330' height='280' rx='18' fill='%23bcc7d6'/%3E%3Crect x='790' y='390' width='330' height='280' rx='18' fill='%23c6cfdc'/%3E%3C/svg%3E",
	width: 1200,
	height: 750,
};

const exampleMonths: Month[] = [
	{ key: "2026-09", label: "September 2026", short: "Sep" },
	{ key: "2026-08", label: "August 2026", short: "Aug" },
	{ key: "2026-07", label: "July 2026", short: "Jul" },
	{ key: "2026-06", label: "June 2026", short: "Jun" },
];

const envSnippet = `# Pooled, for the app
DATABASE_URL="postgres://app:****@shop.capydb.example:6432/shop?sslmode=verify-full"

# Direct, for migrations
DIRECT_URL="postgres://app:****@shop.capydb.example:5432/shop?sslmode=verify-full"`;

const indexSnippet = `create index concurrently orders_customer_id_idx
  on orders (customer_id);`;

const exampleEntries: Entry[] = [
	{
		id: "postgres-18",
		month: "2026-09",
		date: "18 Sep",
		iso: "2026-09-18",
		version: "1.4.0",
		kind: "new",
		title: "Postgres 18, first class",
		summary:
			"New projects can run Postgres 18 next to 16 and 17, which stays the default.",
		details: [
			"Pick 16, 17 or 18 when you create a project.",
			"Postgres 19 is available in beta.",
			"A preview database runs the same version as its project.",
		],
		media: {
			type: "photo",
			...art,
			alt: "Project settings with a Postgres version picker",
			caption: "Choosing the Postgres version for a new project",
		},
	},
	{
		id: "pause-when-idle",
		month: "2026-09",
		date: "18 Sep",
		iso: "2026-09-18",
		version: "1.4.0",
		kind: "improved",
		title: "Pause when idle, and confirmation before destructive work",
		summary:
			"A project pauses after 5 min without connections, and delete and restore ask before they start.",
		details: [
			"A paused project wakes on the next connection, in 308 ms at p50.",
			"Delete and restore show what they will change and wait for your confirmation.",
		],
	},
	{
		id: "restore-labels",
		month: "2026-09",
		date: "9 Sep",
		iso: "2026-09-09",
		version: "1.3.2",
		kind: "fixed",
		title: "Restore points keep their label",
		summary:
			"A restore point taken before a migration no longer loses its name once it is verified.",
		details: [
			"Labels such as Restore point before migration 0042 now stay as written.",
			"Affected restore points were renamed back on 9 Sep.",
		],
	},
	{
		id: "rotate-credentials",
		month: "2026-09",
		date: "2 Sep",
		iso: "2026-09-02",
		version: "1.3.0",
		kind: "new",
		title: "Rotate credentials from the project page",
		summary:
			"Issue a new password for a project and get fresh direct and pooled connection strings.",
		details: [
			"The project shows Rotating credentials until the new password is live.",
			"Both connection strings verify the server certificate.",
		],
		media: { type: "code", file: ".env", code: envSnippet },
	},
	{
		id: "verified-tls",
		month: "2026-08",
		date: "26 Aug",
		iso: "2026-08-26",
		version: "1.2.0",
		kind: "new",
		title: "Verified TLS, warm previews, and published benchmarks",
		summary:
			"Connections verify the server certificate, previews start warm, and our benchmark numbers are public.",
		details: [
			"Wake time is 308 ms at p50 and 358 ms at worst.",
			"2,301 transactions per second at 32 clients.",
		],
		media: {
			type: "photo",
			...art,
			alt: "Benchmark page with wake time and throughput panels",
			caption: "The published benchmarks, measured in EU North",
		},
	},
	{
		id: "warm-previews",
		month: "2026-08",
		date: "26 Aug",
		iso: "2026-08-26",
		version: "1.2.0",
		kind: "improved",
		title: "Previews are ready in seconds",
		summary:
			"A 256 MB preview database is ready in 10.2 s, a 1 GB one in 15.6 s.",
		details: [
			"Pick Empty or Clone when you create a preview.",
			"Each preview shows when it expires, such as Ready, expires in 18 h.",
		],
	},
	{
		id: "resume-first-query",
		month: "2026-08",
		date: "14 Aug",
		iso: "2026-08-14",
		version: "1.1.3",
		kind: "fixed",
		title: "Paused projects resume on the first query",
		summary:
			"A query to a paused project no longer failed while its cell was resuming.",
		details: [
			"The project shows Resuming until it accepts connections.",
			"The first query waits for the wake instead of failing.",
		],
	},
	{
		id: "verified-backups",
		month: "2026-08",
		date: "5 Aug",
		iso: "2026-08-05",
		version: "1.1.0",
		kind: "improved",
		title: "Every backup shows its verification",
		summary: "The backups list says whether each nightly backup was verified.",
		details: [
			"Backups read Verified, Verification pending, Verification failed or Not verified.",
			"For example: Nightly, 02:00, 3.1 GiB, Completed, Verified.",
		],
	},
	{
		id: "ephemeral",
		month: "2026-07",
		date: "22 Jul",
		iso: "2026-07-22",
		version: "1.0.0",
		kind: "new",
		title: "Ephemeral databases for coding agents",
		summary:
			"An agent can create a database after one approval. Claim it within 72 h to keep it.",
		details: [
			"Ephemeral databases run Postgres 18.",
			"An unclaimed database is deleted after 72 h.",
		],
		media: {
			type: "photo",
			...art,
			alt: "An ephemeral database card with a claim button",
			caption: "ephemeral-7f3a91c2, with 72 h left to claim",
		},
	},
	{
		id: "preview-storage",
		month: "2026-07",
		date: "10 Jul",
		iso: "2026-07-10",
		version: "0.9.1",
		kind: "fixed",
		title: "Previews no longer count against project storage",
		summary:
			"A clone preview was added to its project's storage meter. Now it has its own.",
		details: [
			"shop shows 4.2 GiB of 10 GiB, and pr-142 shows its 1.0 GiB separately.",
			"Projects that showed as full were corrected on 10 Jul.",
		],
	},
	{
		id: "index-advisor",
		month: "2026-07",
		date: "3 Jul",
		iso: "2026-07-03",
		version: "0.9.0",
		kind: "improved",
		title: "Index advisor",
		summary: "The project page suggests indexes your queries are missing.",
		details: [
			"Each suggestion comes with the statement to run.",
			"Run it yourself, or copy it into a migration.",
		],
		media: { type: "code", file: "Suggested index", code: indexSnippet },
	},
	{
		id: "one-postgres-per-cell",
		month: "2026-06",
		date: "24 Jun",
		iso: "2026-06-24",
		version: "0.8.0",
		kind: "new",
		title: "One Postgres per cell",
		summary: "Every project now runs in its own isolated database cell.",
		details: [
			"Each cell has its own direct and pooled connection strings.",
			"Backups and restore points belong to one project.",
		],
		media: {
			type: "photo",
			...art,
			alt: "A grid of database cells with one highlighted",
			caption: "Each project in its own cell on the grid",
		},
	},
	{
		id: "import-encoding",
		month: "2026-06",
		date: "12 Jun",
		iso: "2026-06-12",
		version: "0.7.2",
		kind: "fixed",
		title: "Imports keep accented names",
		summary:
			"Importing a dump no longer replaced letters such as é and ø in text columns.",
		details: [
			"The project shows Importing until every table is loaded.",
			"Re-run any import made since 0.7.0.",
		],
	},
	{
		id: "eight-languages",
		month: "2026-06",
		date: "3 Jun",
		iso: "2026-06-03",
		version: "0.7.0",
		kind: "improved",
		title: "The dashboard in eight languages",
		summary:
			"Pick one of 8 languages for the dashboard. English stays the default.",
		details: [
			"Change the language from your account menu.",
			"New accounts start in English.",
		],
		media: {
			type: "photo",
			...art,
			alt: "The account menu with a language list",
			caption: "Choosing a language in the account menu",
		},
	},
];

/* Layout steps follow the viewport: below 640 px the header stacks and each row puts its date above the text; below 480 px the month bar drops its counts. */
const mono = "font-code tracking-normal";
/**
 * Each kind sets the colour of its dot (`--kind`), of its filled filter mark (`--mark`) and of the
 * tick on that mark (`--tick`).
 */
const kindColors: Record<Kind, string> = {
	new: "[--kind:var(--accent)] [--mark:var(--accent)] [--tick:var(--on-accent)]",
	improved: "[--kind:var(--ink-3)] [--mark:var(--page)] [--tick:var(--ink)]",
	fixed: "[--kind:var(--green)] [--mark:var(--green)] [--tick:var(--page)]",
};

const blurSoft = `blur(${motionTokens.blur.soft}px)`;
const blurSubtle = `blur(${motionTokens.blur.subtle}px)`;
const none = "blur(0px)";
const instant: Transition = { duration: 0 };
const exitSpring: Transition = motionTokens.spring.snappy;

/** Values rise when they grow and fall when they shrink; the outgoing value leaves the opposite way. */
const roll: Variants = {
	enter: (direction: number) => ({
		opacity: 0,
		y: `${direction * 55}%`,
		filter: blurSubtle,
	}),
	center: { opacity: 1, y: "0%", filter: none },
	exit: (direction: number) => ({
		opacity: 0,
		y: `${direction * -55}%`,
		filter: blurSubtle,
	}),
};
const rise: Variants = {
	enter: (direction: number) => ({
		opacity: 0,
		y: direction * 14,
		filter: blurSoft,
	}),
	center: { opacity: 1, y: 0, filter: none },
	exit: (direction: number) => ({
		opacity: 0,
		y: direction * -14,
		filter: blurSoft,
		transition: {
			duration: motionTokens.duration.exit,
			ease: [...motionTokens.ease.standard],
		},
	}),
};

function RollingNumber({ value, reduce }: { value: number; reduce: boolean }) {
	const [state, setState] = useState({ value, direction: 1 });
	if (state.value !== value)
		setState({ value, direction: value > state.value ? 1 : -1 });
	return (
		<span className="relative inline-flex overflow-hidden tabular-nums [&>span]:inline-block">
			<AnimatePresence
				mode="popLayout"
				initial={false}
				custom={state.direction}
			>
				<motion.span
					key={value}
					custom={state.direction}
					variants={roll}
					initial="enter"
					animate="center"
					exit="exit"
					transition={reduce ? instant : motionTokens.spring.snappy}
				>
					{value}
				</motion.span>
			</AnimatePresence>
		</span>
	);
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
type SubscribeState = "idle" | "editing" | "done";

/**
 * One pill that becomes a field, then a confirmation. The shell morphs its width; the content swaps
 * a beat later inside it.
 */
function SubscribeControl({ reduce }: { reduce: boolean }) {
	const inputId = useId();
	const [state, setState] = useState<SubscribeState>("idle");
	const [email, setEmail] = useState("");
	const [error, setError] = useState(false);
	const [width, setWidth] = useState<number | null>(null);
	const innerRef = useRef<HTMLDivElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const idleRef = useRef<HTMLButtonElement>(null);
	const undoRef = useRef<HTMLButtonElement>(null);
	const focusNext = useRef(false);
	const [shakeScope, animate] = useAnimate<HTMLDivElement>();

	useEffect(() => {
		const element = innerRef.current;
		if (!element) return;
		const observer = new ResizeObserver(() => setWidth(element.offsetWidth));
		observer.observe(element);
		return () => observer.disconnect();
	}, []);

	useEffect(() => {
		if (!focusNext.current) return;
		focusNext.current = false;
		const target =
			state === "editing"
				? inputRef.current
				: state === "done"
					? undoRef.current
					: idleRef.current;
		target?.focus({ preventScroll: true });
	}, [state]);

	function go(next: SubscribeState, focus = true) {
		focusNext.current = focus;
		setState(next);
	}
	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!emailPattern.test(email.trim())) {
			setError(true);
			if (!reduce && shakeScope.current)
				animate(
					shakeScope.current,
					{ x: [0, -6, 5, -3, 2, 0] },
					{
						duration: motionTokens.duration.considered,
						ease: [...motionTokens.ease.standard],
					},
				);
			inputRef.current?.focus();
			return;
		}
		setError(false);
		go("done");
	}
	function onKeyDown(event: KeyboardEvent<HTMLFormElement>) {
		if (event.key === "Escape") {
			setError(false);
			go("idle");
		}
	}
	function onBlur(event: FocusEvent<HTMLFormElement>) {
		if (!event.currentTarget.contains(event.relatedTarget) && !email.trim()) {
			setError(false);
			go("idle", false);
		}
	}
	function undo() {
		setEmail("");
		go("idle");
	}

	const swap: Transition = reduce
		? { duration: motionTokens.duration.instant }
		: {
				opacity: { duration: motionTokens.duration.fast, delay: 0.05 },
				filter: { duration: motionTokens.duration.fast, delay: 0.05 },
				scale: { ...motionTokens.spring.morph, delay: 0.03 },
			};
	const leave = {
		opacity: 0,
		scale: 0.96,
		filter: blurSubtle,
		transition: { duration: motionTokens.duration.instant },
	};
	const note = error
		? "Enter a valid email address"
		: state === "done"
			? "Subscribed."
			: "";

	return (
		<div className="relative flex-none pt-0.5">
			<div ref={shakeScope}>
				<motion.div
					className={cn(
						"h-[38px] overflow-hidden rounded-full border [transition:background-color_var(--duration-standard)_var(--ease-standard),border-color_var(--duration-standard)_var(--ease-standard),color_var(--duration-standard)_var(--ease-standard)]",
						state === "idle"
							? "border-accent bg-accent text-on-accent"
							: state === "editing"
								? "border-line-strong bg-surface text-ink"
								: "border-line bg-hover text-ink",
						error && "border-red",
					)}
					data-state={state}
					data-error={error || undefined}
					initial={false}
					animate={{ width: width ?? "auto" }}
					transition={reduce ? instant : motionTokens.spring.morph}
				>
					<div ref={innerRef} className="relative flex h-full w-max">
						<AnimatePresence mode="popLayout" initial={false}>
							{state === "idle" && (
								<motion.button
									key="idle"
									ref={idleRef}
									type="button"
									className="inline-flex h-full cursor-pointer items-center gap-[7px] pr-[17px] pl-[15px] font-body text-sm/none font-medium whitespace-nowrap outline-none"
									onClick={() => go("editing")}
									initial={{ opacity: 0, scale: 0.96, filter: blurSubtle }}
									animate={{ opacity: 1, scale: 1, filter: none }}
									exit={leave}
									transition={swap}
								>
									<Bell size={14} aria-hidden="true" />
									Subscribe
								</motion.button>
							)}
							{state === "editing" && (
								<motion.form
									key="form"
									className="flex h-full items-center gap-1.5 pr-1 pl-[15px]"
									noValidate
									onSubmit={submit}
									onKeyDown={onKeyDown}
									onBlur={onBlur}
									initial={{ opacity: 0, scale: 0.96, filter: blurSubtle }}
									animate={{ opacity: 1, scale: 1, filter: none }}
									exit={leave}
									transition={swap}
								>
									<label className="sr-only" htmlFor={inputId}>
										Email address
									</label>
									<input
										ref={inputRef}
										id={inputId}
										className="h-full w-[188px] min-w-0 p-0 font-body text-sm/none text-ink outline-none placeholder:text-ink-3 max-[640px]:w-[172px] max-[640px]:text-base/none"
										type="email"
										inputMode="email"
										autoComplete="email"
										placeholder="you@example.com"
										value={email}
										aria-invalid={error || undefined}
										onChange={(event) => {
											setEmail(event.target.value);
											if (error) setError(false);
										}}
									/>
									<Button
										type="submit"
										size="xs"
										className="flex-none"
										aria-label="Subscribe to release notes"
									>
										<ArrowRight size={14} />
									</Button>
								</motion.form>
							)}
							{state === "done" && (
								<motion.div
									key="done"
									className="inline-flex h-full items-center gap-[7px] pr-[5px] pl-[13px] text-sm/[inherit] font-medium whitespace-nowrap"
									initial={{ opacity: 0, scale: 0.96, filter: blurSubtle }}
									animate={{ opacity: 1, scale: 1, filter: none }}
									exit={leave}
									transition={swap}
								>
									<svg
										className="flex-none text-green"
										width={15}
										height={15}
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										strokeWidth={2.2}
										strokeLinecap="round"
										strokeLinejoin="round"
										aria-hidden="true"
									>
										<motion.path
											d="M4 12.5l5 5L20 6.5"
											initial={{ pathLength: 0 }}
											animate={{ pathLength: 1 }}
											transition={
												reduce
													? instant
													: {
															duration: 0.42,
															ease: [...motionTokens.ease.standard],
															delay: 0.12,
														}
											}
										/>
									</svg>
									<span>Subscribed</span>
									<button
										ref={undoRef}
										type="button"
										className="ml-1 h-[26px] cursor-pointer rounded-button px-2.5 font-body text-xs/none font-medium text-ink-2 outline-none [transition:background-color_var(--duration-fast)_var(--ease-standard),color_var(--duration-fast)_var(--ease-standard)] hover:bg-surface hover:text-ink"
										onClick={undo}
										aria-label={`Undo subscription for ${email.trim()}`}
									>
										Undo
									</button>
								</motion.div>
							)}
						</AnimatePresence>
					</div>
				</motion.div>
			</div>
			<output
				className={cn(
					"absolute top-[calc(100%+7px)] right-1.5 m-0 text-xs/4 whitespace-nowrap text-ink-3 max-[640px]:right-auto max-[640px]:left-1.5 [&_span]:inline-block",
					error && "text-red",
				)}
				data-error={error || undefined}
				aria-live="polite"
			>
				<AnimatePresence mode="popLayout" initial={false}>
					{note && (
						<motion.span
							key={note}
							initial={{ opacity: 0, y: -4, filter: blurSubtle }}
							animate={{ opacity: 1, y: 0, filter: none }}
							exit={{
								opacity: 0,
								transition: { duration: motionTokens.duration.instant },
							}}
							transition={
								reduce
									? instant
									: {
											duration: motionTokens.duration.standard,
											ease: [...motionTokens.ease.enter],
										}
							}
						>
							{note}
						</motion.span>
					)}
				</AnimatePresence>
			</output>
		</div>
	);
}

const photoImage = "block size-full object-cover";

function EntryMedia({ media }: { media: Media }) {
	if (media.type === "photo") {
		return (
			<figure className="mt-[18px] max-w-[560px]">
				<div className="relative aspect-16/10 overflow-hidden rounded-card bg-hover after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--ink)_8%,transparent)] after:content-['']">
					{typeof media.src === "string" ? (
						<Image
							className={photoImage}
							src={media.src}
							alt={media.alt}
							width={media.width ?? 1600}
							height={media.height ?? 1067}
							sizes="(max-width: 700px) 100vw, 560px"
						/>
					) : (
						<Image
							className={photoImage}
							src={media.src}
							alt={media.alt}
							placeholder="blur"
							sizes="(max-width: 700px) 100vw, 560px"
						/>
					)}
				</div>
				<figcaption className="mt-2 text-xs leading-body text-ink-3">
					{media.caption}
				</figcaption>
			</figure>
		);
	}
	return (
		<div className="mt-[18px] max-w-[560px] overflow-hidden rounded-card border border-line bg-hover">
			<div className="flex h-10 items-center justify-between gap-3 border-b border-line pr-1.5 pl-3.5 text-xs/[inherit] text-ink-3">
				<span>{media.file}</span>
				<CopyButton
					value={media.code}
					label={`Copy ${media.file}`}
					iconOnly
					variant="plain"
				/>
			</div>
			<pre
				className={cn(
					mono,
					"m-0 scrollbar-thin overflow-x-auto px-4 pt-3.5 pb-4 text-xs/relaxed tab-2 text-ink",
				)}
			>
				<code>{media.code}</code>
			</pre>
		</div>
	);
}

function EntryRow({
	entry,
	open,
	onToggle,
	reduce,
}: {
	entry: Entry;
	open: boolean;
	onToggle: () => void;
	reduce: boolean;
}) {
	const panelId = useId();
	const kind = kinds.find((item) => item.id === entry.kind)!;
	const layout: Transition = reduce ? instant : motionTokens.spring.smooth;
	return (
		<motion.li
			layout="position"
			className="relative border-b border-line-soft bg-surface last:border-b-0"
			data-open={open || undefined}
			initial={reduce ? { opacity: 0 } : { opacity: 0, filter: blurSubtle }}
			animate={{ opacity: 1, filter: none }}
			exit={
				reduce
					? {
							opacity: 0,
							transition: { duration: motionTokens.duration.instant },
						}
					: {
							opacity: 0,
							scale: 0.98,
							filter: blurSubtle,
							transition: {
								duration: motionTokens.duration.exit,
								ease: [...motionTokens.ease.standard],
							},
						}
			}
			transition={
				reduce
					? {
							duration: 0,
							opacity: { duration: motionTokens.duration.instant },
						}
					: {
							opacity: { duration: motionTokens.duration.standard },
							filter: { duration: motionTokens.duration.standard },
							layout,
						}
			}
		>
			<button
				type="button"
				className="group/row grid w-full cursor-pointer grid-cols-[104px_minmax(0,1fr)_20px] items-start gap-x-6 gap-y-1 px-7 py-[22px] text-left transition-[background-color] duration-standard ease-standard hover:bg-[color-mix(in_srgb,var(--hover)_60%,transparent)] max-[640px]:grid-cols-[minmax(0,1fr)_20px] max-[640px]:gap-x-3 max-[640px]:gap-y-2.5 max-[640px]:px-5 max-[640px]:py-[18px]"
				aria-expanded={open}
				aria-controls={panelId}
				onClick={onToggle}
			>
				<span className="grid justify-items-start gap-2 pt-px max-[640px]:col-start-1 max-[640px]:row-start-1 max-[640px]:flex max-[640px]:items-center max-[640px]:gap-2.5 max-[640px]:pt-0">
					<time
						className="text-sm/5 text-ink-2 tabular-nums"
						dateTime={entry.iso}
					>
						{entry.date}
					</time>
					<span
						className={cn(
							mono,
							"rounded-chip border border-line px-[7px] py-px text-xs/4.5 font-medium whitespace-nowrap text-ink-2 tabular-nums",
						)}
					>
						v{entry.version}
					</span>
				</span>
				<span className="grid min-w-0 gap-1.5 max-[640px]:col-span-2 max-[640px]:row-start-2">
					<span
						className={cn(
							"inline-flex items-center gap-[7px] text-xs/5 font-medium text-ink-2",
							kindColors[entry.kind],
						)}
						data-kind={entry.kind}
					>
						<i
							className="size-[7px] rounded-full bg-(--kind)"
							aria-hidden="true"
						/>
						{kind.label}
					</span>
					<span className="text-base leading-body font-medium text-ink">
						{entry.title}
					</span>
					<span className="max-w-[62ch] text-sm leading-body text-ink-2">
						{entry.summary}
					</span>
				</span>
				<motion.span
					className={cn(
						"mt-px grid size-5 place-items-center text-ink-3 transition-[color] duration-standard ease-standard group-hover/row:text-ink max-[640px]:col-start-2 max-[640px]:row-start-1 max-[640px]:mt-0",
						open && "text-ink",
					)}
					aria-hidden="true"
					initial={false}
					animate={{ rotate: open ? 180 : 0 }}
					transition={reduce ? instant : motionTokens.spring.snappy}
				>
					<ChevronDown size={16} />
				</motion.span>
			</button>
			<AnimatePresence initial={false}>
				{open && (
					<motion.div
						key="panel"
						id={panelId}
						className="overflow-hidden"
						initial={{ height: 0 }}
						animate={{ height: "auto" }}
						exit={{ height: 0, transition: reduce ? instant : exitSpring }}
						transition={reduce ? instant : motionTokens.spring.smooth}
					>
						<motion.div
							className="pt-0 pr-[72px] pb-7 pl-[156px] max-[640px]:px-5 max-[640px]:pb-6"
							initial={{ opacity: 0, y: 8, filter: blurSoft }}
							animate={{ opacity: 1, y: 0, filter: none }}
							exit={{
								opacity: 0,
								transition: { duration: motionTokens.duration.instant },
							}}
							transition={
								reduce
									? {
											duration: 0,
											opacity: { duration: motionTokens.duration.instant },
										}
									: {
											y: { ...motionTokens.spring.smooth, delay: 0.06 },
											opacity: {
												duration: motionTokens.duration.standard,
												delay: 0.06,
											},
											filter: {
												duration: motionTokens.duration.standard,
												delay: 0.06,
											},
										}
							}
						>
							<ul className="m-0 grid max-w-[62ch] list-none gap-1.5 p-0">
								{entry.details.map((detail) => (
									<li
										key={detail}
										className="relative pl-4 text-sm leading-body text-ink-2 before:absolute before:top-[.75em] before:left-px before:h-px before:w-1.5 before:bg-ink-3 before:content-['']"
									>
										{detail}
									</li>
								))}
							</ul>
							{entry.media && <EntryMedia media={entry.media} />}
						</motion.div>
					</motion.div>
				)}
			</AnimatePresence>
		</motion.li>
	);
}

export interface ChangelogFeedProps {
	/** Release notes, newest first. Each entry belongs to one of `months` by key. */
	entries?: ChangelogEntry[];
	/** Months shown in the month bar, newest first. */
	months?: ChangelogMonth[];
	title?: string;
	/** One line under the title, such as the latest release. */
	subtitle?: string;
	/** Closing line at the end of the list. */
	endNote?: string;
	/** Entry ids open on first render. Defaults to the newest entry. */
	defaultOpen?: string[];
	className?: string;
}

export function ChangelogFeed({
	entries = exampleEntries,
	months = exampleMonths,
	title = "Changelog",
	subtitle = "CapyDB 1.4 shipped on 18 Sep 2026",
	endNote = "That is everything since CapyDB 0.7 in June.",
	defaultOpen,
	className,
}: ChangelogFeedProps = {}) {
	const uid = useId();
	const totalCount = entries.length;
	const kindCounts = useMemo(
		() =>
			kinds.reduce<Record<Kind, number>>(
				(counts, kind) => ({
					...counts,
					[kind.id]: entries.filter((entry) => entry.kind === kind.id).length,
				}),
				{ new: 0, improved: 0, fixed: 0 },
			),
		[entries],
	);
	const monthOrder = useCallback(
		(key: string) => months.findIndex((month) => month.key === key),
		[months],
	);
	const reduce = useReducedMotion() ?? false;
	const [filters, setFilters] = useState<Kind[]>([]);
	const [open, setOpen] = useState<string[]>(
		() => defaultOpen ?? (entries[0] ? [entries[0].id] : []),
	);
	const [active, setActive] = useState({
		key: months[0]?.key ?? "",
		direction: 1,
	});
	const scrollRef = useRef<HTMLDivElement>(null);
	const listRef = useRef<HTMLDivElement>(null);
	const groupRefs = useRef(new Map<string, HTMLElement>());
	const frame = useRef(0);

	const visible = useMemo(
		() =>
			entries.filter(
				(entry) => filters.length === 0 || filters.includes(entry.kind),
			),
		[entries, filters],
	);
	const groups = useMemo(
		() =>
			months
				.map((month) => ({
					...month,
					items: visible.filter((entry) => entry.month === month.key),
				}))
				.filter((group) => group.items.length > 0),
		[months, visible],
	);
	const current = groups.find((group) => group.key === active.key) ?? groups[0];

	const sync = useCallback(() => {
		const scroller = scrollRef.current;
		if (!scroller || groups.length === 0) return;
		const line = scroller.getBoundingClientRect().top + 28;
		let key = groups[0]!.key;
		for (const group of groups) {
			const element = groupRefs.current.get(group.key);
			if (element && element.getBoundingClientRect().top <= line)
				key = group.key;
		}
		if (
			scroller.scrollTop > 0 &&
			scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2
		)
			key = groups.at(-1)!.key;
		setActive((previous) =>
			previous.key === key
				? previous
				: {
						key,
						direction: monthOrder(key) > monthOrder(previous.key) ? 1 : -1,
					},
		);
	}, [groups, monthOrder]);

	const onScroll = useCallback(() => {
		if (frame.current) return;
		frame.current = requestAnimationFrame(() => {
			frame.current = 0;
			sync();
		});
	}, [sync]);

	useEffect(() => {
		const list = listRef.current;
		if (!list) return;
		const observer = new ResizeObserver(() => onScroll());
		observer.observe(list);
		return () => observer.disconnect();
	}, [onScroll]);
	useEffect(() => () => cancelAnimationFrame(frame.current), []);

	function toggleFilter(kind: Kind) {
		setFilters((previous) =>
			previous.includes(kind)
				? previous.filter((item) => item !== kind)
				: [...previous, kind],
		);
	}
	function toggleEntry(id: string) {
		setOpen((previous) =>
			previous.includes(id)
				? previous.filter((item) => item !== id)
				: [...previous, id],
		);
	}
	function jumpTo(key: string) {
		const scroller = scrollRef.current;
		const element = groupRefs.current.get(key);
		if (!scroller || !element) return;
		const top =
			scroller.scrollTop +
			element.getBoundingClientRect().top -
			scroller.getBoundingClientRect().top;
		scroller.scrollTo({
			top: Math.max(0, top - 1),
			behavior: reduce ? "auto" : "smooth",
		});
	}

	const shownLabel =
		filters.length === 0
			? `${totalCount} updates`
			: `${visible.length} of ${totalCount} updates`;
	const layout: Transition = reduce ? instant : motionTokens.spring.smooth;

	return (
		<section
			className={cn(
				"mx-auto w-[min(100%,920px)] overflow-hidden rounded-panel border border-line bg-surface font-body tracking-body text-ink motion-reduce:**:duration-0!",
				className,
			)}
			aria-labelledby={`${uid}-title`}
		>
			<header className="flex items-start justify-between gap-x-6 gap-y-4 px-7 pt-8 pb-5 max-[640px]:flex-col max-[640px]:gap-[18px] max-[640px]:px-5 max-[640px]:pt-[26px] max-[640px]:pb-[26px]">
				<div className="min-w-0">
					<h2
						id={`${uid}-title`}
						className="m-0 font-display text-3xl leading-display font-normal tracking-display"
					>
						{title}
					</h2>
					{subtitle && (
						<p className="mt-2 mb-0 text-sm leading-body text-ink-2">
							{subtitle}
						</p>
					)}
				</div>
				<SubscribeControl reduce={reduce} />
			</header>

			<div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-7 pt-1.5 pb-5 max-[640px]:px-5 max-[640px]:pt-1 max-[640px]:pb-[18px]">
				<fieldset
					className="flex min-w-0 flex-wrap items-center gap-2"
					aria-label="Filter by type"
				>
					{kinds.map((kind) => {
						const on = filters.includes(kind.id);
						return (
							<button
								key={kind.id}
								type="button"
								className={cn(
									"group/chip inline-flex h-[34px] cursor-pointer items-center gap-2 rounded-button border border-line pr-[13px] pl-3 font-body text-sm/none font-medium text-ink-2 [transition:background-color_var(--duration-standard)_var(--ease-standard),border-color_var(--duration-standard)_var(--ease-standard),color_var(--duration-standard)_var(--ease-standard),transform_var(--duration-instant)_var(--ease-standard)] hover:not-aria-pressed:border-line-strong hover:not-aria-pressed:text-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-page motion-safe:active:transform-[scale(.97)]",
									kindColors[kind.id],
								)}
								data-kind={kind.id}
								aria-pressed={on}
								onClick={() => toggleFilter(kind.id)}
							>
								<motion.span
									className="grid flex-none place-items-center overflow-hidden rounded-full bg-(--kind) transition-[background-color] duration-standard ease-standard group-aria-pressed/chip:bg-(--mark)"
									aria-hidden="true"
									initial={false}
									animate={{ width: on ? 16 : 7, height: on ? 16 : 7 }}
									transition={reduce ? instant : motionTokens.spring.morph}
								>
									<motion.span
										className="grid place-items-center text-(--tick)"
										initial={false}
										animate={{ opacity: on ? 1 : 0, scale: on ? 1 : 0.4 }}
										transition={
											reduce
												? instant
												: {
														...motionTokens.spring.snappy,
														delay: on ? 0.05 : 0,
													}
										}
									>
										<Check size={11} strokeWidth={2.6} />
									</motion.span>
								</motion.span>
								<span>{kind.label}</span>
								<span className="text-xs/[inherit] text-ink-3 tabular-nums transition-[color] duration-standard ease-standard group-aria-pressed/chip:text-[color-mix(in_srgb,var(--page)_62%,transparent)]">
									{kindCounts[kind.id]}
								</span>
							</button>
						);
					})}
					<AnimatePresence initial={false}>
						{filters.length > 0 && (
							<motion.button
								key="clear"
								type="button"
								className="h-[34px] cursor-pointer rounded-button px-2 font-body text-sm/none font-medium text-ink-2 hover:text-ink"
								onClick={() => setFilters([])}
								initial={{ opacity: 0, x: -6, filter: blurSubtle }}
								animate={{ opacity: 1, x: 0, filter: none }}
								exit={{
									opacity: 0,
									x: -4,
									filter: blurSubtle,
									transition: { duration: motionTokens.duration.instant },
								}}
								transition={reduce ? instant : motionTokens.spring.snappy}
							>
								Show all
							</motion.button>
						)}
					</AnimatePresence>
				</fieldset>
				<p
					className="m-0 inline-flex items-baseline gap-1 text-sm/[inherit] whitespace-nowrap text-ink-3 tabular-nums max-[480px]:hidden [&>span:last-child]:inline-block"
					aria-hidden="true"
				>
					<motion.span
						className="inline-flex"
						layout="position"
						transition={layout}
					>
						<RollingNumber value={visible.length} reduce={reduce} />
					</motion.span>
					<AnimatePresence mode="popLayout" initial={false}>
						<motion.span
							key={filters.length === 0 ? "all" : "some"}
							initial={{ opacity: 0, filter: blurSubtle }}
							animate={{ opacity: 1, filter: none }}
							exit={{
								opacity: 0,
								transition: { duration: motionTokens.duration.instant },
							}}
							transition={
								reduce ? instant : { duration: motionTokens.duration.standard }
							}
						>
							{filters.length === 0 ? "updates" : `of ${totalCount} updates`}
						</motion.span>
					</AnimatePresence>
				</p>
				<output
					className="sr-only"
					aria-live="polite"
				>{`Showing ${shownLabel}`}</output>
			</div>

			<div className="flex min-h-[60px] items-center justify-between gap-4 border-y border-line px-7 py-2.5 max-[640px]:px-5">
				<div className="flex min-w-0 items-baseline gap-3" aria-hidden="true">
					<span className="relative inline-flex font-body text-lg leading-body font-medium tracking-body whitespace-nowrap max-[480px]:text-base [&>span]:inline-block">
						<AnimatePresence
							mode="popLayout"
							initial={false}
							custom={active.direction}
						>
							<motion.span
								key={current?.key ?? "none"}
								custom={active.direction}
								variants={rise}
								initial="enter"
								animate="center"
								exit="exit"
								transition={reduce ? instant : motionTokens.spring.morph}
							>
								{current ? (
									<>
										{current.label.split(" ")[0]}
										<span className="inline max-[480px]:hidden">
											{" "}
											{current.label.split(" ")[1]}
										</span>
									</>
								) : (
									"No updates"
								)}
							</motion.span>
						</AnimatePresence>
					</span>
					<motion.span
						className="inline-flex items-baseline gap-1 text-sm/[inherit] whitespace-nowrap text-ink-3 tabular-nums max-[480px]:hidden"
						layout="position"
						transition={layout}
					>
						<RollingNumber value={current?.items.length ?? 0} reduce={reduce} />
						{current?.items.length === 1 ? "update" : "updates"}
					</motion.span>
				</div>
				<nav
					className="flex flex-none gap-0.5 rounded-button bg-hover p-[3px]"
					aria-label="Jump to month"
				>
					{groups.map((group) => {
						const selected = group.key === current?.key;
						return (
							<button
								key={group.key}
								type="button"
								aria-label={`Jump to ${group.label}`}
								aria-current={selected ? "true" : undefined}
								className="relative h-7 min-w-[42px] cursor-pointer rounded-button px-2.5 font-body text-xs/none font-medium text-ink-2 transition-[color] duration-standard ease-standard hover:text-ink aria-current:text-ink max-[480px]:min-w-0 max-[480px]:px-[9px]"
								onClick={() => jumpTo(group.key)}
							>
								{selected && (
									<motion.span
										layoutId={`${uid}-month`}
										className="absolute inset-0 rounded-button bg-surface shadow-[0_0_0_1px_var(--line),var(--shadow-resting)]"
										transition={reduce ? instant : motionTokens.spring.morph}
									/>
								)}
								<span className="relative z-1">{group.short}</span>
							</button>
						);
					})}
				</nav>
			</div>

			<motion.div
				layoutScroll
				ref={scrollRef}
				className="relative h-[560px] scrollbar-thin overflow-y-auto overscroll-contain mask-[linear-gradient(to_bottom,#000_calc(100%-36px),transparent)] outline-none [-webkit-mask-image:linear-gradient(to_bottom,#000_calc(100%-36px),transparent)] max-[640px]:h-[520px]"
				onScroll={onScroll}
				tabIndex={0}
				aria-label="Release notes"
			>
				<div ref={listRef} className="relative">
					<AnimatePresence mode="popLayout" initial={false}>
						{groups.map((group, index) => (
							<motion.section
								key={group.key}
								layout="position"
								className="relative"
								aria-labelledby={`${uid}-${group.key}`}
								ref={(element: HTMLElement | null) => {
									if (element) groupRefs.current.set(group.key, element);
									else groupRefs.current.delete(group.key);
								}}
								initial={{ opacity: 0 }}
								animate={{ opacity: 1 }}
								exit={{
									opacity: 0,
									transition: { duration: motionTokens.duration.exit },
								}}
								transition={{
									layout,
									opacity: {
										duration: reduce
											? motionTokens.duration.instant
											: motionTokens.duration.standard,
									},
								}}
							>
								<h3
									id={`${uid}-${group.key}`}
									className={
										index === 0
											? "sr-only"
											: "m-0 border-b border-line-soft px-7 pt-[30px] pb-2.5 text-sm/[inherit] font-medium text-ink-3 max-[640px]:px-5"
									}
								>
									{group.label}
								</h3>
								<ul className="relative m-0 list-none p-0">
									<AnimatePresence mode="popLayout" initial={false}>
										{group.items.map((entry) => (
											<EntryRow
												key={entry.id}
												entry={entry}
												open={open.includes(entry.id)}
												onToggle={() => toggleEntry(entry.id)}
												reduce={reduce}
											/>
										))}
									</AnimatePresence>
								</ul>
							</motion.section>
						))}
					</AnimatePresence>
					<motion.p
						layout="position"
						transition={{ layout }}
						className="m-0 px-7 pt-8 pb-14 text-center text-sm/[inherit] text-ink-3"
					>
						{endNote}
					</motion.p>
				</div>
			</motion.div>
		</section>
	);
}

export default ChangelogFeed;

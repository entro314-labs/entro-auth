"use client";

import { Menu as MenuPrimitive } from "@base-ui/react/menu";
import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import {
	Archive,
	ArchiveRestore,
	Bell,
	BellOff,
	BellRing,
	CalendarDays,
	Check,
	ChevronRight,
	Circle,
	CircleAlert,
	CircleCheck,
	CircleDashed,
	Ellipsis,
	FileSpreadsheet,
	FileText,
	Film,
	Link2,
	Megaphone,
	PenTool,
	Plus,
	Presentation,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
	AnimatePresence,
	LayoutGroup,
	motion,
	useReducedMotion,
} from "motion/react";
import type { Transition, Variants } from "motion/react";
import {
	Fragment,
	createElement,
	useEffect,
	useId,
	useRef,
	useState,
} from "react";
import type { CSSProperties, FocusEvent, ReactNode, UIEvent } from "react";

import { AnimatedCounter } from "../../animated-counter/animated-counter";
import { AvatarGroup } from "../../avatar-group/avatar-group";
import { Avatar } from "../../avatar/avatar";
import { Badge } from "../../badge/badge";
import { Button } from "../../button/button";
import { motionTokens } from "../../lib/motion-tokens";
import { ProvidedLink } from "../../lib/provider";
import { usePointerFocus } from "../../lib/use-pointer-focus";
import { cn } from "../../lib/utils";
import { Progress } from "../../progress/progress";

/**
 * The header condenses past CONDENSE_AT and only opens again near the top, so it never flickers at
 * the threshold.
 */
const CONDENSE_AT = 16;
const EXPAND_AT = 4;
/**
 * Secondary actions fold into the overflow menu when the breadcrumbs would get less room than this,
 * and return with a little slack.
 */
const LEAD_MIN = 240;
const LEAD_RETURN = 272;
/** With the nine open tasks below, the project starts at 11 of 20 tasks done. */
const DONE_AT_START = 11;
const PROJECT_URL = "https://north-ridge.example/projects/public-launch";

/**
 * Sample content: an mpath project (Plain terms) run by the North ridge team. Tomasz is the person
 * viewing the page.
 */
type PersonId = "katerina" | "stelios" | "nefeli" | "clara" | "tomasz";
const people: Record<PersonId, { name: string; src: string }> = {
	katerina: { name: "Katerina Vlachou", src: "" },
	stelios: { name: "Stelios Antoniou", src: "" },
	nefeli: { name: "Nefeli Kontou", src: "" },
	clara: { name: "Clara Weiss", src: "" },
	tomasz: { name: "Tomasz Wrona", src: "" },
};
const members = (
	["katerina", "stelios", "nefeli", "clara", "tomasz"] as const
).map((key) => people[key]);

type Section = "overview" | "issues" | "updates" | "files";
const sections: Array<{ value: Section; label: string }> = [
	{ value: "overview", label: "Overview" },
	{ value: "issues", label: "Tasks" },
	{ value: "updates", label: "Updates" },
	{ value: "files", label: "Documents" },
];

interface Issue {
	id: string;
	title: string;
	owner: PersonId;
	label: string;
	fresh?: boolean;
}
const startingIssues: Issue[] = [
	{
		id: "PL-38",
		title: "Publish legal information pages",
		owner: "nefeli",
		label: "Legal",
	},
	{
		id: "PL-36",
		title: "Draft pricing page copy",
		owner: "katerina",
		label: "Copy",
	},
	{
		id: "PL-35",
		title: "Review cookie notice",
		owner: "clara",
		label: "Legal",
	},
	{
		id: "PL-33",
		title: "Send the second wave of beta invites",
		owner: "stelios",
		label: "Beta",
	},
	{
		id: "PL-31",
		title: "Invite link stops working after one use",
		owner: "stelios",
		label: "Bug",
	},
	{
		id: "PL-29",
		title: "Add the contracting entity to the footer",
		owner: "nefeli",
		label: "Legal",
	},
	{
		id: "PL-27",
		title: "Outline the launch notes",
		owner: "katerina",
		label: "Copy",
	},
	{
		id: "PL-24",
		title: "Check the sign-up flow on a phone",
		owner: "tomasz",
		label: "Design",
	},
	{
		id: "PL-22",
		title: "Pricing table wraps awkwardly at large text sizes",
		owner: "tomasz",
		label: "Bug",
	},
];
const draftIssues = [
	"Proofread the terms page",
	"Link the launch brief from the dashboard",
	"Add alt text to the pricing page images",
	"Book the go/no-go meeting",
];

interface Update {
	id: string;
	author: PersonId;
	date: string;
	tone: "success" | "warning";
	status: string;
	body: string;
	fresh?: boolean;
}
const startingUpdates: Update[] = [
	{
		id: "u4",
		author: "katerina",
		date: "16 Oct",
		tone: "success",
		status: "On track",
		body: "Legal pages are live in staging. The pricing page copy is in review, and the second wave of beta invites goes out on Monday.",
	},
	{
		id: "u3",
		author: "clara",
		date: "9 Oct",
		tone: "success",
		status: "On track",
		body: "The first beta wave is in. The cookie notice is the last legal item, and the contracting entity page is drafted.",
	},
	{
		id: "u2",
		author: "stelios",
		date: "2 Oct",
		tone: "warning",
		status: "At risk",
		body: "The invite link stops working after one use, so some testers could not get in. A fix is in review and the second wave waits for it.",
	},
	{
		id: "u1",
		author: "katerina",
		date: "25 Sep",
		tone: "success",
		status: "On track",
		body: "Kickoff. Scope is legal pages, beta invites, the pricing page and launch notes, with a go/no-go on 12 Nov.",
	},
];
const draftUpdates = [
	"The pricing page is in staging. If the copy review holds through Friday, it goes live with the launch notes.",
	"Launch notes are drafted and with the team for review. No change to the 12 Nov go/no-go.",
];

const files: Array<{
	name: string;
	kind: string;
	size: string;
	owner: PersonId;
	date: string;
	icon: LucideIcon;
}> = [
	{
		name: "Public launch brief",
		kind: "Plan",
		size: "14 KB",
		owner: "katerina",
		date: "20 Oct",
		icon: FileText,
	},
	{
		name: "Pricing page mockups",
		kind: "Design file",
		size: "9.2 MB",
		owner: "nefeli",
		date: "18 Oct",
		icon: PenTool,
	},
	{
		name: "Contracting entity",
		kind: "Article",
		size: "6 KB",
		owner: "nefeli",
		date: "16 Oct",
		icon: FileText,
	},
	{
		name: "Beta feedback, wave one",
		kind: "Spreadsheet",
		size: "640 KB",
		owner: "clara",
		date: "13 Oct",
		icon: FileSpreadsheet,
	},
	{
		name: "Sign-up flow walkthrough",
		kind: "Video",
		size: "46 MB",
		owner: "tomasz",
		date: "11 Oct",
		icon: Film,
	},
	{
		name: "Go/no-go agenda",
		kind: "Slides",
		size: "4.8 MB",
		owner: "katerina",
		date: "9 Oct",
		icon: Presentation,
	},
	{
		name: "Cookie notice draft",
		kind: "Document",
		size: "54 KB",
		owner: "clara",
		date: "6 Oct",
		icon: FileText,
	},
	{
		name: "Launch notes outline",
		kind: "Document",
		size: "22 KB",
		owner: "katerina",
		date: "2 Oct",
		icon: FileText,
	},
];

const milestoneIcons = {
	done: CircleCheck,
	active: CircleDashed,
	planned: Circle,
};
const milestones: Array<{
	name: string;
	note: string;
	state: keyof typeof milestoneIcons;
}> = [
	{ name: "Beta invites", note: "Reached 2 Oct", state: "done" },
	{ name: "Pricing page", note: "In progress, due 4 Nov", state: "active" },
	{ name: "Launch notes", note: "Planned for 12 Nov", state: "planned" },
];
const activity: Array<{ who: PersonId; text: string; time: string }> = [
	{ who: "clara", text: "moved PL-35 to review", time: "1h ago" },
	{ who: "stelios", text: "merged the invite link fix", time: "3h ago" },
	{ who: "nefeli", text: "shared Pricing page mockups", time: "Yesterday" },
	{
		who: "tomasz",
		text: "closed PL-19, a broken link on the terms page",
		time: "Yesterday",
	},
	{ who: "katerina", text: "set the go/no-go to 12 Nov", time: "17 Oct" },
];

interface Notice {
	key: number;
	text: string;
	tone: "success" | "error" | "neutral";
}
interface MenuAction {
	key: string;
	label: string;
	icon?: ReactNode;
	onSelect: () => void;
	disabled?: boolean;
	separatorBefore?: boolean;
}

const still: Transition = { duration: 0 };
const quick: Transition = {
	duration: motionTokens.duration.fast,
	ease: [...motionTokens.ease.standard],
};
const blur = (px: number) => `blur(${px}px)`;
const icon = { size: 16, strokeWidth: 1.75, "aria-hidden": true } as const;

/* Breakpoints follow the frame width (the `page-header` container), not the viewport: below 560 px the gutters
 * tighten and secondary columns drop, below 460 px the create button shows only its icon. */
const srOnly =
	"absolute h-px w-px overflow-hidden whitespace-nowrap [clip-path:inset(50%)]";
const note = "text-xs/[inherit] whitespace-nowrap text-ink-3 tabular-nums";
const sectionTitle = "m-0 mb-2 text-sm/[inherit] font-medium";
const list = "m-0 list-none p-0";
/** List rows split by a hairline; the last row drops it. */
const listRow = "border-b border-line-soft last:border-b-0";
/** Issue and update rows close their own height, so the overflow only clips vertically. */
const motionRow =
	"overflow-x-visible overflow-y-clip border-b border-line-soft last:border-b-transparent";
/** A new row arrives lit and settles to the page, so it is easy to find without a lasting marker. */
const freshGlow =
	"before:absolute before:inset-x-0 before:inset-y-[3px] before:-z-1 before:animate-page-header-arrived before:rounded-control before:bg-[color-mix(in_oklab,var(--ink)_6%,transparent)] before:content-['']";
const crumbItem =
	"inline-flex flex-none items-center gap-1.5 whitespace-nowrap text-ink-3 [&>svg]:flex-none [&>svg]:text-line-strong";
const crumb =
	"m-0 cursor-pointer rounded-button border-0 bg-transparent px-0.5 py-1 text-ink-3 transition-[color] duration-fast ease-standard hover:text-ink motion-reduce:transition-none";
const menuRadius = "rounded-[calc(var(--radius-panel)-6px)]";

/** Panels slide a few pixels in the direction of the tab that was chosen. */
const panelSlide: Variants = {
	enter: (direction: number) => ({ opacity: 0, x: direction * 12 }),
	center: {
		opacity: 1,
		x: 0,
		transition: {
			x: motionTokens.spring.smooth,
			opacity: {
				duration: motionTokens.duration.standard,
				ease: [...motionTokens.ease.enter],
			},
		},
	},
	exit: (direction: number) => ({
		opacity: 0,
		x: direction * -8,
		transition: {
			duration: motionTokens.duration.instant,
			ease: [...motionTokens.ease.standard],
		},
	}),
};
const panelFade: Variants = {
	enter: { opacity: 0, x: 0 },
	center: {
		opacity: 1,
		x: 0,
		transition: { duration: motionTokens.duration.instant },
	},
	exit: {
		opacity: 0,
		x: 0,
		transition: { duration: motionTokens.duration.instant },
	},
};

/** Rows open and close their own height, so the list closes the gap instead of jumping. */
function rowMotion(reduce: boolean) {
	return reduce
		? {
				initial: { opacity: 0 },
				animate: { opacity: 1 },
				exit: { opacity: 0 },
				transition: { duration: motionTokens.duration.instant },
			}
		: {
				initial: { opacity: 0, height: 0 },
				animate: { opacity: 1, height: "auto" },
				exit: { opacity: 0, height: 0 },
				transition: {
					height: motionTokens.spring.smooth,
					opacity: {
						duration: motionTokens.duration.standard,
						ease: [...motionTokens.ease.standard],
					},
				},
			};
}

function StatusDot() {
	return <span className="size-1.5 rounded-full bg-current" />;
}

/**
 * The overflow button never scales: it anchors the menu. A shared highlight glides between items
 * under the pointer.
 */
function OverflowMenu({
	actions,
	reduce,
	label,
}: {
	actions: MenuAction[];
	reduce: boolean;
	label: string;
}) {
	const [highlight, setHighlight] = useState<{
		top: number;
		height: number;
		glide: boolean;
	} | null>(null);
	const pointer = useRef(false);
	const trigger = useRef<HTMLButtonElement>(null);
	const pointerFocus = usePointerFocus(trigger);
	const clearTimer = useRef(0);
	useEffect(() => () => window.clearTimeout(clearTimer.current), []);
	function onFocus(event: FocusEvent<HTMLDivElement>) {
		const item =
			event.target instanceof HTMLElement
				? event.target.closest<HTMLElement>('[role="menuitem"]')
				: null;
		window.clearTimeout(clearTimer.current);
		if (!item) {
			clearTimer.current = window.setTimeout(
				() => setHighlight(null),
				pointer.current ? 70 : 0,
			);
			return;
		}
		const glide = pointer.current;
		setHighlight((current) => ({
			top: item.offsetTop,
			height: item.offsetHeight,
			glide: glide && current !== null,
		}));
	}
	return (
		<MenuPrimitive.Root
			onOpenChange={(open) => {
				if (open) {
					window.clearTimeout(clearTimer.current);
					setHighlight(null);
				}
			}}
		>
			<MenuPrimitive.Trigger
				ref={trigger}
				render={
					<Button
						variant="secondary"
						size="sm"
						className="w-control-sm px-0"
						aria-label={label}
					/>
				}
			>
				<Ellipsis size={17} strokeWidth={1.75} aria-hidden="true" />
			</MenuPrimitive.Trigger>
			<MenuPrimitive.Portal>
				<MenuPrimitive.Positioner
					className="isolate z-60 outline-none"
					align="end"
					sideOffset={6}
					collisionPadding={12}
				>
					{/* The menu grows from the overflow button. Transitions, not keyframes, so a quick reopen reverses from where it is; Base UI keeps it mounted until the exit ends. */}
					<MenuPrimitive.Popup
						className={cn(
							"relative z-60 min-w-52 origin-(--transform-origin) rounded-panel border border-line bg-surface p-[5px] font-body text-sm/[inherit] tracking-body text-ink shadow-floating outline-none [--menu-y:-5px] [transition:opacity_var(--duration-fast)_var(--ease-enter),transform_var(--duration-spring)_var(--ease-spring)] data-[side=top]:[--menu-y:5px]",
							"data-starting-style:transform-[translateY(var(--menu-y))_scale(.97)] data-starting-style:opacity-0",
							"data-closed:pointer-events-none data-ending-style:transform-[translateY(calc(var(--menu-y)*.5))_scale(.985)] data-ending-style:opacity-0 data-ending-style:[transition:opacity_var(--duration-instant)_var(--ease-standard),transform_var(--duration-instant)_var(--ease-standard)]",
							"motion-reduce:transform-none motion-reduce:[transition:opacity_var(--duration-instant)_linear] motion-reduce:data-ending-style:transform-none motion-reduce:data-ending-style:[transition:opacity_var(--duration-instant)_linear]",
						)}
						onFocus={onFocus}
						onPointerMoveCapture={() => {
							pointer.current = true;
						}}
						onKeyDownCapture={() => {
							pointer.current = false;
						}}
						finalFocus={pointerFocus.content.finalFocus}
					>
						<motion.span
							className={cn(
								"pointer-events-none absolute top-0 right-[5px] left-[5px] bg-hover opacity-0",
								menuRadius,
							)}
							aria-hidden="true"
							initial={false}
							animate={
								highlight
									? { y: highlight.top, height: highlight.height, opacity: 1 }
									: { opacity: 0 }
							}
							transition={{
								default:
									highlight?.glide && !reduce
										? motionTokens.spring.snappy
										: still,
								opacity: {
									duration: reduce ? 0 : motionTokens.duration.instant,
								},
							}}
						/>
						{actions.map((action) => (
							<Fragment key={action.key}>
								{action.separatorBefore && (
									<MenuPrimitive.Separator className="mx-[-5px] my-1 h-px bg-line-soft" />
								)}
								<MenuPrimitive.Item
									className={cn(
										"relative flex min-h-9 cursor-pointer items-center gap-2.5 px-[11px] outline-none select-none data-disabled:cursor-default data-disabled:opacity-45 [&>svg]:flex-none [&>svg]:text-ink-2",
										menuRadius,
									)}
									disabled={action.disabled}
									onClick={action.onSelect}
								>
									{action.icon}
									{action.label}
								</MenuPrimitive.Item>
							</Fragment>
						))}
					</MenuPrimitive.Popup>
				</MenuPrimitive.Positioner>
			</MenuPrimitive.Portal>
		</MenuPrimitive.Root>
	);
}

function OverviewPanel({ done, open }: { done: number; open: number }) {
	const total = done + open;
	return (
		<div className="grid gap-9">
			<div className="max-w-[480px]">
				<Progress
					value={done}
					max={total}
					label={`${done} of ${total} tasks done`}
					showValue
				/>
			</div>
			<div>
				<h3 className={sectionTitle}>Milestones</h3>
				<ol className={list}>
					{milestones.map((item) => {
						const Icon = milestoneIcons[item.state];
						return (
							<li
								key={item.name}
								className={cn(
									listRow,
									"grid min-h-12 grid-cols-[16px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 @max-[559px]/page-header:grid-cols-[16px_minmax(0,1fr)] @max-[559px]/page-header:py-2.5",
								)}
								data-state={item.state}
							>
								<Icon
									className={
										item.state === "done"
											? "text-green"
											: item.state === "active"
												? "text-accent"
												: "text-ink-3"
									}
									size={16}
									strokeWidth={1.75}
									aria-hidden="true"
								/>
								<span>{item.name}</span>
								<span
									className={cn(note, "@max-[559px]/page-header:col-start-2")}
								>
									{item.note}
								</span>
							</li>
						);
					})}
				</ol>
			</div>
			<div>
				<h3 className={sectionTitle}>Recent activity</h3>
				<ul className={list}>
					{activity.map((item) => (
						<li
							key={`${item.who}-${item.text}`}
							className={cn(
								listRow,
								"grid min-h-[52px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 @max-[559px]/page-header:grid-cols-[auto_minmax(0,1fr)] @max-[559px]/page-header:py-2.5",
							)}
						>
							<Avatar
								name={people[item.who].name}
								src={people[item.who].src}
								size="sm"
							/>
							<p className="m-0 text-ink-2">
								<strong className="font-medium text-ink">
									{people[item.who].name}
								</strong>{" "}
								{item.text}
							</p>
							<span
								className={cn(
									note,
									"@max-[559px]/page-header:col-start-2 @max-[559px]/page-header:-mt-2",
								)}
							>
								{item.time}
							</span>
						</li>
					))}
				</ul>
			</div>
		</div>
	);
}

function IssuesPanel({
	issues,
	closing,
	reduce,
	onComplete,
	onReset,
	register,
}: {
	issues: Issue[];
	closing: string[];
	reduce: boolean;
	onComplete: (issue: Issue) => void;
	onReset: () => void;
	register: (id: string, node: HTMLButtonElement | null) => void;
}) {
	const row = rowMotion(reduce);
	return (
		<>
			<ul className={list} aria-label="Open tasks">
				<AnimatePresence initial={false}>
					{issues.map((issue) => {
						const isClosing = closing.includes(issue.id);
						const owner = people[issue.owner];
						return (
							<motion.li
								key={issue.id}
								className={motionRow}
								data-fresh={issue.fresh || undefined}
								data-closing={isClosing || undefined}
								{...row}
							>
								<div
									className={cn(
										"relative isolate -mx-2.5 grid min-h-[52px] grid-cols-[32px_minmax(0,1fr)_auto_auto] items-center gap-3 px-2.5 py-1 @max-[559px]/page-header:grid-cols-[32px_minmax(0,1fr)_auto] @max-[559px]/page-header:items-start @max-[559px]/page-header:py-2.5",
										issue.fresh && freshGlow,
									)}
								>
									<button
										ref={(node) => register(issue.id, node)}
										type="button"
										className={cn(
											"relative ml-[-7px] grid size-8 cursor-pointer place-items-center rounded-button border-0 bg-transparent p-0 text-ink-3 transition-[color,background-color] duration-fast ease-standard hover:bg-[color-mix(in_oklab,var(--ink)_5%,transparent)] hover:text-ink motion-reduce:transition-none @max-[559px]/page-header:-mt-1.5",
											isClosing &&
												"cursor-default text-green hover:bg-transparent hover:text-green",
										)}
										aria-label={`Mark ${issue.id} done`}
										aria-disabled={isClosing || undefined}
										onClick={() => onComplete(issue)}
									>
										<AnimatePresence initial={false} mode="popLayout">
											<motion.span
												key={isClosing ? "done" : "open"}
												className="grid place-items-center"
												initial={
													reduce ? { opacity: 0 } : { opacity: 0, scale: 0.5 }
												}
												animate={{ opacity: 1, scale: 1 }}
												exit={{
													opacity: 0,
													scale: reduce ? 1 : 0.5,
													transition: quick,
												}}
												transition={reduce ? still : motionTokens.spring.snappy}
											>
												{isClosing ? (
													<CircleCheck
														size={18}
														strokeWidth={1.75}
														aria-hidden="true"
													/>
												) : (
													<Circle
														size={18}
														strokeWidth={1.75}
														aria-hidden="true"
													/>
												)}
											</motion.span>
										</AnimatePresence>
									</button>
									<span className="flex min-w-0 items-baseline gap-3 @max-[559px]/page-header:grid @max-[559px]/page-header:gap-0.5">
										<span className="min-w-[60px] flex-none text-xs/[inherit] text-ink-3">
											{issue.id}
										</span>
										<span
											className={cn(
												"min-w-0 overflow-hidden text-ellipsis whitespace-nowrap line-through decoration-transparent transition-[color,text-decoration-color] duration-standard ease-standard motion-reduce:transition-none @max-[559px]/page-header:overflow-visible @max-[559px]/page-header:whitespace-normal",
												isClosing && "text-ink-3 decoration-current",
											)}
										>
											{issue.title}
										</span>
									</span>
									<span className="text-xs/[inherit] text-ink-3 @max-[559px]/page-header:hidden">
										{issue.label}
									</span>
									<Avatar name={owner.name} src={owner.src} size="sm" />
								</div>
							</motion.li>
						);
					})}
				</AnimatePresence>
			</ul>
			{issues.length === 0 && (
				<motion.div
					className="grid justify-items-center gap-1 px-4 py-[72px] text-center"
					initial={{ opacity: 0, y: reduce ? 0 : 6 }}
					animate={{ opacity: 1, y: 0 }}
					transition={
						reduce
							? { duration: motionTokens.duration.instant }
							: motionTokens.spring.smooth
					}
				>
					<CircleCheck
						className="mb-2 text-green"
						size={24}
						strokeWidth={1.75}
						aria-hidden="true"
					/>
					<p className="m-0 text-base/[inherit] font-medium">No open tasks</p>
					<span className="text-ink-3">
						Everything in this project is done.
					</span>
					<Button
						className="mt-3.5"
						variant="secondary"
						size="sm"
						onClick={onReset}
					>
						Restore sample tasks
					</Button>
				</motion.div>
			)}
		</>
	);
}

function UpdatesPanel({
	updates,
	reduce,
}: {
	updates: Update[];
	reduce: boolean;
}) {
	const row = rowMotion(reduce);
	return (
		<ol className={list} aria-label="Project updates">
			<AnimatePresence initial={false}>
				{updates.map((update) => {
					const author = people[update.author];
					return (
						<motion.li
							key={update.id}
							className={motionRow}
							data-fresh={update.fresh || undefined}
							{...row}
						>
							<article
								className={cn(
									"relative isolate -mx-2.5 grid grid-cols-[auto_minmax(0,1fr)] gap-3.5 px-2.5 py-[18px]",
									update.fresh && freshGlow,
								)}
							>
								<Avatar name={author.name} src={author.src} size="md" />
								<div>
									<div className="flex min-h-[22px] flex-wrap items-center gap-x-2.5 gap-y-1">
										<span className="font-medium">{author.name}</span>
										<span className={note}>{update.date}</span>
										<Badge size="sm" tone={update.tone} icon={<StatusDot />}>
											{update.status}
										</Badge>
									</div>
									<p className="mx-0 mt-1.5 mb-0 max-w-[64ch] text-pretty text-ink-2">
										{update.body}
									</p>
								</div>
							</article>
						</motion.li>
					);
				})}
			</AnimatePresence>
		</ol>
	);
}

function FilesPanel() {
	return (
		<ul className={list} aria-label="Project documents">
			{files.map((file) => {
				const Icon = file.icon;
				const owner = people[file.owner];
				return (
					<li
						key={file.name}
						className={cn(
							listRow,
							"grid min-h-14 grid-cols-[16px_minmax(0,1fr)_auto_52px] items-center gap-3.5 @max-[559px]/page-header:grid-cols-[16px_minmax(0,1fr)_auto]",
						)}
					>
						<Icon
							className="text-ink-2"
							size={16}
							strokeWidth={1.75}
							aria-hidden="true"
						/>
						<span className="grid min-w-0">
							<span className="overflow-hidden text-ellipsis whitespace-nowrap">
								{file.name}
							</span>
							<span className={note}>
								{file.kind}, {file.size}
							</span>
						</span>
						<Avatar name={owner.name} src={owner.src} size="sm" />
						<span className="text-right text-xs/[inherit] whitespace-nowrap text-ink-3 @max-[559px]/page-header:hidden">
							{file.date}
						</span>
					</li>
				);
			})}
		</ul>
	);
}

/** One step of the breadcrumb. The last one names the page itself and is never a link. */
export interface PageHeaderCrumb {
	label: string;
	href?: string;
	/** For a step that is not an address, such as one that opens a picker. */
	onSelect?: () => void;
}

/**
 * An action of the header: a button beside the menu while there is room, an entry of the overflow
 * menu when there is not.
 */
export interface PageHeaderAction {
	key: string;
	label: string;
	icon?: ReactNode;
	onSelect: () => void;
	disabled?: boolean;
	/** Shows the button's spinner while its work runs. */
	loading?: boolean;
	/** What the entry is called inside the menu, when that differs: "Following" becomes "Unfollow". */
	menuLabel?: string;
	menuIcon?: ReactNode;
	separatorBefore?: boolean;
}

export interface PageHeaderTab {
	value: string;
	label: string;
	/**
	 * How much the section holds. It rolls when it changes; leave it out for a section without a
	 * count.
	 */
	count?: number;
}

/** The header's own words, for an interface that is not in English. */
export interface PageHeaderLabels {
	breadcrumb: string;
	sections: string;
	more: string;
	/** Names the compact title, which takes the page back to its top. */
	backToTop: (title: string) => string;
}

/** Stable empty lists, so a header given none keeps the same props from render to render. */
const NO_CRUMBS: PageHeaderCrumb[] = [];
const NO_ACTIONS: PageHeaderAction[] = [];
const NO_TABS: PageHeaderTab[] = [];

const defaultLabels: PageHeaderLabels = {
	breadcrumb: "Breadcrumb",
	sections: "Sections",
	more: "More actions",
	backToTop: (title) => `${title}, back to top`,
};

export interface PageHeaderProps {
	/** The page's name. Without one the block renders its demo, a project page. */
	title?: string;
	/** The page's state beside the title, usually a `Badge`. */
	status?: ReactNode;
	/** The state as the compact bar shows it; `status` by default. */
	compactStatus?: ReactNode;
	breadcrumbs?: PageHeaderCrumb[];
	/**
	 * A sentence or two under the title. A string is set as a paragraph; anything else is placed as
	 * given.
	 */
	lead?: ReactNode;
	/** A quiet row under the lead: people, a date. */
	meta?: ReactNode;
	/** Secondary actions, in order. They fold into the menu when the header gets narrow. */
	actions?: PageHeaderAction[];
	/** Entries that always sit in the overflow menu. */
	menu?: PageHeaderAction[];
	/** The one action that never folds. */
	primary?: ReactNode;
	tabs?: PageHeaderTab[];
	value?: string;
	defaultValue?: string;
	onValueChange?: (value: string) => void;
	/**
	 * The body under the header: content, or a function of the open tab. It scrolls; the header does
	 * not.
	 */
	children?: ReactNode | ((tab: string) => ReactNode);
	/**
	 * The title is a second-level heading by default, for a block inside a page; 1 for a page of its
	 * own.
	 */
	headingLevel?: 1 | 2;
	labels?: Partial<PageHeaderLabels>;
	/** Sizes the frame. It needs a height: the header holds still and the body scrolls inside it. */
	className?: string;
	bodyClassName?: string;
}

/**
 * A page's header over its scrolling body. Past the first pixels of scroll the title, lead and meta
 * fold away and the title moves into the bar, so the body gets the room; near the top it opens
 * again. Secondary actions fold into the overflow menu when the bar gets narrow, tab counts roll,
 * and panels slide toward the tab that was chosen. Give the frame a height through `className`.
 * With no `title` it renders a demo.
 */
export function PageHeader(props: PageHeaderProps) {
	return props.title === undefined ? (
		<PageHeaderDemo />
	) : (
		<PageHeaderView {...props} title={props.title} />
	);
}

function PageHeaderView({
	title,
	status,
	compactStatus = status,
	breadcrumbs = NO_CRUMBS,
	lead,
	meta,
	actions = NO_ACTIONS,
	menu = NO_ACTIONS,
	primary,
	tabs = NO_TABS,
	value,
	defaultValue,
	onValueChange,
	children,
	headingLevel = 2,
	labels: givenLabels,
	className,
	bodyClassName,
}: PageHeaderProps & { title: string }) {
	const id = useId();
	const labels = { ...defaultLabels, ...givenLabels };
	const reduce = useReducedMotion() ?? false;
	const bar = useRef<HTMLDivElement>(null);
	const secondary = useRef<HTMLDivElement>(null);
	const trailing = useRef<HTMLDivElement>(null);
	const scroller = useRef<HTMLDivElement>(null);
	const tabList = useRef<HTMLDivElement>(null);
	const hero = useRef<HTMLDivElement>(null);
	const titleRef = useRef<HTMLHeadingElement>(null);
	const [inner, setInner] = useState(defaultValue ?? tabs[0]?.value ?? "");
	const section = value ?? inner;
	const order = (name: string) => tabs.findIndex((tab) => tab.value === name);
	// The panel slides toward the chosen tab, whoever chose it: a press here or the caller's own value.
	const [view, setView] = useState({ section, direction: 1 });
	if (view.section !== section)
		setView({
			section,
			direction: order(section) > order(view.section) ? 1 : -1,
		});
	const [condensed, setCondensed] = useState(false);
	const [layout, setLayout] = useState({
		measured: false,
		collapsed: false,
		animate: false,
	});
	const [introHeight, setIntroHeight] = useState(0);
	const folds = actions.length > 0;

	// Folding hands the body the intro's height. A body that then fit without scrolling would jump
	// back to the top and open the header again, so the body is always a little taller than the room
	// it has once the header is folded: it can be scrolled far enough to fold, and stays there.
	useEffect(() => {
		const node = hero.current;
		if (!node || typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(() =>
			setIntroHeight(node.offsetHeight),
		);
		observer.observe(node);
		return () => observer.disconnect();
	}, []);
	const room = {
		"--page-header-fold": `${(condensed ? 0 : introHeight) + CONDENSE_AT + 1}px`,
	} as CSSProperties;

	// Only the header width is observed, so a label that grows (Follow to Following) never folds the button you just pressed.
	// The first measurement applies at once; later width changes fold the actions with a spring.
	useEffect(() => {
		const row = bar.current,
			folded = secondary.current,
			fixed = trailing.current;
		if (!row || !folded || !fixed || typeof ResizeObserver === "undefined")
			return;
		const observer = new ResizeObserver(() => {
			const room =
				row.clientWidth - folded.offsetWidth - fixed.offsetWidth - 16;
			setLayout((current) => {
				const collapsed =
					current.measured && current.collapsed
						? room < LEAD_RETURN
						: room < LEAD_MIN;
				return current.measured && current.collapsed === collapsed
					? current
					: { measured: true, collapsed, animate: current.measured };
			});
		});
		observer.observe(row);
		return () => observer.disconnect();
	}, [folds]);

	// Keep the chosen tab in view when the list scrolls sideways on narrow screens.
	useEffect(() => {
		const list = tabList.current;
		const tab = list?.querySelector<HTMLElement>('[role="tab"][data-active]');
		if (!list || !tab) return;
		const start = tab.offsetLeft - 12;
		const end = tab.offsetLeft + tab.offsetWidth + 12 - list.clientWidth;
		const behavior = reduce ? "auto" : "smooth";
		if (list.scrollLeft > start) list.scrollTo({ left: start, behavior });
		else if (list.scrollLeft < end) list.scrollTo({ left: end, behavior });
	}, [section, reduce]);

	// Switching sections while condensed shows the top of the new panel and keeps the compact bar.
	useEffect(() => {
		const node = scroller.current;
		if (node && node.scrollTop > CONDENSE_AT + 1)
			node.scrollTop = CONDENSE_AT + 1;
	}, [section]);

	function select(next: string) {
		if (value === undefined) setInner(next);
		onValueChange?.(next);
	}

	function onScroll(event: UIEvent<HTMLDivElement>) {
		const top = event.currentTarget.scrollTop;
		setCondensed((current) => (current ? top > EXPAND_AT : top > CONDENSE_AT));
	}

	function backToTop() {
		scroller.current?.scrollTo({
			top: 0,
			behavior: reduce ? "auto" : "smooth",
		});
		titleRef.current?.focus({ preventScroll: true });
	}

	const menuActions: MenuAction[] = [
		...(layout.collapsed
			? actions.map((action) => ({
					key: action.key,
					label: action.menuLabel ?? action.label,
					icon: action.menuIcon ?? action.icon,
					onSelect: action.onSelect,
					disabled: action.disabled,
					separatorBefore: action.separatorBefore,
				}))
			: []),
		...menu.map((action, index) => ({
			key: action.key,
			label: action.menuLabel ?? action.label,
			icon: action.menuIcon ?? action.icon,
			onSelect: action.onSelect,
			disabled: action.disabled,
			separatorBefore:
				action.separatorBefore ?? (index === 0 && layout.collapsed && folds),
		})),
	];

	/** Leaving copy fades fast; arriving copy settles on the smooth spring with a short blur. */
	const swap = (entering: boolean): Transition =>
		reduce
			? still
			: {
					...motionTokens.spring.smooth,
					opacity: {
						duration: entering
							? motionTokens.duration.standard
							: motionTokens.duration.fast,
						ease: [...motionTokens.ease.standard],
						delay: entering ? 0.05 : 0,
					},
					filter: {
						duration: entering
							? motionTokens.duration.standard
							: motionTokens.duration.fast,
						ease: [...motionTokens.ease.standard],
					},
				};
	const shown = { opacity: 1, y: 0, scale: 1, filter: blur(0) };
	const frame = cn(
		"@container/page-header relative flex min-h-0 min-w-0 flex-col overflow-hidden font-body text-sm leading-body tracking-body text-ink",
		className,
	);
	/** The gutter follows the frame's width, and a caller can set either size. */
	const gutter =
		"[--pad:var(--page-header-pad,28px)] @max-[559px]/page-header:[--pad:var(--page-header-pad-narrow,18px)]";
	const body = typeof children === "function" ? children(section) : children;
	const bodyRoom = "min-h-[calc(100%+var(--page-header-fold))]";

	const header = (
		<header
			className={cn(
				"relative z-1 flex-none bg-inherit px-(--pad) pt-4 pb-0 shadow-[inset_0_-1px_0_var(--line)]",
				gutter,
			)}
		>
			<div
				ref={bar}
				className="grid min-h-control-sm grid-cols-[minmax(0,1fr)_auto] items-center gap-4"
			>
				{/* Breadcrumbs and the compact title share one cell and trade places when the header condenses. */}
				<div className="grid min-w-0 items-center">
					{breadcrumbs.length > 0 ? (
						<motion.nav
							className="min-w-0 [grid-area:1/1]"
							aria-label={labels.breadcrumb}
							inert={condensed}
							initial={false}
							animate={
								condensed
									? {
											opacity: 0,
											y: -8,
											filter: blur(motionTokens.blur.subtle),
										}
									: shown
							}
							transition={swap(!condensed)}
						>
							<ol className="m-0 flex min-w-0 list-none items-center gap-1.5 p-0">
								{breadcrumbs.map((step, index) => {
									const last = index === breadcrumbs.length - 1;
									return (
										<li
											key={`${index}:${step.label}`}
											className={cn(
												crumbItem,
												last && "min-w-0 flex-[0_1_auto]",
												// On a narrow frame only the parent and the page itself are named.
												index < breadcrumbs.length - 2 &&
													"@max-[559px]/page-header:hidden",
											)}
										>
											{last ? (
												<span
													className="block min-w-0 overflow-hidden text-ellipsis text-ink-2"
													aria-current="page"
												>
													{step.label}
												</span>
											) : step.href !== undefined ? (
												<ProvidedLink
													href={step.href}
													className={cn(crumb, "no-underline")}
												>
													{step.label}
												</ProvidedLink>
											) : (
												<button
													type="button"
													className={crumb}
													onClick={step.onSelect}
												>
													{step.label}
												</button>
											)}
											{last ? null : (
												<ChevronRight
													size={14}
													strokeWidth={1.75}
													aria-hidden="true"
												/>
											)}
										</li>
									);
								})}
							</ol>
						</motion.nav>
					) : null}
					<motion.button
						type="button"
						className="-ml-2 inline-flex max-w-[calc(100%+8px)] min-w-0 cursor-pointer items-center gap-2.5 justify-self-start rounded-button border-0 bg-transparent px-2 py-[5px] text-left text-ink transition-[background-color] duration-fast ease-standard [grid-area:1/1] hover:bg-[color-mix(in_oklab,var(--ink)_4.5%,transparent)] motion-reduce:transition-none"
						inert={!condensed}
						aria-label={labels.backToTop(title)}
						onClick={backToTop}
						initial={false}
						animate={
							condensed
								? shown
								: { opacity: 0, y: 14, filter: blur(motionTokens.blur.soft) }
						}
						transition={swap(condensed)}
					>
						<span className="min-w-0 overflow-hidden text-base/[inherit] font-medium text-ellipsis whitespace-nowrap">
							{title}
						</span>
						{compactStatus ? (
							<span className="flex flex-none @max-[559px]/page-header:hidden">
								{compactStatus}
							</span>
						) : null}
					</motion.button>
				</div>

				{/* Secondary actions fold to the right, under the overflow button, as their slot narrows. Only the right edge clips. Before the first measurement, narrow frames already hide the actions that will fold, so nothing flashes on load. */}
				<div className="flex items-center justify-end">
					{folds ? (
						<motion.div
							className={cn(
								"flex flex-none [clip-path:inset(-8px_0_-8px_-8px)]",
								!layout.measured &&
									"@max-[719px]/page-header:w-0! @max-[719px]/page-header:opacity-0!",
							)}
							inert={layout.collapsed}
							initial={false}
							animate={
								layout.collapsed
									? { width: 0, opacity: 0 }
									: { width: "auto", opacity: 1 }
							}
							transition={
								layout.animate && !reduce
									? {
											width: motionTokens.spring.smooth,
											opacity: {
												duration: layout.collapsed
													? motionTokens.duration.fast
													: motionTokens.duration.standard,
												ease: [...motionTokens.ease.standard],
												delay: layout.collapsed ? 0.04 : 0.08,
											},
										}
									: still
							}
						>
							<div ref={secondary} className="flex flex-none gap-2 pr-2">
								{actions.map((action) => (
									<Button
										key={action.key}
										variant="secondary"
										size="sm"
										loading={action.loading}
										disabled={action.disabled}
										onClick={action.onSelect}
									>
										{action.icon}
										{action.label}
									</Button>
								))}
							</div>
						</motion.div>
					) : null}
					<div ref={trailing} className="flex flex-none items-center gap-2">
						{menuActions.length > 0 || folds ? (
							<span
								className={menuActions.length > 0 ? "contents" : "invisible"}
							>
								<OverflowMenu
									actions={menuActions}
									reduce={reduce}
									label={labels.more}
								/>
							</span>
						) : null}
						{primary}
					</div>
				</div>
			</div>

			<motion.div
				className="overflow-clip"
				initial={false}
				animate={{ height: condensed ? 0 : "auto" }}
				transition={reduce ? still : motionTokens.spring.smooth}
			>
				<div
					ref={hero}
					className="grid justify-items-start gap-2.5 px-0 pt-[18px] pb-5 @max-[559px]/page-header:pt-4"
				>
					<motion.div
						className="flex origin-top-left flex-wrap items-center gap-x-3.5 gap-y-2"
						initial={false}
						animate={
							condensed
								? {
										opacity: 0,
										y: -10,
										scale: 0.62,
										filter: blur(motionTokens.blur.subtle),
									}
								: shown
						}
						transition={swap(!condensed)}
					>
						{createElement(
							headingLevel === 1 ? "h1" : "h2",
							{
								ref: titleRef,
								id: `${id}-title`,
								className:
									"m-0 font-display text-3xl leading-display font-medium tracking-display wrap-anywhere focus:outline-none @max-[559px]/page-header:text-2xl",
								tabIndex: -1,
							},
							title,
						)}
						{status}
					</motion.div>
					{lead || meta ? (
						<motion.div
							className="grid w-full justify-items-start gap-3.5"
							initial={false}
							animate={condensed ? { opacity: 0, y: -6 } : { opacity: 1, y: 0 }}
							transition={swap(!condensed)}
						>
							{typeof lead === "string" ? (
								<p className="m-0 max-w-[60ch] text-pretty text-ink-2">
									{lead}
								</p>
							) : lead ? (
								<div className="w-full min-w-0">{lead}</div>
							) : null}
							{meta ? (
								<div className="flex flex-wrap items-center gap-x-[18px] gap-y-2 text-xs/[inherit] text-ink-3">
									{meta}
								</div>
							) : null}
						</motion.div>
					) : null}
				</div>
			</motion.div>

			{tabs.length > 0 ? (
				<LayoutGroup id={id}>
					<TabsPrimitive.List
						aria-label={labels.sections}
						activateOnFocus
						className="relative -mx-(--pad) mt-0.5 mb-0 flex scrollbar-none gap-0.5 overflow-x-auto overscroll-x-contain px-[calc(var(--pad)-10px)] @max-[559px]/page-header:mask-[linear-gradient(to_right,#000_calc(100%-28px),transparent)] @max-[559px]/page-header:pr-[calc(var(--pad)+14px)] [&::-webkit-scrollbar]:hidden"
						render={<motion.div ref={tabList} layoutScroll />}
					>
						{tabs.map((item) => (
							<TabsPrimitive.Tab
								key={item.value}
								value={item.value}
								className="group/tab relative inline-flex h-11 flex-none cursor-pointer items-center gap-1.5 border-0 bg-transparent px-2.5 py-0 font-medium whitespace-nowrap text-ink-2 transition-[color] duration-fast ease-standard [-webkit-tap-highlight-color:transparent] before:absolute before:inset-x-0 before:inset-y-2 before:rounded-button before:bg-[color-mix(in_oklab,var(--ink)_4.5%,transparent)] before:opacity-0 before:transition-opacity before:duration-fast before:ease-standard before:content-[''] hover:text-ink hover:before:opacity-100 data-active:text-ink motion-reduce:transition-none motion-reduce:before:transition-none"
							>
								<span className="relative">{item.label}</span>
								{/* The shared counter renders at display size by default; here it takes the tab's type. */}
								{item.count !== undefined && (
									<span className="relative text-ink-3 tabular-nums group-data-active/tab:text-ink-2 [&>span]:font-[inherit] [&>span]:[font-size:inherit] [&>span]:leading-[inherit] [&>span]:[font-weight:inherit] [&>span]:tracking-[inherit] [&>span]:text-inherit">
										<AnimatedCounter value={item.count} />
									</span>
								)}
								{section === item.value && (
									<motion.span
										className="absolute right-2.5 bottom-0 left-2.5 h-0.5 rounded-t-mark bg-accent"
										layoutId="indicator"
										layoutDependency={section}
										transition={reduce ? still : motionTokens.spring.morph}
										aria-hidden="true"
									/>
								)}
							</TabsPrimitive.Tab>
						))}
					</TabsPrimitive.List>
				</LayoutGroup>
			) : null}
		</header>
	);

	const scrollerClass = cn(
		"relative min-h-0 flex-auto scrollbar-thin [scrollbar-color:var(--line-strong)_transparent] overflow-x-hidden overflow-y-auto overscroll-contain px-(--pad) pt-7 pb-10",
		gutter,
		bodyClassName,
	);

	// The frame is the page: a fixed header over a scrolling body.
	if (tabs.length === 0)
		return (
			<section
				className={frame}
				aria-labelledby={`${id}-title`}
				data-measured={layout.measured || undefined}
			>
				{header}
				<div
					ref={scroller}
					className={scrollerClass}
					data-page-header-body=""
					style={room}
					onScroll={onScroll}
				>
					<div className={bodyRoom}>{body}</div>
				</div>
			</section>
		);
	return (
		<TabsPrimitive.Root
			value={section}
			onValueChange={(next) => select(String(next))}
			className={frame}
			aria-labelledby={`${id}-title`}
			data-measured={layout.measured || undefined}
			render={<section />}
		>
			{header}
			<div
				ref={scroller}
				className={scrollerClass}
				data-page-header-body=""
				style={room}
				onScroll={onScroll}
			>
				<AnimatePresence
					initial={false}
					mode="popLayout"
					custom={view.direction}
				>
					{/* The leaving panel is kept by the presence animation, not by Base UI, so hidden is overridden while it slides out. */}
					<TabsPrimitive.Panel
						key={section}
						value={section}
						keepMounted
						hidden={false}
						className={bodyRoom}
						render={
							<motion.div
								custom={view.direction}
								variants={reduce ? panelFade : panelSlide}
								initial="enter"
								animate="center"
								exit="exit"
							/>
						}
					>
						{body}
					</TabsPrimitive.Panel>
				</AnimatePresence>
			</div>
		</TabsPrimitive.Root>
	);
}

/** The demo: a project page from the demo world, with enough going on to show every part move. */
function PageHeaderDemo() {
	const reduce = useReducedMotion() ?? false;
	const frame = useRef<HTMLDivElement>(null);
	const toggles = useRef(new Map<string, HTMLButtonElement>());
	const timers = useRef(new Set<number>());
	const counters = useRef({ issue: 0, update: 0, notice: 0 });
	const [section, setSection] = useState<Section>("overview");
	const [following, setFollowing] = useState(false);
	const [archived, setArchived] = useState(false);
	const [sharing, setSharing] = useState<"idle" | "sending" | "sent">("idle");
	const [issues, setIssues] = useState(startingIssues);
	const [closing, setClosing] = useState<string[]>([]);
	const [done, setDone] = useState(DONE_AT_START);
	const [updates, setUpdates] = useState(startingUpdates);
	const [notice, setNotice] = useState<Notice | null>(null);
	const body = () =>
		frame.current?.querySelector<HTMLElement>("[data-page-header-body]") ??
		null;

	useEffect(() => {
		const pending = timers.current;
		return () => pending.forEach((handle) => window.clearTimeout(handle));
	}, []);

	useEffect(() => {
		if (!notice) return;
		const handle = window.setTimeout(() => setNotice(null), 3200);
		return () => window.clearTimeout(handle);
	}, [notice]);

	function later(run: () => void, delay: number) {
		const handle = window.setTimeout(() => {
			timers.current.delete(handle);
			run();
		}, delay);
		timers.current.add(handle);
	}

	function notify(text: string, tone: Notice["tone"] = "success") {
		counters.current.notice += 1;
		setNotice({ key: counters.current.notice, text, tone });
	}

	/** Shows a section from its top, also when it is already open: a new row lands in view. */
	function reveal(next: Section) {
		setSection(next);
		const node = body();
		if (node && node.scrollTop > CONDENSE_AT + 1)
			node.scrollTop = CONDENSE_AT + 1;
	}

	function toggleFollow() {
		const next = !following;
		setFollowing(next);
		notify(
			next ? "Following Public launch" : "Stopped following Public launch",
			next ? "success" : "neutral",
		);
	}

	function shareUpdate() {
		if (archived || sharing !== "idle") return;
		setSharing("sending");
		later(() => {
			const index = counters.current.update++;
			const key = `draft-${index}`;
			setUpdates((list) => [
				{
					id: key,
					author: "tomasz",
					date: "Just now",
					tone: "success",
					status: "On track",
					body: draftUpdates[index % draftUpdates.length]!,
					fresh: true,
				},
				...list,
			]);
			setSharing("sent");
			reveal("updates");
			notify("Update shared with the project team");
			later(() => setSharing("idle"), 1800);
			later(
				() =>
					setUpdates((list) =>
						list.map((item) =>
							item.id === key ? { ...item, fresh: false } : item,
						),
					),
				1800,
			);
		}, 700);
	}

	function createIssue() {
		if (archived) return;
		const index = counters.current.issue++;
		const issue: Issue = {
			id: `PL-${39 + index}`,
			title: draftIssues[index % draftIssues.length]!,
			owner: "tomasz",
			label: "Triage",
			fresh: true,
		};
		setIssues((list) => [issue, ...list]);
		reveal("issues");
		notify(`${issue.id} created and assigned to you`);
		later(
			() =>
				setIssues((list) =>
					list.map((item) =>
						item.id === issue.id ? { ...item, fresh: false } : item,
					),
				),
			1800,
		);
	}

	function completeIssue(issue: Issue) {
		if (closing.includes(issue.id)) return;
		const index = issues.findIndex((item) => item.id === issue.id);
		const remaining = issues.filter(
			(item) => item.id !== issue.id && !closing.includes(item.id),
		);
		const neighbor = remaining[Math.min(index, remaining.length - 1)];
		setClosing((list) => [...list, issue.id]);
		later(() => {
			const hadFocus = document.activeElement === toggles.current.get(issue.id);
			setIssues((list) => list.filter((item) => item.id !== issue.id));
			setClosing((list) => list.filter((item) => item !== issue.id));
			setDone((count) => count + 1);
			notify(`${issue.id} marked done`);
			if (hadFocus)
				(neighbor
					? toggles.current.get(neighbor.id)
					: body()?.querySelector<HTMLElement>(
							'[role="tabpanel"]:not([data-hidden])',
						)
				)?.focus();
		}, 380);
	}

	function resetIssues() {
		setIssues(startingIssues);
		setDone(DONE_AT_START);
		notify("Sample tasks restored", "neutral");
	}

	function toggleArchive() {
		const next = !archived;
		setArchived(next);
		notify(
			next
				? "Project archived. New tasks and updates are paused."
				: "Project restored",
			"neutral",
		);
	}

	async function copyLink() {
		try {
			await navigator.clipboard.writeText(PROJECT_URL);
			notify("Link copied");
		} catch {
			notify(
				"Couldn't copy the link. Try again from the address bar.",
				"error",
			);
		}
	}

	function openCrumb(label: string) {
		notify(`${label} would open here.`, "neutral");
	}

	const status = archived
		? { tone: "neutral" as const, label: "Archived" }
		: { tone: "success" as const, label: "On track" };

	return (
		<div ref={frame} className="relative mx-auto w-[min(100%,980px)] min-w-0">
			<PageHeaderView
				// The frame is the page. On a phone it is the screen, so it takes most of it rather than stopping short with the body cut mid list.
				className="h-[640px] rounded-card border border-line bg-surface max-[560px]:h-[clamp(560px,calc(100svh-48px),760px)]"
				bodyClassName="pb-[84px]"
				title="Public launch"
				status={
					<Badge tone={status.tone} icon={<StatusDot />}>
						{status.label}
					</Badge>
				}
				compactStatus={
					<Badge size="sm" tone={status.tone} icon={<StatusDot />}>
						{status.label}
					</Badge>
				}
				breadcrumbs={[
					{
						label: "North ridge team",
						onSelect: () => openCrumb("North ridge team"),
					},
					{ label: "Projects", onSelect: () => openCrumb("Projects") },
					{ label: "Public launch" },
				]}
				lead="Taking the app from beta invites to a public launch: legal pages, the pricing page and launch notes, with a go/no-go on 12 Nov."
				meta={
					<>
						<AvatarGroup
							members={members}
							max={4}
							size="sm"
							label="Project members"
						/>
						<span>
							Led by{" "}
							<strong className="font-medium text-ink-2">
								Katerina Vlachou
							</strong>
						</span>
						<span className="inline-flex items-center gap-1.5">
							<CalendarDays size={14} strokeWidth={1.75} aria-hidden="true" />
							Target 12 Nov
						</span>
					</>
				}
				actions={[
					{
						key: "follow",
						label: following ? "Following" : "Follow",
						icon: following ? <BellRing {...icon} /> : <Bell {...icon} />,
						menuLabel: following ? "Unfollow" : "Follow",
						menuIcon: following ? <BellOff {...icon} /> : <Bell {...icon} />,
						onSelect: toggleFollow,
					},
					{
						key: "share",
						label: sharing === "sent" ? "Shared" : "Share update",
						icon:
							sharing === "sent" ? (
								<Check {...icon} />
							) : (
								<Megaphone {...icon} />
							),
						menuLabel: "Share update",
						menuIcon: <Megaphone {...icon} />,
						onSelect: shareUpdate,
						loading: sharing === "sending",
						disabled: archived || sharing === "sending",
					},
				]}
				menu={[
					{
						key: "copy",
						label: "Copy link",
						icon: <Link2 {...icon} />,
						onSelect: copyLink,
					},
					{
						key: "archive",
						label: archived ? "Restore project" : "Archive project",
						icon: archived ? (
							<ArchiveRestore {...icon} />
						) : (
							<Archive {...icon} />
						),
						onSelect: toggleArchive,
					},
				]}
				primary={
					<Button
						className="@max-[459px]/page-header:w-control-sm @max-[459px]/page-header:px-0"
						size="sm"
						aria-label="New task"
						disabled={archived}
						onClick={createIssue}
					>
						<Plus {...icon} />
						<span className="@max-[459px]/page-header:hidden">New task</span>
					</Button>
				}
				tabs={sections.map((item) => ({
					...item,
					count:
						item.value === "issues"
							? issues.length
							: item.value === "updates"
								? updates.length
								: item.value === "files"
									? files.length
									: undefined,
				}))}
				value={section}
				onValueChange={(next) => {
					const known = sections.find((item) => item.value === next);
					if (known) setSection(known.value);
				}}
				labels={{ sections: "Project sections" }}
			>
				{/* Every panel is taller than the condensed viewport, so condensing never clamps the scroll back to the top. */}
				<div className="min-h-[600px]">
					{section === "overview" && (
						<OverviewPanel done={done} open={issues.length} />
					)}
					{section === "issues" && (
						<IssuesPanel
							issues={issues}
							closing={closing}
							reduce={reduce}
							onComplete={completeIssue}
							onReset={resetIssues}
							register={(key, node) => {
								if (node) toggles.current.set(key, node);
								else toggles.current.delete(key);
							}}
						/>
					)}
					{section === "updates" && (
						<UpdatesPanel updates={updates} reduce={reduce} />
					)}
					{section === "files" && <FilesPanel />}
				</div>
			</PageHeaderView>

			<div
				className="pointer-events-none absolute right-4 bottom-4 left-4 z-3 flex justify-center"
				aria-hidden="true"
			>
				<AnimatePresence initial={false} mode="popLayout">
					{notice && (
						<motion.div
							key={notice.key}
							className={cn(
								"inline-flex max-w-full items-center gap-2 rounded-control border border-line bg-surface px-3.5 py-[9px] text-sm/[inherit] text-ink shadow-floating [&>svg]:flex-none [&>svg]:text-ink-2",
								notice.tone === "success" && "[&>svg]:text-green",
								notice.tone === "error" && "[&>svg]:text-red",
							)}
							data-tone={notice.tone}
							initial={
								reduce
									? { opacity: 0 }
									: { opacity: 0, y: 14, filter: blur(motionTokens.blur.soft) }
							}
							animate={{ opacity: 1, y: 0, filter: blur(0) }}
							exit={
								reduce
									? { opacity: 0, transition: still }
									: {
											opacity: 0,
											y: 8,
											filter: blur(motionTokens.blur.subtle),
											transition: quick,
										}
							}
							transition={
								reduce
									? { duration: motionTokens.duration.instant }
									: {
											...motionTokens.spring.snappy,
											opacity: {
												duration: motionTokens.duration.fast,
												ease: [...motionTokens.ease.standard],
											},
											filter: {
												duration: motionTokens.duration.fast,
												ease: [...motionTokens.ease.standard],
											},
										}
							}
						>
							{notice.tone === "success" ? (
								<Check {...icon} />
							) : notice.tone === "error" ? (
								<CircleAlert {...icon} />
							) : null}
							<span>{notice.text}</span>
						</motion.div>
					)}
				</AnimatePresence>
			</div>
			<p className={srOnly} role="status" aria-live="polite">
				{notice?.text}
			</p>
		</div>
	);
}

export default PageHeader;

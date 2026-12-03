"use client";

import { ArrowRight, Plus } from "lucide-react";
import {
	AnimatePresence,
	LayoutGroup,
	motion,
	useReducedMotion,
} from "motion/react";
import type { Variants } from "motion/react";
import { forwardRef, useId, useMemo, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";

import { Button } from "../../button/button";
import { motionTokens } from "../../lib/motion-tokens";
import { ProvidedLink } from "../../lib/provider";
import { cn } from "../../lib/utils";
import { SearchField } from "../../search-field/search-field";
import SegmentedControl from "../../segmented-control/segmented-control";

export type FaqSectionVariant = "accordion" | "columns" | "search";

export interface FaqItem {
	/** Stable id used for open state. Defaults to the question. */
	id?: string;
	question: string;
	/** Plain text answer; it is also what search matches. */
	answer: string;
	/** Groups questions in the columns variant. */
	category?: string;
}

export interface FaqSectionProps {
	/**
	 * `accordion` is one centered list, `columns` groups questions beside a category rail, `search`
	 * filters as you type.
	 */
	variant?: FaqSectionVariant;
	title?: string;
	description?: string;
	items?: FaqItem[];
	/** Allow several answers open at once. Defaults to false. */
	multiple?: boolean;
	/** Open item ids (controlled). */
	value?: string[];
	/** Initially open item ids when uncontrolled. */
	defaultValue?: string[];
	onValueChange?: (value: string[]) => void;
	/** Active category in the columns variant (controlled). */
	category?: string;
	onCategoryChange?: (category: string) => void;
	/** Search text in the search variant (controlled). */
	query?: string;
	onQueryChange?: (query: string) => void;
	/** A way to reach a person when the answer isn't here. Pass null to hide it. */
	contact?: {
		label: string;
		description?: string;
		href?: string;
		onClick?: () => void;
	} | null;
	className?: string;
}

type Bezier = [number, number, number, number];
const enter = [...motionTokens.ease.enter] as Bezier;
const standard = [...motionTokens.ease.standard] as Bezier;
const { duration } = motionTokens;

/** Sample questions about Polaris, which drafts marketing copy from what a team has approved. */
export const faqExampleItems: FaqItem[] = [
	{
		question: "What is Polaris?",
		answer:
			"Polaris writes from what your team has approved, flags any claim your material can't back, and takes the piece through review, scheduling and publishing.",
		category: "Product",
	},
	{
		question: "Which languages does it write in?",
		answer:
			"English and Greek. Each brand in a workspace keeps its own voice profile, brand facts and documents.",
		category: "Product",
	},
	{
		question: "What is a voice score?",
		answer:
			"A score for how close a draft sits to your voice profile. A draft needs at least 70 before it moves on.",
		category: "Product",
	},
	{
		question: "Where can Polaris publish?",
		answer:
			"WordPress, LinkedIn, X and Facebook, through the accounts you connect to the workspace.",
		category: "Publishing",
	},
	{
		question: "What happens when a publish fails?",
		answer:
			"Polaris tries up to 3 times, then marks the piece as failed so someone on the team can look at it.",
		category: "Publishing",
	},
	{
		question: "Who approves a draft?",
		answer:
			"Your approval workflow. A reviewer can approve the draft, reject it or request changes before it is scheduled.",
		category: "Publishing",
	},
	{
		question: "Is there a free plan?",
		answer:
			"Yes. Free includes 50 generations every 30 days, 2 seats and 1 connected account.",
		category: "Plans",
	},
	{
		question: "What does Pro add?",
		answer:
			"1,000 generations, 10 seats and 10 connected accounts. Scale removes the generation limit.",
		category: "Plans",
	},
];

/** The single column layouts (accordion and search) share one centered stack. */
const stack =
	"mx-auto grid max-w-[720px] gap-8 px-6 py-20 @max-[480px]/faq:px-4 @max-[480px]/faq:py-12";

const keyOf = (item: FaqItem) => item.id ?? item.question;
const normalize = (text: string) =>
	text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/** Wraps each match of `query` in a mark, keeping the original casing. */
function Highlight({ text, query }: { text: string; query: string }) {
	const needle = normalize(query.trim());
	if (!needle) return <>{text}</>;
	const haystack = normalize(text);
	const parts: ReactNode[] = [];
	let from = 0,
		at = haystack.indexOf(needle);
	while (at >= 0) {
		if (at > from) parts.push(text.slice(from, at));
		parts.push(
			<mark key={at} className="rounded-chip bg-accent-tint px-px text-inherit">
				{text.slice(at, at + needle.length)}
			</mark>,
		);
		from = at + needle.length;
		at = haystack.indexOf(needle, from);
	}
	parts.push(text.slice(from));
	return <>{parts}</>;
}

/**
 * A short window of the answer around the first match, for closed items that match only in their
 * answer.
 */
function snippet(answer: string, query: string) {
	const at = normalize(answer).indexOf(normalize(query.trim()));
	if (at === -1) return null;
	const start = Math.max(0, answer.lastIndexOf(" ", Math.max(0, at - 36)) + 1);
	const end = Math.min(answer.length, at + query.length + 60);
	return `${start > 0 ? "…" : ""}${answer.slice(start, end).trim()}${end < answer.length ? "…" : ""}`;
}

const panelVariants: Variants = {
	open: {
		height: "auto",
		opacity: 1,
		transition: {
			height: motionTokens.spring.smooth,
			opacity: { duration: duration.fast, ease: enter },
		},
	},
	closed: {
		height: 0,
		opacity: 0,
		transition: {
			height: motionTokens.spring.smooth,
			opacity: { duration: duration.instant, ease: standard },
		},
	},
};
const contentVariants: Variants = {
	open: {
		y: 0,
		filter: "blur(0px)",
		transition: {
			y: motionTokens.spring.smooth,
			filter: { duration: duration.fast, ease: enter },
		},
	},
	closed: {
		y: -6,
		filter: `blur(${motionTokens.blur.subtle}px)`,
		transition: { duration: duration.instant, ease: standard },
	},
};
const reducedPanel: Variants = {
	open: { height: "auto", opacity: 1, transition: { duration: 0 } },
	closed: { height: 0, opacity: 0, transition: { duration: 0 } },
};
/* The server cannot know the reduced-motion setting, so both content variants share the same open state: an open answer
   hydrates with identical styles whichever branch the client takes. */
const reducedContent: Variants = {
	open: { y: 0, filter: "blur(0px)", transition: { duration: 0 } },
	closed: { y: 0, filter: "blur(0px)", transition: { duration: 0 } },
};

/** Arrow keys, Home, and End move between the questions of one list. */
function onListKeyDown(event: KeyboardEvent<HTMLElement>) {
	if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
	const triggers = Array.from(
		event.currentTarget.querySelectorAll<HTMLElement>("[data-faq-trigger]"),
	);
	const index = triggers.indexOf(document.activeElement as HTMLElement);
	if (index === -1) return;
	event.preventDefault();
	const next =
		event.key === "Home"
			? 0
			: event.key === "End"
				? triggers.length - 1
				: (index + (event.key === "ArrowDown" ? 1 : -1) + triggers.length) %
					triggers.length;
	triggers[next]!.focus();
}

function Question({
	item,
	open,
	onToggle,
	query = "",
	reduced,
	baseId,
	layout,
}: {
	item: FaqItem;
	open: boolean;
	onToggle: () => void;
	query?: string;
	reduced: boolean;
	baseId: string;
	layout?: boolean;
}) {
	const key = keyOf(item);
	const safe = `${baseId}-${key.replace(/[^a-zA-Z0-9_-]/g, "")}`;
	const hint =
		query &&
		!open &&
		!normalize(item.question).includes(normalize(query.trim()))
			? snippet(item.answer, query)
			: null;
	return (
		<motion.li
			className="overflow-hidden border-b border-line"
			data-open={open ? "" : undefined}
			layout={layout && !reduced ? "position" : false}
			initial={
				layout ? (reduced ? { opacity: 0 } : { opacity: 0, height: 0 }) : false
			}
			animate={{ opacity: 1, height: "auto" }}
			exit={
				reduced
					? { opacity: 0, transition: { duration: 0 } }
					: {
							opacity: 0,
							height: 0,
							transition: {
								height: motionTokens.spring.smooth,
								opacity: { duration: duration.instant },
							},
						}
			}
			transition={
				reduced
					? { duration: 0 }
					: {
							height: motionTokens.spring.smooth,
							opacity: { duration: duration.fast },
							layout: motionTokens.spring.smooth,
						}
			}
		>
			<h3 className="m-0">
				<button
					type="button"
					id={`${safe}-q`}
					className="group/trigger flex min-h-16 w-full cursor-pointer items-center justify-between gap-4 border-0 bg-transparent px-1 py-4 text-left text-base leading-body font-medium text-ink [-webkit-tap-highlight-color:transparent]"
					data-faq-trigger=""
					aria-expanded={open}
					aria-controls={`${safe}-a`}
					onClick={onToggle}
				>
					<span className="min-w-0">
						<Highlight text={item.question} query={query} />
					</span>
					<Plus
						className={cn(
							"flex-none [transition:transform_var(--duration-spring)_var(--ease-spring),color_var(--duration-fast)_var(--ease-standard)] motion-reduce:transition-none",
							open
								? "transform-[rotate(45deg)] text-ink"
								: "text-ink-3 group-hover/trigger:text-ink",
						)}
						size={18}
						strokeWidth={1.75}
						aria-hidden="true"
					/>
				</button>
			</h3>
			<AnimatePresence initial={false}>
				{hint && (
					<motion.p
						key="hint"
						className="m-0 overflow-hidden pt-0 pr-10 pb-4 pl-1 text-sm leading-body text-ink-3 @max-[480px]/faq:pr-2"
						initial={{ opacity: 0, height: 0 }}
						animate={{ opacity: 1, height: "auto" }}
						exit={{ opacity: 0, height: 0 }}
						transition={
							reduced
								? { duration: 0 }
								: {
										height: motionTokens.spring.smooth,
										opacity: { duration: duration.fast },
									}
						}
					>
						<Highlight text={hint} query={query} />
					</motion.p>
				)}
			</AnimatePresence>
			<AnimatePresence initial={false}>
				{open && (
					<motion.section
						key="answer"
						id={`${safe}-a`}
						aria-labelledby={`${safe}-q`}
						className="overflow-hidden"
						variants={reduced ? reducedPanel : panelVariants}
						initial="closed"
						animate="open"
						exit="closed"
					>
						<motion.p
							className="m-0 pt-0 pr-10 pb-5 pl-1 text-base leading-relaxed text-pretty text-ink-2 @max-[480px]/faq:pr-2"
							variants={reduced ? reducedContent : contentVariants}
						>
							<Highlight text={item.answer} query={query} />
						</motion.p>
					</motion.section>
				)}
			</AnimatePresence>
		</motion.li>
	);
}

/** The way to reach a person: a quiet card whose arrow leans forward on hover. */
const contactClass =
	"group/contact flex w-full cursor-pointer items-center justify-between gap-4 rounded-window border border-line bg-surface px-5 py-4 text-left text-ink no-underline [-webkit-tap-highlight-color:transparent] [transition:transform_var(--duration-fast)_var(--ease-standard),background-color_var(--duration-fast)_var(--ease-standard)] hover:bg-hover active:transform-[scale(.99)] motion-reduce:transition-none motion-reduce:active:transform-none";

function Contact({
	contact,
}: {
	contact: NonNullable<FaqSectionProps["contact"]>;
}) {
	const inner = (
		<>
			<span className="grid min-w-0 gap-0.5">
				<span className="text-sm/[inherit] font-medium">{contact.label}</span>
				{contact.description && (
					<span className="text-sm/[inherit] text-ink-3">
						{contact.description}
					</span>
				)}
			</span>
			<ArrowRight
				className="flex-none text-ink-3 transition-transform duration-fast ease-standard group-hover/contact:translate-x-0.5 group-hover/contact:text-ink motion-reduce:transition-none"
				size={16}
				strokeWidth={1.75}
				aria-hidden="true"
			/>
		</>
	);
	return contact.href ? (
		<ProvidedLink
			className={contactClass}
			href={contact.href}
			onClick={contact.onClick}
		>
			{inner}
		</ProvidedLink>
	) : (
		<button type="button" className={contactClass} onClick={contact.onClick}>
			{inner}
		</button>
	);
}

const DEFAULT_CONTACT: NonNullable<FaqSectionProps["contact"]> = {
	label: "Still have a question?",
	description: "Our team replies within a day.",
};

/**
 * A frequently asked questions section in three layouts: one centered accordion, a category rail
 * beside its questions, and a searchable list that filters and highlights as you type. Answers open
 * on a height spring with the icon turning to a close mark; arrow keys move between questions.
 */
export const FaqSection = forwardRef<HTMLElement, FaqSectionProps>(
	function FaqSection(
		{
			variant = "accordion",
			title = "Frequently asked questions",
			description = "What marketing teams ask before they connect their first brand.",
			items = faqExampleItems,
			multiple = false,
			value,
			defaultValue,
			onValueChange,
			category: categoryProp,
			onCategoryChange,
			query: queryProp,
			onQueryChange,
			contact = DEFAULT_CONTACT,
			className,
		},
		ref,
	) {
		const id = useId();
		const reduced = !!useReducedMotion();
		const [innerOpen, setInnerOpen] = useState<string[]>(
			defaultValue ?? (items[0] ? [keyOf(items[0])] : []),
		);
		const open = value ?? innerOpen;
		const categories = useMemo(
			() =>
				Array.from(new Set(items.map((item) => item.category ?? "General"))),
			[items],
		);
		const [innerCategory, setInnerCategory] = useState(
			categories[0] ?? "General",
		);
		const activeCategory = categoryProp ?? innerCategory;
		const [direction, setDirection] = useState(0);
		const [innerQuery, setInnerQuery] = useState("");
		const query = queryProp ?? innerQuery;

		const setOpen = (next: string[]) => {
			if (value === undefined) setInnerOpen(next);
			onValueChange?.(next);
		};
		const toggle = (key: string) =>
			setOpen(
				open.includes(key)
					? open.filter((entry) => entry !== key)
					: multiple
						? [...open, key]
						: [key],
			);
		const chooseCategory = (next: string) => {
			if (next === activeCategory) return;
			setDirection(
				Math.sign(
					categories.indexOf(next) - categories.indexOf(activeCategory),
				),
			);
			if (categoryProp === undefined) setInnerCategory(next);
			onCategoryChange?.(next);
		};
		const setQuery = (next: string) => {
			if (queryProp === undefined) setInnerQuery(next);
			onQueryChange?.(next);
		};

		const needle = normalize(query.trim());
		const results =
			variant === "search" && needle
				? items.filter((item) =>
						normalize(`${item.question} ${item.answer}`).includes(needle),
					)
				: items;
		const heading = (
			<div
				className={cn(
					"grid gap-3",
					variant !== "columns" && "justify-items-center text-center",
				)}
			>
				<h2
					id={`${id}-title`}
					className="m-0 font-display text-3xl leading-display font-medium tracking-display text-balance @min-[720px]/faq:text-4xl"
				>
					{title}
				</h2>
				{description && (
					<p className="m-0 max-w-[480px] text-base leading-body text-pretty text-ink-2">
						{description}
					</p>
				)}
			</div>
		);
		// Arrow keys are handled once on the list and move focus between its question buttons.
		const list = (entries: FaqItem[], layout = false) => (
			// oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- delegated from the question buttons inside
			<ul
				className="m-0 list-none border-t border-line p-0"
				onKeyDown={onListKeyDown}
			>
				<AnimatePresence initial={false}>
					{entries.map((item) => (
						<Question
							key={keyOf(item)}
							item={item}
							open={open.includes(keyOf(item))}
							onToggle={() => toggle(keyOf(item))}
							query={variant === "search" ? query : ""}
							reduced={reduced}
							baseId={id}
							layout={layout}
						/>
					))}
				</AnimatePresence>
			</ul>
		);

		return (
			<section
				ref={ref}
				className={cn(
					"@container/faq bg-page font-body tracking-body text-ink",
					className,
				)}
				data-variant={variant}
				aria-labelledby={`${id}-title`}
			>
				{variant === "accordion" && (
					<div className={stack}>
						{heading}
						{list(items)}
						{contact && <Contact contact={contact} />}
					</div>
				)}

				{variant === "columns" && (
					<div className="mx-auto grid max-w-[1120px] grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)] items-start gap-16 px-8 py-20 @max-[760px]/faq:grid-cols-[minmax(0,1fr)] @max-[760px]/faq:gap-8 @max-[760px]/faq:px-6 @max-[480px]/faq:px-4 @max-[480px]/faq:py-12">
						<div className="sticky top-6 grid gap-6 @max-[760px]/faq:static">
							{heading}
							<LayoutGroup id={`${id}-rail`}>
								<div
									className="grid gap-0.5 @max-[760px]/faq:flex @max-[760px]/faq:scrollbar-none @max-[760px]/faq:overflow-x-auto @max-[760px]/faq:[&::-webkit-scrollbar]:hidden"
									role="group"
									aria-label="Question topics"
								>
									{categories.map((entry) => {
										const count = items.filter(
											(item) => (item.category ?? "General") === entry,
										).length;
										return (
											<button
												key={entry}
												type="button"
												className={cn(
													"relative isolate flex h-10 cursor-pointer items-center justify-between gap-3 rounded-button border-0 bg-transparent px-3.5 text-left text-sm/[inherit] font-medium whitespace-nowrap transition-[color] duration-fast ease-standard [-webkit-tap-highlight-color:transparent] hover:text-ink motion-reduce:transition-none @max-[760px]/faq:flex-none",
													entry === activeCategory ? "text-ink" : "text-ink-2",
												)}
												aria-pressed={entry === activeCategory}
												onClick={() => chooseCategory(entry)}
											>
												{entry === activeCategory && (
													<motion.span
														layoutId="category"
														className="absolute inset-0 -z-10 rounded-[inherit] bg-hover"
														transition={
															reduced
																? { duration: 0 }
																: motionTokens.spring.morph
														}
														aria-hidden="true"
													/>
												)}
												<span>{entry}</span>
												<span className="text-xs/[inherit] text-ink-3 tabular-nums">
													{count}
												</span>
											</button>
										);
									})}
								</div>
							</LayoutGroup>
							{contact && <Contact contact={contact} />}
						</div>
						<div className="relative min-w-0">
							<AnimatePresence
								initial={false}
								mode="popLayout"
								custom={direction}
							>
								<motion.div
									key={activeCategory}
									className="w-full"
									custom={direction}
									initial={
										reduced
											? { opacity: 0 }
											: {
													opacity: 0,
													y: direction * 16,
													filter: `blur(${motionTokens.blur.subtle}px)`,
												}
									}
									animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
									exit={
										reduced
											? { opacity: 0, transition: { duration: 0 } }
											: {
													opacity: 0,
													y: direction * -12,
													filter: `blur(${motionTokens.blur.subtle}px)`,
													transition: {
														duration: duration.instant,
														ease: standard,
													},
												}
									}
									transition={
										reduced
											? { duration: 0 }
											: {
													y: motionTokens.spring.smooth,
													opacity: { duration: duration.fast, ease: enter },
													filter: { duration: duration.fast, ease: enter },
												}
									}
								>
									{list(
										items.filter(
											(item) => (item.category ?? "General") === activeCategory,
										),
									)}
								</motion.div>
							</AnimatePresence>
						</div>
					</div>
				)}

				{variant === "search" && (
					<div className={stack}>
						{heading}
						<div className="grid gap-2">
							<SearchField
								label="Search questions"
								placeholder="Try voice, publish, or plan"
								value={query}
								onValueChange={setQuery}
							/>
							<p
								className="m-0 text-sm/[inherit] text-ink-3 tabular-nums"
								aria-live="polite"
							>
								{needle
									? `${results.length} ${results.length === 1 ? "answer" : "answers"}`
									: `${items.length} questions`}
							</p>
						</div>
						{list(results, true)}
						<AnimatePresence initial={false}>
							{needle && results.length === 0 && (
								<motion.div
									key="empty"
									className="grid justify-items-center gap-3 py-6 text-center"
									initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
									animate={{ opacity: 1, y: 0 }}
									exit={{
										opacity: 0,
										transition: { duration: duration.instant },
									}}
									transition={{
										duration: reduced ? 0 : duration.standard,
										ease: enter,
									}}
								>
									<p className="m-0 text-sm/[inherit] text-ink-2">
										No answers mention “{query.trim()}”.
									</p>
									<Button
										variant="secondary"
										size="sm"
										onClick={() => setQuery("")}
									>
										Clear search
									</Button>
								</motion.div>
							)}
						</AnimatePresence>
						{contact && <Contact contact={contact} />}
					</div>
				)}
			</section>
		);
	},
);

FaqSection.displayName = "FaqSection";

const variantOptions = [
	{ value: "accordion", label: "Accordion" },
	{ value: "columns", label: "Two column" },
	{ value: "search", label: "Searchable" },
];

/** Preview: the FAQ with a switch between its three layouts. */
export function FaqSectionBlock({
	variant: initial = "accordion",
}: {
	variant?: FaqSectionVariant;
}) {
	const [variant, setVariant] = useState<FaqSectionVariant>(initial);
	const [asked, setAsked] = useState(false);
	return (
		<div className="grid w-full justify-items-center gap-4">
			<SegmentedControl
				label="FAQ layout"
				options={variantOptions}
				value={variant}
				onValueChange={(next) => setVariant(next as FaqSectionVariant)}
			/>
			<div className="w-full overflow-hidden rounded-window border border-line bg-page">
				<FaqSection
					key={variant}
					variant={variant}
					contact={{
						label: asked ? "Message sent to support" : "Still have a question?",
						description: asked
							? "Katerina will reply within a day."
							: "Our team replies within a day.",
						onClick: () => setAsked(true),
					}}
				/>
			</div>
		</div>
	);
}

export default FaqSectionBlock;

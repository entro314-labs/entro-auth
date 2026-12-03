"use client";

import { Check, Minus } from "lucide-react";
import {
	animate,
	AnimatePresence,
	motion,
	useReducedMotion,
} from "motion/react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";

import { Button } from "../../button/button";
import { motionTokens } from "../../lib/motion-tokens";
import { cn } from "../../lib/utils";
import SegmentedControl from "../../segmented-control/segmented-control";
import { Switch } from "../../switch/switch";

export type PlanComparisonBilling = "monthly" | "yearly";

export interface PlanComparisonPlan {
	id: string;
	name: string;
	/** One line under the name. */
	note?: string;
	/** The price as it should read, such as "€19". Used when the plan has no `prices`. */
	price?: string;
	/** What `price` is for, such as "per month". */
	period?: string;
	/**
	 * Prices by billing period, as numbers. They count to the new value when billing switches, after
	 * the block's `currency`, with two decimals.
	 */
	prices?: Record<PlanComparisonBilling, number>;
	/** The control under the price, in place of the select toggle. */
	action?: ReactNode;
}

export interface PlanComparisonFeature {
	label: string;
	/** By plan id: a text, or true and false for included and not included. */
	values: Record<string, string | boolean>;
}

/** The block's own words, for an interface that is not in English. */
export interface PlanComparisonLabels {
	compare: string;
	/** "5 of 8 features": the shown count (animated) and the total. */
	count: (shown: ReactNode, all: number) => ReactNode;
	differencesOnly: string;
	/** Header of the feature name column. */
	features: string;
	included: string;
	notIncluded: string;
	/** Marks the `current` plan. */
	current: string;
	/** Names the matrix, given the plan names. */
	table: (plans: string[]) => string;
	/** Names a plan's column, given its name. */
	plan: (name: string) => string;
	/** The billing switch and its two options. */
	billing: string;
	monthly: string;
	yearly: string;
	/** Under the billing switch: monthly, or yearly with the largest saving in whole percent. */
	billedMonthly: string;
	billedYearly: (saving: number) => string;
	/** After a numeric price. */
	perMonth: string;
	perYear: string;
	/** The select toggle, unpressed and pressed, and the announcement of a choice. */
	select: (plan: string) => string;
	selected: string;
	announceSelected: (plan: string) => string;
}

const defaultLabels: PlanComparisonLabels = {
	compare: "Compare plans",
	count: (shown, all) => (
		<>
			{shown} of {all} features
		</>
	),
	differencesOnly: "Show differences only",
	features: "What changes",
	included: "Included",
	notIncluded: "Not included",
	current: "Current plan",
	table: (plans) =>
		`${plans.length > 1 ? `${plans.slice(0, -1).join(", ")} and ` : ""}${plans.at(-1) ?? ""} plan comparison`,
	plan: (name) => `${name} plan`,
	billing: "Billing period",
	monthly: "Monthly",
	yearly: "Yearly",
	billedMonthly: "Billed month to month",
	billedYearly: (saving) =>
		saving > 0 ? `Billed yearly, save up to ${saving} %` : "Billed yearly",
	perMonth: "per month",
	perYear: "per year",
	select: (plan) => `Select ${plan}`,
	selected: "Selected",
	announceSelected: (plan) => `${plan} selected`,
};

export interface PlanComparisonProps {
	/** Leave out `plans` to render the Anasa demo; every content prop then defaults to the demo's. */
	plans?: PlanComparisonPlan[];
	features?: PlanComparisonFeature[];
	title?: string;
	description?: ReactNode;
	/** Id of the plan to mark, such as the one the account is on. */
	current?: string;
	/** The line under the matrix: currency, terms, what is not open yet. */
	footer?: ReactNode;
	/**
	 * The monthly and yearly switch over the plans' `prices`. Shown by default when every plan has
	 * `prices`.
	 */
	billing?: boolean;
	defaultBilling?: PlanComparisonBilling;
	/** Written before numeric prices. */
	currency?: string;
	/** Select toggles under the plans that have no `action`. */
	selectable?: boolean;
	/**
	 * In the narrow layout, drop the plans' notes and controls and show included / not included as a
	 * check and a dash, as the block always does below 120px per plan. For three or more plans with
	 * long labels.
	 */
	condensed?: boolean;
	onSelectedChange?: (id: string | null) => void;
	labels?: Partial<PlanComparisonLabels>;
	className?: string;
}

/**
 * Anasa's two smaller cloud plans. Prices and credits are the published ones; credit costs are per
 * use.
 */
const demoPlans: PlanComparisonPlan[] = [
	{
		id: "cloud",
		name: "Cloud",
		note: "For notes and daily summaries",
		prices: { monthly: 4.99, yearly: 39.99 },
	},
	{
		id: "plus",
		name: "Cloud Plus",
		note: "For heavy AI use",
		prices: { monthly: 6.99, yearly: 69.99 },
	},
];

const both = (cloud: string | boolean, plus: string | boolean = cloud) => ({
	cloud,
	plus,
});
const demoFeatures: PlanComparisonFeature[] = [
	{ label: "Local app and Markdown files", values: both(true) },
	{ label: "AI credits each month", values: both("400", "1,000") },
	{ label: "Yearly price", values: both("€39.99", "€69.99") },
	{ label: "Smart Connections", values: both("3 credits") },
	{ label: "Chat", values: both("3 credits") },
	{ label: "Note summary", values: both("5 credits") },
	{ label: "Daily summary", values: both("10 credits") },
	{ label: "Tag suggestions", values: both("1 credit") },
];

const demo = {
	title: "Add Anasa Cloud to your vault",
	description:
		"Only the details that change between plans. Switch billing to see what you would pay.",
	footer: "Prices in EUR. The local app is free; hosted services are optional.",
};

/**
 * Layout follows the block's own width. Two plans go narrow (each feature name above its values) at
 * 540px, that is 540 / 3.1 per column with the feature column counted as 1.1; more plans go narrow
 * at the same width per column. Compared in tenths, so the two-plan threshold is exact.
 */
const NARROW_AT = 540;
/** Below this width per plan, the plan's note and control leave the columns. */
const TIGHT_COLUMN = 120;

/** Visually hidden but read by screen readers. */
const srOnly =
	"absolute h-px w-px overflow-hidden whitespace-nowrap [clip-path:inset(50%)]";

/**
 * In a tight layout, included and not included are a check and a dash, with the words for screen
 * readers.
 */
function Value({
	value,
	labels,
	iconOnly,
}: {
	value: string | boolean | undefined;
	labels: PlanComparisonLabels;
	iconOnly: boolean;
}) {
	if (value === true)
		return (
			<span className="inline-flex items-center gap-1.5 text-ink [&_svg]:text-green">
				<Check size={16} strokeWidth={1.75} aria-hidden="true" />
				{iconOnly ? (
					<span className={srOnly}>{labels.included}</span>
				) : (
					labels.included
				)}
			</span>
		);
	if ((value === false || value === undefined) && iconOnly)
		return (
			<span className="inline-flex items-center text-ink-3">
				<Minus size={16} strokeWidth={1.75} aria-hidden="true" />
				<span className={srOnly}>{labels.notIncluded}</span>
			</span>
		);
	if (value === false || value === undefined)
		return <span className="text-ink-3">{labels.notIncluded}</span>;
	return <span>{value}</span>;
}

/**
 * Counts to a new value instead of jumping, keeping `decimals` digits after the point while it
 * moves.
 */
function AnimatedNumber({
	value,
	decimals = 0,
}: {
	value: number;
	decimals?: number;
}) {
	const reduce = useReducedMotion();
	const [displayValue, setDisplayValue] = useState(value);
	const previousValue = useRef(value);

	useEffect(() => {
		if (reduce) {
			previousValue.current = value;
			return;
		}

		const controls = animate(previousValue.current, value, {
			duration: motionTokens.duration.standard,
			ease: [...motionTokens.ease.enter],
			onUpdate: (latest) => setDisplayValue(latest),
		});

		previousValue.current = value;
		return () => controls.stop();
	}, [reduce, value]);

	return <>{(reduce ? value : displayValue).toFixed(decimals)}</>;
}

/**
 * Plans side by side over the features that tell them apart, with a "show differences only" filter.
 * Optional: a monthly or yearly switch over numeric prices, select toggles, and a marked current
 * plan. With no props it renders the Anasa demo.
 */
export function PlanComparison({
	plans: givenPlans,
	features: givenFeatures,
	title: givenTitle,
	description: givenDescription,
	current,
	footer: givenFooter,
	billing: givenBilling,
	defaultBilling = "monthly",
	currency = "€",
	selectable = true,
	condensed = false,
	onSelectedChange,
	labels: givenLabels,
	className,
}: PlanComparisonProps) {
	const labels = { ...defaultLabels, ...givenLabels };
	const isDemo = givenPlans === undefined;
	const plans = givenPlans ?? demoPlans;
	const features = givenFeatures ?? (isDemo ? demoFeatures : []);
	const title = givenTitle ?? (isDemo ? demo.title : undefined);
	const description =
		givenDescription ?? (isDemo ? demo.description : undefined);
	const footer = givenFooter ?? (isDemo ? demo.footer : undefined);
	const showBilling =
		givenBilling ?? plans.every((plan) => plan.prices !== undefined);

	const id = useId();
	const reduce = useReducedMotion();
	const [billing, setBilling] = useState<PlanComparisonBilling>(defaultBilling);
	const [differencesOnly, setDifferencesOnly] = useState(false);
	const [selected, setSelected] = useState<string | null>(null);
	const rootRef = useRef<HTMLElement>(null);
	const [width, setWidth] = useState(1060);
	useLayoutEffect(() => {
		const node = rootRef.current;
		if (!node) return;
		setWidth(node.getBoundingClientRect().width);
		const observer = new ResizeObserver(([entry]) => {
			if (entry) setWidth(entry.contentRect.width);
		});
		observer.observe(node);
		return () => observer.disconnect();
	}, []);
	const count = Math.max(1, plans.length);
	/* Below 720px the gutters tighten and the intro stacks; once the plan columns cannot sit beside the feature names,
	 * each feature name goes above its values, which stay aligned under the plan columns. */
	const compact = width <= 720;
	const narrow = width * 31 <= (count * 10 + 11) * NARROW_AT;
	const xs = width <= 170 * count;
	const tight = width / count < TIGHT_COLUMN;
	const condense = tight || (condensed && narrow);
	const size = !compact ? "lg" : !narrow ? "md" : !xs ? "sm" : "xs";
	const columns: CSSProperties = {
		gridTemplateColumns: narrow
			? `repeat(${count}, minmax(0, 1fr))`
			: `minmax(0, 1.1fr) repeat(${count}, minmax(0, 1fr))`,
	};

	const firstPlan = plans[0]?.id ?? "";
	const shared = (feature: PlanComparisonFeature) =>
		plans.every(
			(plan) => feature.values[plan.id] === feature.values[firstPlan],
		);
	const visibleFeatures = differencesOnly
		? features.filter((feature) => !shared(feature))
		: features;
	// The largest yearly saving against twelve monthly payments, in whole percent, for the note under the switch.
	const saving = Math.floor(
		Math.max(
			0,
			...plans.map((plan) =>
				plan.prices && plan.prices.monthly > 0
					? (1 - plan.prices.yearly / (plan.prices.monthly * 12)) * 100
					: 0,
			),
		),
	);
	const select = (plan: string) => {
		const next = selected === plan ? null : plan;
		setSelected(next);
		onSelectedChange?.(next);
	};
	const selectedName = plans.find((plan) => plan.id === selected)?.name;

	return (
		<section
			ref={rootRef}
			className={cn(
				"mx-auto w-[min(100%,1060px)] min-w-0 overflow-hidden rounded-panel border border-line bg-surface font-body text-sm leading-body tracking-body text-ink",
				className,
			)}
			data-size={size}
			aria-labelledby={title ? `${id}-title` : undefined}
			aria-label={
				title ? undefined : labels.table(plans.map((plan) => plan.name))
			}
		>
			{(title || description || showBilling) && (
				<div
					className={cn(
						"flex items-end justify-between gap-x-8 gap-y-4 px-8 pt-8 pb-6",
						compact && "flex-col items-start px-5 pt-6 pb-5",
						xs && "px-4",
					)}
				>
					<div className="max-w-[560px] min-w-0">
						{title && (
							<h2
								id={`${id}-title`}
								className={cn(
									"m-0 font-display text-3xl leading-display font-normal tracking-display text-balance",
									narrow && "text-2xl leading-display",
								)}
							>
								{title}
							</h2>
						)}
						{description && (
							<p className="mt-2 mb-0 max-w-[46ch] text-pretty text-ink-2">
								{description}
							</p>
						)}
					</div>
					{showBilling && (
						<div
							className={cn(
								"grid flex-none justify-items-end gap-1.5",
								compact && "justify-items-start",
							)}
						>
							<SegmentedControl
								label={labels.billing}
								value={billing}
								onValueChange={(value) =>
									setBilling(value === "yearly" ? "yearly" : "monthly")
								}
								options={[
									{ value: "monthly", label: labels.monthly },
									{ value: "yearly", label: labels.yearly },
								]}
							/>
							<small className="min-h-4 text-xs/[inherit] text-ink-3 tabular-nums">
								{billing === "yearly"
									? labels.billedYearly(saving)
									: labels.billedMonthly}
							</small>
						</div>
					)}
				</div>
			)}

			<div
				className={cn(
					"flex min-h-[52px] items-center justify-between gap-x-4 gap-y-2 border-t border-line px-8 py-2 [&>button]:flex-none",
					compact && "px-5",
					narrow && "flex-wrap",
					xs && "px-4",
				)}
			>
				<div className="flex items-baseline gap-2.5">
					<h3 className="m-0 text-sm/[inherit] font-medium">
						{labels.compare}
					</h3>
					<span className="min-w-[11ch] text-xs/[inherit] text-ink-3 tabular-nums">
						{labels.count(
							<AnimatedNumber value={visibleFeatures.length} />,
							features.length,
						)}
					</span>
				</div>
				<Switch
					checked={differencesOnly}
					onCheckedChange={setDifferencesOnly}
					label={labels.differencesOnly}
				/>
			</div>

			<div
				className="border-t border-line"
				role="table"
				aria-label={labels.table(plans.map((plan) => plan.name))}
			>
				{/* Plan cells share three row tracks (name, price, control), so a note that wraps in one column keeps prices and controls level. */}
				<div
					className="grid grid-rows-[auto_auto_auto]"
					style={columns}
					role="row"
				>
					<div
						className={cn(
							"row-[1/span_3] flex items-end pt-0 pr-4 pb-5 pl-8 text-xs/[inherit] text-ink-3",
							compact && "pl-5",
							narrow && "hidden",
						)}
						role="columnheader"
					>
						{labels.features}
					</div>
					{plans.map((plan, index) => {
						const isSelected = selected === plan.id;
						const isCurrent = current === plan.id;
						const control =
							plan.action ??
							(selectable ? (
								<Button
									type="button"
									variant={isSelected ? "primary" : "secondary"}
									className="w-full"
									aria-pressed={isSelected}
									onClick={() => select(plan.id)}
								>
									{isSelected ? labels.selected : labels.select(plan.name)}
								</Button>
							) : null);
						return (
							<div
								key={plan.id}
								className={cn(
									"relative row-span-3 grid min-w-0 grid-rows-subgrid content-start border-l border-line p-5 transition-[background-color] duration-standard ease-standard motion-reduce:transition-none",
									compact && "px-3.5 py-4",
									narrow && index === 0 && "border-l-0 pl-5",
									xs && (index === 0 ? "pr-3 pl-4" : "px-3"),
									tight && "px-2.5",
									(isSelected || isCurrent) && "bg-hover",
								)}
								role="columnheader"
								aria-label={
									isCurrent
										? `${labels.plan(plan.name)}, ${labels.current}`
										: labels.plan(plan.name)
								}
							>
								<div className={cn(tight && "min-w-0")}>
									<h3
										className={cn(
											"m-0 text-base/[inherit] font-medium tracking-body",
											tight && "text-sm/[inherit] wrap-anywhere",
										)}
									>
										{plan.name}
									</h3>
									{plan.note && !condense && (
										<span className="mt-0.5 block text-xs/[inherit] text-ink-3">
											{plan.note}
										</span>
									)}
									{isCurrent && (
										<span className="mt-0.5 block text-xs/[inherit] text-accent-ink">
											{labels.current}
										</span>
									)}
								</div>
								<div className="mt-4 mb-3.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
									{plan.prices && showBilling ? (
										<>
											<span
												className={cn(
													"inline-flex min-w-[3ch] font-display text-3xl/none font-normal tracking-display tabular-nums",
													narrow && "text-2xl/none",
													condense && "text-xl/none",
												)}
												aria-live="polite"
												aria-atomic="true"
											>
												{currency}
												<AnimatedNumber
													value={plan.prices[billing]}
													decimals={2}
												/>
											</span>
											<span className="text-xs/[inherit] whitespace-nowrap text-ink-3">
												{billing === "yearly"
													? labels.perYear
													: labels.perMonth}
											</span>
										</>
									) : (
										<>
											<span
												className={cn(
													"inline-flex font-display text-3xl/none font-normal tracking-display tabular-nums",
													narrow && "text-2xl/none",
													condense && "text-xl/none",
												)}
											>
												{plan.price ??
													(plan.prices
														? `${currency}${plan.prices.monthly.toFixed(2)}`
														: "")}
											</span>
											{(plan.period ??
												(plan.prices ? labels.perMonth : undefined)) && (
												<span className="text-xs/[inherit] whitespace-nowrap text-ink-3">
													{plan.period ?? labels.perMonth}
												</span>
											)}
										</>
									)}
								</div>
								{!condense && control !== null ? (
									<div className="min-w-0">{control}</div>
								) : null}
								{isSelected && (
									<motion.span
										className="absolute right-0 -bottom-px left-0 h-0.5 bg-accent"
										layoutId={`${id}-selected-rail`}
										transition={
											reduce ? { duration: 0 } : motionTokens.spring.responsive
										}
										aria-hidden="true"
									/>
								)}
								{isCurrent && !isSelected && (
									<span
										className="absolute right-0 -bottom-px left-0 h-0.5 bg-accent"
										aria-hidden="true"
									/>
								)}
							</div>
						);
					})}
				</div>

				<div className="border-t border-line" role="rowgroup">
					<AnimatePresence initial={false}>
						{visibleFeatures.map((feature) => (
							<motion.div
								key={feature.label}
								className="grid overflow-hidden border-b border-line-soft last:border-b-0"
								style={columns}
								role="row"
								initial={reduce ? false : { height: 0, opacity: 0 }}
								animate={{ height: "auto", opacity: 1 }}
								exit={
									reduce
										? undefined
										: {
												height: 0,
												opacity: 0,
												transition: {
													height: motionTokens.spring.smooth,
													opacity: { duration: motionTokens.duration.fast },
												},
											}
								}
								transition={
									reduce
										? { duration: 0 }
										: {
												height: motionTokens.spring.smooth,
												opacity: {
													duration: motionTokens.duration.standard,
													ease: [...motionTokens.ease.enter],
													delay: 0.04,
												},
											}
								}
							>
								<div
									className={cn(
										"flex min-h-11 min-w-0 items-center py-2.5 pr-5 pl-8 text-ink",
										compact && "pl-5",
										narrow &&
											"col-span-full min-h-0 px-5 pt-2.5 pb-0 text-xs/[inherit] text-ink-2",
										xs && "px-4",
										tight && "px-2.5",
									)}
									role="rowheader"
								>
									{feature.label}
								</div>
								{plans.map((plan, index) => (
									<div
										key={plan.id}
										className={cn(
											"flex min-h-11 min-w-0 items-center border-l border-line px-5 py-2.5 text-ink-2 transition-[background-color,color] duration-standard ease-standard motion-reduce:transition-none",
											compact && "px-3.5",
											narrow && "min-h-0 border-l-0 pt-1 pb-2.5",
											narrow &&
												(index === 0 ? "pl-5" : "border-l border-line-soft"),
											xs && (index === 0 ? "pr-3 pl-4" : "px-3"),
											tight && "px-2.5",
											(selected === plan.id || current === plan.id) &&
												"bg-hover text-ink",
										)}
										role="cell"
									>
										<span className={srOnly}>{plan.name}</span>
										<Value
											value={feature.values[plan.id]}
											labels={labels}
											iconOnly={condense}
										/>
									</div>
								))}
							</motion.div>
						))}
					</AnimatePresence>
				</div>
			</div>

			{(footer || selectable) && (
				<div
					className={cn(
						"flex min-h-12 items-center justify-between gap-x-6 gap-y-2 border-t border-line px-8 py-3 text-xs/[inherit] text-ink-3",
						compact && "flex-col items-start px-5",
						xs && "px-4",
						!footer && "sr-only",
					)}
				>
					{footer ? <span>{footer}</span> : null}
					{selectable && (
						<p
							className={cn(
								"m-0 min-h-[1.4em] text-right text-ink-2",
								compact && "text-left",
								srOnly,
							)}
							role="status"
							aria-live="polite"
						>
							{selectedName ? labels.announceSelected(selectedName) : ""}
						</p>
					)}
				</div>
			)}
		</section>
	);
}

export default PlanComparison;

"use client";
/* eslint-disable @next/next/no-img-element -- plain images keep the block portable outside Next.js. */

import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import {
	AnimatePresence,
	LayoutGroup,
	animate,
	motion,
	useMotionValue,
	useReducedMotion,
} from "motion/react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { MouseEvent, ReactNode } from "react";

import { motionTokens } from "../../lib/motion-tokens";
import { ProvidedLink } from "../../lib/provider";
import { cn } from "../../lib/utils";

import { blogCategories, blogPosts } from "./blog-grid-data";
import type { BlogPost } from "./blog-grid-data";

export type { BlogAuthor, BlogPost } from "./blog-grid-data";

export interface BlogGridProps {
	title?: string;
	description?: string;
	posts?: BlogPost[];
	/** Category filter labels, in order. "All" is added in front. */
	categories?: string[];
	/** Active category, or "All" (controlled). */
	category?: string;
	defaultCategory?: string;
	onCategoryChange?: (category: string) => void;
	/** One based page (controlled). */
	page?: number;
	defaultPage?: number;
	onPageChange?: (page: number) => void;
	/** Cards per page below the featured post. Defaults to 6. */
	pageSize?: number;
	/** Shows the newest post of the current filter as a large card on page one. Defaults to true. */
	showFeatured?: boolean;
	/** Link for each post. When set, cards render as links and the in-place reader is off. */
	getHref?: (post: BlogPost) => string;
	/** Called when a post opens, from a link or the in-place reader. */
	onPostOpen?: (post: BlogPost) => void;
	className?: string;
}

/**
 * The app's link (see IrisProvider), so a post card can animate and still route like any other
 * link.
 */
const MotionLink = motion.create(ProvidedLink);
const smooth = motionTokens.spring.smooth;
const morph = motionTokens.spring.morph;
const standard = [...motionTokens.ease.standard] as [
	number,
	number,
	number,
	number,
];
const dateFormat = new Intl.DateTimeFormat("en-US", {
	month: "short",
	day: "numeric",
	year: "numeric",
	timeZone: "UTC",
});
/** Dates read day first with a three-letter month, such as "6 Oct 2026". */
const formatDate = (iso: string) => {
	const parts = dateFormat.formatToParts(new Date(`${iso}T00:00:00Z`));
	const part = (type: Intl.DateTimeFormatPartTypes) =>
		parts.find((item) => item.type === type)?.value ?? "";
	return `${part("day")} ${part("month")} ${part("year")}`;
};

/* Container steps of the `blog` container: 900 px (two columns), 680 px (tighter gutters, stacked featured post), 540 px (one column). */
const displayTitle =
	"m-0 font-display font-medium leading-display tracking-display text-balance";
const pill =
	"relative isolate cursor-pointer rounded-button text-sm/[inherit] font-medium text-ink-2 [-webkit-tap-highlight-color:transparent]";
const highlight = "absolute inset-0 -z-1 rounded-[inherit]";
/** The cover zooms a little while its card is hovered, and the frame dips while it is pressed. */
const image =
	"block size-full object-cover transition-transform duration-considered ease-standard motion-safe:group-hover/card:transform-[scale(1.03)] motion-reduce:transition-none";
const avatar = "size-6 flex-none rounded-full bg-hover object-cover";
const meta =
	"m-0 flex flex-wrap gap-1.5 text-xs/[inherit] text-ink-3 [&>span:first-child]:font-medium [&>span:first-child]:text-ink";
const pageButton = cn(
	pill,
	"inline-flex h-9 min-w-9 items-center justify-center gap-1.5 tabular-nums [transition:color_var(--duration-fast)_var(--ease-standard),transform_var(--duration-instant)_var(--ease-standard)]",
);
/** Previous and next drop their words below 540 px and keep the chevrons. */
const pageStep = cn(
	pageButton,
	"px-3 enabled:hover:text-ink enabled:active:transform-[scale(.97)] disabled:cursor-default disabled:text-ink-3 disabled:opacity-50 @max-[540px]/blog:p-0 @max-[540px]/blog:[&_span]:hidden",
);
const paragraph =
	"m-0 text-lg/relaxed text-ink-2 text-pretty @max-[680px]/blog:text-base/relaxed";

function useControllable<T>(
	value: T | undefined,
	initial: T,
	onChange?: (next: T) => void,
) {
	const [inner, setInner] = useState(initial);
	const current = value !== undefined ? value : inner;
	const set = (next: T) => {
		if (value === undefined) setInner(next);
		onChange?.(next);
	};
	return [current, set] as const;
}

/**
 * Springs its height when the page or filter changes, so the pagination below glides instead of
 * jumping. Other resizes (a late font, a narrower window) apply at once.
 */
function AutoHeight({
	changeKey,
	reduced,
	className,
	children,
}: {
	changeKey: string;
	reduced: boolean;
	className?: string;
	children: ReactNode;
}) {
	const clipRef = useRef<HTMLDivElement>(null);
	const contentRef = useRef<HTMLDivElement>(null);
	const height = useMotionValue<number | "auto">("auto");
	const lastKey = useRef(changeKey),
		armedUntil = useRef(0);
	useLayoutEffect(() => {
		if (lastKey.current === changeKey) return;
		lastKey.current = changeKey;
		armedUntil.current = performance.now() + 900;
	}, [changeKey]);
	useEffect(() => {
		const clip = clipRef.current,
			content = contentRef.current;
		if (!clip || !content || typeof ResizeObserver === "undefined") return;
		let controls: ReturnType<typeof animate> | undefined;
		const observer = new ResizeObserver(() => {
			const next = content.offsetHeight;
			controls?.stop();
			if (
				!next ||
				reduced ||
				height.get() === "auto" ||
				performance.now() > armedUntil.current
			) {
				height.jump(next || "auto");
				// oxlint-disable-next-line entro-auth/no-delete -- Local change: deleting a dataset key removes the DOM attribute; unicorn/prefer-dom-node-dataset forbids removeAttribute
				delete clip.dataset.clip;
				return;
			}
			clip.dataset.clip = "";
			controls = animate(height, next, {
				...smooth,
				onComplete: () => {
					// oxlint-disable-next-line entro-auth/no-delete -- Local change: deleting a dataset key removes the DOM attribute; unicorn/prefer-dom-node-dataset forbids removeAttribute
					delete clip.dataset.clip;
				},
			});
		});
		observer.observe(content);
		return () => {
			observer.disconnect();
			controls?.stop();
		};
	}, [height, reduced]);
	return (
		<motion.div
			ref={clipRef}
			className="min-w-0 data-clip:overflow-hidden"
			style={{ height }}
		>
			<div ref={contentRef} className={className}>
				{children}
			</div>
		</motion.div>
	);
}

function Meta({ post }: { post: BlogPost }) {
	return (
		<p className={meta}>
			<span>{post.category}</span>
			<span aria-hidden="true">·</span>
			<time dateTime={post.date}>{formatDate(post.date)}</time>
		</p>
	);
}

function Byline({ post }: { post: BlogPost }) {
	return (
		<div className="mt-2 flex min-w-0 items-center gap-2 text-sm/[inherit]">
			{post.author.avatar ? (
				<img
					className={avatar}
					src={post.author.avatar}
					alt=""
					width={24}
					height={24}
					loading="lazy"
				/>
			) : (
				<span className={avatar} aria-hidden="true" />
			)}
			<span className="min-w-0 truncate">{post.author.name}</span>
			<span className="flex-none text-ink-3 before:mr-2 before:content-['·']">
				{post.readTime} min read
			</span>
		</div>
	);
}

export function BlogGrid({
	title = "Blog",
	description = "Release notes, design decisions and engineering write-ups from the notdocs team.",
	posts = blogPosts,
	categories = blogCategories,
	category: categoryProp,
	defaultCategory = "All",
	onCategoryChange,
	page: pageProp,
	defaultPage = 1,
	onPageChange,
	pageSize = 6,
	showFeatured = true,
	getHref,
	onPostOpen,
	className,
}: BlogGridProps) {
	const reduced = useReducedMotion();
	const uid = useId();
	const rootRef = useRef<HTMLElement>(null);
	const [category, setCategoryState] = useControllable(
		categoryProp,
		defaultCategory,
		onCategoryChange,
	);
	const [page, setPageState] = useControllable(
		pageProp,
		defaultPage,
		onPageChange,
	);
	const [direction, setDirection] = useState(0);
	const [reading, setReading] = useState<BlogPost | null>(null);
	/**
	 * The post the reader just closed. Its image morphs back into its card while the rest of the
	 * index fades in around it.
	 */
	const [returning, setReturning] = useState<string | null>(null);
	const lastOpened = useRef<string | null>(null);
	const backRef = useRef<HTMLButtonElement>(null);
	/* The reader moves focus to its back button as it opens. */
	useEffect(() => {
		if (reading) backRef.current?.focus();
	}, [reading]);

	const sorted = posts.toSorted((a, b) => b.date.localeCompare(a.date));
	const filtered =
		category === "All"
			? sorted
			: sorted.filter((post) => post.category === category);
	const featured =
		showFeatured && filtered.length > 1
			? (filtered.find((post) => post.featured) ?? filtered[0])
			: null;
	const rest = featured
		? filtered.filter((post) => post !== featured)
		: filtered;
	const pageCount = Math.max(1, Math.ceil(rest.length / pageSize));
	const safePage = Math.min(Math.max(1, page), pageCount);
	const pagePosts = rest.slice((safePage - 1) * pageSize, safePage * pageSize);

	function scrollToTop() {
		const node = rootRef.current;
		if (node && node.getBoundingClientRect().top < 0)
			node.scrollIntoView({
				behavior: reduced ? "auto" : "smooth",
				block: "start",
			});
	}
	function setCategory(next: string) {
		if (next === category) return;
		setDirection(0);
		setReturning(null);
		setCategoryState(next);
		setPageState(1);
	}
	function setPage(next: number) {
		if (next === safePage || next < 1 || next > pageCount) return;
		setDirection(next > safePage ? 1 : -1);
		setReturning(null);
		setPageState(next);
		scrollToTop();
	}
	function open(post: BlogPost, event: MouseEvent) {
		onPostOpen?.(post);
		if (getHref) return;
		event.preventDefault();
		lastOpened.current = post.id;
		setReading(post);
		scrollToTop();
	}
	function close() {
		setReturning(lastOpened.current);
		setReading(null);
		requestAnimationFrame(() => {
			const card = rootRef.current?.querySelector<HTMLElement>(
				`[data-post="${lastOpened.current}"]`,
			);
			card?.focus({ preventScroll: true });
			card?.scrollIntoView({
				block: "nearest",
				behavior: reduced ? "auto" : "smooth",
			});
		});
	}

	const renderCard = (post: BlogPost, isFeatured = false) => {
		const href = getHref?.(post);
		const inner = (
			<>
				{post.image && (
					<motion.div
						layoutId={reduced ? undefined : `${uid}-image-${post.id}`}
						transition={morph}
						className={cn(
							"relative aspect-3/2 overflow-hidden rounded-window bg-hover transition-transform duration-fast ease-standard group-active/card:transform-[scale(.99)] motion-reduce:transition-none",
							isFeatured &&
								"aspect-16/10 rounded-surface @max-[680px]/blog:aspect-3/2 @max-[680px]/blog:rounded-window",
						)}
					>
						<img
							className={image}
							src={post.image.src}
							alt={post.image.alt}
							loading={isFeatured ? "eager" : "lazy"}
						/>
					</motion.div>
				)}
				<div className={cn("grid content-start gap-2", isFeatured && "gap-3")}>
					<Meta post={post} />
					<h3
						className={
							isFeatured
								? cn(
										"text-[clamp(var(--text-2xl),1rem+2.2cqi,var(--text-3xl))]",
										displayTitle,
									)
								: "m-0 text-lg/snug font-medium text-balance transition-[color] duration-fast ease-standard group-hover/card:text-ink-2"
						}
					>
						{post.title}
					</h3>
					<p
						className={cn(
							"m-0 line-clamp-2 text-sm/normal text-pretty text-ink-2",
							isFeatured && "line-clamp-3 text-base/normal",
						)}
					>
						{post.excerpt}
					</p>
					<Byline post={post} />
				</div>
			</>
		);
		const cardClass = cn(
			"group/card grid content-start gap-4 rounded-panel text-inherit no-underline [-webkit-tap-highlight-color:transparent]",
			isFeatured &&
				"grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] items-center gap-10 @max-[900px]/blog:gap-6 @max-[680px]/blog:grid-cols-1 @max-[680px]/blog:gap-4",
		);
		const fades = returning !== null && (reduced || post.id !== returning);
		return (
			<MotionLink
				key={post.id}
				className={cardClass}
				href={href ?? `#${post.id}`}
				data-post={post.id}
				onClick={(event) => open(post, event)}
				{...enterFade(fades)}
			>
				{inner}
			</MotionLink>
		);
	};

	/**
	 * Fades a piece of the index or reader in on its own, so the shared image is never dimmed by a
	 * fading parent mid morph.
	 */
	const enterFade = (on: boolean) => ({
		initial: on ? { opacity: 0 } : (false as const),
		animate: { opacity: 1 },
		transition: { duration: motionTokens.duration.standard, ease: standard },
	});
	const back = returning !== null;
	const tabs = ["All", ...categories];
	const pageKey = `${category}-${safePage}`;

	return (
		<section
			ref={rootRef}
			className={cn(
				"@container/blog w-full min-w-0 bg-page font-body tracking-body text-ink",
				className,
			)}
			aria-label={title}
		>
			<LayoutGroup id={uid}>
				<div className="relative mx-auto max-w-[1180px] px-6 py-16 @max-[680px]/blog:px-4 @max-[680px]/blog:py-12">
					<AnimatePresence mode="popLayout" initial={false}>
						{reading ? (
							<motion.article
								key="reader"
								className="mx-auto grid max-w-[760px] gap-8"
								exit={{
									opacity: 0,
									transition: {
										duration: motionTokens.duration.exit,
										ease: standard,
									},
								}}
								aria-labelledby={`${uid}-reader-title`}
							>
								<motion.button
									type="button"
									className="-ml-2 inline-flex h-9 w-fit cursor-pointer items-center gap-1.5 rounded-button pr-3 pl-2 text-sm/[inherit] font-medium text-ink-2 [transition:color_var(--duration-fast)_var(--ease-standard),background-color_var(--duration-fast)_var(--ease-standard)] hover:bg-hover hover:text-ink"
									onClick={close}
									ref={backRef}
									{...enterFade(true)}
								>
									<ArrowLeft size={16} aria-hidden="true" />
									All posts
								</motion.button>
								<motion.header className="grid gap-3" {...enterFade(true)}>
									<Meta post={reading} />
									<h2
										id={`${uid}-reader-title`}
										className={cn(
											"text-[clamp(var(--text-2xl),1rem+3.4cqi,var(--text-4xl))]",
											displayTitle,
										)}
									>
										{reading.title}
									</h2>
									<Byline post={reading} />
								</motion.header>
								{reading.image && (
									<motion.div
										layoutId={
											reduced ? undefined : `${uid}-image-${reading.id}`
										}
										transition={morph}
										className="aspect-video overflow-hidden rounded-surface bg-hover"
										{...(reduced ? enterFade(true) : {})}
									>
										<img
											className={image}
											src={reading.image.src}
											alt={reading.image.alt}
										/>
									</motion.div>
								)}
								<motion.div
									className="grid gap-5"
									initial={{ opacity: 0, y: reduced ? 0 : 12 }}
									animate={{ opacity: 1, y: 0 }}
									transition={{ ...smooth, delay: reduced ? 0 : 0.12 }}
								>
									<p
										className={cn(
											paragraph,
											"text-xl/normal text-ink @max-[680px]/blog:text-lg/normal",
										)}
									>
										{reading.excerpt}
									</p>
									{(reading.body ?? []).map((text) => (
										<p key={text} className={paragraph}>
											{text}
										</p>
									))}
								</motion.div>
							</motion.article>
						) : (
							<motion.div
								key="index"
								className="grid gap-8"
								exit={{
									opacity: 0,
									transition: {
										duration: motionTokens.duration.exit,
										ease: standard,
									},
								}}
							>
								<motion.header
									className="grid max-w-[600px] gap-3"
									{...enterFade(back)}
								>
									<h2
										className={cn(
											"text-[clamp(1.75rem,1rem+3cqi,var(--text-4xl))]",
											displayTitle,
										)}
									>
										{title}
									</h2>
									{description && (
										<p className="m-0 text-base leading-body text-pretty text-ink-2">
											{description}
										</p>
									)}
								</motion.header>

								<motion.fieldset
									className="-mx-6 flex min-w-0 scrollbar-none gap-0.5 overflow-x-auto px-6 @max-[680px]/blog:-mx-4 @max-[680px]/blog:px-4 [&::-webkit-scrollbar]:hidden"
									aria-label="Filter by category"
									{...enterFade(back)}
								>
									{tabs.map((tab) => (
										<button
											key={tab}
											type="button"
											className={cn(
												pill,
												"h-9 flex-none px-4 whitespace-nowrap transition-[color] duration-fast ease-standard aria-pressed:text-page hover:aria-[pressed=false]:text-ink",
											)}
											aria-pressed={tab === category}
											onClick={() => setCategory(tab)}
										>
											{tab === category && (
												<motion.span
													layoutId={`${uid}-filter`}
													className={cn(highlight, "bg-ink")}
													transition={reduced ? { duration: 0 } : morph}
												/>
											)}
											<span>{tab}</span>
										</button>
									))}
								</motion.fieldset>

								<AutoHeight
									changeKey={`${pageKey}-${pageCount}`}
									reduced={Boolean(reduced)}
									className="grid gap-8"
								>
									<AnimatePresence
										mode="wait"
										initial={false}
										custom={direction}
									>
										<motion.div
											key={pageKey}
											className="grid gap-12 @max-[680px]/blog:gap-10"
											initial={
												reduced
													? { opacity: 0 }
													: {
															opacity: 0,
															x: direction * 24,
															y: direction ? 0 : 10,
														}
											}
											animate={{ opacity: 1, x: 0, y: 0 }}
											exit={
												reduced
													? { opacity: 0 }
													: {
															opacity: 0,
															x: direction * -24,
															transition: {
																duration: motionTokens.duration.exit,
																ease: standard,
															},
														}
											}
											transition={{
												...smooth,
												opacity: { duration: motionTokens.duration.standard },
											}}
										>
											{featured && safePage === 1 && renderCard(featured, true)}
											{pagePosts.length > 0 && (
												<div className="grid grid-cols-3 gap-x-6 gap-y-12 @max-[900px]/blog:grid-cols-2 @max-[680px]/blog:gap-x-4 @max-[680px]/blog:gap-y-10 @max-[540px]/blog:grid-cols-1">
													{pagePosts.map((post) => renderCard(post))}
												</div>
											)}
											{filtered.length === 0 && (
												<p className="m-0 py-16 text-center text-ink-2">
													No posts in {category} yet.
												</p>
											)}
										</motion.div>
									</AnimatePresence>

									<AnimatePresence initial={back}>
										{pageCount > 1 && (
											<motion.nav
												key="pagination"
												className="relative flex items-center justify-between gap-3 pt-6 before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-line before:content-['']"
												aria-label="Pagination"
												initial={{ opacity: 0 }}
												animate={{ opacity: 1 }}
												exit={{
													opacity: 0,
													transition: {
														duration: motionTokens.duration.exit,
														ease: standard,
													},
												}}
												transition={{
													duration: motionTokens.duration.standard,
													ease: standard,
												}}
											>
												<button
													type="button"
													className={pageStep}
													onClick={() => setPage(safePage - 1)}
													disabled={safePage === 1}
													aria-label="Previous page"
												>
													<ChevronLeft size={16} aria-hidden="true" />
													<span>Previous</span>
												</button>
												<div className="flex gap-0.5">
													{Array.from(
														{ length: pageCount },
														(_, index) => index + 1,
													).map((number) => (
														<button
															key={number}
															type="button"
															className={cn(
																pageButton,
																"p-0 hover:text-ink aria-[current=page]:text-ink",
															)}
															aria-current={
																number === safePage ? "page" : undefined
															}
															aria-label={`Page ${number}`}
															onClick={() => setPage(number)}
														>
															{number === safePage && (
																<motion.span
																	layoutId={`${uid}-page`}
																	className={cn(highlight, "bg-hover")}
																	transition={reduced ? { duration: 0 } : morph}
																/>
															)}
															<span>{number}</span>
														</button>
													))}
												</div>
												<button
													type="button"
													className={pageStep}
													onClick={() => setPage(safePage + 1)}
													disabled={safePage === pageCount}
													aria-label="Next page"
												>
													<span>Next</span>
													<ChevronRight size={16} aria-hidden="true" />
												</button>
											</motion.nav>
										)}
									</AnimatePresence>
								</AutoHeight>
							</motion.div>
						)}
					</AnimatePresence>
				</div>
			</LayoutGroup>
		</section>
	);
}

/** Preview: the blog index with the in-place reader. */
export function BlogGridBlock() {
	return <BlogGrid />;
}

export default BlogGridBlock;

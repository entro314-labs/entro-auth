import { ArrowDown, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { cloneElement, isValidElement } from "react";
import type { ReactNode } from "react";

import type { CardCopy } from "@/components/examples/example-card";

/** A chapter's number from its position: "01", "02", … */
export const chapterNumber = (position: number) =>
	String(position + 1).padStart(2, "0");

/**
 * One chapter of the alternate landing page. The chapters follow the order the owner ranked what sets
 * Entro Auth apart. Chapter and card numbers come from position, so reordering the array renumbers
 * them; the post-quantum and agents bands carry their own "01" and "02" eyebrows, so keep those two
 * first or change the bands.
 */
export interface Chapter {
	/** Anchor id; the index at the top and each chapter's hand-off link point to it. */
	id: string;
	/** Short name for the index and the eyebrow. */
	name: string;
	title: string;
	/** What the chapter shows, in words the docs back. */
	intro?: string;
	/** Option and plugin names, shown as code chips. */
	keys?: readonly string[];
	/** The docs page that backs the chapter. */
	href: string;
	/** A band that already introduces this chapter on the site; replaces the standard head. */
	band?: ReactNode;
	/** Motion studies for the chapter's features, each with a key; their index is set from their position. */
	cards?: ReactNode[];
	/** Live components that prove the chapter, shown after the cards. */
	live?: ReactNode;
	/** One line that carries the reader into the next chapter. */
	bridge?: string;
}

/** The numbered route through the page: every chapter, linked to its anchor. */
export function ChapterIndex({ chapters }: { chapters: readonly Chapter[] }) {
	return (
		<ol className="grid grid-cols-2 gap-x-12 max-[900px]:grid-cols-1">
			{chapters.map((chapter, position) => (
				<li key={chapter.id} className="border-b border-line">
					<a
						href={`#${chapter.id}`}
						className="group grid grid-cols-[44px_1fr_20px] items-baseline gap-3 py-4 text-ink no-underline"
					>
						<span className="voice text-code text-record">
							{chapterNumber(position)}
						</span>
						<span className="grid gap-0.5">
							<span className="text-[15px] font-medium group-hover:text-accent-ink">
								{chapter.name}
							</span>
							<span className="text-sm leading-body text-ink-2">
								{chapter.title}
							</span>
						</span>
						<ArrowDown
							size={16}
							aria-hidden="true"
							className="text-ink-3 transition-transform duration-fast group-hover:translate-y-0.5 group-hover:text-accent-ink"
						/>
					</a>
				</li>
			))}
		</ol>
	);
}

/**
 * The cards of a chapter on one dark panel, two to a row; an odd first card takes the whole row. Each
 * card is numbered after its chapter: "03.1", "03.2", …
 */
function CardPanel({ cards, number }: { cards: ReactNode[]; number: string }) {
	return (
		<div
			data-theme="dark"
			className={`grid grid-cols-2 gap-3 rounded-[32px] bg-page p-3 text-ink max-[900px]:grid-cols-1 ${cards.length % 2 === 1 ? "[&>*:first-child]:col-span-2 max-[900px]:[&>*:first-child]:col-span-1" : ""}`}
		>
			{cards.map((card, i) =>
				isValidElement<CardCopy>(card)
					? cloneElement(card, { index: `${number}.${i + 1}` })
					: card,
			)}
		</div>
	);
}

function ChapterHead({
	chapter,
	number,
}: {
	chapter: Chapter;
	number: string;
}) {
	return (
		<div className="grid grid-cols-[1fr_1.1fr] items-end gap-14 pb-10 max-[900px]:grid-cols-1 max-[900px]:gap-5">
			<div className="grid gap-5">
				<p className="voice text-micro tracking-[0.1em] text-record uppercase">
					{number} · {chapter.name}
				</p>
				<h2 className="display text-[48px] max-[900px]:text-[34px]">
					{chapter.title}
				</h2>
			</div>
			<div className="grid gap-4">
				{chapter.intro ? (
					<p className="text-[16px] leading-[1.6] text-ink-2">
						{chapter.intro}
					</p>
				) : null}
				<p className="flex flex-wrap gap-1.5">
					{(chapter.keys ?? []).map((key) => (
						<code
							key={key}
							className="voice rounded-chip bg-inset px-1.5 py-0.5 text-code-sm text-ink-2"
						>
							{key}
						</code>
					))}
				</p>
				<Link
					href={chapter.href}
					className="flex w-fit items-center gap-1 text-label text-accent-ink no-underline"
				>
					Read the docs
					<ArrowUpRight size={14} aria-hidden="true" />
				</Link>
			</div>
		</div>
	);
}

/** The line at the end of a chapter that names the next one and links to it. */
function Bridge({
	text,
	next,
	nextNumber,
}: {
	text: string;
	next?: Chapter;
	nextNumber: string;
}) {
	return (
		<p className="mt-10 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-line pt-5 text-[15px] leading-body text-ink-2">
			{text}
			{next ? (
				<a
					href={`#${next.id}`}
					className="voice flex items-center gap-1.5 text-code-sm text-accent-ink no-underline"
				>
					<span className="text-record">{nextNumber}</span> {next.name}
					<ArrowDown size={13} aria-hidden="true" />
				</a>
			) : null}
		</p>
	);
}

/** A chapter: its head (or the band that already introduces it), its cards, its live proof, its hand-off. */
export function ChapterSection({
	chapter,
	position,
	next,
}: {
	chapter: Chapter;
	/** Zero-based place in the page; the chapter's number comes from it. */
	position: number;
	next?: Chapter;
}) {
	const number = chapterNumber(position);
	const body = (
		<>
			{chapter.cards ? (
				<CardPanel cards={chapter.cards} number={number} />
			) : null}
			{chapter.live ? (
				<div className={chapter.cards ? "mt-6" : ""}>{chapter.live}</div>
			) : null}
			{chapter.bridge ? (
				<Bridge
					text={chapter.bridge}
					next={next}
					nextNumber={chapterNumber(position + 1)}
				/>
			) : null}
		</>
	);
	if (chapter.band) {
		return (
			<section
				id={chapter.id}
				aria-label={`${number} ${chapter.name}`}
				className="scroll-mt-20 pb-24 max-[900px]:pb-16"
			>
				{chapter.band}
				{/* Pulled up into the band's bottom padding, so the cards read as the band's continuation. */}
				<div className="relative mx-auto -mt-12 max-w-[1120px] px-8 max-[900px]:-mt-8 max-[900px]:px-5">
					{body}
				</div>
			</section>
		);
	}
	return (
		<section
			id={chapter.id}
			aria-label={`${number} ${chapter.name}`}
			className="mx-auto max-w-[1120px] scroll-mt-20 px-8 pb-24 max-[900px]:px-5 max-[900px]:pb-16"
		>
			<ChapterHead chapter={chapter} number={number} />
			{body}
		</section>
	);
}

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { cloneElement, isValidElement } from "react";
import type { ReactNode } from "react";

import type { CardOptions } from "@/components/examples/example-card";

/** Columns a cell takes in the six-column feature grid. */
export type Span = 2 | 3 | 4 | 6;

/** One animated card in a chapter's grid, with the columns it takes. */
export interface GridCell {
	span: Span;
	card: ReactNode;
}

/**
 * One chapter of the alternate landing page. The chapters follow one person through an app: signing
 * in, staying signed in, their team, their agents, the other apps that trust yours, and the people
 * kept out. Chapter and card numbers come from position, so reordering the array renumbers them.
 */
export interface Chapter {
	/** Anchor id. */
	id: string;
	/** Short name for the eyebrow. */
	name: string;
	title: string;
	/** What the chapter shows, in words the docs back. */
	intro: string;
	/** The docs page that backs the chapter. */
	href: string;
	/**
	 * The chapter's cards, laid out in a six-column grid after the text cell, which takes two columns
	 * of the first row. Each row's spans should add up to six (the first row's to four).
	 */
	cells: GridCell[];
}

const SPAN: Record<Span, string> = {
	2: "col-span-2",
	3: "col-span-3",
	4: "col-span-4",
	6: "col-span-6",
};

/**
 * A chapter as one feature grid: its text in the first cell, then its cards. Full-width cards put their
 * text beside the illustration. Below 900 px every cell takes the whole row.
 */
export function ChapterSection({
	chapter,
	position,
}: {
	chapter: Chapter;
	/** Zero-based place in the page; the chapter's number comes from it. */
	position: number;
}) {
	const n = String(position + 1).padStart(2, "0");
	return (
		<section
			id={chapter.id}
			aria-labelledby={`${chapter.id}-title`}
			className="mx-auto max-w-[1120px] scroll-mt-20 px-8 pb-16 max-[900px]:px-5 max-[900px]:pb-12"
		>
			<div className="grid grid-cols-6 gap-3 max-[900px]:grid-cols-1">
				<div className="col-span-2 grid content-center gap-4 py-6 pr-4 max-[900px]:col-span-1 max-[900px]:py-2">
					<p className="voice text-micro tracking-[0.1em] text-record uppercase">
						{n} · {chapter.name}
					</p>
					<h2
						id={`${chapter.id}-title`}
						className="display text-[34px] max-[900px]:text-[28px]"
					>
						{chapter.title}
					</h2>
					<p className="text-[15px] leading-[1.6] text-ink-2">
						{chapter.intro}
					</p>
					<Link
						href={chapter.href}
						className="flex w-fit items-center gap-1 text-label text-accent-ink no-underline"
					>
						Read the docs
						<ArrowUpRight size={14} aria-hidden="true" />
					</Link>
				</div>
				{chapter.cells.map(({ span, card }, i) => (
					<div
						key={i}
						className={`${SPAN[span]} min-w-0 max-[900px]:col-span-1`}
					>
						{isValidElement<CardOptions>(card)
							? cloneElement(card, {
									index: `${n}.${i + 1}`,
									layout: span === 6 ? "split" : "stack",
								})
							: card}
					</div>
				))}
			</div>
		</section>
	);
}

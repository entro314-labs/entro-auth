import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { cloneElement, isValidElement } from "react";
import type { ReactNode } from "react";

import type { CardCopy } from "@/components/examples/example-card";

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
	/** Motion studies, each with a key. The first sits beside the text, the rest below it. */
	cards: ReactNode[];
}

const number = (position: number) => String(position + 1).padStart(2, "0");

/** Numbers each card after its chapter ("03.1", "03.2", …). */
function numbered(cards: ReactNode[], chapter: string, offset = 0) {
	return cards.map((card, i) =>
		isValidElement<CardCopy>(card)
			? cloneElement(card, { index: `${chapter}.${i + 1 + offset}` })
			: card,
	);
}

/**
 * A chapter: its text beside its lead card, then its other cards two to a row. When the other cards
 * are odd in number, the last one takes the whole row.
 */
export function ChapterSection({
	chapter,
	position,
}: {
	chapter: Chapter;
	/** Zero-based place in the page; the chapter's number comes from it. */
	position: number;
}) {
	const n = number(position);
	const [lead, ...rest] = chapter.cards;
	return (
		<section
			id={chapter.id}
			aria-labelledby={`${chapter.id}-title`}
			className="mx-auto max-w-[1120px] scroll-mt-20 px-8 pb-20 max-[900px]:px-5 max-[900px]:pb-14"
		>
			<div className="grid grid-cols-[0.85fr_1.15fr] items-center gap-12 max-[900px]:grid-cols-1 max-[900px]:gap-6">
				<div className="grid content-center gap-4">
					<p className="voice text-micro tracking-[0.1em] text-record uppercase">
						{n} · {chapter.name}
					</p>
					<h2
						id={`${chapter.id}-title`}
						className="display text-[40px] max-[900px]:text-[30px]"
					>
						{chapter.title}
					</h2>
					<p className="text-[16px] leading-[1.6] text-ink-2">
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
				<div data-theme="dark" className="text-ink">
					{numbered([lead], n)}
				</div>
			</div>
			{rest.length ? (
				<div
					data-theme="dark"
					className={`mt-3 grid grid-cols-2 gap-3 text-ink max-[900px]:grid-cols-1 ${rest.length % 2 === 1 ? "[&>*:last-child]:col-span-2 max-[900px]:[&>*:last-child]:col-span-1" : ""}`}
				>
					{numbered(rest, n, 1)}
				</div>
			) : null}
		</section>
	);
}

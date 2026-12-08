import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "@/components/locale-link";

/**
 * One chapter of the landing page. Every chapter aligns cleanly to a two-column axis with zero
 * stretched `col-span-2` stages and alternates surface tinting for inter-chapter breathing room.
 */
export interface LandingChapter {
	/** Anchor id used by `ChapterNav`. */
	id: string;
	/** Display index such as `"01"`. */
	number: string;
	/** Short eyebrow label. */
	name: string;
	title: string;
	/** Architectural guarantee framed without repeating card descriptions verbatim. */
	intro: string;
	/** Relevant plugin or option identifiers rendered as code chips. */
	chips: readonly string[];
	/** Backing documentation link. */
	href: string;
	/**
	 * `"pair"`: two-column editorial header above a 2-up card row (with optional `extra` slot).
	 * `"quadrant"`: unified 2×2 grid where cell 1 is the editorial lead card and cells 2–4 are three studies.
	 */
	layout: "pair" | "quadrant";
	/** Applies a subtle full-width tonal surface band for liminal chapter separation. */
	tinted?: boolean;
	cards: readonly ReactNode[];
	extra?: ReactNode;
}

function ChipList({ chips }: { chips: readonly string[] }) {
	return (
		<ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
			{chips.map((chip) => (
				<li key={chip}>
					<code className="voice inline-block rounded-chip border border-line bg-inset px-2 py-0.5 text-code-sm text-ink-2">
						{chip}
					</code>
				</li>
			))}
		</ul>
	);
}

/** Renders a the landing page chapter in either `"pair"` or `"quadrant"` geometry. */
export function LandingChapterSection({
	chapter,
	readDocs,
}: {
	chapter: LandingChapter;
	/** The label of the link to the chapter's docs page. */
	readDocs: string;
}) {
	const bandClass = chapter.tinted
		? "scroll-mt-32 border-y border-line bg-surface/55 py-24 dark:bg-canvas/40 max-[900px]:py-16"
		: "scroll-mt-32 py-24 max-[900px]:py-16";

	return (
		<section
			id={chapter.id}
			aria-labelledby={`${chapter.id}-title`}
			className={bandClass}
		>
			<div className="mx-auto max-w-[1120px] px-8 max-[900px]:px-5">
				{chapter.layout === "pair" ? (
					<>
						<div className="mb-10 grid grid-cols-2 items-end gap-10 max-[900px]:mb-7 max-[900px]:grid-cols-1 max-[900px]:gap-5">
							<div className="grid gap-3">
								<p className="voice text-micro tracking-[0.1em] text-record uppercase">
									{chapter.number} · {chapter.name}
								</p>
								<h2
									id={`${chapter.id}-title`}
									className="display text-[44px] max-[900px]:text-[32px]"
								>
									{chapter.title}
								</h2>
							</div>
							<div className="grid gap-4">
								<p className="text-[16px] leading-[1.6] text-ink-2">
									{chapter.intro}
								</p>
								<ChipList chips={chapter.chips} />
								<Link
									href={chapter.href}
									className="flex w-fit items-center gap-1 text-label text-accent-ink no-underline hover:underline"
								>
									{readDocs}
									<ArrowUpRight size={14} aria-hidden="true" />
								</Link>
							</div>
						</div>
						<div className="grid grid-cols-2 gap-4 max-[900px]:grid-cols-1">
							{chapter.cards}
						</div>
						{chapter.extra ? <div className="mt-4">{chapter.extra}</div> : null}
					</>
				) : (
					<div className="grid grid-cols-2 gap-4 max-[900px]:grid-cols-1">
						<div className="flex flex-col justify-between gap-6 rounded-surface border border-line bg-surface p-8 max-[900px]:p-6">
							<div className="grid gap-4">
								<p className="voice text-micro tracking-[0.1em] text-record uppercase">
									{chapter.number} · {chapter.name}
								</p>
								<h2
									id={`${chapter.id}-title`}
									className="display text-[38px] max-[900px]:text-[30px]"
								>
									{chapter.title}
								</h2>
								<p className="text-[15.5px] leading-[1.6] text-ink-2">
									{chapter.intro}
								</p>
							</div>
							<div className="grid gap-4 border-t border-line pt-5">
								<ChipList chips={chapter.chips} />
								<Link
									href={chapter.href}
									className="flex w-fit items-center gap-1 text-label text-accent-ink no-underline hover:underline"
								>
									{readDocs}
									<ArrowUpRight size={14} aria-hidden="true" />
								</Link>
							</div>
						</div>
						{chapter.cards}
					</div>
				)}
			</div>
		</section>
	);
}

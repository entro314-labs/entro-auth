"use client";

import { Pause, Play } from "lucide-react";
import { useId, useState } from "react";

import { Button } from "../../button/button";
import { cn } from "../../lib/utils";
import { Marquee } from "../../marquee/marquee";

import { LogoCarousel, LogoFlip, LogoSwap } from "./logo-cycles";

export interface LogoMarqueeBrand {
	name: string;
	/**
	 * Monochrome SVG, drawn as a mask in the text color. Pass an empty string for a name-only
	 * wordmark.
	 */
	icon: string;
	/**
	 * Single brand color for the mark in color tone. Leave out for brands whose mark is black or
	 * white.
	 */
	color?: string;
	/** Full color SVG for multicolor marks, used in color tone instead of `icon`. */
	colorIcon?: string;
}

export type LogoMarqueeTone = "color" | "mono";

export type LogoMarqueeVariant = "marquee" | "carousel" | "flip" | "swap";

export interface LogoMarqueeProps {
	title?: string;
	description?: string;
	brands?: LogoMarqueeBrand[];
	/** `color` shows each mark in its official colors; `mono` draws every mark in the text color. */
	tone?: LogoMarqueeTone;
	/**
	 * How the logos move: `marquee` scrolls the whole row; `carousel`, `flip` and `swap` cycle them
	 * through four slots, rippling up column by column, turning over like cards, or changing one slot
	 * at a time.
	 */
	variant?: LogoMarqueeVariant;
}

const exampleBrands: LogoMarqueeBrand[] = [
	"CapyDB",
	"notdocs",
	"MyRoomie",
	"ErmisAI",
	"Anasa",
	"Entrolytics",
	"OpsisID",
].map((name) => ({ name, icon: "" }));

/* Below 640 px of container width the section tightens: one column intro, smaller type and marks. */
const markClass = "block size-[22px] flex-none @max-[640px]/logos:size-5";

function BrandMark({
	brand,
	tone,
}: {
	brand: LogoMarqueeBrand;
	tone: LogoMarqueeTone;
}) {
	if (!brand.icon && !brand.colorIcon) return null; // a name-only brand is its own wordmark
	if (tone === "color" && brand.colorIcon) {
		return (
			// oxlint-disable-next-line nextjs/no-img-element -- brand SVGs come from the consumer and may be on any origin, which next/image would reject
			<img
				className={cn(markClass, "object-contain")}
				src={brand.colorIcon}
				alt=""
				width={22}
				height={22}
				draggable={false}
			/>
		);
	}
	return (
		<span
			className={cn(
				markClass,
				"bg-current mask-contain mask-center mask-no-repeat",
			)}
			style={{
				maskImage: `url("${brand.icon}")`,
				WebkitMaskImage: `url("${brand.icon}")`,
				color: tone === "color" ? brand.color : undefined,
			}}
			aria-hidden="true"
		/>
	);
}

const brandClass = (tone: LogoMarqueeTone) =>
	cn(
		"inline-flex flex-none items-center gap-2.5 whitespace-nowrap",
		tone === "color" ? "text-ink" : "text-ink-2",
	);
const nameClass =
	"text-lg/[inherit] font-medium tracking-body @max-[640px]/logos:text-base/[inherit]";

function BrandList({
	brands,
	tone,
	className,
}: {
	brands: LogoMarqueeBrand[];
	tone: LogoMarqueeTone;
	className?: string;
}) {
	return (
		// Under reduced motion the row stops and the names wrap and centre.
		<ul
			className={cn(
				"m-0 flex flex-none list-none items-center gap-x-14 p-0 pr-14 @max-[640px]/logos:gap-x-10 @max-[640px]/logos:pr-10",
				"motion-reduce:flex-1 motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:gap-y-5 motion-reduce:px-6",
				className,
			)}
			aria-label="Brands"
		>
			{brands.map((brand, index) => (
				// In color tone the marks carry the brand color and the names read at full contrast.
				<li className={brandClass(tone)} key={`${brand.name}-${index}`}>
					<BrandMark brand={brand} tone={tone} />
					<span className={nameClass}>{brand.name}</span>
				</li>
			))}
		</ul>
	);
}

export function LogoMarquee({
	title = "Products from one studio",
	description = "From managed Postgres to a newsroom desk, each product has its own people and its own interface.",
	brands = exampleBrands,
	tone = "color",
	variant = "marquee",
}: LogoMarqueeProps) {
	const titleId = useId();
	const [paused, setPaused] = useState(false);
	const cycle = {
		items: brands.map((brand, index) => (
			<span key={`${brand.name}-${index}`} className={brandClass(tone)}>
				<BrandMark brand={brand} tone={tone} />
				<span className={nameClass}>{brand.name}</span>
			</span>
		)),
		paused,
		className:
			"px-10 motion-reduce:hidden @max-[640px]/logos:px-5 @max-[640px]/logos:[--column-count:2]",
	};

	return (
		<section
			className="@container/logos w-full min-w-0 overflow-hidden rounded-surface border border-line bg-surface font-body text-sm leading-body tracking-body text-ink"
			data-tone={tone}
			aria-labelledby={titleId}
		>
			<div className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.72fr)] items-end gap-12 px-10 pt-10 pb-9 @max-[640px]/logos:grid-cols-1 @max-[640px]/logos:gap-3 @max-[640px]/logos:px-5 @max-[640px]/logos:pt-7 @max-[640px]/logos:pb-6">
				<h2
					id={titleId}
					className="m-0 max-w-[540px] font-display text-3xl leading-display font-normal tracking-display text-balance @max-[640px]/logos:text-2xl"
				>
					{title}
				</h2>
				<p className="mx-0 mt-0 mb-[3px] max-w-[36ch] text-base leading-body text-pretty text-ink-2 @max-[640px]/logos:text-sm">
					{description}
				</p>
			</div>

			<section
				className="relative overflow-hidden border-y border-line-soft mask-[linear-gradient(to_right,transparent,#000_7%,#000_93%,transparent)] py-8 @max-[640px]/logos:py-6"
				aria-label="Brands"
			>
				{variant === "marquee" ? (
					// Hovering the row holds it still, so a name can be read. The list spaces itself, so the runs add no gap.
					<Marquee duration={39} paused={paused} fade={false} gap={0}>
						<BrandList brands={brands} tone={tone} />
					</Marquee>
				) : (
					// The cycle shows a few logos at a time, so the full list stays for assistive technology, and under reduced
					// motion it replaces the cycle as the wrapped, centred row.
					<>
						<BrandList
							brands={brands}
							tone={tone}
							className="sr-only motion-reduce:not-sr-only"
						/>
						{variant === "carousel" && <LogoCarousel {...cycle} />}
						{variant === "flip" && <LogoFlip {...cycle} />}
						{variant === "swap" && <LogoSwap {...cycle} />}
					</>
				)}
			</section>

			<div className="flex items-center justify-end gap-4 px-4 py-2.5 motion-reduce:hidden @max-[640px]/logos:px-3">
				<Button
					variant="ghost"
					size="sm"
					className="text-ink-2 not-disabled:hover:text-ink-2"
					aria-label={paused ? "Play logo motion" : "Pause logo motion"}
					onClick={() => setPaused((value) => !value)}
				>
					{paused ? (
						<>
							<Play size={16} strokeWidth={1.75} aria-hidden="true" />
							Play
						</>
					) : (
						<>
							<Pause size={16} strokeWidth={1.75} aria-hidden="true" />
							Pause
						</>
					)}
				</Button>
				<span className="sr-only" aria-live="polite">
					{paused ? "Motion paused" : ""}
				</span>
			</div>
		</section>
	);
}

export default LogoMarquee;

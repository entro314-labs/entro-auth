"use client";

import type { TOCItemType } from "fumadocs-core/toc";
import { TOCItem } from "fumadocs-core/toc";
import { useOnChange } from "fumadocs-core/utils/use-on-change";
import {
	TOCProvider,
	TOCScrollArea,
	useTOCItems,
} from "fumadocs-ui/components/toc";
import { Text } from "lucide-react";
import type { CSSProperties } from "react";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface BlogTOCProps {
	items: TOCItemType[];
}

export function BlogTOC({ items }: BlogTOCProps) {
	const topLevelItems = items.filter((item) => item.depth <= 2);
	if (topLevelItems.length === 0) return null;

	return (
		<TOCProvider toc={topLevelItems}>
			<BlogTOCPanel />
		</TOCProvider>
	);
}

/**
 * The table of contents of the Glass layout, drawn here from the library's
 * generic pieces. The layout's own component reads the Glass layout's context,
 * and a blog post is not inside that layout.
 */
function BlogTOCPanel() {
	const items = useTOCItems();
	const [hover, setHover] = useState(false);
	const [mobileOpen, setMobileOpen] = useState(false);
	const [focused, setFocused] = useState(false);
	const [inAnimation, setInAnimation] = useState(false);
	const exitTimerRef = useRef<number | null>(null);
	const transitionTimerRef = useRef<number | null>(null);
	const open = hover || mobileOpen || focused;

	useOnChange(open, () => {
		setInAnimation(true);
		if (transitionTimerRef.current) {
			window.clearTimeout(transitionTimerRef.current);
		}
		transitionTimerRef.current = window.setTimeout(() => {
			setInAnimation(false);
		}, 300);
	});

	return (
		<>
			<div
				className={cn(
					"fixed inset-0 z-10 backdrop-blur-sm transition-opacity duration-300 [mask-image:radial-gradient(circle_at_center_right,white,white_200px,transparent_500px)] xl:hidden",
					!open && "opacity-0 pointer-events-none",
				)}
				onClick={() => setMobileOpen(false)}
			/>
			<TOCScrollArea
				id="nd-toc"
				className={cn(
					"blog-toc z-10 grid transition-[width,padding] duration-300 [grid-area:right]",
					"xl:sticky xl:top-10 xl:h-[calc(100dvh---spacing(10))] md:layout:[--fd-right-width:12px] xl:layout:[--fd-right-width:240px] xl:items-center xl:pe-4",
					"max-xl:fixed max-xl:top-1/2 max-xl:-translate-y-1/2 max-xl:end-1 max-xl:bg-fd-popover max-xl:text-fd-popover-foreground max-xl:border max-xl:rounded-xl max-xl:shadow-md max-xl:mask-none max-xl:max-h-[calc(100dvh---spacing(32))] max-xl:grid-cols-[calc(240px---spacing(6))]",
					inAnimation && "overflow-y-hidden",
					open
						? "max-xl:w-[240px] max-xl:p-3"
						: "max-md:w-4 max-md:ps-[calc(--spacing(1.5)-1px)] max-xl:w-6 max-xl:ps-[calc(--spacing(2.5)-1px)] max-xl:overflow-clip",
				)}
				onFocus={(event) => {
					if (event.target.matches(":focus-visible")) setFocused(true);
				}}
				onBlur={(event) => {
					if (!event.currentTarget.contains(event.relatedTarget)) {
						setFocused(false);
					}
				}}
				onPointerDown={(event) => {
					if (
						!mobileOpen &&
						(event.pointerType === "touch" || event.pointerType === "pen")
					) {
						setMobileOpen(true);
					}
				}}
				onPointerEnter={(event) => {
					if (event.pointerType !== "mouse") return;
					if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
					if (!hover) setHover(true);
				}}
				onPointerLeave={(event) => {
					if (!hover || event.pointerType !== "mouse") return;
					if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
					exitTimerRef.current = window.setTimeout(
						() => {
							setHover(false);
						},
						// Leaving by the edge of the window is usually a slip of the hand.
						window.innerWidth - event.clientX < 30 ? 700 : 50,
					);
				}}
			>
				<div className="flex flex-col xl:items-end xl:text-end">
					<h3
						id="nd-toc-title"
						className={cn(
							"inline-flex items-center gap-1.5 overflow-hidden text-xs text-fd-muted-foreground transition-[opacity,height] opacity-0 h-0",
							open
								? "opacity-100 h-6"
								: "xl:[@media(hover:none)]:opacity-100 xl:[@media(hover:none)]:h-6",
						)}
					>
						<Text className="size-3.5 shrink-0" />
						On this page
					</h3>
					<div
						className={cn(
							"grid grid-cols-1 transition-[grid-template-rows]",
							open
								? "[--row:calc(6*var(--spacing))]"
								: "[--row:calc(3*var(--spacing))] xl:[@media(hover:none)]:[--row:calc(6*var(--spacing))]",
							(!open || inAnimation) &&
								"pointer-events-none xl:[@media(hover:none)]:pointer-events-auto",
						)}
						style={{ gridTemplateRows: `repeat(${items.length}, var(--row))` }}
					>
						{items.map((item) => (
							<TOCItem
								key={item.url}
								href={item.url}
								className="group prose prose-xs flex items-center gap-2 text-fd-muted-foreground transition-colors data-[active=true]:text-fd-primary data-[active=false]:hover:text-fd-accent-foreground xl:flex-row-reverse"
								onClick={() => setMobileOpen(false)}
								autoScroll={open && !inAnimation}
							>
								<div
									className={cn(
										"shrink-0 bg-fd-muted-foreground/50 rounded-full size-1 transition-[background-color,width,height] group-data-[active=true]:bg-fd-primary",
										open
											? "w-(--width) h-px"
											: "transition-[width,height] duration-300 xl:[@media(hover:none)]:w-(--width) xl:[@media(hover:none)]:h-px",
									)}
									style={
										{
											"--width": `calc(pow(${item.depth}, 1.5) * var(--spacing))`,
										} as CSSProperties
									}
								/>
								<span
									className={cn(
										"truncate transition-opacity opacity-0",
										open
											? "opacity-100"
											: "xl:[@media(hover:none)]:opacity-100",
									)}
								>
									{item.title}
								</span>
							</TOCItem>
						))}
					</div>
				</div>
			</TOCScrollArea>
		</>
	);
}

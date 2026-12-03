import type { CSSProperties, HTMLAttributes, ReactNode } from "react";

import { cn } from "../lib/utils";

export interface MarqueeProps extends Omit<
	HTMLAttributes<HTMLDivElement>,
	"children"
> {
	/** One run of the content; it is repeated once to close the loop. */
	children: ReactNode;
	/** Seconds for one full loop; longer content needs more. */
	duration?: number;
	/** Which way the row travels. */
	direction?: "left" | "right";
	/** Holds the row while the pointer is over it, so an item can be read. */
	pauseOnHover?: boolean;
	/** Stops the row, for a Pause control beside it. */
	paused?: boolean;
	/** Fades the row into its edges. */
	fade?: boolean;
	/** Space after each item and between the two runs, in px. */
	gap?: number;
}

/**
 * A row of content that travels sideways in a seamless loop: logos, testimonials, release notes.
 * Under reduced motion it stands still, with the items wrapped and centred.
 */
export function Marquee({
	children,
	duration = 40,
	direction = "left",
	pauseOnHover = true,
	paused = false,
	fade = true,
	gap = 56,
	className,
	style,
	...props
}: MarqueeProps) {
	// Each run carries its own trailing gap, so moving the track by half its width lands exactly on the second run.
	const run = (copy: boolean) => (
		<div
			className={cn(
				"flex flex-none items-center gap-(--marquee-gap) pr-(--marquee-gap)",
				"motion-reduce:flex-1 motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:gap-y-5 motion-reduce:px-6",
				copy && "motion-reduce:hidden",
			)}
			aria-hidden={copy || undefined}
			inert={copy || undefined}
		>
			{children}
		</div>
	);
	return (
		<div
			{...props}
			className={cn(
				"group/marquee relative w-full min-w-0 overflow-hidden",
				fade &&
					"mask-[linear-gradient(to_right,transparent,#000_7%,#000_93%,transparent)]",
				className,
			)}
			style={
				{
					"--marquee-gap": `${gap}px`,
					"--marquee-duration": `${duration}s`,
					...style,
				} as CSSProperties
			}
		>
			<div
				className={cn(
					"flex w-max animate-marquee-travel will-change-transform",
					direction === "right" && "[animation-direction:reverse]",
					pauseOnHover && "group-hover/marquee:[animation-play-state:paused]",
					paused && "[animation-play-state:paused]",
					"motion-reduce:w-auto motion-reduce:animate-none motion-reduce:justify-center motion-reduce:will-change-auto",
				)}
			>
				{run(false)}
				{run(true)}
			</div>
		</div>
	);
}

export default Marquee;

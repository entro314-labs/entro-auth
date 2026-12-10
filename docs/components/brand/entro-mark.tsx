import type { SVGProps } from "react";

/**
 * Entro Auth's padlock: a one-stroke shackle over the Entro314 four-quadrant body (ink, amber, ink,
 * blue). Colours come from the mark tokens in globals.css, so it follows the theme. The shapes match
 * scripts/readme-art.py's `mark()`, which draws the README art, the icons and the badges.
 */
export function EntroMark({
	size = 20,
	...props
}: { size?: number } & SVGProps<SVGSVGElement>) {
	return (
		<svg viewBox="21 13.5 78 95.5" height={size} aria-hidden="true" {...props}>
			<path
				d="M42 54V40a18 18 0 0 1 36 0v14"
				fill="none"
				stroke="var(--mark-ink)"
				strokeWidth={11}
				strokeLinecap="round"
			/>
			<rect
				x={24}
				y={56}
				width={34}
				height={23}
				rx={5}
				fill="var(--mark-ink)"
			/>
			<rect
				x={62}
				y={56}
				width={34}
				height={23}
				rx={5}
				fill="var(--mark-amber)"
			/>
			<rect
				x={24}
				y={83}
				width={34}
				height={23}
				rx={5}
				fill="var(--mark-ink)"
			/>
			<rect
				x={62}
				y={83}
				width={34}
				height={23}
				rx={5}
				fill="var(--mark-blue)"
			/>
		</svg>
	);
}

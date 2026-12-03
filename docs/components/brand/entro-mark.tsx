import type { SVGProps } from "react";

/**
 * Entro Auth's padlock: a shackle over the Entro314 four-quadrant body. Colours come from the mark tokens
 * in globals.css, so it follows the theme.
 */
export function EntroMark({
	size = 20,
	...props
}: { size?: number } & SVGProps<SVGSVGElement>) {
	return (
		<svg viewBox="112 100 288 336" height={size} aria-hidden="true" {...props}>
			<path
				fill="var(--mark-ink)"
				d="M168 244V196a88 88 0 0 1 176 0v48h-40v-48a48 48 0 0 0-96 0v48z"
			/>
			<path
				fill="var(--mark-ink)"
				d="M128 272A36 36 0 0 1 164 236H250V308.83A22 22 0 0 0 234.83 324H128Z"
			/>
			<path
				fill="var(--mark-amber)"
				d="M384 272A36 36 0 0 0 348 236H262V308.83A22 22 0 0 1 277.17 324H384Z"
			/>
			<path
				fill="var(--mark-deep)"
				d="M128 388A36 36 0 0 0 164 424H250V351.17A22 22 0 0 1 234.83 336H128Z"
			/>
			<path
				fill="var(--mark-blue)"
				d="M384 388A36 36 0 0 1 348 424H262V351.17A22 22 0 0 0 277.17 336H384Z"
			/>
		</svg>
	);
}

export interface ProgressRingProps {
	/** Share complete from 0 to 1, clamped. Ignored while `indeterminate`. */
	progress?: number;
	tone?: "orange" | "green" | "red" | "accent";
	/** Centered content, such as a count or a step number. */
	children?: React.ReactNode;
	/** Diameter in px; the stroke stays 2px. */
	size?: number;
	/**
	 * Work of unknown length: a short arc spins around the track instead of filling it. Reduced
	 * motion holds the arc still.
	 */
	indeterminate?: boolean;
}

/** Small progress ring with content in the center — the task-badge from the refs. */
export function ProgressRing({
	progress = 0,
	tone = "orange",
	children,
	size = 28,
	indeterminate = false,
}: ProgressRingProps) {
	const stroke = 2;
	const r = (size - stroke) / 2;
	const c = 2 * Math.PI * r;
	const tones = {
		orange: "var(--orange)",
		green: "var(--green)",
		red: "var(--red)",
		accent: "var(--accent)",
	};
	return (
		<span
			className="relative inline-flex items-center justify-center"
			style={{ width: size, height: size }}
		>
			<svg
				width={size}
				height={size}
				className={`absolute -rotate-90 inset-0${indeterminate ? " animate-progress-ring-spin motion-reduce:animate-none" : ""}`}
				aria-hidden="true"
			>
				<circle
					cx={size / 2}
					cy={size / 2}
					r={r}
					fill="none"
					stroke="var(--line)"
					strokeWidth={stroke}
				/>
				{indeterminate ? (
					<circle
						cx={size / 2}
						cy={size / 2}
						r={r}
						fill="none"
						stroke={tones[tone]}
						strokeWidth={stroke}
						strokeLinecap="round"
						strokeDasharray={`${c * 0.28} ${c * 0.72}`}
					/>
				) : (
					<circle
						cx={size / 2}
						cy={size / 2}
						r={r}
						fill="none"
						stroke={tones[tone]}
						strokeWidth={stroke}
						strokeLinecap="round"
						strokeDasharray={c}
						strokeDashoffset={c * (1 - Math.min(1, Math.max(0, progress)))}
						style={{
							transition:
								"stroke-dashoffset var(--duration-considered) var(--ease-out-strong)",
						}}
					/>
				)}
			</svg>
			<span className="relative text-xs font-semibold tabular-nums">
				{children}
			</span>
		</span>
	);
}

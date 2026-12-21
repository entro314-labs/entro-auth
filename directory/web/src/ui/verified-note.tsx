import { BadgeCheck } from "lucide-react";

/**
 * What the "Verified" pill means, in one line, wherever a list of listings
 * shows it.
 */
export function VerifiedNote() {
	return (
		<span className="inline-flex items-start gap-1.5 text-sm text-ink-2">
			<BadgeCheck
				size={16}
				strokeWidth={1.75}
				aria-hidden="true"
				className="mt-0.5 shrink-0 text-green"
			/>
			<span>
				Verified: the service's own discovery document checked out at its last
				check. Names are the service's own words; confirm the host before you
				connect.
			</span>
		</span>
	);
}

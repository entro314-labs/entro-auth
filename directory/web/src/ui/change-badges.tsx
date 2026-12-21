import { KeyRound } from "lucide-react";
import type { Provider } from "../api";
import { Badge } from "../components/iris/badge/badge";
import { absoluteTime, recentChanges, relativeTime } from "../format";

/**
 * "Keys changed 3 hours ago" and "Connection details changed …" for a week
 * after such a change. A rotation and a takeover of the origin look the
 * same from here, so the change is shown, not judged.
 */
export function ChangeBadges({
	directory,
	now,
}: {
	directory: Provider["directory"];
	now: number;
}) {
	const changes = recentChanges(directory, now);
	if (changes.length === 0) return null;
	return (
		<ul className="flex flex-wrap gap-1.5" aria-label="Recent changes">
			{changes.map((change) => (
				<li key={change.label}>
					<Badge
						size="sm"
						tone="warning"
						variant="soft"
						icon={<KeyRound size={12} strokeWidth={2} aria-hidden="true" />}
						title={absoluteTime(change.at)}
					>
						{change.label} {relativeTime(change.at, now)}
					</Badge>
				</li>
			))}
		</ul>
	);
}

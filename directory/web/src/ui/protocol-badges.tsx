import { Badge } from "../components/iris/badge/badge";

const WORDS: Record<string, string> = {
	delegated: "Delegated",
	autonomous: "Autonomous",
	ciba: "CIBA",
	device_authorization: "Device code",
};

/** Modes and approval methods as small labels. Unknown values are shown as given (they are plain text). */
export function ProtocolBadges({
	modes,
	approvalMethods,
	size = "sm",
}: {
	modes: string[];
	approvalMethods: string[];
	size?: "sm" | "md";
}) {
	if (modes.length === 0 && approvalMethods.length === 0) return null;
	return (
		<ul
			className="flex flex-wrap gap-1.5"
			aria-label="Modes and approval methods"
		>
			{modes.map((mode) => (
				<li key={`mode-${mode}`}>
					<Badge size={size} tone="info" variant="soft">
						{WORDS[mode] ?? mode}
					</Badge>
				</li>
			))}
			{approvalMethods.map((method) => (
				<li key={`approval-${method}`}>
					<Badge size={size} tone="neutral" variant="outline">
						{WORDS[method] ?? method}
					</Badge>
				</li>
			))}
		</ul>
	);
}

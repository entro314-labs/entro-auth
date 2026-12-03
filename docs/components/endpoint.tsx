import { Badge } from "@/components/iris/badge/badge";
import type { BadgeTone } from "@/components/iris/badge/badge";
import type { ApiMethodHttpMethod } from "@/lib/api-method";
import { cn } from "@/lib/utils";

/** Reads are green, writes neutral, replacements orange and deletions red. The accent stays for actions. */
const methodTones = {
	GET: "success",
	POST: "neutral",
	PUT: "warning",
	PATCH: "warning",
	DELETE: "danger",
} satisfies Record<ApiMethodHttpMethod, BadgeTone>;

/**
 * The endpoint line of an API method: the HTTP method as a small badge and the path in the technical voice, with
 * its slashes dimmed so the segments read first.
 */
export function Endpoint({
	path,
	method = "GET",
	className,
}: {
	path: string;
	method?: ApiMethodHttpMethod;
	className?: string;
}) {
	const segments = path.split("/");
	return (
		<div
			className={cn(
				"not-prose flex min-w-0 items-center gap-3 border-b border-line px-4 py-3",
				className,
			)}
		>
			<Badge
				size="sm"
				variant="soft"
				tone={methodTones[method]}
				className="voice shrink-0 tracking-[0.04em]"
			>
				{method}
			</Badge>
			<code className="voice min-w-0 truncate text-[13px] text-ink">
				{segments.map((segment, index) => (
					<span key={index}>
						{index > 0 ? <span className="text-ink-3">/</span> : null}
						{segment}
					</span>
				))}
			</code>
		</div>
	);
}

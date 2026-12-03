import { ArrowUpRight } from "lucide-react";
import { cn } from "@/components/iris/lib/utils";

/** One external resource: title, description (trusted HTML from the docs content) and tags. */
export function ResourceCard({
	title,
	description,
	href,
	tags,
	className,
}: {
	title: string;
	description: string;
	href: string;
	tags?: string[];
	className?: string;
}) {
	return (
		<a
			href={href}
			target="_blank"
			rel="noopener noreferrer"
			className={cn(
				"group relative flex flex-col justify-between rounded-card border border-line bg-surface p-4 no-underline transition-[border-color,box-shadow] duration-fast hover:border-line-strong hover:shadow-raised",
				className,
			)}
		>
			<div>
				<ArrowUpRight
					size={15}
					aria-hidden="true"
					className="absolute top-4 right-4 text-ink-3 group-hover:text-accent-ink"
				/>
				<h3 className="pr-6 text-[15px] font-semibold text-ink">{title}</h3>
				<p
					dangerouslySetInnerHTML={{ __html: description }}
					className="mt-1 text-sm leading-body text-ink-2"
				/>
			</div>
			{tags && tags.length > 0 ? (
				<div className="mt-3 flex flex-wrap gap-1.5 border-t border-line pt-3">
					{tags.map((tag) => (
						<span
							key={tag}
							className="voice rounded-chip bg-inset px-1.5 py-0.5 text-micro text-ink-2"
						>
							{tag}
						</span>
					))}
				</div>
			) : null}
		</a>
	);
}

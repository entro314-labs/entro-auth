import Image from "next/image";
import { cn } from "@/components/iris/lib/utils";
import type { BlogPost } from "./posts";

/**
 * A post's cover at 1200 × 630. Uses the post's own image (one per theme when it has two); a post
 * without one gets a cover drawn from tokens: graph paper, the post's path and its number on the
 * record.
 */
export function PostCover({
	post,
	number,
	priority = false,
	className,
}: {
	post: BlogPost;
	/** The post's number on the record, such as "07". */
	number: string;
	priority?: boolean;
	className?: string;
}) {
	const { image } = post.data;
	const frame = cn(
		"relative aspect-[1200/630] overflow-hidden rounded-card border border-line bg-inset",
		className,
	);
	if (typeof image === "object") {
		return (
			<div className={frame}>
				<Image
					src={image.light}
					alt=""
					fill
					priority={priority}
					sizes="(max-width: 900px) 100vw, 640px"
					className="object-cover dark:hidden"
				/>
				<Image
					src={image.dark}
					alt=""
					fill
					priority={priority}
					sizes="(max-width: 900px) 100vw, 640px"
					className="hidden object-cover dark:block"
				/>
			</div>
		);
	}
	if (image) {
		return (
			<div className={frame}>
				<Image
					src={image}
					alt=""
					fill
					priority={priority}
					sizes="(max-width: 900px) 100vw, 640px"
					className="object-cover"
				/>
			</div>
		);
	}
	return (
		<div className={frame} aria-hidden="true">
			<div className="grid-paper absolute inset-0" />
			<span className="voice absolute top-4 left-5 truncate text-xs text-ink-3">
				{post.url}
			</span>
			<span className="voice absolute right-5 bottom-3 text-[56px] leading-none text-record">
				{number}
			</span>{" "}
		</div>
	);
}

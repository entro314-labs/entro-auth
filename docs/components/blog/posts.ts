import type { InferPageType } from "fumadocs-core/source";
import { blogs } from "@/lib/source";

/** A published blog post as the source loader returns it. */
export type BlogPost = InferPageType<typeof blogs>;

/** Published posts (drafts left out), newest first. */
export function publishedPosts(): BlogPost[] {
	return blogs
		.getPages()
		.filter((post) => !post.data.draft)
		.toSorted((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

/**
 * The post's number on the record: the oldest published post is 01. Takes the post's position in
 * `publishedPosts()` and the number of posts.
 */
export function postNumber(index: number, count: number): string {
	return String(count - index).padStart(2, "0");
}

/** A post date as "Dec 3, 2026", in UTC so the build machine's time zone does not shift the day. */
export function formatPostDate(date: Date): string {
	return date.toLocaleDateString("en-US", {
		month: "short",
		day: "numeric",
		year: "numeric",
		timeZone: "UTC",
	});
}

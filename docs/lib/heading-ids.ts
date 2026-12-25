import { remarkHeading } from "fumadocs-core/mdx-plugins";
import { remark } from "remark";
import remarkMdx from "remark-mdx";

/** Gives headings the ids the site gives them: fumadocs' `remarkHeading`, with its `[#id]` custom ids. */
const headingProcessor = remark().use(remarkMdx).use(remarkHeading);

/** The id a heading has on the site, from the tree {@link parseWithHeadingIds} returns. */
export function getHeadingId(node: {
	data?: { hProperties?: { id?: unknown } };
}): string | undefined {
	const id = node.data?.hProperties?.id;
	return typeof id === "string" ? id : undefined;
}

/**
 * Parse a docs page into a tree whose headings carry their ids. Positions are those of the file: frontmatter is
 * blanked, not cut, because without a frontmatter plugin remark would read it as a heading.
 */
export async function parseWithHeadingIds(content: string) {
	const body = content.replace(
		/^---\r?\n[\s\S]*?\r?\n---(?=\r?\n)/,
		(frontmatter) => frontmatter.replace(/[^\n]/g, ""),
	);
	return headingProcessor.run(headingProcessor.parse(body));
}

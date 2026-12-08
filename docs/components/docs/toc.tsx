"use client";

import type { ReactNode } from "react";
import { useChrome } from "@/components/i18n-provider";
import { TableOfContents } from "@/components/iris/table-of-contents/table-of-contents";
import type { TocHeading } from "@/components/iris/table-of-contents/table-of-contents";

/** Iris's table of contents beside the article (folded above it on narrow screens). */
export function DocsToc({
	headings,
	children,
}: {
	headings: TocHeading[];
	children: ReactNode;
}) {
	const { docs: t } = useChrome();
	if (headings.length === 0) return <>{children}</>;
	return (
		<TableOfContents headings={headings} label={t.onThisPage}>
			{children}
		</TableOfContents>
	);
}

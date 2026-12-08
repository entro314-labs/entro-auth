import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getDictionary } from "@/lib/dictionaries";
import type { LangParams } from "@/lib/i18n";
import { resolveLang } from "@/lib/i18n";
import { createMetadata } from "@/lib/metadata";

export async function generateMetadata({
	params,
}: {
	params: Promise<LangParams>;
}): Promise<Metadata> {
	const { meta } = getDictionary(resolveLang((await params).lang)).blog;
	return createMetadata({
		title: meta.title,
		description: meta.description,
		openGraph: {
			url: "/blog",
			title: meta.socialTitle,
			description: meta.description,
			images: ["/api/og-blog?title=Entro%20Auth%20Blog"],
		},
		twitter: {
			images: ["/api/og-blog?title=Entro%20Auth%20Blog"],
			title: meta.socialTitle,
			description: meta.description,
		},
		alternates: {
			types: {
				"application/rss+xml": [
					{
						title: meta.feedTitle,
						url: "https://auth.entro314.com/blog/rss.xml",
					},
				],
			},
		},
	});
}

/** Blog metadata and the RSS alternate; the site layout supplies the header and footer. */
export default function BlogLayout({ children }: { children: ReactNode }) {
	return children;
}

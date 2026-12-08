import type { Metadata } from "next";
import type { ReactNode } from "react";
import { RootDocument } from "@/components/root-document";
import { getDictionary } from "@/lib/dictionaries";
import { createMetadata } from "@/lib/metadata";

export const metadata: Metadata = createMetadata({
	title: {
		template: "%s | Entro Auth",
		default: "Entro Auth",
	},
	description: getDictionary("en").meta.description,
});

/** The root layout of the English pages, served without a language prefix. */
export default function RootLayout({ children }: { children: ReactNode }) {
	return <RootDocument lang="en">{children}</RootDocument>;
}

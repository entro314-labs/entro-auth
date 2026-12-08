import type { Metadata } from "next";
import { RootDocument } from "@/components/root-document";
import { getDictionary } from "@/lib/dictionaries";
import { prefixedLanguages, resolveLang } from "@/lib/i18n";
import { createMetadata } from "@/lib/metadata";

export const dynamicParams = false;

export function generateStaticParams() {
	return prefixedLanguages.map((lang) => ({ lang }));
}

export async function generateMetadata({
	params,
}: LayoutProps<"/[lang]">): Promise<Metadata> {
	const lang = resolveLang((await params).lang);
	return createMetadata({
		title: {
			template: "%s | Entro Auth",
			default: "Entro Auth",
		},
		description: getDictionary(lang).meta.description,
	});
}

/** The root layout of the pages under a language prefix (`/el/...`, `/pl/...`). */
export default async function RootLayout({
	children,
	params,
}: LayoutProps<"/[lang]">) {
	const lang = resolveLang((await params).lang);
	return <RootDocument lang={lang}>{children}</RootDocument>;
}

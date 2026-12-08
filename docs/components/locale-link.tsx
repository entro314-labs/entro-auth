"use client";

import NextLink from "next/link";
import type { ComponentProps } from "react";
import { useLang } from "@/components/i18n-provider";
import { localizeHref } from "@/lib/i18n";

/**
 * `next/link` that keeps internal links in the page's language: `/docs/installation` on a Greek page goes to
 * `/el/docs/installation`. Links that already name a language, external links, anchors and API or file
 * routes are left alone, and so is a link with an explicit `hrefLang` (the language switcher's links).
 */
export function Link({
	href,
	hrefLang,
	...props
}: ComponentProps<typeof NextLink>) {
	const lang = useLang();
	const target =
		typeof href === "string" && hrefLang === undefined
			? localizeHref(href, lang)
			: href;
	return <NextLink href={target} hrefLang={hrefLang} {...props} />;
}

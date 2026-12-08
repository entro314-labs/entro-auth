"use client";

import type { ReactNode } from "react";
import { useEffect, useSyncExternalStore } from "react";
import { LangProvider } from "@/components/i18n-provider";
import type { ChromeDictionary } from "@/lib/dictionaries";
import type { Lang } from "@/lib/i18n";
import { i18n, languageInfo, splitLangPath } from "@/lib/i18n";

const noSubscription = () => () => {};

/**
 * The language of a page rendered once for every address (the global 404), read from the address in the
 * browser. The server renders English; after hydration the words and `<html lang>` follow the path.
 */
export function PathLangProvider({
	chromes,
	children,
}: {
	chromes: Record<Lang, ChromeDictionary>;
	children: ReactNode;
}) {
	const lang = useSyncExternalStore(
		noSubscription,
		() => splitLangPath(window.location.pathname).lang,
		() => i18n.defaultLanguage,
	);
	useEffect(() => {
		document.documentElement.lang = languageInfo[lang].tag;
	}, [lang]);
	return (
		<LangProvider lang={lang} chrome={chromes[lang]}>
			{children}
		</LangProvider>
	);
}

"use client";

import type { ReactNode } from "react";
import { createContext, use } from "react";
import type { ChromeDictionary } from "@/lib/dictionaries";
import type { Lang } from "@/lib/i18n";
import { i18n } from "@/lib/i18n";

const LangContext = createContext<{
	lang: Lang;
	chrome: ChromeDictionary;
} | null>(null);

/**
 * The page's language and its chrome words, for client components. The root layouts set it, so only the
 * current language's words travel to the browser.
 */
export function LangProvider({
	lang,
	chrome,
	children,
}: {
	lang: Lang;
	chrome: ChromeDictionary;
	children: ReactNode;
}) {
	return <LangContext value={{ lang, chrome }}>{children}</LangContext>;
}

/** The current page's language; English outside a `LangProvider`. */
export function useLang(): Lang {
	return use(LangContext)?.lang ?? i18n.defaultLanguage;
}

/** The current language's chrome words. */
export function useChrome(): ChromeDictionary {
	const context = use(LangContext);
	if (!context) throw new Error("useChrome must be used inside LangProvider");
	return context.chrome;
}

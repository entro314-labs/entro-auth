import type { Lang } from "@/lib/i18n";
import { el } from "./el";
import type { Dictionary } from "./en";
import { en } from "./en";
import { pl } from "./pl";

export type { Dictionary } from "./en";
export { format, plural } from "./format";
export type { PluralForms } from "./format";

/** Every language's dictionary; a language without one is a type error. */
export const dictionaries = { en, el, pl } satisfies Record<Lang, Dictionary>;

/** The site's words in a language. */
export function getDictionary(lang: Lang): Dictionary {
	return dictionaries[lang];
}

/** The words client components of the shared chrome need: header, footer, search, docs and the 404. */
export type ChromeDictionary = Pick<
	Dictionary,
	"language" | "header" | "footer" | "search" | "docs" | "notFound"
>;

/** The part of a dictionary the root layout hands to client components. */
export function pickChrome(dictionary: Dictionary): ChromeDictionary {
	const { language, header, footer, search, docs, notFound } = dictionary;
	return { language, header, footer, search, docs, notFound };
}

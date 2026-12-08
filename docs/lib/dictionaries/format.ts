/** A phrase with a count, one form per plural category the language uses (`Intl.PluralRules`). */
export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & {
	other: string;
};

/** Fill `{name}` placeholders: `format("Updated {date}", { date })`. Unknown names are left as written. */
export function format(
	template: string,
	values: Record<string, string | number>,
): string {
	return template.replace(/\{(\w+)\}/g, (match, name: string) =>
		Object.hasOwn(values, name) ? String(values[name]) : match,
	);
}

/**
 * The form of a phrase for a count in a language, with `{count}` filled: Polish has separate forms for
 * 1, 2–4 and 5+ (`one`, `few`, `many`), Greek and English only `one` and `other`.
 */
export function plural(
	locale: string,
	count: number,
	forms: PluralForms,
): string {
	const category = new Intl.PluralRules(locale).select(count);
	return format(forms[category] ?? forms.other, { count });
}

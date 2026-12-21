/**
 * The shapes of the hosted service's plans. The plans themselves are text, so each language's dictionary
 * holds them (`pricing.plans`, `pricing.compare.sections`); the pricing page, the Infrastructure product
 * page and the enterprise page read them from there. The service is invite-only and charges nothing yet;
 * Business is named and not for sale.
 */

/** A plan feature: a line, or a line with a note under it. */
export type PlanFeature = string | readonly [string, string];

export interface Plan {
	/** The plan's slot, which the pages key on; it stays the same when the shown name changes. */
	id: "free" | "pro" | "business";
	name: string;
	price: string;
	priceUnit: string | null;
	tagline: string;
	features: readonly PlanFeature[];
}

/** A comparison cell: included or not, a value, a value with a note, or a paid add-on. */
export type CompareValue =
	| boolean
	| string
	| readonly [string, string]
	| { addon: string };

export interface CompareRow {
	label: string;
	tip?: string;
	/** One value per plan, in the order of `pricing.plans`. */
	values: readonly [CompareValue, CompareValue, CompareValue];
}

export interface CompareSection {
	title: string;
	rows: readonly CompareRow[];
}

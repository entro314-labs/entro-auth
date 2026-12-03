/**
 * The planned Entro Auth Infrastructure plans: one source for the pricing page, the Infrastructure product
 * page and the enterprise page. Infrastructure is in development, so none of these can be bought yet.
 */

/** A plan feature: a line, or a line with a note under it. */
export type PlanFeature = string | readonly [string, string];

export interface Plan {
	name: "Starter" | "Pro" | "Enterprise";
	price: string;
	priceUnit: string | null;
	tagline: string;
	features: readonly PlanFeature[];
}

export const plans: readonly Plan[] = [
	{
		name: "Starter",
		price: "$0",
		priceUnit: "/ month",
		tagline: "For evaluation and side projects.",
		features: [
			"1 dashboard seat",
			["10,000 audit logs / month", "1 day retention"],
			"1,000 security detections / month",
			"Community support",
		],
	},
	{
		name: "Pro",
		price: "$20",
		priceUnit: "/ month",
		tagline: "For production teams running auth in the critical path.",
		features: [
			"Unlimited seats",
			["20,000 audit logs / month", "then $0.0001 per event"],
			["10,000 security detections / month", "then $0.001 per event"],
			["Self-service SSO", "1 connection, then $50/month per connection"],
			["Directory sync", "1 connection, then $50/month per connection"],
			["Transactional email and SMS", "$0.001 per email, $0.09 per SMS"],
			"Email templates and abuse protection",
			"Email support",
		],
	},
	{
		name: "Enterprise",
		price: "Custom",
		priceUnit: null,
		tagline: "For organizations with bespoke security or volume needs.",
		features: [
			["Audit log", "Custom"],
			["Security detection", "Custom"],
			["Audit log retention", "Custom"],
			["Transactional email and SMS", "Custom"],
			"Abuse protection",
			"Self-service SSO",
			"Directory sync",
			"Log drain",
			"Custom dashboard domain",
			"Email support",
			"Slack support",
			"Implementation assistance",
		],
	},
];

/** A comparison cell: included or not, a value, a value with a note, or a paid add-on. */
export type CompareValue =
	| boolean
	| string
	| readonly [string, string]
	| { addon: string };

export interface CompareRow {
	label: string;
	tip?: string;
	/** One value per plan, in the order of `plans`. */
	values: readonly [CompareValue, CompareValue, CompareValue];
}

export interface CompareSection {
	title: string;
	rows: readonly CompareRow[];
}

export const compareSections: readonly CompareSection[] = [
	{
		title: "Usage",
		rows: [
			{ label: "Dashboard seats", values: ["1", "Unlimited", "Unlimited"] },
			{
				label: "Audit log",
				values: [
					"10,000 / month",
					["20,000 / month", "then $0.0001 / event"],
					"Custom",
				],
			},
			{ label: "Audit log retention", values: ["1 day", "7 days", "Custom"] },
			{
				label: "Security detection",
				values: [
					"1,000 / month",
					["10,000 / month", "then $0.001 / event"],
					"Custom",
				],
			},
			{
				label: "Transactional email",
				tip: "Charged only when using the built-in email provider. Free if you bring your own SMTP or provider.",
				values: [false, "$0.001 / email", "Custom"],
			},
			{
				label: "Transactional SMS",
				tip: "Charged only when using the built-in SMS provider. Free if you bring your own provider.",
				values: [false, "$0.09 / SMS", "Custom"],
			},
			{
				label: "Self-service SSO",
				values: [
					false,
					["1 connection", "then $50/month per connection"],
					"Custom",
				],
			},
			{
				label: "Directory sync",
				values: [
					false,
					["1 connection", "then $50/month per connection"],
					"Custom",
				],
			},
		],
	},
	{
		title: "Features",
		rows: [
			{ label: "User management", values: [true, true, true] },
			{ label: "Audit log", values: [true, true, true] },
			{ label: "Security detection", values: [true, true, true] },
			{ label: "Abuse protection", values: [false, true, true] },
			{ label: "Transactional email and SMS", values: [false, true, true] },
			{ label: "Email templates", values: [false, true, true] },
			{ label: "Self-service SSO", values: [false, true, true] },
			{ label: "Directory sync", values: [false, true, true] },
			{
				label: "Custom domain for the dashboard",
				values: [false, { addon: "$25 / month" }, true],
			},
			{ label: "Log drain", values: [false, { addon: "$25 / month" }, true] },
		],
	},
	{
		title: "Support",
		rows: [
			{ label: "Community", values: [true, true, true] },
			{ label: "Email", values: [false, true, true] },
			{ label: "Slack", values: [false, false, true] },
			{ label: "Implementation assistance", values: [false, false, true] },
		],
	},
];

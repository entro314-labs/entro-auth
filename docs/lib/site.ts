/** Where the site's shared links point. */
export const site = {
	name: "Entro Auth",
	github: "https://github.com/entro314-labs/entro-auth",
	npm: "https://www.npmjs.com/package/@entro314labs/entro-auth",
	company: "Entro314",
	companyUrl: "https://entro314.com",
} as const;

/** The main navigation, shared by the header and the footer. */
export const mainNav = [
	{ value: "docs", label: "Docs", href: "/docs/introduction" },
	{ value: "changelog", label: "Changelog", href: "/changelog" },
	{ value: "blog", label: "Blog", href: "/blog" },
	{ value: "community", label: "Community", href: "/community" },
	{ value: "pricing", label: "Pricing", href: "/pricing" },
] as const;

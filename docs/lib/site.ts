/** Where the site's shared links point. */
export const site = {
	name: "Entro Auth",
	github: "https://github.com/entro314-labs/entro-auth",
	npm: "https://www.npmjs.com/package/entro-auth",
	company: "Entro314",
	companyUrl: "https://entro314.com",
	/** Where requests for the Infrastructure preview are sent. */
	previewRequest:
		"mailto:labs@entroauth.com?subject=Entro%20Auth%20Infrastructure%20preview",
} as const;

/** The main navigation of the header; the labels are in each dictionary under `header.nav`. */
export const mainNav = [
	{ value: "docs", href: "/docs/introduction" },
	{ value: "plugins", href: "/docs/plugins" },
	{ value: "changelog", href: "/changelog" },
	{ value: "community", href: "/community" },
] as const;

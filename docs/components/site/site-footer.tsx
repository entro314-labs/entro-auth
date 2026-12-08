"use client";

import { EntroMark } from "@/components/brand/entro-mark";
import { SiteFooter as IrisSiteFooter } from "@/components/iris/blocks/site-footer/site-footer";
import { site } from "@/lib/site";

/** The site footer: link columns, legal links and the brand set large at the end. */
export function SiteFooter() {
	return (
		<IrisSiteFooter
			variant="logo"
			brand={{ name: site.name, href: "/", mark: <EntroMark size={20} /> }}
			tagline="Authentication for TypeScript that runs in your app and keeps its records in your database."
			columns={[
				{
					title: "Product",
					links: [
						{ label: "Framework", href: "/products/framework" },
						{ label: "Introduction", href: "/docs/introduction" },
						{ label: "Installation", href: "/docs/installation" },
						{ label: "Plugins", href: "/docs/plugins" },
						{ label: "Changelog", href: "/changelog" },
					],
				},
				{
					title: "Resources",
					links: [
						{ label: "Blog", href: "/blog" },
						{ label: "Community", href: "/community" },
						{ label: "AI resources", href: "/docs/ai-resources" },
						{ label: "llms.txt", href: "/llms.txt" },
					],
				},
				{
					title: "Company",
					links: [
						{ label: "Pricing", href: "/pricing" },
						{ label: "Enterprise", href: "/enterprise" },
						{ label: site.company, href: site.companyUrl, external: true },
					],
				},
			]}
			legal={[
				{ label: "Terms", href: "/legal/terms" },
				{ label: "Privacy", href: "/legal/privacy" },
				{ label: "DPA", href: "/legal/dpa" },
			]}
			socials={[
				{ label: "GitHub", href: site.github, external: true },
				{ label: "npm", href: site.npm, external: true },
			]}
			newsletter={null}
			status={null}
		/>
	);
}

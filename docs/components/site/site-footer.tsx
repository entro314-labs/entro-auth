"use client";

import { EntroMark } from "@/components/brand/entro-mark";
import { useChrome } from "@/components/i18n-provider";
import { SiteFooter as IrisSiteFooter } from "@/components/iris/blocks/site-footer/site-footer";
import { site } from "@/lib/site";
import { LanguageList } from "./language-switcher";

/** The site footer: the language row, link columns, legal links and the brand set large at the end. */
export function SiteFooter() {
	const { footer } = useChrome();
	return (
		<>
			<LanguageList />
			<IrisSiteFooter
				variant="logo"
				brand={{
					name: site.name,
					href: "/",
					mark: <EntroMark size={22} />,
					className: "font-display font-semibold tracking-[-0.01em]",
				}}
				tagline={footer.tagline}
				columns={[
					{
						title: footer.columns.product,
						links: [
							{ label: footer.links.framework, href: "/products/framework" },
							{ label: footer.links.introduction, href: "/docs/introduction" },
							{ label: footer.links.installation, href: "/docs/installation" },
							{ label: footer.links.plugins, href: "/docs/plugins" },
							{ label: footer.links.changelog, href: "/changelog" },
						],
					},
					{
						title: footer.columns.resources,
						links: [
							{ label: footer.links.community, href: "/community" },
							{ label: footer.links.aiResources, href: "/docs/ai-resources" },
							{ label: "llms.txt", href: "/llms.txt" },
						],
					},
					{
						title: footer.columns.company,
						links: [
							{ label: footer.links.pricing, href: "/pricing" },
							{ label: footer.links.enterprise, href: "/enterprise" },
							{ label: site.company, href: site.companyUrl, external: true },
						],
					},
				]}
				legal={[
					{ label: footer.legal.terms, href: "/legal/terms" },
					{ label: footer.legal.privacy, href: "/legal/privacy" },
					{ label: footer.legal.dpa, href: "/legal/dpa" },
				]}
				socials={[
					{ label: "GitHub", href: site.github, external: true },
					{ label: "npm", href: site.npm, external: true },
				]}
				labels={footer.labels}
				newsletter={null}
				status={null}
			/>
		</>
	);
}

"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { EntroMark } from "@/components/brand/entro-mark";
import { useChrome } from "@/components/i18n-provider";
import { SiteHeader as IrisSiteHeader } from "@/components/iris/blocks/site-header/site-header";
import { splitLangPath } from "@/lib/i18n";
import { mainNav, site } from "@/lib/site";
import { LanguageSwitcher } from "./language-switcher";
import { ThemeToggle } from "./theme-toggle";

/** The site's top bar: brand, main navigation, page-specific controls, language, theme, GitHub and Get started. */
export function SiteHeader({ extra }: { extra?: ReactNode }) {
	const { path } = splitLangPath(usePathname() ?? "/");
	const { header } = useChrome();
	const current = mainNav.find((item) =>
		path.startsWith(item.href.split("/").slice(0, 2).join("/")),
	)?.value;
	return (
		<IrisSiteHeader
			variant="simple"
			brand={{
				name: site.name,
				href: "/",
				mark: <EntroMark size={22} />,
				className: "font-display font-semibold tracking-[-0.01em]",
			}}
			items={mainNav.map((item) => ({
				value: item.value,
				href: item.href,
				label: header.nav[item.value],
			}))}
			current={current}
			extra={
				<>
					{extra}
					<LanguageSwitcher />
					<ThemeToggle />
				</>
			}
			secondaryAction={{ label: header.github, href: site.github }}
			primaryAction={{ label: header.getStarted, href: "/docs/installation" }}
		/>
	);
}

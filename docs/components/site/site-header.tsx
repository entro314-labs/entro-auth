"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { EntroMark } from "@/components/brand/entro-mark";
import { SiteHeader as IrisSiteHeader } from "@/components/iris/blocks/site-header/site-header";
import { mainNav, site } from "@/lib/site";
import { ThemeToggle } from "./theme-toggle";

/** The site's top bar: brand, main navigation, page-specific controls, theme, GitHub and Get started. */
export function SiteHeader({ extra }: { extra?: ReactNode }) {
	const pathname = usePathname() ?? "/";
	const current = mainNav.find((item) =>
		pathname.startsWith(item.href.split("/").slice(0, 2).join("/")),
	)?.value;
	return (
		<IrisSiteHeader
			variant="simple"
			brand={{ name: site.name, href: "/", mark: <EntroMark size={20} /> }}
			items={mainNav.map((item) => ({ ...item }))}
			current={current}
			extra={
				<>
					{extra}
					<ThemeToggle />
				</>
			}
			secondaryAction={{ label: "GitHub", href: site.github }}
			primaryAction={{ label: "Get started", href: "/docs/installation" }}
		/>
	);
}

import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

/** Marketing, blog, changelog, community and legal pages share the site header and footer. */
export default function SiteLayout({ children }: { children: ReactNode }) {
	return (
		<>
			<SiteHeader />
			<main id="main">{children}</main>
			<SiteFooter />
		</>
	);
}

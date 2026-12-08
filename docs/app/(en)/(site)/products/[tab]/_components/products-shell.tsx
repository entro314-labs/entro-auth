import type { ReactNode } from "react";
import { Link } from "@/components/locale-link";

export const productTabs = [
	{ value: "framework", href: "/products/framework" },
	{ value: "infrastructure", href: "/products/infrastructure" },
] as const;

export type ProductTab = (typeof productTabs)[number]["value"];

/** The products pages: a switch between the framework and Infrastructure over the tab's own content. */
export function ProductsShell({
	tab,
	label,
	tabLabels,
	children,
}: {
	tab: ProductTab;
	/** Names the tab navigation. */
	label: string;
	tabLabels: Record<ProductTab, string>;
	children: ReactNode;
}) {
	return (
		<div className="relative isolate -mt-16 overflow-hidden pt-16">
			<div
				className="grid-paper absolute inset-x-0 top-0 -z-1 h-[720px]"
				aria-hidden="true"
			/>
			<nav
				aria-label={label}
				className="mx-auto max-w-[1120px] px-8 pt-12 max-[900px]:px-5 max-[900px]:pt-8"
			>
				<ul className="inline-flex gap-1 rounded-full bg-canvas p-1 shadow-card">
					{productTabs.map((item) => {
						const current = item.value === tab;
						return (
							<li key={item.value}>
								<Link
									href={item.href}
									aria-current={current ? "page" : undefined}
									className={`inline-flex min-h-control-sm items-center rounded-full px-4 text-label no-underline transition-[background-color,color] duration-fast ease-standard ${current ? "bg-surface text-ink shadow-btn" : "text-ink-2 hover:text-ink"}`}
								>
									{tabLabels[item.value]}
								</Link>
							</li>
						);
					})}
				</ul>
			</nav>
			{children}
		</div>
	);
}

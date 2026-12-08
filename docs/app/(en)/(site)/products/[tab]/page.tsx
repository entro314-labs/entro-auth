import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary } from "@/lib/dictionaries";
import type { LangParams } from "@/lib/i18n";
import { getAlternates, resolveLang } from "@/lib/i18n";
import { createMetadata } from "@/lib/metadata";
import { FrameworkContent } from "./_components/framework-content";
import { InfrastructureContent } from "./_components/infrastructure-content";
import type { ProductTab } from "./_components/products-shell";
import { ProductsShell, productTabs } from "./_components/products-shell";

type ProductParams = Promise<LangParams & { tab: string }>;

function isProductTab(tab: string): tab is ProductTab {
	return productTabs.some((item) => item.value === tab);
}

export function generateStaticParams() {
	return productTabs.map((item) => ({ tab: item.value }));
}

export async function generateMetadata({
	params,
}: {
	params: ProductParams;
}): Promise<Metadata> {
	const { tab, lang: langParam } = await params;
	if (!isProductTab(tab)) notFound();
	const lang = resolveLang(langParam);
	return createMetadata({
		...getDictionary(lang).products[tab].meta,
		alternates: getAlternates(`/products/${tab}`, lang),
	});
}

export default async function ProductPage({
	params,
}: {
	params: ProductParams;
}) {
	const { tab, lang: langParam } = await params;
	if (!isProductTab(tab)) notFound();
	const dictionary = getDictionary(resolveLang(langParam));
	const t = dictionary.products;
	return (
		<ProductsShell
			tab={tab}
			label={t.tabs}
			tabLabels={{
				framework: t.framework.tab,
				infrastructure: t.infrastructure.tab,
			}}
		>
			{tab === "framework" ? (
				<FrameworkContent t={t.framework} />
			) : (
				<InfrastructureContent
					t={t.infrastructure}
					plans={dictionary.pricing.plans}
				/>
			)}
		</ProductsShell>
	);
}

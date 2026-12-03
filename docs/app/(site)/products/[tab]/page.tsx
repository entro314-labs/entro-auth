import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createMetadata } from "@/lib/metadata";
import { FrameworkContent } from "./_components/framework-content";
import { InfrastructureContent } from "./_components/infrastructure-content";
import type { ProductTab } from "./_components/products-shell";
import { ProductsShell, productTabs } from "./_components/products-shell";

const meta: Record<ProductTab, { title: string; description: string }> = {
	framework: {
		title: "Framework",
		description:
			"Entro Auth, a framework-agnostic authentication library for TypeScript. Free and open source under the MIT license.",
	},
	infrastructure: {
		title: "Infrastructure",
		description:
			"Entro Auth Infrastructure, a hosted dashboard with audit logs and security detection for your auth. In development.",
	},
};

function isProductTab(tab: string): tab is ProductTab {
	return productTabs.some((item) => item.value === tab);
}

export function generateStaticParams() {
	return productTabs.map((item) => ({ tab: item.value }));
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ tab: string }>;
}): Promise<Metadata> {
	const { tab } = await params;
	if (!isProductTab(tab)) notFound();
	return createMetadata(meta[tab]);
}

export default async function ProductPage({
	params,
}: {
	params: Promise<{ tab: string }>;
}) {
	const { tab } = await params;
	if (!isProductTab(tab)) notFound();
	return (
		<ProductsShell tab={tab}>
			{tab === "framework" ? <FrameworkContent /> : <InfrastructureContent />}
		</ProductsShell>
	);
}

import { redirect } from "next/navigation";
import type { LangParams } from "@/lib/i18n";
import { localizePath, resolveLang } from "@/lib/i18n";

export default async function ProductsPage({
	params,
}: {
	params: Promise<LangParams>;
}) {
	redirect(
		localizePath("/products/framework", resolveLang((await params).lang)),
	);
}

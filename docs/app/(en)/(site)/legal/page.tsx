import { redirect } from "next/navigation";
import type { LangParams } from "@/lib/i18n";
import { localizePath, resolveLang } from "@/lib/i18n";

export default async function Page({
	params,
}: {
	params: Promise<LangParams>;
}) {
	redirect(localizePath("/legal/privacy", resolveLang((await params).lang)));
}

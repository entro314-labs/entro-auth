import { prefixedLanguages } from "@/lib/i18n";

export { GET } from "@/app/(en)/docs/llms.txt/route";

export const dynamic = "force-static";

export function generateStaticParams() {
	return prefixedLanguages.map((lang) => ({ lang }));
}

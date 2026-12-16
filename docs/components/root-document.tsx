import "@/app/globals.css";
import Script from "next/script";
import type { ReactNode } from "react";
import { LangProvider } from "@/components/i18n-provider";
import { Providers } from "@/components/providers";
import { ReleaseBanner } from "@/components/site/release-banner";
import { getDictionary, pickChrome } from "@/lib/dictionaries";
import type { Lang } from "@/lib/i18n";
import { languageInfo } from "@/lib/i18n";
import { themeScript } from "@/lib/theme";

/**
 * The `<html>` document every page renders in. The English and the prefixed-language routes each have a
 * root layout (`app/(en)/layout.tsx`, `app/[lang]/layout.tsx`) so `<html lang>` is right in the
 * prerendered HTML; both render this.
 */
export function RootDocument({
	lang,
	children,
}: {
	lang: Lang;
	children: ReactNode;
}) {
	return (
		<html
			lang={languageInfo[lang].tag}
			suppressHydrationWarning
			data-scroll-behavior="smooth"
		>
			<head>
				{/* Sets data-theme before the first paint. */}
				<script dangerouslySetInnerHTML={{ __html: themeScript }} />
				{process.env.NODE_ENV === "development" && (
					<Script
						src="//unpkg.com/react-grab/dist/index.global.js"
						crossOrigin="anonymous"
						strategy="beforeInteractive"
						data-options={JSON.stringify({
							activationKey: " ",
							activationMode: "toggle",
							allowActivationInsideInput: false,
							maxContextLines: 3,
						})}
					/>
				)}
				{process.env.NODE_ENV === "development" && (
					<Script
						src="//unpkg.com/@react-grab/mcp/dist/client.global.js"
						strategy="lazyOnload"
					/>
				)}
			</head>
			<body>
				<LangProvider lang={lang} chrome={pickChrome(getDictionary(lang))}>
					<Providers>
						<ReleaseBanner />
						{children}
					</Providers>
				</LangProvider>
			</body>
		</html>
	);
}

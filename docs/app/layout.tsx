import "./globals.css";
import type { Metadata } from "next";
import Script from "next/script";
import type { ReactNode } from "react";
import { Providers } from "@/components/providers";
import { createMetadata } from "@/lib/metadata";
import { themeScript } from "@/lib/theme";

export const metadata: Metadata = createMetadata({
	title: {
		template: "%s | Entro Auth",
		default: "Entro Auth",
	},
	description:
		"Authentication for TypeScript: hardened defaults, post-quantum signatures, EU eID and agent auth, running in your app on your database.",
});

export default function RootLayout({ children }: { children: ReactNode }) {
	return (
		<html lang="en" suppressHydrationWarning data-scroll-behavior="smooth">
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
				<Providers>{children}</Providers>
			</body>
		</html>
	);
}

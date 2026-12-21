import type { Metadata } from "next";
import { siteOrigin } from "./i18n";

/** A page's title followed by the site's name: the title of every page but the home page. */
export const titleTemplate = "%s | Entro Auth";

export function createMetadata(override: Metadata): Metadata {
	const canonical = override.alternates?.canonical;
	return {
		...override,
		metadataBase: baseUrl,
		openGraph: {
			title: override.title ?? undefined,
			description: override.description ?? undefined,
			// The page's own address, so a shared link opens the page it was copied from.
			url: typeof canonical === "string" ? canonical : siteOrigin,
			images: "/api/og",
			siteName: "Entro Auth",
			...override.openGraph,
		},
		twitter: {
			card: "summary_large_image",
			title: override.title ?? undefined,
			description: override.description ?? undefined,
			images: "/api/og",
			...override.twitter,
		},
		icons: {
			icon: [{ url: "/favicon/icon.svg", type: "image/svg+xml" }],
			apple: "/favicon/apple-touch-icon.png",
		},
	};
}

export const baseUrl = new URL(
	process.env.NODE_ENV === "development"
		? "http://localhost:3000"
		: // On preview deployments, resolve metadata (og:image, etc.) against the
			// deployment's own URL so link previews work before assets hit production.
			process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL
			? `https://${process.env.VERCEL_URL}`
			: siteOrigin,
);

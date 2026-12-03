import type { Metadata } from "next";

export function createMetadata(override: Metadata): Metadata {
	return {
		...override,
		metadataBase: baseUrl,
		openGraph: {
			title: override.title ?? undefined,
			description: override.description ?? undefined,
			url: "https://auth.entro314.com",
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

export const baseUrl =
	process.env.NODE_ENV === "development" ||
	(!process.env.VERCEL_PROJECT_PRODUCTION_URL && !process.env.VERCEL_URL)
		? new URL("http://localhost:3000")
		: new URL(
				// On preview deployments, resolve metadata (og:image, etc.) against the
				// deployment's own URL so link previews work before assets hit production.
				process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL
					? `https://${process.env.VERCEL_URL}`
					: `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL}`,
			);

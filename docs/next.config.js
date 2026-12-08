import { createMDX } from "fumadocs-mdx/next";

/** @type {import('next').NextConfig} */
const nextConfig = {
	experimental: {
		// Two root layouts (English and the prefixed languages) leave no single one for unmatched addresses.
		globalNotFound: true,
		optimizePackageImports: [
			"lucide-react",
			"@radix-ui/react-tabs",
			"@radix-ui/react-scroll-area",
			"@radix-ui/react-popover",
			"@radix-ui/react-select",
			"@radix-ui/react-checkbox",
		],
	},
	images: {
		remotePatterns: [
			{
				protocol: "https",
				hostname: "**",
			},
			{
				protocol: "http",
				hostname: "**",
			},
		],
	},
	async redirects() {
		return [
			// Infrastructure backwards compatibility redirects
			{
				source: "/dashboard/:path*",
				destination: "https://dash.auth.entro314.com",
				permanent: true,
			},
			{
				source: "/docs",
				destination: "/docs/introduction",
				permanent: false,
			},
			{
				source: "/:lang(el|pl)/docs",
				destination: "/:lang/docs/introduction",
				permanent: false,
			},
			// English has no prefix; a link that adds one goes to the page itself.
			{
				source: "/en",
				destination: "/",
				permanent: true,
			},
			{
				source: "/en/:path*",
				destination: "/:path*",
				permanent: true,
			},
			// Legacy query string based redirects
			{
				source: "/products",
				has: [{ type: "query", key: "tab", value: "framework" }],
				destination: "/products/framework",
				permanent: true,
			},
			{
				source: "/products",
				has: [{ type: "query", key: "tab", value: "infrastructure" }],
				destination: "/products/infrastructure",
				permanent: true,
			},
			{
				source: "/terms",
				destination: "/legal/terms",
				permanent: true,
			},
			{
				source: "/privacy",
				destination: "/legal/privacy",
				permanent: true,
			},
			{
				source: "/docs/agent-tools/ask-ai",
				destination: "/docs/ai-resources",
				permanent: true,
			},
			{
				source: "/docs/agent-tools/llms-txt",
				destination: "/llms.txt",
				permanent: true,
			},
			{
				source: "/docs/agent-tools/:path*",
				destination: "/docs/ai-resources/:path*",
				permanent: true,
			},
			{
				source: "/docs/infrastructure/plugins/dash",
				destination: "/docs/infrastructure/plugins/dashboard",
				permanent: true,
			},
			{
				source: "/docs/infrastructure/plugins/dash.md",
				destination: "/docs/infrastructure/plugins/dashboard.md",
				permanent: true,
			},
		];
	},
};

const withMDX = createMDX();
export default withMDX(nextConfig);

import type { ReactNode } from "react";
import { AIChat, AIChatPanel, AIChatTrigger } from "@/components/ai-chat";
import { DocsMobileNav } from "@/components/docs/mobile-nav";
import { SearchProvider, SearchTrigger } from "@/components/docs/search";
import { DocsSidebar } from "@/components/docs/sidebar";
import { SiteHeader } from "@/components/site/site-header";
import type { DocsVersion, VersionAvailability } from "@/lib/docs-versions";
import { docsVersions, stripVersionPrefix } from "@/lib/docs-versions";
import { flags } from "@/lib/flags";
import { loadDocsVersions } from "@/lib/release-versions";
import { getSourceFor } from "@/lib/source";
import type { PageTreesByVersion } from "./provider";
import { DocsProvider } from "./provider";

const [latestVersion] = docsVersions;

const pageTreesByVersion = {
	latest: getSourceFor(latestVersion.id).getPageTree(),
} satisfies PageTreesByVersion;

function getAvailablePaths(version: DocsVersion) {
	return getSourceFor(version.id)
		.getPages()
		.filter((page) => page.slugs[0] !== "examples")
		.map((page) => stripVersionPrefix(page.url, version));
}

const versionAvailability = {
	latest: getAvailablePaths(latestVersion),
} satisfies VersionAvailability;
const resolvedDocsVersions = loadDocsVersions();

/** Docs: the site header with search, a sticky numbered sidebar, and the page. */
export default function Layout({ children }: { children: ReactNode }) {
	return (
		<DocsProvider
			pageTreesByVersion={pageTreesByVersion}
			versions={resolvedDocsVersions}
			versionAvailability={versionAvailability}
		>
			<SearchProvider>
				<SiteHeader extra={<SearchTrigger />} />
				<div className="mx-auto grid max-w-[1440px] grid-cols-[272px_minmax(0,1fr)] max-[1024px]:grid-cols-1">
					<aside className="sticky top-16 h-[calc(100dvh-4rem)] overflow-y-auto border-r border-line px-3 pt-6 max-[1024px]:hidden">
						<DocsSidebar />
					</aside>
					<div className="min-w-0">
						<DocsMobileNav />
						{flags.askAi ? (
							<AIChat>
								{children}
								<AIChatPanel />
								<AIChatTrigger>
									<span className="text-label text-ink-2">Ask AI</span>
									<kbd className="voice text-micro text-ink-3">⌘I</kbd>
								</AIChatTrigger>
							</AIChat>
						) : (
							children
						)}
					</div>
				</div>
			</SearchProvider>
		</DocsProvider>
	);
}

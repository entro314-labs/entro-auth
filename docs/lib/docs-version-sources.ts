import docsVersionSourcesManifest from "./docs-version-sources.json" with {
	type: "json",
};
import type { DocsVersionId } from "./docs-versions";

export interface DocsVersionSource {
	contentDirectory: string;
	editBranch: string;
	commitSha: string | null;
}

// Annotated, not `satisfies`: with one version the manifest's own type would
// pin `commitSha` to null.
export const docsVersionSources: Record<DocsVersionId, DocsVersionSource> =
	docsVersionSourcesManifest;

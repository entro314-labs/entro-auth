import { describe, expect, it } from "vitest";
import { docsVersionSources } from "./docs-version-sources";
import {
	docsVersions,
	getVersionFromPathname,
	latestVersion,
	resolveVersionFromSlug,
	scopeDocsHref,
	versionedDocsHref,
} from "./docs-versions";

describe("documentation versions", () => {
	it("documents one release line, served without a version prefix", () => {
		expect(docsVersions.map((version) => version.id)).toEqual(["latest"]);
		expect(latestVersion.releaseLine).toBe("1.8");
		expect(getVersionFromPathname("/docs/introduction")).toBe(latestVersion);
		expect(resolveVersionFromSlug([])).toEqual({
			version: latestVersion,
			relSlug: [],
		});
	});

	it("reads its pages from this repository, at no pinned revision", () => {
		expect(docsVersionSources.latest.editBranch).toBe("main");
		expect(docsVersionSources.latest.commitSha).toBeNull();
	});

	it("does not treat upstream's older lines as versions", () => {
		expect(getVersionFromPathname("/docs/1.6/plugins/username")).toBe(
			latestVersion,
		);
		expect(resolveVersionFromSlug(["beta", "plugins", "username"])).toEqual({
			version: latestVersion,
			relSlug: ["beta", "plugins", "username"],
		});
	});

	it("leaves links as they are", () => {
		expect(versionedDocsHref("/docs/plugins/username", latestVersion)).toBe(
			"/docs/plugins/username",
		);
		expect(scopeDocsHref("/docs/plugins/username", latestVersion)).toBe(
			"/docs/plugins/username",
		);
	});
});

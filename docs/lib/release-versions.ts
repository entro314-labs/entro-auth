import "server-only";
import * as z from "zod";
import generatedReleaseVersions from "@/content/_generated/docs/release-versions.json" with { type: "json" };
import type { ResolvedDocsVersion } from "./docs-versions";
import { docsVersions } from "./docs-versions";

const releaseVersionsSchema = z.record(z.string(), z.string());

export function loadDocsVersions(): ResolvedDocsVersion[] {
	// Written by scripts/sync-versions.ts before dev and build; imported so no file is read at request time.
	const releaseVersions = releaseVersionsSchema.parse(generatedReleaseVersions);
	return docsVersions.map((version) => {
		const releaseVersion = releaseVersions[version.id];
		if (
			releaseVersion === undefined ||
			!releaseVersion.startsWith(`${version.releaseLine}.`)
		) {
			throw new Error(`Invalid release version for ${version.id}`);
		}
		return { ...version, releaseVersion };
	});
}

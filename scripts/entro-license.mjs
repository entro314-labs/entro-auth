#!/usr/bin/env node
/**
 * Copies the repository's license into every package that is published and
 * has none of its own, so that each tarball carries the notice the MIT
 * license asks for. Run before publishing; the copies are not tracked.
 */
import { copyFileSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

let copied = 0;
for (const name of readdirSync("packages")) {
	const directory = join("packages", name);
	const manifest = join(directory, "package.json");
	if (!existsSync(manifest)) continue;
	if (JSON.parse(readFileSync(manifest, "utf8")).private) continue;
	if (
		readdirSync(directory).some((file) =>
			file.toLowerCase().startsWith("license"),
		)
	) {
		continue;
	}
	copyFileSync("LICENSE.md", join(directory, "LICENSE.md"));
	copied++;
}
console.log("entro-license: " + copied + " packages given LICENSE.md");

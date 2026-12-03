import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";

// Entro Auth's history starts on 2026-11-24, when it was forked; earlier
// commits are upstream's and their authors are credited there.
const FORKED_AT = "2026-11-24T00:00:00Z";

const raw = execSync(
	`gh api "repos/entro314-labs/entro-auth/commits?since=${FORKED_AT}&per_page=100" --paginate --jq '.[] | .author | select(. != null) | {login, avatar_url, html_url, type}'`,
	{ encoding: "utf-8", maxBuffer: 64 * 1024 * 1024 },
);
const seen = new Set();
const filtered = raw
	.split("\n")
	.filter(Boolean)
	.map((line) => JSON.parse(line))
	.filter((c) => c.type !== "Bot" && !c.login.includes("[bot]"))
	.filter((c) => !seen.has(c.login) && seen.add(c.login))
	.map((c) => ({
		login: c.login,
		avatar_url: c.avatar_url,
		html_url: c.html_url,
	}));

writeFileSync("lib/contributors-data.json", JSON.stringify(filtered, null, 2));
console.log(`${filtered.length} contributors saved`);

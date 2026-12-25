#!/usr/bin/env node
/**
 * Writes the release notes of a version into RELEASES.md, from every package's
 * CHANGELOG.md.
 *
 * Changesets writes one changelog a package, and in a fixed release group the
 * same change appears in each package it touches; the main package's alone
 * misses a change to another package. This collects the version's section of
 * every published package, keeps each entry once with the packages it was
 * listed under, and drops the "Updated dependencies" entries the fixed group
 * adds everywhere. release-kit reads the section from RELEASES.md for the tag
 * and the GitHub release.
 *
 *   node scripts/release-notes.mjs              the main package's version
 *   node scripts/release-notes.mjs 1.8.0-rc.13  that version
 *   node scripts/release-notes.mjs --since 1.8.0-beta.12
 *                                               every version from that one on
 *
 * Running it again replaces the version's section; it never reorders others.
 *
 * A change that can stop something that worked on the release before has its
 * own section, "Breaking Changes", above the others, whatever the size of the
 * version bump. A changeset says so by starting its text with `BREAKING: `;
 * this script moves such an entry into that section of the package's
 * CHANGELOG.md, without the mark, and RELEASES.md follows.
 *
 * What someone must know before they upgrade goes in
 * `scripts/release-notes/<version>.md`: its text opens the version's section,
 * above the entries, and so opens the tag's message and the GitHub release.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const RELEASES = "RELEASES.md";
const HEADER =
	"# Releases\n\nWhat each release of the `entro-auth*` packages changed, collected from the packages' changelogs by `scripts/release-notes.mjs`. Upstream's history and this fork's differences are in each package's `CHANGELOG.md` and in `CHANGELOG.md`.\n";
const BREAKING = "Breaking Changes";
const BREAKING_MARK = /^(- (?:[0-9a-f]{7,}: )?)BREAKING: /;
const KINDS = [BREAKING, "Major Changes", "Minor Changes", "Patch Changes"];

const packages = readdirSync("packages")
	.filter((dir) => existsSync(`packages/${dir}/package.json`))
	.map((dir) => ({
		dir,
		manifest: JSON.parse(readFileSync(`packages/${dir}/package.json`, "utf8")),
	}))
	.filter(({ manifest }) => !manifest.private);

/** The `## <version>` section of a changelog, without its heading. */
function sectionOf(text, version) {
	const lines = text.split("\n");
	const start = lines.findIndex((line) => line.trim() === `## ${version}`);
	if (start === -1) return null;
	const end = lines.findIndex((line, i) => i > start && line.startsWith("## "));
	return lines.slice(start + 1, end === -1 ? undefined : end).join("\n");
}

/** Entries of a section by kind; an entry is a `- ` line and what is indented under it. */
function entriesOf(section) {
	const byKind = new Map();
	let kind = null;
	let entry = null;
	const flush = () => {
		if (kind && entry) byKind.get(kind).push(entry.replace(/\s+$/, ""));
		entry = null;
	};
	for (const line of section.split("\n")) {
		const heading = /^### (.+)$/.exec(line);
		if (heading) {
			flush();
			kind = heading[1].trim();
			if (!byKind.has(kind)) byKind.set(kind, []);
			continue;
		}
		if (!kind) continue;
		if (line.startsWith("- ")) {
			flush();
			entry = line;
		} else if (entry !== null && (line === "" || /^\s/.test(line))) {
			entry += `\n${line}`;
		}
	}
	flush();
	return byKind;
}

/**
 * Moves the entries of a version that start with `BREAKING: ` into a
 * "Breaking Changes" section at the top of that version, in one changelog.
 * Returns the text unchanged when there is none to move.
 */
function liftBreaking(text, version) {
	const lines = text.split("\n");
	const start = lines.findIndex((line) => line.trim() === `## ${version}`);
	if (start === -1) return text;
	const next = lines.findIndex(
		(line, i) => i > start && line.startsWith("## "),
	);
	const end = next === -1 ? lines.length : next;

	/** Runs of lines: a `### ` heading, or one entry with what is indented under it. */
	const blocks = [];
	for (let i = start + 1; i < end; i++) {
		const line = lines[i];
		if (line.startsWith("### ")) {
			blocks.push({ heading: line.slice(4).trim(), lines: [line] });
		} else if (line.startsWith("- ")) {
			blocks.push({ lines: [line] });
		} else if (blocks.length > 0) {
			blocks.at(-1).lines.push(line);
		}
	}
	const trimmed = (block) => block.lines.join("\n").replace(/\s+$/, "");
	const isMarked = (block) =>
		!block.heading && BREAKING_MARK.test(block.lines[0]);
	if (!blocks.some(isMarked)) return text;

	const breaking = [];
	const sections = [];
	for (const block of blocks) {
		if (block.heading) {
			sections.push({ heading: block.heading, entries: [] });
		} else if (isMarked(block)) {
			breaking.push(trimmed(block).replace(BREAKING_MARK, "$1"));
		} else if (sections.length > 0) {
			sections.at(-1).entries.push(trimmed(block));
		}
	}
	const existing = sections.find((section) => section.heading === BREAKING);
	const ordered = [
		{ heading: BREAKING, entries: [...(existing?.entries ?? []), ...breaking] },
		...sections.filter(
			(section) => section !== existing && section.entries.length > 0,
		),
	];
	const body = ordered
		.map(({ heading, entries }) => `### ${heading}\n\n${entries.join("\n\n")}`)
		.join("\n\n");
	return [...lines.slice(0, start + 1), "", body, "", ...lines.slice(end)].join(
		"\n",
	);
}

function shortName(name) {
	return name === "entro-auth"
		? "entro-auth"
		: name.replace("@entro-auth/", "");
}

function notesFor(version) {
	/** entry text → { kind, packages } in first-seen order */
	const entries = new Map();
	let found = false;
	for (const { dir, manifest } of packages) {
		const path = `packages/${dir}/CHANGELOG.md`;
		if (!existsSync(path)) continue;
		const written = readFileSync(path, "utf8");
		const changelog = liftBreaking(written, version);
		if (changelog !== written) writeFileSync(path, changelog);
		const section = sectionOf(changelog, version);
		if (section === null) continue;
		found = true;
		for (const [kind, list] of entriesOf(section)) {
			for (const entry of list) {
				if (/^- Updated dependencies\b/.test(entry)) continue;
				const seen = entries.get(entry);
				if (seen) {
					seen.packages.push(shortName(manifest.name));
					if (KINDS.indexOf(kind) < KINDS.indexOf(seen.kind)) seen.kind = kind;
				} else {
					entries.set(entry, { kind, packages: [shortName(manifest.name)] });
				}
			}
		}
	}
	if (!found) return null;
	const kinds = [
		...new Set([...KINDS, ...[...entries.values()].map((e) => e.kind)]),
	];
	const parts = [`## ${version}`];
	const preface = `scripts/release-notes/${version}.md`;
	if (existsSync(preface)) parts.push(readFileSync(preface, "utf8").trim());
	for (const kind of kinds) {
		const list = [...entries].filter(([, e]) => e.kind === kind);
		if (list.length === 0) continue;
		parts.push(`### ${kind}`);
		parts.push(
			list
				.map(
					([entry, { packages: names }]) =>
						`${entry}\n\n  Packages: ${names.map((n) => `\`${n}\``).join(", ")}`,
				)
				.join("\n\n"),
		);
	}
	if (parts.length === 1) {
		parts.push("Version bump only: no package lists a change of its own.");
	}
	return `${parts.join("\n\n")}\n`;
}

/** Versions in the main package's changelog, newest first, down to `since`. */
function versionsSince(since) {
	const headings = readFileSync("packages/entro-auth/CHANGELOG.md", "utf8")
		.split("\n")
		.filter((line) => /^## \d/.test(line))
		.map((line) => line.slice(3).trim());
	const stop = headings.indexOf(since);
	if (stop === -1) {
		throw new Error(`${since} is not in packages/entro-auth/CHANGELOG.md`);
	}
	return headings.slice(0, stop + 1);
}

const args = process.argv.slice(2);
const sinceAt = args.indexOf("--since");
const versions =
	sinceAt !== -1
		? versionsSince(args[sinceAt + 1])
		: [
				args[0] ??
					JSON.parse(readFileSync("packages/entro-auth/package.json", "utf8"))
						.version,
			];

let text = existsSync(RELEASES) ? readFileSync(RELEASES, "utf8") : HEADER;
// Oldest first, so each new section goes above the ones before it.
for (const version of [...versions].reverse()) {
	const notes = notesFor(version);
	if (notes === null) {
		throw new Error(`no package's CHANGELOG.md has a section for ${version}`);
	}
	const heading = `## ${version}\n`;
	const at = text.indexOf(heading);
	if (at !== -1) {
		const next = text.slice(at + heading.length).search(/^## /m);
		const end = next === -1 ? text.length : at + heading.length + next;
		text = `${text.slice(0, at)}${notes}\n${text.slice(end)}`;
	} else {
		const firstSection = text.search(/^## /m);
		text =
			firstSection === -1
				? `${text.replace(/\n*$/, "\n\n")}${notes}`
				: `${text.slice(0, firstSection)}${notes}\n${text.slice(firstSection)}`;
	}
}
writeFileSync(RELEASES, `${text.replace(/\n+$/, "")}\n`);
console.log(`release-notes: ${versions.join(", ")} in ${RELEASES}`);

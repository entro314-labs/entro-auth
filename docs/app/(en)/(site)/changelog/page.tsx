import type { ReactNode } from "react";
import Markdown from "react-markdown";
import type { Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import * as z from "zod";
import { Badge } from "@/components/iris/badge/badge";
import { Button } from "@/components/iris/button/button";
import { Prose } from "@/components/iris/prose/prose";
import { Link } from "@/components/locale-link";
import releasesFile from "@/content/_generated/releases.json" with { type: "json" };
import type { Dictionary } from "@/lib/dictionaries";
import { getDictionary } from "@/lib/dictionaries";
import type { Lang, LangParams } from "@/lib/i18n";
import { getAlternates, languageInfo, resolveLang } from "@/lib/i18n";
import { createMetadata } from "@/lib/metadata";
import { site } from "@/lib/site";
import { ReleaseNotes } from "./release-notes";

export const dynamic = "force-static";

/**
 * Every release published so far is a pre-release (the 1.8.0 betas and release candidates), so
 * they are listed, each marked. Set this to false to list stable releases only.
 */
const showPrereleases = true;

/** Notes with more non-empty lines than this start folded. */
const FOLD_AFTER_LINES = 15;

const releasesUrl = `${site.github}/releases`;

const releaseSchema = z.object({
	tag_name: z.string(),
	name: z.string().nullable(),
	body: z.string().nullable(),
	html_url: z.string(),
	draft: z.boolean(),
	prerelease: z.boolean(),
	published_at: z.string().nullable(),
});

type GitHubRelease = z.infer<typeof releaseSchema>;

interface Release {
	tag: string;
	title: string;
	content: string;
	/** Missing for entries read from RELEASES.md, which records no dates. */
	date?: Date;
	url: string;
	prerelease: boolean;
	collapsible: boolean;
}

/** The repository's releases from the GitHub API, or null when they could not be loaded. */
async function fetchReleases(): Promise<GitHubRelease[] | null> {
	try {
		const res = await fetch(
			"https://api.github.com/repos/entro314-labs/entro-auth/releases?per_page=100",
			{
				next: { revalidate: 3600 },
				headers: {
					Accept: "application/vnd.github.v3+json",
					...(process.env.GITHUB_TOKEN && {
						Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
					}),
				},
			},
		);
		if (!res.ok) {
			console.error(`Changelog fetch failed: ${res.status}`);
			return null;
		}
		return z.array(releaseSchema).parse(await res.json());
	} catch (e) {
		console.error("Changelog fetch failed:", e);
		return null;
	}
}

/**
 * Prepares a release body for rendering: drops GitHub alert markers (remark-gfm has no alerts, so
 * the quote stays plain) and links the commit a changeset entry starts with.
 */
function getContent(body: string) {
	return body
		.split("\n")
		.filter((line) => !/^>\s*\[!\w+\]\s*$/.test(line.trim()))
		.map((line) =>
			line.replace(
				/^(\s*- )([0-9a-f]{7,40}): /,
				(_, bullet: string, sha: string) =>
					`${bullet}[\`${sha}\`](${site.github}/commit/${sha}) `,
			),
		)
		.join("\n");
}

function toReleases(releases: GitHubRelease[]): Release[] {
	return releases
		.flatMap((release) => {
			if (release.draft || release.published_at === null) return [];
			if (release.prerelease && !showPrereleases) return [];
			const content = getContent(release.body ?? "");
			const lines = content.split("\n").filter((l) => l.trim().length > 0);
			return [
				{
					tag: release.tag_name,
					title: release.name || release.tag_name,
					content,
					date: new Date(release.published_at),
					url: release.html_url,
					prerelease: release.prerelease,
					collapsible: lines.length > FOLD_AFTER_LINES,
				},
			];
		})
		.toSorted((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0));
}

/**
 * The releases from RELEASES.md (written by scripts/release-notes.mjs at each release, copied into the build by
 * scripts/sync-versions.ts), newest first, for when the GitHub API cannot be reached.
 */
function fromReleasesFile(markdown: string): Release[] {
	return markdown
		.split(/^## /m)
		.slice(1)
		.map((section) => {
			const newline = section.indexOf("\n");
			const version = section.slice(0, newline).trim();
			const content = getContent(section.slice(newline + 1).trim());
			const lines = content.split("\n").filter((l) => l.trim().length > 0);
			return {
				tag: `v${version}`,
				title: `v${version}`,
				content,
				url: `${releasesUrl}/tag/v${version}`,
				prerelease: version.includes("-"),
				collapsible: lines.length > FOLD_AFTER_LINES,
			};
		})
		.filter((release) => showPrereleases || !release.prerelease);
}

function formatDate(date: Date, lang: Lang) {
	return date.toLocaleDateString(languageInfo[lang].tag, {
		year: "numeric",
		month: "short",
		day: "numeric",
		timeZone: "UTC",
	});
}

/** Release notes link out to GitHub, npm and commits, so every link opens in a new tab. */
const markdownComponents: Components = {
	a: ({ node: _node, ...props }) => (
		<a {...props} target="_blank" rel="noopener noreferrer" />
	),
	hr: () => null,
};

function SectionHead({ title, aside }: { title: string; aside?: ReactNode }) {
	return (
		<div className="mb-2 flex items-baseline justify-between gap-4 border-b border-line pb-3">
			<h2 className="voice text-[20px] text-ink">{title}</h2>
			{aside}
		</div>
	);
}

/** What the page says when there is no list to show: the fetch failed, or nothing is published. */
function NoReleases({
	failed,
	t,
}: {
	failed: boolean;
	t: Dictionary["changelog"];
}) {
	return (
		<div className="mt-6 grid justify-items-start gap-3 rounded-card border border-line bg-surface px-6 py-8 shadow-card">
			<p className="voice text-xs text-record">
				{failed ? t.failedCode : t.noneCode}
			</p>
			<p className="text-[15px] font-medium text-ink">
				{failed ? t.failedTitle : t.noneTitle}
			</p>
			<p className="max-w-[56ch] text-sm leading-body text-ink-2">
				{failed ? t.failedBody : t.noneBody}
			</p>
			<Button href={releasesUrl} variant="secondary" size="sm" className="mt-2">
				{t.viewReleases}
			</Button>
		</div>
	);
}

function ReleaseEntry({
	release,
	lang,
	t,
}: {
	release: Release;
	lang: Lang;
	t: Dictionary["changelog"];
}) {
	return (
		<li className="border-b border-line">
			<article className="grid grid-cols-[220px_minmax(0,1fr)] gap-12 py-12 max-[900px]:grid-cols-1 max-[900px]:gap-5 max-[900px]:py-10">
				<header className="grid content-start justify-items-start gap-2 self-start min-[901px]:sticky min-[901px]:top-24">
					<h3 className="voice text-[20px] leading-tight text-record">
						{release.tag}
					</h3>
					{release.title !== release.tag ? (
						<p className="text-sm font-medium text-ink">{release.title}</p>
					) : null}
					{release.date ? (
						<time
							dateTime={release.date.toISOString()}
							className="voice text-xs text-ink-3"
						>
							{formatDate(release.date, lang)}
						</time>
					) : null}
					{release.prerelease ? (
						<Badge tone="neutral" size="sm">
							{t.prerelease}
						</Badge>
					) : null}
					<Link
						href={release.url}
						target="_blank"
						rel="noopener noreferrer"
						className="mt-1 text-label text-accent-ink no-underline"
					>
						{t.viewOnGitHub}
					</Link>
				</header>
				<ReleaseNotes
					collapsible={release.collapsible}
					labels={{ showAll: t.showAll, fold: t.fold }}
				>
					<Prose size="sm" className="[&>:first-child]:mt-0">
						<Markdown
							remarkPlugins={[remarkGfm]}
							components={markdownComponents}
						>
							{release.content}
						</Markdown>
					</Prose>
				</ReleaseNotes>
			</article>
		</li>
	);
}

export default async function ChangelogPage({
	params,
}: {
	params: Promise<LangParams>;
}) {
	const lang = resolveLang((await params).lang);
	const t = getDictionary(lang).changelog;
	const fetched = await fetchReleases();
	const releases = fetched
		? toReleases(fetched)
		: fromReleasesFile(releasesFile.markdown);
	const latest = releases[0];
	const hasPrereleases = releases.some((release) => release.prerelease);

	return (
		<>
			<section className="relative isolate -mt-16 overflow-hidden pt-16">
				<div className="grid-paper absolute inset-0 -z-1" aria-hidden="true" />
				<div className="mx-auto grid max-w-[1120px] justify-items-start gap-6 px-8 pt-20 pb-14 max-[900px]:px-5 max-[900px]:pt-12">
					<p className="voice text-micro tracking-[0.1em] text-ink-2 uppercase">
						<span className="text-record" aria-hidden="true">
							●{" "}
						</span>
						{t.eyebrow}
					</p>
					<h1 className="display max-w-[16ch] text-[64px] max-[900px]:text-[44px]">
						{t.title}
					</h1>
					<p className="max-w-[52ch] text-[17px] leading-[1.6] text-ink-2">
						{t.lead}
						{hasPrereleases ? t.prereleasesMarked : null}
					</p>
					<div className="flex flex-wrap gap-3">
						<Button href={releasesUrl} variant="secondary">
							{t.viewReleases}
						</Button>
						<Button href={`${releasesUrl}.atom`} variant="ghost">
							{t.feed}
						</Button>
					</div>
				</div>
				{latest ? (
					<dl className="mx-auto grid max-w-[1120px] grid-cols-3 border-t border-line px-8 max-[900px]:px-5 max-[600px]:grid-cols-1">
						{[
							[t.latest, latest.tag],
							[
								t.published,
								latest.date ? formatDate(latest.date, lang) : t.seeReleasesFile,
							],
							[t.listed, String(releases.length)],
						].map(([term, value]) => (
							<div
								key={term}
								className="grid gap-1 border-line py-4 not-first:border-l not-first:pl-6 max-[600px]:not-first:border-t max-[600px]:not-first:border-l-0 max-[600px]:not-first:pl-0"
							>
								<dt className="voice text-micro tracking-[0.1em] text-ink-3 uppercase">
									{term}
								</dt>
								<dd className="voice text-[15px] text-ink">{value}</dd>
							</div>
						))}
					</dl>
				) : null}
			</section>

			<section className="mx-auto max-w-[1120px] px-8 pt-16 pb-24 max-[900px]:px-5 max-[900px]:pt-12">
				<SectionHead
					title={t.releases}
					aside={
						<Link
							href={releasesUrl}
							target="_blank"
							rel="noopener noreferrer"
							className="text-label text-accent-ink no-underline"
						>
							{t.allOnGitHub}
						</Link>
					}
				/>
				{releases.length > 0 ? (
					<ol>
						{releases.map((release) => (
							<ReleaseEntry
								key={release.tag}
								release={release}
								lang={lang}
								t={t}
							/>
						))}
					</ol>
				) : (
					<NoReleases failed={fetched === null} t={t} />
				)}
			</section>
		</>
	);
}

export async function generateMetadata({
	params,
}: {
	params: Promise<LangParams>;
}) {
	const lang = resolveLang((await params).lang);
	return createMetadata({
		...getDictionary(lang).changelog.meta,
		alternates: getAlternates("/changelog", lang),
	});
}

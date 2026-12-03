import { NextProvider } from "fumadocs-core/framework/next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { blogMdxComponents } from "@/components/blog/blog-mdx";
import { PostCover } from "@/components/blog/post-cover";
import type { BlogPost } from "@/components/blog/posts";
import {
	formatPostDate,
	postNumber,
	publishedPosts,
} from "@/components/blog/posts";
import { Avatar } from "@/components/iris/avatar/avatar";
import { Button } from "@/components/iris/button/button";
import { cn } from "@/components/iris/lib/utils";
import { Prose } from "@/components/iris/prose/prose";
import { createMetadata } from "@/lib/metadata";
import { site } from "@/lib/site";

const description = "Latest updates, articles, and insights about Entro Auth";

function generatedCoverUrl(title: string, date: Date | undefined) {
	const params = new URLSearchParams();
	params.set("title", title);
	if (date) {
		params.set(
			"date",
			date.toLocaleDateString("en-US", {
				month: "long",
				year: "numeric",
				timeZone: "UTC",
			}),
		);
	}
	params.set("theme", "dark");
	return `/api/og-blog?${params.toString()}`;
}

function SectionHead({ title, aside }: { title: string; aside?: ReactNode }) {
	return (
		<div className="mb-8 flex items-baseline justify-between gap-4 border-b border-line pb-3">
			<h2 className="voice text-[20px] text-ink">{title}</h2>
			{aside}
		</div>
	);
}

/** Tags as `#tag` in the technical voice. */
function PostTags({ tags }: { tags?: string[] }) {
	if (!tags || tags.length === 0) return null;
	return (
		<ul className="voice flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-3">
			{tags.slice(0, 3).map((tag) => (
				<li key={tag}>#{tag}</li>
			))}
		</ul>
	);
}

function FeaturedPost({ post, number }: { post: BlogPost; number: string }) {
	return (
		<Link
			href={post.url}
			className="group grid grid-cols-[1.1fr_1fr] items-center gap-12 text-ink no-underline max-[900px]:grid-cols-1 max-[900px]:gap-6"
		>
			<PostCover
				post={post}
				number={number}
				priority
				className="shadow-card transition-shadow duration-fast group-hover:shadow-raised"
			/>
			<div className="grid content-center justify-items-start gap-4">
				<p className="voice text-xs text-ink-3">
					<span className="text-record">No. {number}</span> · Latest ·{" "}
					<time dateTime={post.data.date.toISOString()}>
						{formatPostDate(post.data.date)}
					</time>
				</p>
				<h2 className="display text-[40px] transition-colors group-hover:text-accent-ink max-[900px]:text-[30px]">
					{post.data.title}
				</h2>
				<p className="max-w-[48ch] text-[15px] leading-body text-ink-2">
					{post.data.description}
				</p>
				<PostTags tags={post.data.tags} />
				<span className="text-label text-accent-ink">Read the post</span>
			</div>
		</Link>
	);
}

function PostCard({ post, number }: { post: BlogPost; number: string }) {
	return (
		<li>
			<Link href={post.url} className="group grid gap-4 text-ink no-underline">
				<PostCover
					post={post}
					number={number}
					className="transition-shadow duration-fast group-hover:shadow-card"
				/>
				<div className="grid gap-2">
					<p className="voice text-xs text-ink-3">
						<span className="text-record">{number}</span> ·{" "}
						<time dateTime={post.data.date.toISOString()}>
							{formatPostDate(post.data.date)}
						</time>
					</p>
					<h3 className="text-[17px] leading-snug font-medium text-balance transition-colors group-hover:text-accent-ink">
						{post.data.title}
					</h3>
					<p className="line-clamp-2 text-sm leading-body text-ink-2">
						{post.data.description}
					</p>
					<PostTags tags={post.data.tags} />
				</div>
			</Link>
		</li>
	);
}

/** The ledger with nothing on it yet: what the index shows until the first post is published. */
function NoPosts() {
	return (
		<div className="overflow-hidden rounded-card border border-line bg-surface shadow-card">
			<div className="voice grid grid-cols-[56px_140px_1fr] gap-4 border-b border-line bg-canvas px-5 py-2.5 text-micro tracking-[0.1em] text-ink-3 uppercase max-[600px]:grid-cols-[40px_1fr]">
				<span>No.</span>
				<span className="max-[600px]:hidden">Date</span>
				<span>Title</span>
			</div>
			<div className="grid grid-cols-[56px_140px_1fr] items-baseline gap-4 px-5 py-6 max-[600px]:grid-cols-[40px_1fr]">
				<span className="voice text-xs text-record">00</span>
				<span className="voice text-xs text-ink-3 max-[600px]:hidden">—</span>
				<div className="grid justify-items-start gap-2">
					<p className="text-[15px] font-medium text-ink">No posts yet</p>
					<p className="max-w-[56ch] text-sm leading-body text-ink-2">
						Nothing has been published here so far. Release notes for every
						version are in the changelog, and the RSS feed will carry the first
						post.
					</p>
					<div className="mt-3 flex flex-wrap gap-3">
						<Button href="/changelog" variant="secondary" size="sm">
							Read the changelog
						</Button>
					</div>
				</div>
			</div>
		</div>
	);
}

function BlogIndex() {
	const posts = publishedPosts();
	const [latest, ...earlier] = posts;
	return (
		<>
			<section className="relative isolate -mt-16 overflow-hidden pt-16">
				<div className="grid-paper absolute inset-0 -z-1" aria-hidden="true" />
				<div className="mx-auto grid max-w-[1120px] justify-items-start gap-6 px-8 pt-20 pb-16 max-[900px]:px-5 max-[900px]:pt-12">
					<p className="voice text-micro tracking-[0.1em] text-ink-2 uppercase">
						<span className="text-record" aria-hidden="true">
							●{" "}
						</span>
						Blog · {posts.length} {posts.length === 1 ? "post" : "posts"}
					</p>
					<h1 className="display max-w-[16ch] text-[64px] max-[900px]:text-[44px]">
						News, releases and insights.
					</h1>
					<p className="max-w-[50ch] text-[17px] leading-[1.6] text-ink-2">
						Follow along as we build Entro Auth, the authentication framework
						for TypeScript that runs in your app.
					</p>
					<div className="flex flex-wrap gap-3">
						<Button href="/blog/rss.xml" variant="secondary">
							Follow the RSS feed
						</Button>
						<Button href={site.github} variant="ghost">
							View on GitHub
						</Button>
					</div>
				</div>
			</section>

			<section className="mx-auto max-w-[1120px] px-8 pb-24 max-[900px]:px-5">
				{latest ? (
					<FeaturedPost post={latest} number={postNumber(0, posts.length)} />
				) : (
					<>
						<SectionHead
							title="Posts"
							aside={
								<span className="voice text-xs text-ink-3">0 published</span>
							}
						/>
						<NoPosts />
					</>
				)}
			</section>

			{earlier.length > 0 ? (
				<section className="mx-auto max-w-[1120px] px-8 pb-24 max-[900px]:px-5">
					<SectionHead
						title="Earlier posts"
						aside={
							<Link
								href="/blog/rss.xml"
								className="text-label text-accent-ink no-underline"
							>
								RSS feed
							</Link>
						}
					/>
					<ol className="grid grid-cols-3 gap-x-8 gap-y-14 max-[900px]:grid-cols-2 max-[600px]:grid-cols-1">
						{earlier.map((post, index) => (
							<PostCard
								key={post.url}
								post={post}
								number={postNumber(index + 1, posts.length)}
							/>
						))}
					</ol>
				</section>
			) : null}
		</>
	);
}

/** A link to the post before or after this one, at the end of an article. */
function SiblingPost({
	post,
	label,
	align,
}: {
	post: BlogPost;
	label: string;
	align: "start" | "end";
}) {
	return (
		<Link
			href={post.url}
			className={cn(
				"group grid gap-2 rounded-card border border-line bg-surface px-5 py-4 text-ink no-underline transition-colors hover:bg-hover",
				align === "end" && "col-start-2 text-right max-[700px]:col-start-1",
			)}
		>
			<span className="voice text-micro tracking-[0.1em] text-ink-3 uppercase">
				{label}
			</span>
			<span className="text-[15px] leading-snug font-medium text-balance group-hover:text-accent-ink">
				{post.data.title}
			</span>
			<time
				dateTime={post.data.date.toISOString()}
				className="voice text-xs text-ink-3"
			>
				{formatPostDate(post.data.date)}
			</time>
		</Link>
	);
}

function BlogArticle({ slug }: { slug: string[] }) {
	const posts = publishedPosts();
	const index = posts.findIndex(
		(post) => post.slugs.join("/") === slug.join("/"),
	);
	const post = posts[index];
	if (!post) notFound();

	const MDX = post.data.body;
	const { title, description, date, author, tags, image } = post.data;
	const number = postNumber(index, posts.length);
	const newer = posts[index - 1];
	const older = posts[index + 1];
	const toc = post.data.toc.filter((item) => item.depth <= 2);

	return (
		<article className="mx-auto max-w-[1120px] px-8 pt-12 pb-24 max-[900px]:px-5 max-[900px]:pt-8">
			<Link
				href="/blog"
				className="voice text-xs text-ink-3 no-underline transition-colors hover:text-ink"
			>
				← All posts
			</Link>

			<header className="mt-10 grid max-w-[820px] gap-5">
				<p className="voice text-micro tracking-[0.1em] text-ink-2 uppercase">
					<span className="text-record">No. {number}</span> ·{" "}
					<time dateTime={date.toISOString()}>{formatPostDate(date)}</time>
				</p>
				<h1 className="display text-[56px] max-[900px]:text-[38px]">{title}</h1>
				<p className="max-w-[60ch] text-[17px] leading-[1.6] text-ink-2">
					{description}
				</p>
				<div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
					{author ? (
						<div className="flex items-center gap-3">
							<Avatar
								name={author.name}
								src={author.avatar || undefined}
								size="sm"
							/>
							<span className="text-sm font-medium text-ink">
								{author.name}
							</span>
							{author.twitter ? (
								<a
									href={`https://x.com/${author.twitter}`}
									target="_blank"
									rel="noreferrer noopener"
									className="voice text-xs text-ink-3 no-underline hover:text-accent-ink"
								>
									@{author.twitter}
								</a>
							) : null}
						</div>
					) : (
						<span className="text-sm font-medium text-ink">{site.name}</span>
					)}
					<PostTags tags={tags} />
				</div>
			</header>

			{image ? (
				<PostCover
					post={post}
					number={number}
					priority
					className="mt-10 rounded-window shadow-card"
				/>
			) : null}

			<div className="mt-12 grid grid-cols-[minmax(0,72ch)_200px] justify-between gap-16 max-[1000px]:grid-cols-1">
				<Prose className="min-w-0">
					{/* Gives the MDX image (fumadocs' Image) next/image, which imported post images need. */}
					<NextProvider>
						<MDX components={blogMdxComponents} />
					</NextProvider>
				</Prose>
				{toc.length > 1 ? (
					<nav
						aria-label="On this page"
						className="sticky top-24 self-start max-[1000px]:hidden"
					>
						<p className="voice mb-3 text-micro tracking-[0.1em] text-ink-3 uppercase">
							On this page
						</p>
						<ol className="grid">
							{toc.map((item, i) => (
								<li key={item.url} className="border-b border-line">
									<a
										href={item.url}
										className="flex items-baseline gap-3 py-2 text-sm leading-snug text-ink-2 no-underline transition-colors hover:text-ink"
									>
										<span className="voice text-xs text-record">
											{String(i + 1).padStart(2, "0")}
										</span>
										<span>{item.title}</span>
									</a>
								</li>
							))}
						</ol>
					</nav>
				) : null}
			</div>

			{newer || older ? (
				<nav
					aria-label="More posts"
					className="mt-20 grid grid-cols-2 gap-6 border-t border-line pt-8 max-[700px]:grid-cols-1"
				>
					{older ? (
						<SiblingPost post={older} label="Older post" align="start" />
					) : null}
					{newer ? (
						<SiblingPost post={newer} label="Newer post" align="end" />
					) : null}
				</nav>
			) : null}
		</article>
	);
}

export default async function Page({
	params,
}: {
	params: Promise<{ slug?: string[] }>;
}) {
	const { slug } = await params;
	return slug ? <BlogArticle slug={slug} /> : <BlogIndex />;
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug?: string[] }>;
}) {
	const { slug } = await params;
	if (!slug) {
		return createMetadata({ title: "Blog", description });
	}
	const post = publishedPosts().find(
		(p) => p.slugs.join("/") === slug.join("/"),
	);
	if (!post) notFound();
	const { title, description: postDescription, image, date } = post.data;

	// Social cards have no theme preference; always use the dark variant.
	const ogImage =
		(typeof image === "string" ? image : image?.dark) ??
		generatedCoverUrl(title, date);

	return createMetadata({
		title,
		description: postDescription,
		openGraph: {
			title,
			description: postDescription,
			type: "article",
			images: [ogImage],
		},
		twitter: {
			card: "summary_large_image" as const,
			title,
			description: postDescription,
			images: [ogImage],
		},
	});
}

export function generateStaticParams() {
	return publishedPosts().map((post) => ({ slug: post.slugs }));
}

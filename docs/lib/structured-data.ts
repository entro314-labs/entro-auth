import type { Lang } from "./i18n";
import { languageInfo, siteOrigin } from "./i18n";
import { site } from "./site";

/** A schema.org node. Every value is something the page it is on also shows. */
export interface JsonLdNode {
	"@type": string;
	[property: string]: unknown;
}

/** One JSON-LD document: the nodes of a page, linked to each other by `@id`. */
export interface JsonLdGraph {
	"@context": "https://schema.org";
	"@graph": readonly JsonLdNode[];
}

/** A step of a breadcrumb trail, with its absolute URL. */
export interface Crumb {
	name: string;
	url: string;
}

const organizationId = `${siteOrigin}/#organization`;
const websiteId = `${siteOrigin}/#website`;

function graph(nodes: readonly JsonLdNode[]): JsonLdGraph {
	return { "@context": "https://schema.org", "@graph": nodes };
}

/** The project and the company behind it; the other nodes name it as author and publisher. */
function organization(): JsonLdNode {
	return {
		"@type": "Organization",
		"@id": organizationId,
		name: site.name,
		url: `${siteOrigin}/`,
		logo: `${siteOrigin}/brand/avatar.png`,
		sameAs: [site.github, site.npm],
		parentOrganization: {
			"@type": "Organization",
			name: site.company,
			url: site.companyUrl,
		},
	};
}

function breadcrumbs(crumbs: readonly Crumb[]): JsonLdNode {
	return {
		"@type": "BreadcrumbList",
		itemListElement: crumbs.map((crumb, index) => ({
			"@type": "ListItem",
			position: index + 1,
			name: crumb.name,
			item: crumb.url,
		})),
	};
}

/** The home page: the organization, the site and the library's source code. */
export function homeGraph(lang: Lang, description: string): JsonLdGraph {
	return graph([
		organization(),
		{
			"@type": "WebSite",
			"@id": websiteId,
			url: `${siteOrigin}/`,
			name: site.name,
			description,
			inLanguage: languageInfo[lang].tag,
			publisher: { "@id": organizationId },
		},
		{
			"@type": "SoftwareSourceCode",
			"@id": `${siteOrigin}/#software`,
			name: site.name,
			description,
			codeRepository: site.github,
			programmingLanguage: "TypeScript",
			license: "https://opensource.org/license/mit",
			author: { "@id": organizationId },
		},
	]);
}

/**
 * A documentation page. `crumbs` holds the steps of the page's visible trail that are pages, then the page
 * itself; a trail of one step is left out, since a breadcrumb needs somewhere to lead back to.
 */
export function docsGraph(page: {
	url: string;
	title: string;
	description: string | undefined;
	lang: Lang;
	modified: Date | undefined;
	crumbs: readonly Crumb[];
}): JsonLdGraph {
	const nodes: JsonLdNode[] = [
		organization(),
		{
			"@type": "TechArticle",
			"@id": `${page.url}#article`,
			headline: page.title,
			...(page.description ? { description: page.description } : {}),
			inLanguage: languageInfo[page.lang].tag,
			...(page.modified ? { dateModified: page.modified.toISOString() } : {}),
			mainEntityOfPage: page.url,
			isPartOf: { "@id": websiteId },
			author: { "@id": organizationId },
			publisher: { "@id": organizationId },
		},
	];
	if (page.crumbs.length > 1) nodes.push(breadcrumbs(page.crumbs));
	return graph(nodes);
}

/** A blog post, under the blog's index page. Posts are written in English. */
export function postGraph(post: {
	url: string;
	title: string;
	description: string;
	published: Date;
	image: string;
	author: string | undefined;
	blog: Crumb;
}): JsonLdGraph {
	return graph([
		organization(),
		{
			"@type": "BlogPosting",
			"@id": `${post.url}#article`,
			headline: post.title,
			description: post.description,
			image: post.image,
			datePublished: post.published.toISOString(),
			inLanguage: languageInfo.en.tag,
			mainEntityOfPage: post.url,
			isPartOf: { "@id": websiteId },
			author: post.author
				? { "@type": "Person", name: post.author }
				: { "@id": organizationId },
			publisher: { "@id": organizationId },
		},
		breadcrumbs([post.blog, { name: post.title, url: post.url }]),
	]);
}

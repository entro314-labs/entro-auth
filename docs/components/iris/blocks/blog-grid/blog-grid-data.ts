/**
 * Sample posts for the blog grid: the notdocs blog. Covers are one flat inline SVG; authors have no
 * portraits, so the byline shows a plain circle.
 */

export interface BlogAuthor {
	name: string;
	avatar?: string;
	role?: string;
}

export interface BlogPost {
	id: string;
	title: string;
	excerpt: string;
	category: string;
	/** ISO date, used for sorting and the visible date. */
	date: string;
	/** Minutes to read. */
	readTime: number;
	author: BlogAuthor;
	image?: { src: string; alt: string };
	/** Paragraphs for the in-place reader. Leave out when every post links out through getHref. */
	body?: string[];
	featured?: boolean;
}

/** One flat cover in muted blue-grey shapes, shared by every sample post. */
const cover = {
	src: "data:image/svg+xml,%3Csvg class='iris-placeholder' xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1600 1000'%3E%3Crect width='1600' height='1000' fill='%23e3e7ee'/%3E%3Crect x='0' y='640' width='1600' height='360' fill='%23d3d9e3'/%3E%3Ccircle cx='1180' cy='330' r='150' fill='%23c4ccd9'/%3E%3Crect x='220' y='420' width='420' height='320' rx='14' fill='%23cbd2de'/%3E%3C/svg%3E",
	alt: "Flat cover with a circle and a panel on a grey ground",
};

const katerina: BlogAuthor = {
	name: "Katerina Vlachou",
	role: "Product lead",
	avatar: "",
};
const stelios: BlogAuthor = {
	name: "Stelios Antoniou",
	role: "Backend engineer",
	avatar: "",
};
const nefeli: BlogAuthor = {
	name: "Nefeli Kontou",
	role: "Product designer",
	avatar: "",
};
const tomasz: BlogAuthor = {
	name: "Tomasz Wrona",
	role: "Frontend engineer",
	avatar: "",
};

export const blogCategories = ["Product", "Design", "Engineering", "Company"];

export const blogPosts: BlogPost[] = [
	{
		id: "files-in-your-repo",
		featured: true,
		category: "Product",
		date: "2026-10-06",
		readTime: 7,
		author: katerina,
		image: cover,
		title: "Your workspace is a folder in your repo",
		excerpt:
			"Pages, tasks and decisions are markdown files. People edit them in the browser, agents edit them over MCP, and nothing syncs.",
		body: [
			"notdocs keeps every document as a markdown file in the project's git repository. The web editor, the CLI and the MCP server all write to the same files.",
			"There is no second copy to keep in step, so there is one history: the commits. A change made by a person and a change made by an agent sit side by side in it.",
			"Agents connect with a project token and appear as name@agent, so you can always see who wrote what.",
		],
	},
	{
		id: "sign-in-on-notdocs-dev",
		category: "Product",
		date: "2026-10-01",
		readTime: 2,
		author: tomasz,
		image: cover,
		title: "Sign in straight from notdocs.dev",
		excerpt:
			"In 1.6.0, /sign-in and /sign-up on notdocs.dev open the workspace. Before, they went to a separate page first.",
		body: ["One less step between the site and your documents."],
	},
	{
		id: "print-preview",
		category: "Product",
		date: "2026-09-30",
		readTime: 3,
		author: nefeli,
		image: cover,
		title: "Print or save any document as PDF",
		excerpt:
			"1.5.0 adds a print preview, so a spec, a proposal or an invoice leaves the workspace as a clean page.",
		body: [
			"Open the print preview from any document. Print it, or save it as PDF from the same dialog.",
		],
	},
	{
		id: "fits-a-phone",
		category: "Design",
		date: "2026-09-26",
		readTime: 5,
		author: nefeli,
		image: cover,
		title: "The workspace fits a phone",
		excerpt:
			"Reading a decision on the train should not take pinching and sideways scrolling. Since 1.5.0 it does not.",
		body: [
			"Before 1.5.0 the workspace kept its desktop layout on small screens. Now documents use the full width of a phone.",
		],
	},
	{
		id: "typing-lost",
		category: "Engineering",
		date: "2026-09-24",
		readTime: 9,
		author: stelios,
		image: cover,
		title: "At most 1.5 s of typing lost on a crash",
		excerpt:
			"How the editor writes back to the file while you type, and what a server crash can still cost you.",
		body: [
			"The editor writes your changes back to the markdown file as you type. If the server stops mid sentence, you lose at most the last 1.5 s.",
			"This post walks through where that number comes from.",
		],
	},
	{
		id: "seat-based-pricing",
		category: "Company",
		date: "2026-09-15",
		readTime: 4,
		author: katerina,
		image: cover,
		title: "Why we moved to seat-based pricing",
		excerpt:
			"The decision document, as accepted: Free at €0, Solo at €12/month for 3 seats, Team at €39/month for 10 seats.",
		body: [
			"We wrote the pricing change as a decision in our own workspace. It moved from proposed to accepted on 15 Sep 2026, and this post is that document.",
		],
	},
	{
		id: "query-blocks",
		category: "Product",
		date: "2026-09-10",
		readTime: 5,
		author: tomasz,
		image: cover,
		title: "One query block, five views",
		excerpt:
			"Show the same tasks as a board, a table, a list, a calendar or a gallery, read straight from the files.",
		body: [
			"A query block reads documents by type and status and lays them out. Switch the view and the files stay as they are.",
		],
	},
	{
		id: "decision-documents",
		category: "Design",
		date: "2026-09-03",
		readTime: 6,
		author: nefeli,
		image: cover,
		title: "Designing the decision document",
		excerpt:
			"Proposed, accepted, rejected, superseded. Four states and a date turned out to be enough.",
		body: [
			"A decision is a markdown file with a status and a date in its frontmatter. The page shows the status first and the reasoning below it.",
		],
	},
	{
		id: "agents-as-authors",
		category: "Engineering",
		date: "2026-08-27",
		readTime: 8,
		author: stelios,
		image: cover,
		title: "Agents show up as name@agent",
		excerpt:
			"claude-code@agent and docs-bot@agent edit the same documents as you, and their changes land in the same history.",
		body: [
			"Every agent gets its own name, so a comment or a commit from an agent is never mistaken for one from a person.",
		],
	},
	{
		id: "capydb-index",
		category: "Engineering",
		date: "2026-08-20",
		readTime: 6,
		author: stelios,
		image: cover,
		title: "Why the hosted index runs on CapyDB",
		excerpt:
			"The decision record behind our search index, from proposed to accepted.",
		body: [
			"The hosted index needed its own Postgres. We wrote the options down as a decision and accepted CapyDB.",
		],
	},
	{
		id: "custom-domains",
		category: "Product",
		date: "2026-08-13",
		readTime: 3,
		author: tomasz,
		image: cover,
		title: "Custom domains show a change at once",
		excerpt:
			"1.4.0: point a public site at your own domain and the change shows right away.",
		body: [
			"Custom domains come with the Team plan. Change one in settings and the public site answers on it at once.",
		],
	},
	{
		id: "status-colours",
		category: "Design",
		date: "2026-08-06",
		readTime: 4,
		author: nefeli,
		image: cover,
		title: "Status colours that read at a glance",
		excerpt:
			"Todo grey, doing wine, blocked rust, review ochre, done green, and why each one earned its place.",
		body: [
			"Five task states, five colours. Everything else in the workspace stays in warm greys so the states stand out.",
		],
	},
	{
		id: "who-it-is-for",
		category: "Company",
		date: "2026-07-30",
		readTime: 3,
		author: katerina,
		image: cover,
		title: "Who notdocs is for",
		excerpt:
			"Indie hackers and small product teams who already ship with coding agents and keep their work in git.",
		body: [
			"If your agents already edit your code, they can edit your specs and tasks too. That is the whole idea.",
		],
	},
];

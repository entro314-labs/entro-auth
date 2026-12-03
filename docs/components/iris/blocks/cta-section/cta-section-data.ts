export interface CtaAction {
	label: string;
	/** Renders a link. */
	href?: string;
	onClick?: () => void;
	/** With no href or onClick, the button confirms in place with this label, which suits previews. */
	confirmedLabel?: string;
}

/**
 * Sample copy for notdocs, a workspace of markdown pages, tasks and decisions that lives in your
 * git repository.
 */
export const ctaCopy = {
	centered: {
		title: "Keep your docs where your code is",
		description:
			"Connect a repository, write the first spec, and let your agents edit the same files. Free for 1 seat.",
		primary: {
			label: "Start for free",
			confirmedLabel: "Organization created",
		},
		secondary: { label: "Compare plans", confirmedLabel: "Plans opened" },
		note: "Solo €12/month, Team €39/month",
	},
	split: {
		title: "Your project, set up before lunch",
		description:
			"Connect a repository, bring your team in, and let agents work on the same markdown files you do.",
		primary: {
			label: "Create an organization",
			confirmedLabel: "Organization created",
		},
		secondary: { label: "Read the docs", confirmedLabel: "Docs opened" },
		points: [
			"Pages, tasks and decisions are markdown files",
			"Agents edit over MCP and a CLI",
			"One history, nothing to sync",
		],
	},
	banner: {
		title: "The workspace fits a phone",
		description: "Version 1.5.0 also adds print preview.",
		primary: { label: "See the changelog", confirmedLabel: "Opened" },
	},
	horizon: {
		eyebrow: "Start writing",
		title: "Your docs, in the repository they describe",
		description:
			"Pages, tasks and decisions are markdown files that you and your agents edit side by side. Free for 1 seat.",
		primary: {
			label: "Start for free",
			confirmedLabel: "Organization created",
		},
		secondary: { label: "Read the docs", confirmedLabel: "Docs opened" },
	},
} satisfies Record<
	string,
	{
		eyebrow?: string;
		title: string;
		description: string;
		primary: CtaAction;
		secondary?: CtaAction;
		note?: string;
		points?: string[];
	}
>;

/** A flat initials avatar as an inline SVG, so the samples need no portrait files. */
function initials(name: string) {
	const letters = name
		.split(" ")
		.map((part) => part[0])
		.join("");
	// tokens-allow: a data-URI image cannot read CSS variables, so the placeholder keeps literal greys
	const svg = `<svg class='iris-placeholder' xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'><rect width='40' height='40' fill='#d3d9e3'/><text x='20' y='25' text-anchor='middle' font-family='system-ui,sans-serif' font-size='14' font-weight='600' fill='#4a5263'>${letters}</text></svg>`;
	return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** Faces for the social proof line in the centered variant. */
export const ctaFaces = [
	"Katerina Vlachou",
	"Stelios Antoniou",
	"Nefeli Kontou",
	"Tomasz Wrona",
].map(initials);

/** Sample content for the split variant's setup card: a notdocs project being set up. */
export const ctaSetup = {
	workspace: "Launch site",
	steps: ["Write the first spec", "Connect an agent", "Invite 4 teammates"],
	faces: ["Nefeli Kontou", "Tomasz Wrona", "Clara Weiss", "Henrik Aas"].map(
		initials,
	),
};

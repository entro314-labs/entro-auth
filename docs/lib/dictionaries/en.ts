import type { CompareSection, Plan } from "@/lib/plans";
import type { PluralForms } from "./format";

/**
 * The site's English words: the type source of every dictionary. `el.ts` and `pl.ts` are typed as
 * `Dictionary`, so a key missing from either is a type error, and `dictionaries.test.ts` checks the
 * shapes (array lengths included) match.
 *
 * Product, plugin, package and API names, code and commands stay in English in every language.
 * Text with a count goes through `plural()`; `{name}` placeholders go through `format()`.
 */

/**
 * The plans of the hosted service, as they were settled on 2026-12-21. The service's own plan table holds the
 * same numbers: change both together, and every language with them. Business is in preview, switched on
 * for a workspace on request, and not for sale yet.
 */
const plans: readonly Plan[] = [
	{
		id: "free",
		name: "Free",
		price: "$0",
		priceUnit: null,
		tagline: "For a product finding its first users.",
		features: [
			"10,000 monthly active users",
			"2 hosted applications and 1 connected app",
			"Hosted sign-in pages and an OpenID Connect issuer",
			"Sentinel notes what it finds",
			"7 days of audit log",
		],
	},
	{
		id: "pro",
		name: "Pro",
		price: "$25",
		priceUnit: "a month",
		tagline: "For a product with customers.",
		features: [
			["25,000 monthly active users included", "$0.02 for each one more"],
			"Any number of applications and connected apps",
			"Your own domain for each application",
			"Sign-in pages without “Secured by Entro Auth”",
			"Sentinel can refuse a sign-up or sign-in",
			"90 days of audit log",
		],
	},
	{
		id: "business",
		name: "Business",
		price: "Not for sale yet",
		priceUnit: null,
		tagline:
			"For a product sold to companies. In preview: switched on for a workspace on request.",
		features: [
			"Single sign-on for each customer organization",
			"SCIM directory sync",
			"Your application as a SAML identity provider",
			"Audit log export, dashboard seats and roles",
		],
	},
];

const compareSections: readonly CompareSection[] = [
	{
		title: "Usage",
		rows: [
			{
				label: "Monthly active users",
				tip: "A user counts once a month, the first time they sign in to any application.",
				values: [
					"10,000",
					["25,000 included", "then $0.02 each"],
					"To be announced",
				],
			},
			{ label: "Hosted applications", values: ["2", "Unlimited", "Unlimited"] },
			{ label: "Connected apps", values: ["1", "Unlimited", "Unlimited"] },
			{
				label: "People in the workspace",
				values: ["3", "10", "Unlimited"],
			},
		],
	},
	{
		title: "Features",
		rows: [
			{
				label: "Hosted sign-in pages and an OpenID Connect issuer",
				values: [true, true, true],
			},
			{ label: "Your own domain", values: [false, true, true] },
			{
				label: "Sign-in pages without the Entro Auth badge",
				values: [false, true, true],
			},
			{
				label: "Sentinel",
				values: ["Notes", "Notes or refuses", "Notes or refuses"],
			},
			{
				label: "Audit log shown",
				values: ["7 days", "90 days", "To be announced"],
			},
		],
	},
	{
		title: "Business, in preview",
		rows: [
			{
				label: "Single sign-on per customer organization",
				values: [false, false, "In preview"],
			},
			{ label: "SCIM directory sync", values: [false, false, "In preview"] },
			{
				label: "SAML identity provider and provisioning",
				values: [false, false, "In preview"],
			},
			{
				label: "Audit log export, seats and roles",
				values: [false, false, "In preview"],
			},
		],
	},
];

const postCount: PluralForms = { one: "{count} post", other: "{count} posts" };
const publishedCount: PluralForms = {
	one: "{count} published",
	other: "{count} published",
};

export const en = {
	meta: {
		title: "Entro Auth: open-source authentication for TypeScript",
		description:
			"Authentication for TypeScript: hardened defaults, post-quantum signatures, EU eID and agent auth, running in your app on your database.",
	},
	language: {
		label: "Language",
		choose: "Choose a language",
	},
	header: {
		nav: {
			docs: "Docs",
			plugins: "Plugins",
			changelog: "Changelog",
			community: "Community",
		},
		github: "GitHub",
		install: "Install",
		themeLabel: "Switch the colour theme",
		release: {
			text: "Entro Auth 2.5 is out: secret rotation that keeps people signed in, stricter password and two-factor sign-ins, and SAML identity provider commands in the CLI. Read its breaking changes before you upgrade.",
			link: "What's new",
			dismiss: "Dismiss the release announcement",
		},
	},
	footer: {
		tagline: "Auth for people and agents.",
		columns: {
			product: "Product",
			resources: "Resources",
			company: "Company",
		},
		links: {
			framework: "Framework",
			introduction: "Introduction",
			installation: "Installation",
			plugins: "Plugins",
			changelog: "Changelog",
			community: "Community",
			aiResources: "AI resources",
			pricing: "Pricing",
			enterprise: "Enterprise",
		},
		legal: {
			terms: "Terms",
			privacy: "Privacy",
			dpa: "DPA",
		},
		labels: {
			navigation: "Footer",
			legal: "Legal",
			social: "Social",
		},
	},
	search: {
		trigger: "Search docs",
		dialog: "Search documentation",
		placeholder: "Search the docs",
		results: "Search results",
		startHere: "Start here",
		pages: "Pages",
		sections: "Sections",
		content: "Content",
		group: "Results",
		searching: "Searching",
		noMatches: "No matches",
		loading: "Loading the index.",
		tryAnother: "Try another word, or browse the sidebar.",
		clear: "Clear search",
		close: "Close search",
	},
	docs: {
		navigation: "Documentation",
		menu: "Documentation menu",
		closeMenu: "Close the menu",
		getStarted: "Get started",
		collapse: "Collapse",
		expand: "Expand",
		onThisPage: "On this page",
		copyPage: "Copy page",
		copied: "Copied",
		copyFailed: "Could not copy",
		openIn: "Open in",
		copyMarkdownLink: "Copy Markdown link",
		askAbout: "Read {url}, I want to ask questions about it.",
		edit: "Edit this page on GitHub",
		updated: "Updated {date}",
		pagination: "Previous and next page",
		previous: "Previous",
		next: "Next",
		fallback: {
			title: "This page is not translated yet",
			body: "You are reading the English version.",
			link: "Open the English page",
		},
	},
	notFound: {
		eyebrow: "Error 404",
		heading: "This page is not here.",
		body: "The address may be mistyped, or the page may have moved. Start from the docs and search them from there, or go back to the home page.",
		docs: "Go to the docs",
		home: "Go to the home page",
		log: "request log",
		badge: "Not found",
		missing: "no page at this address",
	},
	home: {
		eyebrow: "Open source · TypeScript · MIT",
		title: "Auth for people and agents.",
		lead: "Sign-in, sessions, organizations, EU eID and agent access in your TypeScript app, on your database. On without configuration: OAuth tokens encrypted at rest, sessions revoked on password reset, and JWTs signed with ML-DSA-65 where the runtime supports it.",
		seeCode: "See the code",
		stack: {
			runtimes: {
				label: "Runtimes",
				value: "Node.js 24.7+ · Bun · Deno · Workers",
			},
			adapters: {
				label: "Adapters",
				value: "Postgres · SQLite · MySQL · Drizzle · CapyDB",
			},
			ui: {
				label: "UI & i18n",
				value: "Iris UI blocks in your repo · 23 locales",
			},
		},
		defaultsTitle: "On by default",
		securityReference: "Security reference",
		defaults: {
			pqJwt: {
				title: "Post-quantum JWTs",
				description:
					"jwt() creates ML-DSA-65 keys (RFC 9964) where Web Crypto supports them, oauthProvider() accepts ML-DSA client keys, and passkeys offer ML-DSA-44 first.",
			},
			hardened: {
				title: "Hardened defaults",
				description:
					"Provider tokens are encrypted at rest with your secret, a password reset ends sessions and OAuth grants, and sensitive actions require a fresh session.",
			},
			twoFactor: {
				title: "Two-factor everywhere",
				description:
					"Passwords, magic links, sent codes, social providers, SSO and One Tap all stop at the second step, with authenticator apps, codes or a passkey.",
			},
			euId: {
				title: "Verified EU identity",
				description:
					"Sign in with a national eID and verify signed-in users for AML or age checks through OpsisID over PKCE and pushed requests.",
			},
		},
		code: {
			eyebrow: "Architecture · End-to-end TypeScript",
			title: "Configured in one file. Owned in your repo.",
			lead: "One file declares your database adapter, session strategy, and plugins. The CLI generates the exact tables your plugins need, and the client infers every route, payload, and claim without codegen.",
			tables: "Tables generated via",
			blocks: "Typed handlers for Iris UI blocks from",
			isolated:
				"Each plugin brings its own routes and tables; adding one leaves your routes as they are",
			installGuide: "Installation guide",
			irisBlocks: "Iris UI blocks",
			examples: "Code examples",
			captions: {
				auth: "Server instance: Drizzle adapter, JWT cookie cache, passkeys, universal 2FA, organizations, ML-DSA-65 JWKS, and AI agent auth.",
				proxy:
					"Middleware and edge proxies verify organization claims from the signed cookie without a database query.",
				signIn:
					"Typed Iris UI handlers connect copy-in sign-in, account, and organization blocks straight to your Entro Auth client.",
			},
		},
		chapterNav: "Page chapters",
		readDocs: "Read the docs",
		chapters: {
			signIn: {
				name: "Sign in",
				navLabel: "Sign in",
				title: "Passkeys first, and a second factor that holds.",
				intro:
					"The second factor is a session gate, not a step of the password form: with the two-factor plugin, passwords, magic links, sent codes, social providers, SSO and One Tap all stop at it by default. Passkeys let users skip passwords altogether.",
				cards: {
					passkey: {
						title: "Passkeys",
						description:
							"Register and sign in with biometrics or a security key, with no password stored. ML-DSA-44 keys are preferred where Web Crypto verifies them.",
					},
					twoFactor: {
						title: "Two-factor, everywhere",
						description:
							"Hold social sign-in, magic links, and one-time codes to the second step by default, not only password logins.",
					},
				},
			},
			sessions: {
				name: "Sessions & edge",
				navLabel: "Sessions & edge",
				title: "Sessions that answer before your routes run.",
				intro:
					"Keep stateful revocation in your database without paying a database round-trip on every request. Short-lived signed cookies carry derived claims so middleware and edge proxies authorize in memory.",
				cards: {
					sessions: {
						title: "Sessions and devices",
						description:
							"Inspect active devices, revoke individual sessions immediately, and hold multiple signed-in accounts in one browser.",
					},
					claims: {
						title: "Claims in the cookie",
						description:
							"Embed derived claims like the active organization and role inside the signed cookie cache, verified with public keys alone.",
					},
				},
			},
			teams: {
				name: "Organizations",
				navLabel: "Organizations",
				title: "Multi-tenant teams, typed in your repo.",
				intro:
					"Model workspaces, invitations, and enterprise SSO without dashboard click-ops. Permissions live in TypeScript beside your routes, and each tenant can bring its own SAML or OIDC identity provider.",
				cards: {
					roles: {
						title: "Organizations and roles",
						description:
							"Define roles and resource permissions in code; every new member inherits the exact grants of their role.",
					},
					sso: {
						title: "Single sign-on per organization",
						description:
							"Match a work email to its organization's SAML 2.0 or OIDC provider, with domain ownership proven over DNS.",
					},
					waitlist: {
						title: "Waitlist and invitations",
						description:
							"Keep sign-up closed across every auth method until an address receives an explicit invitation.",
					},
				},
			},
			agents: {
				name: "Agents & MCP",
				navLabel: "Agents & MCP",
				title: "Give AI agents scoped, human-approved grants.",
				intro:
					"Agents shouldn't inherit blanket user cookies or long-lived root keys. Expose named capabilities, require human approval over device flow or CIBA, and act as the OAuth server for MCP clients.",
				cards: {
					agent: {
						title: "Agent capabilities",
						description:
							"An agent requests a specific capability, a user approves it via device authorization or CIBA, and not granted calls are refused.",
					},
					mcp: {
						title: "MCP authorization server",
						description:
							"Authenticate Model Context Protocol clients directly against your app, identified by their client metadata document.",
					},
					apiKeys: {
						title: "Scoped API keys",
						description:
							"Issue keys with granular permissions, rate limits, and automatic expiry for CLI tools and background services.",
					},
				},
			},
			provider: {
				name: "OAuth & post-quantum keys",
				navLabel: "OAuth & PQ keys",
				title: "Sign tokens for partner apps and for post-quantum verifiers.",
				intro:
					"Turn your app into an OAuth 2.1 and OpenID Connect provider, publish ML-DSA (RFC 9964) keys beside EdDSA in your JWKS so services can move one at a time, and send account events as signed webhooks with retries.",
				cards: {
					oauth: {
						title: "Your own OAuth 2.1 provider",
						description:
							"Pushed authorization requests, user consent, code exchange, and access tokens bound to the client's DPoP key.",
					},
					pq: {
						title: "Post-quantum JWKS",
						description:
							"Publish an ML-DSA-65 signing key alongside EdDSA at /api/auth/jwks, so internal and partner verifiers can switch one at a time.",
					},
					webhooks: {
						title: "Account events and outbox",
						description:
							"Queue Standard Webhooks in an outbox table and retry failed deliveries under the original webhook-id.",
					},
				},
			},
			protection: {
				name: "Abuse defense",
				navLabel: "Abuse defense",
				title: "Refuse automated traffic, act on bad actors.",
				intro:
					"Protect public auth endpoints before database writes happen, and give operators immediate bans and time-boxed impersonation. Sentinel sign-in checks come with Entro Auth Infrastructure, which is in an invite-only preview.",
				cards: {
					captcha: {
						title: "Route-level captcha",
						description:
							"Enforce Turnstile, reCAPTCHA, hCaptcha, or CaptchaFox on selected endpoints; scores below threshold are rejected at the gate.",
					},
					admin: {
						title: "Admin bans & impersonation",
						description:
							"Revoke every active session when banning an account, or open an audited, one-hour support session as a user.",
					},
					sentinel: {
						title: "Sentinel · in preview",
						description:
							"Checks sign-ups and sign-ins for disposable addresses, credential stuffing, impossible travel and bots, through Entro Auth Infrastructure. Shown here with sample data.",
					},
				},
			},
		},
		liveUi: {
			navLabel: "Live UI",
			eyebrow: "Live proof · Real components",
			title: "Components you own, running live.",
			hint: "Interactive components · try any email with code",
			alsoInBox: "Also in the box:",
			andMore: "and more.",
			browsePlugins: "Browse the full plugin ledger",
		},
		start: {
			eyebrow: "Start",
			title: "From an empty app to signed-in users.",
			install: "Read the installation guide",
			compare: "Compare with alternatives",
			github: "View on GitHub",
		},
	},
	pricing: {
		meta: {
			title: "Pricing",
			description:
				"Entro Auth is free and open source under the MIT license. The hosted service has a Free plan and Pro at $25 a month. It is invite-only, and nothing is charged yet.",
		},
		eyebrow: "Pricing",
		title: "The framework is free. The dashboard is in preview.",
		lead: "Entro Auth is free and open source. The hosted service is in preview and invite-only. It runs sign-in pages and keeps users for the applications you host with us, and gives the apps that run Entro Auth themselves a dashboard, an audit log and Sentinel. Nothing is charged yet.",
		frameworkTitle: "Framework",
		free: "free and open source",
		framework: [
			"MIT license",
			"Unlimited users",
			"Every auth feature and plugin",
			"Runs on your server and your database",
		],
		install: "Read the installation guide",
		readFramework: "Read about the framework",
		plansTitle: "Hosted service plans",
		status: "Invite-only preview",
		contactSales: "Contact sales",
		requestAccess: "Request access",
		businessStatus: "In preview, by invitation",
		plansNote:
			"A hosted application is a sign-in page, its users and an OpenID Connect issuer that we run for you. A connected app is your own Entro Auth instance, reporting to the dashboard. Billing is not open yet: every workspace is on Free for now and its limits are not enforced. To try the preview, ask for an invitation.",
		compareTitle: "Compare plans",
		previewTitle: "What the dashboard shows",
		aboutInfrastructure: "About Infrastructure",
		previewLead:
			"An illustration of the dashboard. Every name and number in it is sample data.",
		enterpriseEyebrow: "Enterprise",
		enterpriseTitle: "Bespoke security or volume needs?",
		plans,
		compare: {
			sections: compareSections,
			caption: "Hosted service plans compared",
			feature: "Feature",
			included: "Included",
			notIncluded: "Not included",
			addon: "Add-on",
			about: "About {label}",
			planToCompare: "Plan to compare",
			planCaption: "{plan} plan",
		},
	},
	enterprise: {
		meta: {
			title: "Enterprise",
			description:
				"Entro Auth for larger organizations: the Business plan, in preview, or terms of your own. Write to us about your requirements.",
		},
		eyebrow: "Enterprise",
		title: "Entro Auth for your organization.",
		lead: "The open-source framework runs on your own servers, with SSO, organizations and role-based access built in. Paid support is not available yet, and the Business plan is in preview, by invitation; tell us what you need.",
		viewPricing: "View pricing",
		planTitle: "The Business plan",
		planStatus: "In preview",
		planLead:
			"Business, the plan above Pro, is in preview and not for sale yet: it is switched on for a workspace on request. Tell us which of these you need.",
		contactTitle: "Get in touch",
		contactLead:
			"Tell us what you are building, and someone from our team will reply by email.",
		form: {
			fullName: "Full name",
			fullNamePlaceholder: "Your name",
			company: "Company",
			companyPlaceholder: "Company name",
			email: "Company email",
			emailPlaceholder: "name@company.com",
			companySize: "Company size",
			companySizePlaceholder: "Choose a size",
			description: "What do you need help with?",
			descriptionPlaceholder: "Tell us about your project and requirements",
			failedTitle: "Your message wasn’t sent",
			genericFailure:
				"Your message could not be sent. Try again, or write to labs@entroauth.com.",
			send: "Send message",
			consentBefore: "By sending this form you agree to our",
			terms: "terms of service",
			and: "and",
			privacy: "privacy policy",
			consentAfter: ".",
			sentTitle: "Message sent",
			sentBody: "Thanks. We will reply to the address you gave.",
		},
	},
	community: {
		meta: {
			title: "Community",
			description:
				"The Entro Auth community: contributors, project stats, and community plugins and adapters.",
		},
		eyebrow: "Community",
		title: "Plugins, adapters and the people who write them.",
		lead: "Report issues, propose changes and share the plugins and adapters you write.",
		github: "View on GitHub",
		contributing: "Read the contributing guide",
		npmDownloads: "npm downloads",
		lastWeek: "in the last week",
		weeklyDownloads: "Weekly downloads, last 6 months",
		githubStars: "GitHub stars",
		contributors: "Contributors",
		contributorsNote: "people who committed since the fork from Better Auth",
		pluginsTitle: "Community plugins",
		writePlugin: "Write a plugin",
		adaptersTitle: "Community adapters",
		writeAdapter: "Write an adapter",
		contributeEyebrow: "Contribute",
		contributeTitle: "Built a plugin or an adapter?",
		contributeLead: "Open a pull request to add it to these lists.",
		openRepository: "Open the repository",
	},
	changelog: {
		meta: {
			title: "Changelog",
			description:
				"Release notes for every Entro Auth version: features, fixes and breaking changes, taken from the GitHub releases.",
		},
		eyebrow: "Changelog",
		title: "All changes, fixes and updates.",
		lead: "Every release shipped to Entro Auth, straight from GitHub.",
		prereleasesMarked: " Pre-releases are marked.",
		viewReleases: "View releases on GitHub",
		feed: "Follow the releases feed",
		latest: "Latest",
		published: "Published",
		seeReleasesFile: "See RELEASES.md",
		listed: "Releases listed",
		releases: "Releases",
		allOnGitHub: "All on GitHub",
		prerelease: "Pre-release",
		viewOnGitHub: "View on GitHub",
		showAll: "Show all notes",
		fold: "Fold the notes",
		failedCode: "GET /releases failed",
		noneCode: "0 releases",
		failedTitle: "The release notes could not be loaded",
		noneTitle: "No releases are published yet",
		failedBody:
			"They come from GitHub when this page is built, and that request did not succeed. The same notes are on the repository's releases page.",
		noneBody:
			"Release notes appear here once a release is published on GitHub.",
	},
	blog: {
		meta: {
			title: "Blog",
			description:
				"Release announcements and engineering notes from the team building Entro Auth, the open-source authentication framework for TypeScript.",
			socialTitle: "Blog - Entro Auth",
			feedTitle: "Entro Auth Blog",
		},
		eyebrow: "Blog",
		posts: postCount,
		title: "Releases and engineering notes.",
		lead: "Follow along as we build Entro Auth, the authentication framework for TypeScript that runs in your app.",
		rss: "Follow the RSS feed",
		github: "View on GitHub",
		postsTitle: "Posts",
		published: publishedCount,
		earlierTitle: "Earlier posts",
		rssShort: "RSS feed",
		latest: "Latest",
		number: "No. {number}",
		readPost: "Read the post",
		noPosts: {
			number: "No.",
			date: "Date",
			title: "Title",
			heading: "No posts yet",
			body: "Nothing has been published here so far. Release notes for every version are in the changelog, and the RSS feed will carry the first post.",
			changelog: "Read the changelog",
		},
		allPosts: "← All posts",
		onThisPage: "On this page",
		morePosts: "More posts",
		older: "Older post",
		newer: "Newer post",
		englishOnly: "Posts are published in English.",
	},
	products: {
		tabs: "Products",
		framework: {
			meta: {
				title: "Framework",
				description:
					"Entro Auth, a framework-agnostic authentication library for TypeScript. Free and open source under the MIT license.",
			},
			tab: "Framework",
			eyebrow: "Open source · MIT",
			title: "The framework, free and open source.",
			lead: "Hardened authentication for TypeScript with post-quantum signatures, EU eID and agent auth, running on Node.js 24.7+, Bun, Deno and Cloudflare Workers under the MIT license.",
			readDocs: "Read the docs",
			github: "View on GitHub",
			community: "Community",
			free: "Free",
			included: [
				"Unlimited users",
				"All auth features",
				"Every official plugin",
				"Self-hosted",
				"MIT license",
			],
			includedTitle: "What’s included",
			allPlugins: "All plugins",
			groups: {
				signIn: {
					title: "Sign-in and UI",
					items: {
						passkeys: "Passkeys and WebAuthn",
						twoFactor: "Two-factor on every path",
						passwords: "Passwords, magic links and OTP",
						social: "36 social providers",
						eid: "EU eID with OpsisID",
						iris: "Iris UI blocks and handlers",
					},
				},
				identity: {
					title: "Identity, SSO and agents",
					items: {
						organizations: "Organizations, teams and RBAC",
						sso: "SAML and OIDC enterprise SSO",
						oauthProvider: "OAuth 2.1 and OIDC provider",
						ciba: "CIBA and Client ID Metadata",
						agentAuth: "Agent Auth Protocol",
						mcp: "MCP server authorization",
					},
				},
				hardened: {
					title: "Hardened and edge-ready",
					items: {
						pq: "Post-quantum ML-DSA-65 JWTs",
						security: "Encrypted tokens and CSRF checks",
						cookieCache: "Cookie cache with derived claims",
						drizzle: "Drizzle v1 and CapyDB with RLS",
						workers: "Cloudflare Workers support",
						outbox: "Outbox, webhooks and i18n",
					},
				},
			},
			infraEyebrow: "Infrastructure",
			infraTitle: "A hosted dashboard on top, in preview.",
			infraLead:
				"Entro Auth Infrastructure adds a dashboard, audit logs, Sentinel sign-in checks and e-mail sending to an app that runs Entro Auth itself. It is in preview and invite-only.",
			readInfra: "Read about Infrastructure",
		},
		infrastructure: {
			meta: {
				title: "Infrastructure",
				description:
					"Entro Auth Infrastructure: a hosted dashboard, audit logs, Sentinel sign-in checks and e-mail sending for apps that run Entro Auth. In invite-only preview.",
			},
			tab: "Infrastructure",
			eyebrow: "Infrastructure",
			status: "Invite-only preview",
			title: "Dashboard, security and audit logs for your auth.",
			lead: "A hosted add-on for apps that run the open-source framework: a dashboard, audit logs, Sentinel sign-in checks and e-mail sending. Your instance stays on your server and your database. The service is in preview and invite-only, and the tour below uses sample data.",
			pricing: "See the plans",
			requestAccess: "Request access",
			preview: "Preview",
			sampleData: "sample data",
			coversTitle: "What it covers",
			capabilities: {
				dashboard: {
					title: "Dashboard",
					details: [
						"Sign-ups, sign-ins and failed sign-ins as account events",
						"List, ban, unban and delete users, and end their sessions",
					],
				},
				auditLogs: {
					title: "Audit logs",
					details: [
						"User, session and organization events, with address, user agent and country",
						"Read from your server with getAuditLogs",
					],
				},
				security: {
					title: "Sentinel",
					details: [
						"Checks sign-ups and sign-ins for disposable addresses, credential stuffing, impossible travel and bots",
						"Each check is off, logged or blocking, per connected app",
					],
				},
				enterprise: {
					title: "Business",
					details: [
						"In preview: single sign-on for each customer organization, SCIM and audit log export",
					],
				},
			},
			howTitle: "How it works",
			steps: [
				{
					label: "Run Entro Auth in your app",
					text: "Self-hosted, on your server and your database.",
				},
				{
					label: "Add the plugins",
					text: "Install @entro-auth/infra, set the key of a connected app, and add dash() and sentinel().",
				},
				{
					label: "Watch and act from the dashboard",
					text: "Account events, Sentinel decisions, and user bans, deletions and session ends.",
				},
			],
			plansTitle: "Plans",
			comparePlans: "Compare plans",
		},
	},
	legal: {
		title: "Legal",
		englishOnly:
			"Our legal documents are published in English. A reviewed translation will follow; until then the English text is the one that applies.",
		draft:
			"Draft pending legal review. These documents have not been reviewed by a lawyer and may change. The hosted service is in an invite-only preview.",
	},
};

/** The shape every language's dictionary has. */
export type Dictionary = typeof en;

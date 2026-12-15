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
 * Placeholders: the Infrastructure plans' names, prices, limits and features are not decided yet. Replace each
 * "TBD" when they are announced, in every language.
 */
const plans: readonly Plan[] = [
	{
		id: "plan-1",
		name: "Plan 1 (name TBD)",
		price: "TBD",
		priceUnit: null,
		tagline: "Who it is for: to be announced.",
		features: ["Limits and features: to be announced"],
	},
	{
		id: "plan-2",
		name: "Plan 2 (name TBD)",
		price: "TBD",
		priceUnit: null,
		tagline: "Who it is for: to be announced.",
		features: ["Limits and features: to be announced"],
	},
	{
		id: "enterprise",
		name: "Enterprise",
		price: "TBD",
		priceUnit: null,
		tagline: "Terms for larger organizations: to be announced.",
		features: ["Limits and features: to be announced"],
	},
];

const compareSections: readonly CompareSection[] = [
	{
		title: "Usage",
		rows: [{ label: "Usage limits", values: ["TBD", "TBD", "TBD"] }],
	},
	{
		title: "Features",
		rows: [{ label: "Included features", values: ["TBD", "TBD", "TBD"] }],
	},
	{
		title: "Support",
		rows: [{ label: "Support", values: ["TBD", "TBD", "TBD"] }],
	},
];

const postCount: PluralForms = { one: "{count} post", other: "{count} posts" };
const publishedCount: PluralForms = {
	one: "{count} published",
	other: "{count} published",
};

export const en = {
	meta: {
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
		getStarted: "Get started",
		themeLabel: "Switch the colour theme",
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
		getStarted: "Get started",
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
			eyebrow: "● Architecture · End-to-end TypeScript",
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
							"Register and sign in with biometrics or a security key—no password stored—and prefer ML-DSA-44 keys where Web Crypto verifies them.",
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
							"Embed derived claims like the active organization and role inside the signed cookie cache—verified with public keys alone.",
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
				name: "OAuth & Post-quantum keys",
				navLabel: "OAuth & PQ keys",
				title: "Sign tokens for partner apps—and for post-quantum verifiers.",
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
					"Protect public auth endpoints before database writes happen, and give operators immediate bans and time-boxed impersonation. Behavioral checks (Sentinel) are in development.",
				cards: {
					captcha: {
						title: "Route-level Captcha",
						description:
							"Enforce Turnstile, reCAPTCHA, hCaptcha, or CaptchaFox on selected endpoints; scores below threshold are rejected at the gate.",
					},
					admin: {
						title: "Admin bans & impersonation",
						description:
							"Revoke every active session when banning an account, or open an audited, one-hour support session as a user.",
					},
					sentinel: {
						title: "Sentinel · in development",
						description:
							"Credential stuffing, impossible travel, and free-trial abuse detection for Entro Auth Infrastructure. Preview with sample data.",
					},
				},
			},
		},
		liveUi: {
			navLabel: "Live UI",
			eyebrow: "● Live proof · Real components",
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
				"The Entro Auth framework is free and open source under the MIT license. Entro Auth Infrastructure, a hosted service, is planned; its plans and prices are not announced yet.",
		},
		eyebrow: "Pricing",
		title: "The framework is free. The dashboard is planned.",
		lead: "Entro Auth is free and open source. Entro Auth Infrastructure, a hosted service for your self-hosted Entro Auth, is in development and not available. Its plans, prices and limits are not decided: the plans below are placeholders.",
		frameworkTitle: "Framework",
		free: "free and open source",
		framework: [
			"MIT license",
			"Unlimited users",
			"Every auth feature and plugin",
			"Runs on your server and your database",
		],
		getStarted: "Get started",
		readFramework: "Read about the framework",
		plansTitle: "Infrastructure plans",
		inDevelopment: "In development",
		contactSales: "Contact sales",
		plansNote:
			"Plan names, prices, limits and features will be published here once they are decided. Nothing on this page can be bought yet.",
		compareTitle: "Compare plans",
		previewTitle: "What the dashboard will show",
		aboutInfrastructure: "About Infrastructure",
		previewLead:
			"A preview of the planned dashboard, built from the same components it will use. Every name and number in it is sample data.",
		enterpriseEyebrow: "Enterprise",
		enterpriseTitle: "Bespoke security or volume needs?",
		plans,
		compare: {
			sections: compareSections,
			caption: "Infrastructure plans compared (placeholders)",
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
				"Entro Auth for larger organizations. The Enterprise plan is not announced yet; write to us about your requirements.",
		},
		eyebrow: "Enterprise",
		title: "Entro Auth for your organization.",
		lead: "The open-source framework runs on your own servers, with SSO, organizations and role-based access built in. Paid support and the Enterprise plan are not available yet; tell us what you need.",
		viewPricing: "View pricing",
		planTitle: "The Enterprise plan",
		inDevelopment: "In development",
		planLead:
			"Enterprise is a planned plan of Entro Auth Infrastructure, which is in development. What it will include is not decided yet.",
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
			genericFailure: "Something went wrong. Please try again.",
			send: "Send message",
			consentBefore: "By sending this form you agree to our",
			terms: "terms of service",
			and: "and",
			privacy: "privacy policy",
			consentAfter: ".",
			sentTitle: "Message sent",
			sentBody: "Thanks for reaching out. We’ll be in touch soon.",
		},
	},
	community: {
		meta: {
			title: "Community",
			description:
				"The Entro Auth community: contributors, project stats, and community plugins and adapters.",
		},
		eyebrow: "Community",
		title: "Join the community, build together.",
		lead: "Connect with developers building with Entro Auth. Report issues, propose changes and share the plugins and adapters you write.",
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
			description: "Latest changes, fixes, and updates to Entro Auth",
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
			description: "Latest updates, articles, and insights about Entro Auth",
			socialTitle: "Blog - Entro Auth",
			feedTitle: "Entro Auth Blog",
		},
		eyebrow: "Blog",
		posts: postCount,
		title: "News, releases and insights.",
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
					title: "Identity, SSO and Agents",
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
					title: "Hardened and Edge-Ready",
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
			infraTitle: "A hosted dashboard on top, in development.",
			infraLead:
				"Entro Auth Infrastructure will add a dashboard, audit logs and security detection to your self-hosted Entro Auth. See what is planned and a preview with sample data.",
			readInfra: "Read about Infrastructure",
		},
		infrastructure: {
			meta: {
				title: "Infrastructure",
				description:
					"Entro Auth Infrastructure, a hosted dashboard with audit logs and security detection for your auth. In development.",
			},
			tab: "Infrastructure",
			eyebrow: "Infrastructure",
			inDevelopment: "In development",
			title: "Dashboard, security and audit logs for your auth.",
			lead: "Managed infrastructure on top of the open-source framework: a dashboard, audit logs, security detection and more, without building them yourself. It is in development, so nothing here can be used yet, and the preview below uses sample data.",
			pricing: "See planned pricing",
			contactSales: "Contact sales",
			preview: "Preview",
			sampleData: "sample data",
			coversTitle: "What it is planned to cover",
			capabilities: {
				dashboard: {
					title: "Dashboard",
					details: [
						"User and session management",
						"Organization overview",
						"Real-time analytics",
						"Team seats and RBAC",
					],
				},
				auditLogs: {
					title: "Audit logs",
					details: [
						"Automatic event capture",
						"Filterable log explorer",
						"Configurable retention",
						"Log drain to your SIEM",
					],
				},
				security: {
					title: "Security detection",
					details: [
						"Bot and abuse detection",
						"IP reputation scoring",
						"Email validation",
						"Behavioral analysis",
					],
				},
				enterprise: {
					title: "Enterprise",
					details: [
						"Self-service SSO",
						"SCIM provisioning",
						"Directory sync",
						"Role-based access",
					],
				},
			},
			howTitle: "How it will work",
			planned: "planned",
			steps: [
				{
					label: "Install the framework",
					text: "Self-hosted, runs on your database.",
				},
				{
					label: "Connect to the dashboard",
					text: "One config change to link your instance.",
				},
				{
					label: "Monitor and manage",
					text: "Logs, alerts, users and team access.",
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
			"Draft pending legal review. These documents have not been reviewed by a lawyer and may change. No hosted Entro Auth service is offered yet.",
	},
};

/** The shape every language's dictionary has. */
export type Dictionary = typeof en;

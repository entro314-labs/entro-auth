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

const plans: readonly Plan[] = [
	{
		name: "Starter",
		price: "$0",
		priceUnit: "/ month",
		tagline: "For evaluation and side projects.",
		features: [
			"1 dashboard seat",
			["10,000 audit logs / month", "1 day retention"],
			"1,000 security detections / month",
			"Community support",
		],
	},
	{
		name: "Pro",
		price: "$20",
		priceUnit: "/ month",
		tagline: "For production teams running auth in the critical path.",
		features: [
			"Unlimited seats",
			["20,000 audit logs / month", "then $0.0001 per event"],
			["10,000 security detections / month", "then $0.001 per event"],
			["Self-service SSO", "1 connection, then $50/month per connection"],
			["Directory sync", "1 connection, then $50/month per connection"],
			["Transactional email and SMS", "$0.001 per email, $0.09 per SMS"],
			"Email templates and abuse protection",
			"Email support",
		],
	},
	{
		name: "Enterprise",
		price: "Custom",
		priceUnit: null,
		tagline: "For organizations with bespoke security or volume needs.",
		features: [
			["Audit log", "Custom"],
			["Security detection", "Custom"],
			["Audit log retention", "Custom"],
			["Transactional email and SMS", "Custom"],
			"Abuse protection",
			"Self-service SSO",
			"Directory sync",
			"Log drain",
			"Custom dashboard domain",
			"Email support",
			"Slack support",
			"Implementation assistance",
		],
	},
];

const compareSections: readonly CompareSection[] = [
	{
		title: "Usage",
		rows: [
			{ label: "Dashboard seats", values: ["1", "Unlimited", "Unlimited"] },
			{
				label: "Audit log",
				values: [
					"10,000 / month",
					["20,000 / month", "then $0.0001 / event"],
					"Custom",
				],
			},
			{ label: "Audit log retention", values: ["1 day", "7 days", "Custom"] },
			{
				label: "Security detection",
				values: [
					"1,000 / month",
					["10,000 / month", "then $0.001 / event"],
					"Custom",
				],
			},
			{
				label: "Transactional email",
				tip: "Charged only when using the built-in email provider. Free if you bring your own SMTP or provider.",
				values: [false, "$0.001 / email", "Custom"],
			},
			{
				label: "Transactional SMS",
				tip: "Charged only when using the built-in SMS provider. Free if you bring your own provider.",
				values: [false, "$0.09 / SMS", "Custom"],
			},
			{
				label: "Self-service SSO",
				values: [
					false,
					["1 connection", "then $50/month per connection"],
					"Custom",
				],
			},
			{
				label: "Directory sync",
				values: [
					false,
					["1 connection", "then $50/month per connection"],
					"Custom",
				],
			},
		],
	},
	{
		title: "Features",
		rows: [
			{ label: "User management", values: [true, true, true] },
			{ label: "Audit log", values: [true, true, true] },
			{ label: "Security detection", values: [true, true, true] },
			{ label: "Abuse protection", values: [false, true, true] },
			{ label: "Transactional email and SMS", values: [false, true, true] },
			{ label: "Email templates", values: [false, true, true] },
			{ label: "Self-service SSO", values: [false, true, true] },
			{ label: "Directory sync", values: [false, true, true] },
			{
				label: "Custom domain for the dashboard",
				values: [false, { addon: "$25 / month" }, true],
			},
			{ label: "Log drain", values: [false, { addon: "$25 / month" }, true] },
		],
	},
	{
		title: "Support",
		rows: [
			{ label: "Community", values: [true, true, true] },
			{ label: "Email", values: [false, true, true] },
			{ label: "Slack", values: [false, false, true] },
			{ label: "Implementation assistance", values: [false, false, true] },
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
		tagline:
			"Authentication for TypeScript that runs in your app and keeps its records in your database.",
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
		askAi: "Ask AI",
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
		title: "Auth that lives in your app.",
		lead: "Sign-in, sessions, organizations, EU eID and agent access in your TypeScript app, on your database. Safe when you change nothing: OAuth tokens encrypted at rest, sessions revoked on password reset, and post-quantum ML-DSA-65 JWTs by default.",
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
		defaultsTitle: "Safe when you change nothing",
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
			blocks: "UI blocks copied into your repo with",
			isolated:
				"Every plugin isolated—add capabilities without rewriting routes",
			installGuide: "Installation guide",
			irisBlocks: "Iris UI blocks",
			examples: "Code examples",
			captions: {
				auth: "Server instance: Drizzle adapter, JWT cookie cache, passkeys, universal 2FA, organizations, ML-DSA-65 JWKS, and AI agent auth.",
				proxy:
					"Middleware and edge proxies verify derived organization claims from the signed cookie with zero database queries.",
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
					"Most auth libraries bolt two-factor onto password forms and leave OAuth or magic links wide open. Entro Auth treats the second factor as a session gate across every entry point—and lets users skip passwords altogether.",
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
					"Turn your app into a full OAuth 2.1 and OpenID Connect provider, publish ML-DSA (RFC 9964) keys beside EdDSA in your JWKS so services migrate one by one, and deliver session events reliably.",
				cards: {
					oauth: {
						title: "Your own OAuth 2.1 provider",
						description:
							"Pushed authorization requests, user consent, code exchange, and access tokens bound to the client's DPoP key.",
					},
					pq: {
						title: "Post-quantum JWKS",
						description:
							"Publish an ML-DSA-65 signing key alongside EdDSA at /api/auth/jwks so internal and partner verifiers cut over without downtime.",
					},
					webhooks: {
						title: "Account events and outbox",
						description:
							"Queue Standard Webhooks in a transactional outbox and retry failed deliveries under the original webhook-id.",
					},
				},
			},
			protection: {
				name: "Abuse defense",
				navLabel: "Abuse defense",
				title: "Refuse automated traffic, act on bad actors.",
				intro:
					"Protect public auth endpoints before database writes happen, give operators immediate ban and time-boxed impersonation tools, and layer behavioral checks as your traffic grows.",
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
			andMore: "and 25+ more.",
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
				"The Entro Auth framework is free and open source. Entro Auth Infrastructure, a hosted dashboard with audit logs and security detection, is in development; these are its planned plans.",
		},
		eyebrow: "Pricing",
		title: "The framework is free. The dashboard is planned.",
		lead: "Entro Auth is free and open source. The plans below are for Entro Auth Infrastructure, a hosted dashboard with audit logs, security detection and more for your self-hosted Entro Auth. It is in development: these prices are planned and you can’t sign up yet.",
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
		forProduction: "For production",
		contactSales: "Contact sales",
		auditLogQuestion: "What’s an audit log?",
		auditLogAnswer:
			"Any auth action the dashboard tracks, such as a sign-in, a password reset or an OTP check. Each action counts as one log.",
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
			caption: "Planned Infrastructure plans compared",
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
				"Entro Auth for enterprise: SSO, SAML, audit logs and dedicated support. Write to us about your requirements.",
		},
		eyebrow: "Enterprise",
		title: "Own your auth at scale.",
		lead: "Keep your users on your own infrastructure with enterprise-grade auth, SSO, RBAC and dedicated support.",
		viewPricing: "View pricing",
		planTitle: "The Enterprise plan",
		inDevelopment: "In development",
		planLead:
			"Enterprise is a plan of Entro Auth Infrastructure, the hosted dashboard that is in development. This is what it is planned to include.",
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
			coversTitle: "What it covers",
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
	},
};

/** The shape every language's dictionary has. */
export type Dictionary = typeof en;

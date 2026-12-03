import Link from "next/link";
import { Code } from "@/components/docs/highlight";
import { Badge } from "@/components/iris/badge/badge";
import { Button } from "@/components/iris/button/button";
import { PackageCommand } from "@/components/iris/package-command/package-command";
import { site } from "@/lib/site";

const example = `import { entroAuth } from "@entro314labs/entro-auth"

export const auth = entroAuth({
    emailAndPassword: {
        enabled: true
    }
})`;

const included = [
	"Unlimited users",
	"All auth features",
	"Every official plugin",
	"Self-hosted",
	"MIT license",
];

/** Feature groups, each item linked to the page that documents it where one exists. */
const groups: ReadonlyArray<{
	title: string;
	swatch: string;
	items: ReadonlyArray<readonly [string, string | null]>;
}> = [
	{
		title: "Authentication",
		swatch: "bg-ink",
		items: [
			["Email and password", "/docs/authentication/email-password"],
			["Social sign-in (OAuth)", "/docs/concepts/oauth"],
			["Magic link and OTP", "/docs/plugins/magic-link"],
			["Passkeys (WebAuthn)", "/docs/plugins/passkey"],
			["Multi-factor authentication", "/docs/plugins/2fa"],
			["Anonymous sessions", "/docs/plugins/anonymous"],
		],
	},
	{
		title: "Authorization",
		swatch: "bg-mark-amber",
		items: [
			["Role-based access control", "/docs/plugins/admin"],
			["Organizations and teams", "/docs/plugins/organization"],
			["Admin management", "/docs/plugins/admin"],
			["Session management", "/docs/concepts/session-management"],
			["Account linking", "/docs/concepts/users-accounts"],
			["Impersonation", "/docs/plugins/admin"],
		],
	},
	{
		title: "Platform",
		swatch: "bg-mark-deep",
		items: [
			["Framework agnostic", null],
			["Database adapters", "/docs/concepts/database"],
			["TypeScript-first", "/docs/concepts/typescript"],
			["Edge runtime support", null],
			["Rate limiting", "/docs/concepts/rate-limit"],
			["CSRF protection", "/docs/reference/security"],
		],
	},
];

/** The framework tab: what the open-source library is, a first config, and what it includes. */
export function FrameworkContent() {
	return (
		<>
			<section className="mx-auto grid max-w-[1120px] grid-cols-[1fr_1fr] items-center gap-14 px-8 pt-14 pb-20 max-[900px]:grid-cols-1 max-[900px]:gap-10 max-[900px]:px-5 max-[900px]:pt-10">
				<div className="grid gap-7">
					<p className="voice text-micro tracking-[0.1em] text-ink-2 uppercase">
						<span className="text-record" aria-hidden="true">
							●{" "}
						</span>
						Open source · MIT
					</p>
					<h1 className="display text-[64px] max-[900px]:text-[42px]">
						The framework, free and open source.
					</h1>
					<p className="max-w-[46ch] text-[17px] leading-[1.6] text-ink-2">
						A comprehensive, framework-agnostic authentication library for
						TypeScript. Everything you need to build production-ready auth,
						under the MIT license.
					</p>
					<div className="flex flex-wrap gap-3">
						<Button href="/docs/introduction" variant="primary" size="lg">
							Read the docs
						</Button>
						<Button href={site.github} variant="secondary" size="lg">
							View on GitHub
						</Button>
					</div>
					<PackageCommand
						command="npm install @entro314labs/entro-auth"
						className="max-w-[460px]"
					/>
				</div>
				<div className="grid gap-3 rounded-window bg-canvas p-2 shadow-raised">
					<Code code={example} lang="ts" title="auth.ts" />
					<div className="grid gap-3 rounded-card bg-surface p-5">
						<div className="flex items-center justify-between gap-3">
							<span className="voice text-xs text-ink">Community</span>
							<Badge tone="success" variant="soft" size="sm">
								Free
							</Badge>
						</div>
						<ul className="flex flex-wrap gap-x-5 gap-y-2">
							{included.map((item) => (
								<li
									key={item}
									className="flex items-baseline gap-2 text-sm leading-body text-ink"
								>
									<span
										className="voice text-xs text-record"
										aria-hidden="true"
									>
										+
									</span>
									{item}
								</li>
							))}
						</ul>
					</div>
				</div>
			</section>

			<section className="mx-auto max-w-[1120px] px-8 pb-20 max-[900px]:px-5">
				<div className="mb-6 flex items-baseline justify-between gap-4 border-b border-line pb-3">
					<h2 className="voice text-[20px] text-ink">What’s included</h2>
					<Link
						href="/docs/plugins"
						className="text-label text-accent-ink no-underline"
					>
						All plugins
					</Link>
				</div>
				<div className="grid grid-cols-3 gap-3 max-[900px]:grid-cols-1">
					{groups.map((group, index) => (
						<article
							key={group.title}
							className="grid content-start gap-4 rounded-surface bg-surface p-6 shadow-card"
						>
							<header className="flex items-center gap-3 border-b border-line pb-4">
								<span className="voice text-xs text-record">
									{String(index + 1).padStart(2, "0")}
								</span>
								<span
									className={`size-3 rounded-[3px] ${group.swatch}`}
									aria-hidden="true"
								/>
								<h3 className="text-label font-semibold text-ink">
									{group.title}
								</h3>
							</header>
							<ul className="grid">
								{group.items.map(([label, href]) => (
									<li
										key={label}
										className="border-b border-line last:border-b-0"
									>
										{href ? (
											<Link
												href={href}
												className="flex items-baseline justify-between gap-3 py-2.5 text-sm leading-body text-ink no-underline hover:text-accent-ink"
											>
												{label}
												<span
													className="voice text-xs text-ink-3"
													aria-hidden="true"
												>
													→
												</span>
											</Link>
										) : (
											<span className="block py-2.5 text-sm leading-body text-ink">
												{label}
											</span>
										)}
									</li>
								))}
							</ul>
						</article>
					))}
				</div>
			</section>

			<section className="border-t border-line">
				<div className="mx-auto grid max-w-[1120px] grid-cols-[1fr_auto] items-end gap-8 px-8 py-20 max-[900px]:grid-cols-1 max-[900px]:px-5">
					<div className="grid gap-4">
						<p className="voice text-micro tracking-[0.1em] text-record uppercase">
							Infrastructure
						</p>
						<h2 className="display max-w-[22ch] text-[44px] max-[900px]:text-[34px]">
							A hosted dashboard on top, in development.
						</h2>
						<p className="max-w-[56ch] text-[15px] leading-body text-ink-2">
							Entro Auth Infrastructure will add a dashboard, audit logs and
							security detection to your self-hosted Entro Auth. See what is
							planned and a preview with sample data.
						</p>
					</div>
					<Button href="/products/infrastructure" variant="secondary" size="lg">
						Read about Infrastructure
					</Button>
				</div>
			</section>
		</>
	);
}

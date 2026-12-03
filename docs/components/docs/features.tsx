/** What Entro Auth covers out of the box, as written on the introduction page. */
const features = [
	["Framework agnostic", "Support for most popular frameworks"],
	[
		"Email and password",
		"Built-in support for secure email and password authentication",
	],
	["Account and session management", "Manage user accounts and sessions"],
	["Built-in rate limiter", "Rate limiting with custom rules"],
	[
		"Automatic database management",
		"Automatic database management and migrations",
	],
	["Social sign-on", "Multiple social sign-on providers"],
	[
		"Organization and access control",
		"Manage organizations and access control",
	],
	[
		"Two-factor authentication",
		"Secure your users with two-factor authentication",
	],
	["Plugin ecosystem", "Even more capabilities with plugins"],
] as const;

/** The feature ledger on the introduction page: numbered rows in two columns where the content column allows. */
export function Features() {
	return (
		<div className="not-prose @container my-8">
			<ol className="grid grid-cols-1 gap-x-10 border-t border-line @[560px]:grid-cols-2">
				{features.map(([title, description], i) => (
					<li
						key={title}
						className="grid grid-cols-[36px_1fr] items-baseline gap-x-2 border-b border-line py-4"
					>
						<span className="voice text-xs text-record">
							{String(i + 1).padStart(2, "0")}
						</span>
						<span>
							<span className="block text-[15px] font-medium text-ink">
								{title}
							</span>
							<span className="mt-1 block text-sm leading-body text-ink-2">
								{description}
							</span>
						</span>
					</li>
				))}
			</ol>
		</div>
	);
}

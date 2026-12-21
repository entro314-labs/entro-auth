import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "../components/iris/button/button";
import { CodeBlock } from "../components/iris/code-block/code-block";
import { SectionHeader } from "../components/iris/section-header/section-header";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "../components/iris/tabs/tabs";

const ORIGIN = "https://directory.entroauth.com";

const ROUTES: {
	id: string;
	method: string;
	path: string;
	summary: string;
	curl: string;
	fetch: string;
}[] = [
	{
		id: "search",
		method: "GET",
		path: "/api/search?intent=<words or host>&limit=<1–50>",
		summary:
			"Verified listings, best match first. A host or URL matches that host and its subdomains only; words match names, descriptions and capabilities. Each result carries the provider's discovery document fields, its url, and the directory's record under directory.",
		curl: `curl '${ORIGIN}/api/search?intent=book+a+flight&limit=5'`,
		fetch: `const response = await fetch(\n  "${ORIGIN}/api/search?" + new URLSearchParams({ intent: "github.com" }),\n);\nconst { providers } = await response.json();`,
	},
	{
		id: "listing",
		method: "GET",
		path: "/api/providers/<host>",
		summary:
			"One listing in any state, with its endpoints, key thumbprints, capabilities and history.",
		curl: `curl '${ORIGIN}/api/providers/service.example'`,
		fetch: `const listing = await fetch("${ORIGIN}/api/providers/service.example").then((r) => r.json());`,
	},
	{
		id: "submit",
		method: "POST",
		path: "/api/providers",
		summary:
			"Asks the directory to fetch an origin's discovery document and list it, or refresh its listing. Only url is read from the body.",
		curl: `curl -X POST '${ORIGIN}/api/providers' \\\n  -H 'content-type: application/json' \\\n  -d '{"url":"https://service.example"}'`,
		fetch: `await fetch("${ORIGIN}/api/providers", {\n  method: "POST",\n  headers: { "content-type": "application/json" },\n  body: JSON.stringify({ url: "https://service.example" }),\n});`,
	},
];

function Block({
	index,
	title,
	children,
}: {
	index: string;
	title: string;
	children: ReactNode;
}) {
	return (
		<section className="grid gap-3 border-t border-line pt-6 sm:grid-cols-[4rem_minmax(0,1fr)]">
			<span
				className="voice text-sm text-record tabular-nums"
				aria-hidden="true"
			>
				{index}
			</span>
			<div className="grid gap-3">
				<h2 className="text-title font-semibold text-ink">{title}</h2>
				<div className="grid gap-3 text-base leading-body text-ink-2">
					{children}
				</div>
			</div>
		</section>
	);
}

function Code({ children }: { children: ReactNode }) {
	return (
		<code className="voice rounded-chip bg-inset px-1.5 py-0.5 text-[0.82em] text-ink">
			{children}
		</code>
	);
}

/** How listing and removal work, and the API in brief. */
export default function About({ docsUrl }: { docsUrl: string }) {
	return (
		<div className="mx-auto grid w-full max-w-4xl gap-12 px-5 pt-12 sm:px-8 sm:pt-16">
			<SectionHeader
				level="page"
				eyebrow="How it works"
				title="A directory that checks every listing itself"
				description="Services that implement the Agent Auth Protocol are listed here so that an agent can find one by what it does or by its host. The directory reads each service's own discovery document; nobody types a listing in."
				actions={
					<Button variant="secondary" href={docsUrl}>
						Full documentation{" "}
						<ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" />
					</Button>
				}
			/>

			<Block index="01" title="Being listed">
				<p>
					Serve your discovery document at{" "}
					<Code>/.well-known/agent-configuration</Code> on your origin. An Entro
					Auth server with the agent auth plugin also answers at{" "}
					<Code>/api/auth/agent-configuration</Code>, which the directory reads
					when the well-known path serves nothing. Then submit the origin.
				</p>
				<p>
					The directory fetches the document over https without following
					redirects, within 10 seconds and 256 KiB. It lists the origin when the
					document's issuer is that origin, every endpoint is on its host or a
					subdomain, the name is a name rather than an address, and the JWK Set
					at <Code>jwks_uri</Code>, if there is one, holds public keys only.
				</p>
			</Block>

			<Block index="02" title="What a listing proves">
				<p>
					That, when it was last checked, the origin served a well-formed
					document naming itself as the issuer. Not who runs it, not that the
					name or description is true, and not that its endpoints work. A name
					is the provider's own claim. A search word that names a listing's
					domain (github for github.com) ranks that listing first, but only
					among domains registered directly under a public suffix, and two such
					domains with the same name (github.com, github.xyz) rank by age.
				</p>
			</Block>

			<Block index="03" title="Checks and removal">
				<p>
					Every listing is checked again about every six hours. A listing that
					fails a check leaves search at once and is checked again after 30
					minutes, then less often; after seven days of failed checks it is
					removed, and its record stays readable.
				</p>
				<p>
					There is no delete request: an origin leaves by no longer serving the
					document, or sooner by serving it with the response header{" "}
					<Code>X-Robots-Tag: noindex</Code> (or{" "}
					<Code>X-Robots-Tag: entro-auth-directory: noindex</Code>): the listing
					is removed at its next check, or as soon as anyone submits the origin.
				</p>
			</Block>

			<Block index="04" title="The API">
				<p>
					Three routes, JSON in and out. Reading is open to any origin (CORS)
					and cached for a minute; submissions are rate-limited.
				</p>
				<div className="grid gap-8 pt-2">
					{ROUTES.map((route) => (
						<div key={route.id} className="grid gap-3">
							<p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
								<span className="voice text-micro tracking-[0.08em] text-accent-ink uppercase">
									{route.method}
								</span>
								<span className="voice text-sm break-all text-ink">
									{route.path}
								</span>
							</p>
							<p className="text-sm">{route.summary}</p>
							<Tabs defaultValue="curl" variant="underline">
								<TabsList aria-label={`Example for ${route.path}`}>
									<TabsTrigger value="curl">curl</TabsTrigger>
									<TabsTrigger value="fetch">fetch</TabsTrigger>
								</TabsList>
								<TabsContent value="curl">
									<CodeBlock code={route.curl} language="bash" wrap />
								</TabsContent>
								<TabsContent value="fetch">
									<CodeBlock code={route.fetch} language="ts" wrap />
								</TabsContent>
							</Tabs>
						</div>
					))}
				</div>
			</Block>
		</div>
	);
}

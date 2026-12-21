/** The landing page at `/`: static, no scripts, no external assets. */
export const LANDING_PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Agent directory · Entro Auth</title>
<meta name="description" content="A public list of services that implement the Agent Auth Protocol, for AI agents to find a provider by what it does or by its host.">
<style>
body { font: 16px/1.55 system-ui, sans-serif; max-width: 44rem; margin: 2.5rem auto; padding: 0 1.25rem; color: #1b1b1b; background: #fff; }
h1 { font-size: 1.6rem; margin-bottom: .25rem; }
h2 { font-size: 1.15rem; margin-top: 2rem; }
code, pre { font: .9em/1.45 ui-monospace, monospace; background: #f3f3f1; border-radius: 4px; }
code { padding: .1em .3em; }
pre { padding: .75rem 1rem; overflow-x: auto; }
@media (prefers-color-scheme: dark) {
	body { color: #e8e8e6; background: #151515; }
	code, pre { background: #262626; }
}
</style>
</head>
<body>
<h1>Agent directory</h1>
<p>A public list of services that implement the <a href="https://agentauthprotocol.com">Agent Auth Protocol</a>. An AI agent asks it for a provider by intent ("book a flight") or by host ("github.com") instead of being given the provider's URL. The Entro Auth agent SDK reads it when <code>directoryUrl</code> is set.</p>

<h2>Search</h2>
<pre>GET /api/search?intent=book+a+flight&amp;limit=10</pre>
<p>Returns <code>{ "providers": [...] }</code>: each provider's discovery document fields (<code>version</code>, <code>provider_name</code>, <code>description</code>, <code>issuer</code>, <code>algorithms</code>, <code>modes</code>, <code>approval_methods</code>, <code>endpoints</code>, <code>jwks_uri</code>) and its <code>url</code>. <code>limit</code> defaults to 10, at most 50. An intent that is a hostname or URL matches hosts only: the listing on that host first, then its subdomains, and nothing for a public suffix such as <code>github.io</code>.</p>

<h2>One listing</h2>
<pre>GET /api/providers/service.example</pre>
<p>The listing on that host with its state, capabilities, key thumbprints and history.</p>

<h2>Being listed</h2>
<p>Serve your discovery document at <code>https://your-host/.well-known/agent-configuration</code> (an Entro Auth server's default <code>/api/auth/agent-configuration</code> is read when the well-known path serves nothing), then ask the directory to read it:</p>
<pre>curl -X POST https://directory.entroauth.com/api/providers \\
  -H 'content-type: application/json' \\
  -d '{"url":"https://your-host"}'</pre>
<p>The directory fetches the document itself. It is listed when its <code>issuer</code> is on the origin you submitted, its endpoints are on that host or its subdomains, and its <code>jwks_uri</code>, if any, serves public keys only. That proves the origin serves the document; it does not prove who runs the origin, and names and descriptions are the provider's own words. Submitting again refreshes the listing. Listings are re-checked every few hours.</p>

<h2>Being removed</h2>
<p>Stop serving the discovery document, or serve it with the response header <code>X-Robots-Tag: noindex</code> (or <code>X-Robots-Tag: entro-auth-directory: noindex</code>). A listing that fails a re-check leaves search at once and is removed after three failed checks in a row; one that opts out is removed at its next check. There is no delete request: the origin decides.</p>

<h2>Status</h2>
<p><a href="/healthz">/healthz</a></p>
</body>
</html>
`;

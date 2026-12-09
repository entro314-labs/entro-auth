/**
 * Files the production build saves into the Worker's static assets under `/_build-output`
 * (scripts/export-build-output.ts): the Markdown of every docs page and the Ask AI search entries. The deployed
 * Worker does not carry the docs page modules (scripts/prune-worker-bundle.ts), so the routes that read page content
 * at request time read these files instead. Development, `next` and the build itself compute the content.
 */
export const buildOutputPrefix = "/_build-output";

/** The Workers runtime module that holds the Worker's bindings. A variable, so no bundler resolves it at build time. */
const workersModule = "cloudflare:workers";

interface AssetsBinding {
	fetch(input: string): Promise<Response>;
}

function isAssetsBinding(value: unknown): value is AssetsBinding {
	return (
		typeof value === "object" &&
		value !== null &&
		"fetch" in value &&
		typeof value.fetch === "function"
	);
}

/** The `ASSETS` binding when this runs in a Cloudflare Worker, otherwise null (Node.js: `next`, prerendering). */
async function getAssets(): Promise<AssetsBinding | null> {
	if (
		typeof navigator === "undefined" ||
		navigator.userAgent !== "Cloudflare-Workers"
	) {
		return null;
	}
	const workers: unknown = await import(
		/* webpackIgnore: true */ /* @vite-ignore */ workersModule
	);
	const assets =
		typeof workers === "object" &&
		workers !== null &&
		"env" in workers &&
		typeof workers.env === "object" &&
		workers.env !== null &&
		"ASSETS" in workers.env
			? workers.env.ASSETS
			: undefined;
	if (!isAssetsBinding(assets)) {
		throw new Error(
			"The Worker has no ASSETS binding; it is declared in cloudflare.config.ts",
		);
	}
	return assets;
}

/**
 * The saved file for `pathname` (`/docs/plugins/jwt.md` is `/_build-output/docs/plugins/jwt.md`), or null when
 * the build saved none or this is not the deployed Worker.
 */
export async function readBuildOutput(
	pathname: string,
): Promise<Response | null> {
	const assets = await getAssets();
	if (!assets) return null;
	const response = await assets.fetch(
		`https://assets.invalid${buildOutputPrefix}${pathname}`,
	);
	if (response.status === 404) {
		await response.body?.cancel();
		return null;
	}
	if (!response.ok) {
		throw new Error(
			`Reading the build output ${pathname} failed with status ${response.status}`,
		);
	}
	return response;
}

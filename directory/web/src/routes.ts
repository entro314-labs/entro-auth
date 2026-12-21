/** The front end's pages. Every page is addressable, so results and listings can be shared. */
export type Route =
	| { name: "home" }
	| { name: "search"; query: string }
	| { name: "listing"; host: string }
	| { name: "submit"; origin: string }
	| { name: "about" }
	| { name: "not-found" };

/** The longest query kept in a URL; the API refuses longer intents. */
const MAX_QUERY = 200;

/** The page a path and query string name. Unknown paths are `not-found`. */
export function parseRoute(pathname: string, search: string): Route {
	const params = new URLSearchParams(search);
	const path = pathname.replace(/\/+$/, "") || "/";
	if (path === "/") return { name: "home" };
	if (path === "/search") {
		return {
			name: "search",
			query: (params.get("q") ?? "").slice(0, MAX_QUERY),
		};
	}
	if (path === "/submit") {
		return { name: "submit", origin: params.get("origin") ?? "" };
	}
	if (path === "/about") return { name: "about" };
	const listing = /^\/p\/([^/]+)$/.exec(path);
	if (listing?.[1]) {
		let host: string;
		try {
			host = decodeURIComponent(listing[1]).toLowerCase();
		} catch {
			return { name: "not-found" };
		}
		if (/^[a-z0-9.-]+$/.test(host)) return { name: "listing", host };
	}
	return { name: "not-found" };
}

/** The path of a page, for links and history. */
export function routeHref(route: Route): string {
	switch (route.name) {
		case "home":
			return "/";
		case "search":
			return route.query
				? `/search?q=${encodeURIComponent(route.query)}`
				: "/search";
		case "listing":
			return `/p/${encodeURIComponent(route.host)}`;
		case "submit":
			return route.origin
				? `/submit?origin=${encodeURIComponent(route.origin)}`
				: "/submit";
		case "about":
			return "/about";
		case "not-found":
			return "/";
	}
}

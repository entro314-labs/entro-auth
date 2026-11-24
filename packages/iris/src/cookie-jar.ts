import type { EntroAuthClientPlugin } from "@entro314labs/entro-auth-core";

/** A client plugin for tests: keeps cookies between calls, as a browser does. */
export function cookieJar() {
	const cookies = new Map<string, string>();
	return {
		id: "cookie-jar",
		fetchPlugins: [
			{
				id: "cookie-jar",
				name: "cookie-jar",
				hooks: {
					onRequest(context) {
						context.headers.set(
							"cookie",
							[...cookies]
								.map(([name, value]) => `${name}=${value}`)
								.join("; "),
						);
						return context;
					},
					onResponse(context) {
						for (const cookie of context.response.headers.getSetCookie()) {
							const pair = cookie.split(";")[0] ?? "";
							const at = pair.indexOf("=");
							const value = pair.slice(at + 1);
							if (value) cookies.set(pair.slice(0, at), value);
							else cookies.delete(pair.slice(0, at));
						}
					},
				},
			},
		],
	} satisfies EntroAuthClientPlugin;
}

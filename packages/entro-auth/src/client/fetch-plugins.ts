import { isRecord } from "@entro-auth/core/utils/is-record";
import { isSafeUrlScheme } from "@entro-auth/core/utils/url";
import type { EntroFetchPlugin } from "@entro-auth/fetch";

export const redirectPlugin = {
	id: "redirect",
	name: "Redirect",
	hooks: {
		onSuccess(context) {
			const { data } = context;
			if (
				isRecord(data) &&
				typeof data.url === "string" &&
				data.url &&
				data.redirect &&
				isSafeUrlScheme(data.url)
			) {
				if (typeof window !== "undefined" && window.location) {
					if (window.location) {
						try {
							window.location.href = data.url;
						} catch {}
					}
				}
			}
		},
	},
} satisfies EntroFetchPlugin;

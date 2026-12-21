import type { EntroAuthOptions } from "@entro-auth/core";
import { getIP } from "@entro-auth/core/utils/ip";

/** Headers in which a hosting platform puts the visitor's country. */
const COUNTRY_HEADERS = [
	"cf-ipcountry",
	"x-vercel-ip-country",
	"cloudfront-viewer-country",
	"x-country-code",
];

/** What a request tells about who sent it. */
export interface RequestDetails {
	ip?: string | undefined;
	userAgent?: string | undefined;
	country?: string | undefined;
}

/**
 * The address (through the instance's own resolution, so
 * `advanced.ipAddress` applies), the user agent, and the country a platform
 * header names. A platform's "unknown" (`XX`) or Tor (`T1`) is left out.
 */
export function requestDetails(
	ctx:
		| {
				request?: Request | undefined;
				headers?: Headers | undefined;
				context: { options: EntroAuthOptions };
		  }
		| null
		| undefined,
): RequestDetails {
	const headers = ctx?.request?.headers ?? ctx?.headers;
	if (!ctx || !headers) return {};
	let country: string | undefined;
	for (const name of COUNTRY_HEADERS) {
		const value = headers.get(name)?.trim().toUpperCase();
		if (value && /^[A-Z]{2}$/.test(value) && value !== "XX") {
			country = value;
			break;
		}
	}
	return {
		ip: getIP(headers, ctx.context.options) ?? undefined,
		userAgent: headers.get("user-agent") || undefined,
		country,
	};
}

/** A string member of a request body, query or answer, when there is one. */
export function stringField(source: unknown, key: string): string | undefined {
	if (typeof source !== "object" || source === null) return undefined;
	const value: unknown = Reflect.get(source, key);
	return typeof value === "string" ? value : undefined;
}

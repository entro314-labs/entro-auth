import type { GenericEndpointContext } from "@entro-auth/core";
import {
	parseCookies,
	parseSetCookieHeader,
	splitSetCookieHeader,
} from "entro-auth/cookies";
import { makeSignature } from "entro-auth/crypto";

/**
 * The `Cookie` header a browser sends after a response: the request's pairs
 * as sent, with the cookies the response sets replaced and the ones it
 * expires removed (RFC 6265 §5.3).
 */
function applyResponseCookies(cookie: string, setCookie: string) {
	const now = Date.now();
	const responseCookies = new Map(
		splitSetCookieHeader(setCookie).flatMap((line) => {
			const [pair = ""] = line.split(";");
			return Array.from(parseSetCookieHeader(line), ([name, attributes]) => {
				const maxAge = attributes["max-age"];
				const expired =
					maxAge !== undefined
						? maxAge <= 0
						: attributes.expires !== undefined &&
							attributes.expires.getTime() <= now;
				return [name, expired ? "" : pair.trim()] as const;
			});
		}),
	);
	const requestCookies = cookie
		.split(";")
		.map((pair) => pair.trim())
		.filter((pair) => {
			const [name = ""] = pair.split("=");
			return pair && !responseCookies.has(name.trim());
		});
	return [...requestCookies, ...responseCookies.values()]
		.filter(Boolean)
		.join("; ");
}

/**
 * The request's headers as the client sends them after this response, naming
 * the session with this token. The gates read who they decide for from their
 * headers, and a sign-in or a renewal in the request leaves its own out of
 * date: a bearer token, which counts over any cookie, most of all.
 *
 * @param setCookie The cookies the response sets so far.
 */
export async function headersOfSession(
	ctx: GenericEndpointContext,
	token: string,
	setCookie: string,
): Promise<Headers> {
	const headers = new Headers(ctx.request?.headers ?? ctx.headers);
	const { sessionToken, sessionData } = ctx.context.authCookies;
	const names = (signed: string | undefined) => signed?.split(".")[0] === token;
	const bearer = ctx.context.sessionCookieRecord?.bearer;
	// Any other scheme is the OAuth client's own, and names no session.
	const dropBearer = () => {
		if (/^bearer /i.test(headers.get("authorization") ?? "")) {
			headers.delete("authorization");
		}
	};
	const cookie = applyResponseCookies(headers.get("cookie") ?? "", setCookie);
	headers.set("cookie", cookie);
	if (names(parseSetCookieHeader(setCookie).get(sessionToken.name)?.value)) {
		dropBearer();
	} else if (bearer?.handedOn && names(bearer.handedOn)) {
		headers.set("authorization", `Bearer ${bearer.handedOn}`);
	} else if (
		bearer
			? bearer.sessionToken !== token
			: !names(parseCookies(cookie).get(sessionToken.name))
	) {
		// A session the caller chose, and has not given to the client.
		const signed = `${token}.${await makeSignature(token, ctx.context.secret)}`;
		headers.set(
			"cookie",
			[
				...cookie.split("; ").filter((pair) => {
					const [name = ""] = pair.split("=");
					return (
						pair &&
						name !== sessionToken.name &&
						name !== sessionData.name &&
						!name.startsWith(`${sessionData.name}.`)
					);
				}),
				`${sessionToken.name}=${encodeURIComponent(signed)}`,
			].join("; "),
		);
		dropBearer();
	}
	return headers;
}

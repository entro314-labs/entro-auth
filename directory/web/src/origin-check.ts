import { refuseUrl } from "../../src/fetch";

export type OriginCheck =
	| { ok: true; origin: string }
	| { ok: false; message: string };

/**
 * The submit form's live check, using the directory's own rules
 * (`refuseUrl` from the Worker): an https origin on a public DNS name,
 * without credentials, port, path, query or fragment. A bare host is read as
 * `https://<host>`. The server checks again and has the last word: suffix
 * rules for the directory's own zone and the limits only it can apply.
 */
export function checkOrigin(input: string): OriginCheck {
	const trimmed = input.trim();
	if (trimmed === "") {
		return {
			ok: false,
			message: "Enter the origin, such as https://service.example.",
		};
	}
	const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed)
		? trimmed
		: `https://${trimmed}`;
	let url: URL;
	try {
		url = new URL(withScheme);
	} catch {
		return { ok: false, message: "This is not a URL." };
	}
	const refused = refuseUrl(url);
	if (refused) return { ok: false, message: refused };
	if (url.pathname !== "/" || url.search !== "" || url.hash !== "") {
		return {
			ok: false,
			message: `Submit the origin only: ${url.origin}.`,
		};
	}
	return { ok: true, origin: url.origin };
}

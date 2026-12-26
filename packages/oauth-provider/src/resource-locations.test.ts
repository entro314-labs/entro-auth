import { describe, expect, it } from "vitest";
import { findCoveringResource } from "./resource-locations";

const api = "https://api.example.com/v1";

/**
 * @see https://www.rfc-editor.org/rfc/rfc9396.html#section-2.2
 */
describe("authorization details locations", () => {
	it.each([
		["the identifier itself", api, api],
		["a path under it", `${api}/accounts`, api],
		["a deeper path", `${api}/accounts/7`, api],
		["the identifier with a trailing slash", `${api}/`, api],
		["a query under it", `${api}/accounts?expand=owner`, api],
		["a query on it", `${api}?expand=owner`, api],
		["another case of the host", "https://API.Example.com/v1/a", api],
		["another case of the scheme", "HTTPS://api.example.com/v1/a", api],
		["the default port", "https://api.example.com:443/v1/a", api],
		[
			"a registered identifier in another case",
			`${api}/a`,
			"https://API.example.com:443/v1",
		],
		[
			"a root identifier",
			"https://api.example.com/v1",
			"https://api.example.com",
		],
		["an identifier that ends with a slash", `${api}/a`, `${api}/`],
		["an encoded character that is no dot segment", `${api}/a%20b`, api],
		["an encoded slash inside a segment", `${api}/group%2Fproject`, api],
		[
			"loopback over http",
			"http://localhost:3000/v1/a",
			"http://localhost:3000/v1",
		],
		[
			"a loopback address over http",
			"http://127.0.0.1:3000/a",
			"http://127.0.0.1:3000",
		],
		["the IPv6 loopback over http", "http://[::1]:3000/a", "http://[::1]:3000"],
		[
			"an identifier with a query, exactly",
			`${api}?tenant=a`,
			`${api}?tenant=a`,
		],
	])("accepts %s", (_, location, identifier) => {
		expect(findCoveringResource(location, [identifier])).toBe(identifier);
	});

	it.each([
		[
			"a path that only starts with the same text",
			"https://api.example.com/v10",
			api,
		],
		[
			"a host that only starts with the same text",
			"https://api.example.com.evil.test/v1",
			api,
		],
		["a subdomain", "https://a.api.example.com/v1", api],
		["the parent path", "https://api.example.com/", api],
		["a sibling path", "https://api.example.com/v2", api],
		["another case of the path", "https://api.example.com/V1/a", api],
		["another port", "https://api.example.com:8443/v1", api],
		["a host with a trailing dot", "https://api.example.com./v1", api],
		["the path without an identifier's trailing slash", api, `${api}/`],
		["dot segments that leave the path", `${api}/../admin`, api],
		["dot segments that stay in the path", `${api}/a/../b`, api],
		["a single dot segment", `${api}/./a`, api],
		["encoded dot segments", `${api}/%2e%2E/admin`, api],
		["dot segments behind an encoded slash", `${api}/a%2f..%2f..%2fadmin`, api],
		["dot segments behind an encoded backslash", `${api}/a%5c..%5cadmin`, api],
		["a backslash", `${api}\\..\\admin`, api],
		[
			"a slash encoded in place of the boundary",
			"https://api.example.com/v1%2Fa",
			api,
		],
		["malformed percent encoding", `${api}/%zz`, api],
		["an encoded dot in the host", "https://api%2eexample.com/v1", api],
		["a full-width dot in the host", "https://api\uFF0Eexample.com/v1", api],
		["a soft hyphen in the host", "https://api.exam\u00ADple.com/v1", api],
		["an empty port", "https://api.example.com:/v1", api],
		["a port with a leading zero", "https://api.example.com:0443/v1", api],
		["a shortened IP address", "https://10.1/v1", "https://10.0.0.1/v1"],
		["userinfo", "https://api.example.com@evil.test/v1", api],
		["userinfo on the right host", "https://user:pass@api.example.com/v1", api],
		["empty userinfo", "https://@api.example.com/v1", api],
		["a fragment", `${api}/a#b`, api],
		["an empty fragment", `${api}/a#`, api],
		["a tab the URL parser would drop", `${api}/a\t`, api],
		["a leading space", ` ${api}`, api],
		["a scheme without an authority", "https:api.example.com/v1", api],
		["too many slashes", "https:///api.example.com/v1", api],
		["a relative path", "/v1", api],
		["an empty string", "", api],
		[
			"http for a public host",
			"http://api.example.com/v1",
			"http://api.example.com/v1",
		],
		[
			"http for a name like localhost",
			"http://localhost.evil.test/v1",
			"http://localhost.evil.test/v1",
		],
		[
			"http for a resource registered with https",
			"http://api.example.com/v1",
			api,
		],
		["another scheme", "urn:example:api", "urn:example:api"],
		[
			"another query than the identifier's",
			`${api}?tenant=b`,
			`${api}?tenant=a`,
		],
		[
			"a path under an identifier with a query",
			`${api}/a?tenant=a`,
			`${api}?tenant=a`,
		],
	])("refuses %s", (_, location, identifier) => {
		expect(findCoveringResource(location, [identifier])).toBeUndefined();
	});

	it("finds the most specific of several resources", () => {
		const accounts = `${api}/accounts`;
		const all = ["https://api.example.com", accounts, api];
		expect(findCoveringResource(`${accounts}/7`, all)).toBe(accounts);
		expect(findCoveringResource(`${api}/accounts-old`, all)).toBe(api);
		expect(findCoveringResource("https://api.example.com/v2", all)).toBe(
			"https://api.example.com",
		);
		expect(findCoveringResource(api, [])).toBeUndefined();
	});
});

import { describe, expect, it, vi } from "vitest";
import {
	findConfusableResources,
	findCoveringResource,
	warnConfusableResources,
} from "./resource-locations";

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
		["an encoded character that has no plain form", `${api}/a%20b`, api],
		["an encoded character in either case", `${api}/caf%c3%A9`, api],
		["dots and spaces inside a segment", `${api}/.well-known/a.b%20c`, api],
		["the plain characters of a path", `${api}/a-b._~!$&'()*+,=:@/c`, api],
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
		["a cut-off percent encoding", `${api}/a%2`, api],
		["an overlong encoded slash", `${api}/a%c0%afb`, api],
		["overlong encoded dot segments", `${api}/%c0%ae%c0%ae/admin`, api],
		["a byte that is no UTF-8", `${api}/a%ff`, api],
		["half of an encoded character", `${api}/caf%e9`, api],
		["an encoded slash", `${api}/group%2Fproject`, api],
		["an encoded backslash", `${api}/a%5Cb`, api],
		["an encoded letter", `${api}/%61dmin`, api],
		["an encoded digit", `${api}/a%31`, api],
		["an encoded hyphen", `${api}/a%2Db`, api],
		["an encoded dot inside a segment", `${api}/a%2eb`, api],
		["an encoded underscore", `${api}/a%5fb`, api],
		["an encoded tilde", `${api}/a%7eb`, api],
		[
			"an encoded letter in the identifier's path",
			"https://api.example.com/%761/a",
			api,
		],
		["dot segments encoded twice", `${api}/%252e%252e/admin`, api],
		["a letter encoded twice", `${api}/%2561dmin`, api],
		["a dot segment with a path parameter", `${api}/..;/admin`, api],
		["a path parameter", `${api}/a;p=1/x`, api],
		["an encoded semicolon", `${api}/a%3Bp=1/x`, api],
		["an encoded question mark", `${api}/a%3Fb`, api],
		["an encoded number sign", `${api}/a%23b`, api],
		["an encoded control character", `${api}/a%00/x`, api],
		["an empty segment", `${api}//admin`, api],
		["a segment that ends in a dot", `${api}/a./b`, api],
		["a last segment that ends in a dot", `${api}/a.`, api],
		["a segment that ends in a space", `${api}/a%20/b`, api],
		["a segment that ends in a wide space", `${api}/a%E3%80%80/b`, api],
		["full-width dot segments", `${api}/x/%EF%BC%8E%EF%BC%8E/a`, api],
		["a full-width dot segment", `${api}/%EF%BC%8E/a`, api],
		["a two-dot leader", `${api}/x/%E2%80%A5/a`, api],
		["an empty segment at the start", "https://api.example.com//v1", api],
		["empty segments at the end", `${api}//`, api],
		["a character outside ASCII", `${api}/caf\u00E9`, api],
		["a character a URL may not have", `${api}/a|b`, api],
		[
			"a Kelvin sign in the host",
			"https://\u212Ab.example.com/x",
			"https://kb.example.com",
		],
		[
			"a long s in the host",
			"https://\u017F.example.com/x",
			"https://s.example.com",
		],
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

	it("never takes the parent for a place under a nested resource", () => {
		const admin = `${api}/admin`;
		const registered = [api, admin];
		expect(findCoveringResource(`${admin}/x`, registered)).toBe(admin);
		expect(findCoveringResource(`${api}/administrators`, registered)).toBe(api);
		for (const spelling of [
			"%61dmin/x",
			"admin%2Fx",
			"/admin/x",
			"admin;p=1/x",
			"admin%2f..%2fadmin/x",
			"%2561dmin/x",
			"Admin/x",
			"ADMIN",
			"admin%c0%afx",
			"admin./x",
			"admin%20/x",
			"admin%EF%BC%8E/x",
			"x/%EF%BC%8E%EF%BC%8E/admin/y",
			"admin%EF%BC%8Fx",
			"%EF%BD%81dmin/x",
		]) {
			expect(
				findCoveringResource(`${api}/${spelling}`, registered),
				spelling,
			).toBeUndefined();
		}
	});

	it.each([
		["encoded letters", `${api}/%61dmin`],
		["a path parameter", `${api}/admin;v=2`],
		["an empty segment", `${api}//admin`],
		["a trailing slash", `${api}/admin/`],
		["another letter case", `${api}/Admin`],
		["a dot at its end", `${api}/admin.`],
		["a space at its end", `${api}/admin%20`],
		[
			"a character outside ASCII in its host",
			"https://\uFF41pi.example.com/v1/admin",
		],
	])(
		"refuses a place that a nested identifier with %s may mean",
		(_, nested) => {
			expect(
				findCoveringResource(`${api}/admin`, [api, nested]),
			).toBeUndefined();
			expect(findCoveringResource(`${api}/other`, [api, nested])).toBe(api);
		},
	);

	it("does not take a wider resource for a query another one is registered with", () => {
		const tenant = `${api}/admin?tenant=a`;
		const registered = [api, tenant];
		expect(findCoveringResource(tenant, registered)).toBe(tenant);
		expect(
			findCoveringResource(`${api}/admin?tenant=%61`, registered),
		).toBeUndefined();
		expect(
			findCoveringResource(`${api}/admin?x=1&tenant=a`, registered),
		).toBeUndefined();
		expect(findCoveringResource(`${api}/admin`, registered)).toBe(api);
		expect(findCoveringResource(`${api}/other?tenant=a`, registered)).toBe(api);
	});

	it.each([
		[
			"a trailing slash at the root",
			"https://a.example.com",
			"https://a.example.com/",
		],
		["a trailing slash", api, `${api}/`],
		["the letter case of the path", api, "https://api.example.com/V1"],
		["the letter case of the host", api, "https://API.example.com/v1"],
		["a query", api, `${api}?tenant=a`],
	])("names two identifiers that differ only by %s", (_, one, other) => {
		const unrelated = ["https://b.example.com/v1", `${api}/accounts`];
		expect(findConfusableResources([one, ...unrelated, other])).toEqual([
			[one, other],
		]);
	});

	it("warns once about a pair, in whichever order it is read", () => {
		const warn = vi.fn();
		const owner = {};
		for (const pair of [
			[`${api}/`, api],
			[api, `${api}/`],
		]) {
			warnConfusableResources({ warn }, owner, "test", pair);
		}
		expect(warn).toHaveBeenCalledTimes(1);
		expect(warn).toHaveBeenCalledWith(
			expect.stringContaining(`"${api}" and "${api}/"`),
		);
	});

	it("names no identifiers that stay apart", () => {
		expect(
			findConfusableResources([
				api,
				`${api}/admin`,
				"https://api.example.com/v10",
				"https://api.example.com:8443/v1",
				"http://api.example.com/v1",
				"https://t.example.com?tenant=a",
				"https://t.example.com?tenant=b",
				"urn:example:a",
				"urn:example:b",
				"not a url",
			]),
		).toEqual([]);
	});

	it("tells identifiers for the same place apart only by their exact text", () => {
		const registered = [api, "https://API.example.com/v1", `${api}/`];
		expect(findCoveringResource(api, registered)).toBe(api);
		expect(findCoveringResource(`${api}/`, registered)).toBe(`${api}/`);
		expect(
			findCoveringResource(`${api}/a`, [api, "https://API.example.com/v1"]),
		).toBeUndefined();
	});
});

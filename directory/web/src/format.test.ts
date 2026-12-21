import { describe, expect, it } from "vitest";
import {
	absoluteTime,
	answeredFromRecentCheck,
	countOf,
	describeEvent,
	failedStep,
	httpsHref,
	recentChanges,
	relativeTime,
} from "./format";
import { checkOrigin } from "./origin-check";
import { parseRoute, routeHref } from "./routes";

const NOW = Date.parse("2026-12-21T12:00:00Z");

describe("relativeTime", () => {
	it.each([
		["2026-12-21T11:59:40Z", "just now"],
		["2026-12-21T11:56:00Z", "4 minutes ago"],
		["2026-12-21T11:00:00Z", "1 hour ago"],
		["2026-12-19T12:00:00Z", "2 days ago"],
		["2026-12-21T18:00:00Z", "in 6 hours"],
	])("%s is %s", (iso, words) => {
		expect(relativeTime(iso, NOW)).toBe(words);
	});

	it("gives null for a value that is not a date", () => {
		expect(relativeTime("yesterday", NOW)).toBeNull();
	});
});

it("writes absolute times in UTC", () => {
	expect(absoluteTime("2026-12-21T14:03:09Z")).toBe("21 Dec 2026, 14:03 UTC");
});

describe("httpsHref", () => {
	it.each([
		["https://service.example/a", "https://service.example/a"],
		["http://service.example", null],
		["javascript:alert(1)", null],
		["//service.example", null],
		["not a url", null],
	])("%s gives %s", (value, href) => {
		expect(httpsHref(value)).toBe(href);
	});
});

describe("checkOrigin mirrors the directory's rules", () => {
	it.each([
		["service.example.com", "https://service.example.com"],
		["https://service.example.com/", "https://service.example.com"],
		["  HTTPS://Service.Example.com  ", "https://service.example.com"],
	])("accepts %j as %s", (input, origin) => {
		expect(checkOrigin(input)).toEqual({ ok: true, origin });
	});

	it.each([
		["", "Enter the origin"],
		["http://service.example.com", "Only https"],
		["https://127.0.0.1", "IP addresses"],
		["https://localhost", "Single-label"],
		["https://printer.local", "special-use"],
		["https://github.io", "public suffix"],
		["https://api.entroauth.com", "belongs to Entro Auth"],
		["https://service.example.com/app", "origin only"],
		["https://service.example.com:8443", "default https port"],
	])("refuses %j", (input, message) => {
		const result = checkOrigin(input);
		expect(result.ok).toBe(false);
		expect(result.ok ? "" : result.message).toContain(message);
	});
});

describe("describeEvent", () => {
	it("names changed fields and key counts", () => {
		expect(
			describeEvent("document_changed", { fields: ["provider_name"] }),
		).toMatchObject({
			meta: "provider_name",
		});
		expect(
			describeEvent("keys_changed", { before: ["a"], after: ["b", "c"] }).meta,
		).toBe("1 key before, 2 after");
	});

	it("says how often a merged event happened and since when", () => {
		expect(
			describeEvent("keys_changed", {
				before: ["a"],
				after: ["a"],
				repeats: 2,
				first_at: "2026-12-21T12:11:00.000Z",
			}).meta,
		).toBe("1 key before, 1 after · 2 times since 21 Dec 2026, 12:11 UTC");
		expect(
			describeEvent("stale", {
				error: "No document.",
				repeats: 10,
				first_at: "2026-12-20T06:00:00.000Z",
			}).meta,
		).toBe("No document. · 10 times since 20 Dec 2026, 06:00 UTC");
		expect(
			describeEvent("restored", {
				repeats: 3,
				first_at: "2026-12-20T06:00:00.000Z",
			}).meta,
		).toBe("3 times since 20 Dec 2026, 06:00 UTC");
	});

	it("shows an unknown kind as given", () => {
		expect(describeEvent("future_kind", null)).toEqual({
			title: "future_kind",
			tone: "neutral",
		});
	});
});

describe("failedStep", () => {
	it.each([
		["verification_failed", "No discovery document found. …", 0],
		[
			"verification_failed",
			"https://x/.well-known/agent-configuration: No complete answer within 10 seconds.",
			0,
		],
		["verification_failed", '…: "issuer" is on https://a, not on https://b', 1],
		[
			"verification_failed",
			"https://x/jwks: The JWK Set contains private or symmetric key material.",
			2,
		],
		["domain_limit", "…", 3],
		["opted_out", "…", 0],
	])("%s %j stops at step %i", (error, message, step) => {
		expect(failedStep(error, message)).toBe(step);
	});
});

describe("routes", () => {
	it.each([
		["/", "", { name: "home" }],
		[
			"/search",
			"?q=book%20a%20flight",
			{ name: "search", query: "book a flight" },
		],
		[
			"/p/Service.Example.com",
			"",
			{ name: "listing", host: "service.example.com" },
		],
		["/p/%3Cscript%3E", "", { name: "not-found" }],
		[
			"/submit",
			"?origin=https%3A%2F%2Fa.example",
			{ name: "submit", origin: "https://a.example" },
		],
		["/about/", "", { name: "about" }],
		["/nope", "", { name: "not-found" }],
	])("%s%s", (path, search, route) => {
		expect(parseRoute(path, search)).toEqual(route);
	});

	it("builds paths that parse back to the same page", () => {
		for (const route of [
			{ name: "search", query: "a&b=c" },
			{ name: "listing", host: "service.example.com" },
			{ name: "submit", origin: "https://a.example" },
		] as const) {
			const url = new URL(routeHref(route), "https://directory.entroauth.com");
			expect(parseRoute(url.pathname, url.search)).toEqual(route);
		}
	});
});

it("tells a submission answered from the ten-minute window from a new check", () => {
	expect(answeredFromRecentCheck("2026-12-21T11:55:00Z", NOW)).toBe(true);
	expect(answeredFromRecentCheck("2026-12-21T12:00:01Z", NOW)).toBe(false);
});

describe("recentChanges", () => {
	it("points out key and connection changes from the last seven days only", () => {
		expect(
			recentChanges(
				{
					keys_changed_at: "2026-12-21T09:00:00Z",
					document_changed_at: "2026-12-14T11:59:00Z",
				},
				NOW,
			).map((change) => change.label),
		).toEqual(["Keys changed"]);
		expect(
			recentChanges(
				{ keys_changed_at: null, document_changed_at: "2026-12-15T12:00:00Z" },
				NOW,
			),
		).toEqual([
			{ label: "Connection details changed", at: "2026-12-15T12:00:00Z" },
		]);
	});
});

it("writes counts in the singular and the plural", () => {
	expect(countOf(1, "public key", "public keys")).toBe("1 public key");
	expect(countOf(2, "public key", "public keys")).toBe("2 public keys");
});

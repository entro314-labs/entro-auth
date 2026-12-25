import type { LookupAddress } from "node:dns";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	checkUrl,
	createFetch,
	getMetadata,
} from "../src/commands/saml-idp/request";
import { serve } from "./saml-idp-utils";

const answers = vi.hoisted(() => new Map<string, LookupAddress[]>());

vi.mock("node:dns", async (importOriginal) => {
	const dns = await importOriginal<typeof import("node:dns")>();
	return {
		...dns,
		lookup: (
			hostname: string,
			_options: object,
			callback: (error: Error | null, addresses: LookupAddress[]) => void,
		) => callback(null, answers.get(hostname) ?? []),
	};
});

afterEach(() => answers.clear());

describe("saml-idp requests: private addresses", () => {
	it.each([
		"https://localhost/",
		"https://127.0.0.1/",
		"https://[::1]/",
		"https://10.1.2.3/",
		"https://169.254.169.254/latest/meta-data",
		"https://metadata.google.internal/",
		"http://idp.example.com/",
		"file:///etc/passwd",
	])("refuses %s", (url) => {
		expect(() => checkUrl(url, false)).toThrow(/--allow-private/);
	});

	it("allows http and private addresses with the flag, and still only http(s)", () => {
		expect(checkUrl("http://localhost:3000/x", true).port).toBe("3000");
		expect(() => checkUrl("file:///etc/passwd", true)).toThrow(/use https/);
	});

	it("refuses a name when any address it resolves to is private", async () => {
		answers.set("inside.example.com", [
			{ address: "93.184.215.14", family: 4 },
			{ address: "10.0.0.8", family: 4 },
		]);
		await expect(
			createFetch(false)("https://inside.example.com/"),
		).rejects.toThrow(
			"inside.example.com is at 10.0.0.8, a private or local address",
		);
	});
});

describe("saml-idp requests: a server that misbehaves", () => {
	it("does not follow a redirect", async () => {
		const seen: string[] = [];
		const url = await serve((req, res) => {
			seen.push(req.url ?? "");
			res.writeHead(302, { location: "/elsewhere" }).end();
		});
		await expect(getMetadata(new URL(url), true)).rejects.toThrow(
			"HTTP 302 redirect (not followed)",
		);
		expect(seen).toEqual(["/"]);
	});

	it("stops reading a document that is too large", async () => {
		const url = await serve((_req, res) => {
			const chunk = Buffer.alloc(256 * 1024, " ");
			const send = () => {
				while (!res.destroyed && res.write(chunk));
			};
			res.on("drain", send);
			send();
		});
		await expect(getMetadata(new URL(url), true)).rejects.toThrow(
			"larger than 1048576 bytes",
		);
	});

	it.each([
		["hangs up", "", /closed|hang up|ECONNRESET/],
		[
			"switches protocols",
			"HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: x\r\n\r\n",
			/closed|hang up/,
		],
	])("reports a server that %s", async (_, answer, reason) => {
		const url = await serve((req) => {
			req.socket.end(answer);
		});
		await expect(getMetadata(new URL(url), true)).rejects.toThrow(reason);
	});
});

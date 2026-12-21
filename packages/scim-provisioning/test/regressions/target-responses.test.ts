// What a target answers is read with care: a response body is read up to a cap (1 MiB, or 16 MiB
// for a list), never whole, so a target (or something answering for it) can't make the server buffer an endless
// body; text from a target (a SCIM `detail`, a redirect's `Location`) reaches logs and the stored
// `lastError` without control characters or line and paragraph separators, so it can't forge log
// lines; and the `onFailure` hook's timeout is cleared once the hook answers.
import { afterEach, describe, expect, it, vi } from "vitest";
import { credentials, forgetTokens } from "../../src/credentials";
import { entraIdClient } from "../../src/entra";
import { googleWorkspaceClient } from "../../src/google";
import {
	MAX_LIST_RESPONSE_BYTES,
	MAX_RESPONSE_BYTES,
	targetText,
} from "../../src/http";
import {
	isScimError,
	SCIM_USER_SCHEMA,
	scimClient,
} from "../../src/scim-client";
import type { ScimUser } from "../../src/scim-client";
import type { DeliveryFailure } from "../../src/types";
import { webhookClient } from "../../src/webhook";
import { createHost } from "../support/host";
import { mockGoogle } from "../support/mock-google";

afterEach(() => forgetTokens());

const ada: ScimUser = {
	schemas: [SCIM_USER_SCHEMA],
	externalId: "user-1",
	userName: "ada@example.com",
	name: { givenName: "Ada", familyName: "Lovelace" },
	displayName: "Ada Lovelace",
	emails: [{ value: "ada@example.com", primary: true }],
	active: true,
};

/** A body (8 MiB unless said), made as it's read: `pulled` says how much of it was asked for. */
function endless(
	status: number,
	headers: Record<string, string> = {},
	total = 8 * 1024 * 1024,
) {
	const read = { pulled: 0 };
	const chunk = new Uint8Array(64 * 1024).fill(0x20);
	const body = new ReadableStream<Uint8Array>({
		pull(controller) {
			if (read.pulled >= total) return controller.close();
			read.pulled += chunk.byteLength;
			controller.enqueue(chunk);
		},
	});
	return { read, response: new Response(body, { status, headers }) };
}

const failure = (p: Promise<unknown>) =>
	p.then(
		() => {
			throw new Error("expected a failure");
		},
		(e: unknown) => e as Error & { status: number | null; retryable: boolean },
	);

/**
 * No C0 or C1 control character, no line or paragraph separator, and no bidirectional control
 * (ALM, LRM, RLM, the embeddings and overrides, the isolates): text that reorders what's around it.
 */
const UNSAFE =
	// oxlint-disable-next-line no-control-regex -- matching control characters is the point
	/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/;

describe("response bodies are read up to a cap", () => {
	it("a SCIM app's success answer over the cap fails the request, retried, without reading it all", async () => {
		const { read, response } = endless(201, {
			"content-type": "application/scim+json",
		});
		const e = await failure(
			scimClient({
				url: "https://scim.example/v2",
				token: "t",
				fetch: async () => response,
			}).create(ada),
		);
		expect(e.message).toMatch(
			new RegExp(`larger than ${MAX_RESPONSE_BYTES} bytes`),
		);
		// Retried with backoff, like a wrong URL: a create may have happened, so its pending link stays.
		expect(e.retryable).toBe(true);
		// No status: the app's answer was never read, so it can't be said to have refused anything.
		expect(e.status).toBeNull();
		expect(read.pulled).toBeLessThan(2 * MAX_RESPONSE_BYTES);
	});

	it("a SCIM app's error answer over the cap keeps its status's handling, without its body", async () => {
		const { read, response } = endless(503);
		const e = await failure(
			scimClient({
				url: "https://scim.example/v2",
				token: "t",
				fetch: async () => response,
			}).create(ada),
		);
		expect(e).toMatchObject({ status: 503, retryable: true });
		expect(e.message).toMatch(/^POST \/Users: 503/);
		expect(read.pulled).toBeLessThan(2 * MAX_RESPONSE_BYTES);
	});

	it("Google's answer over the cap", async () => {
		const google = await mockGoogle();
		let read = { pulled: 0 };
		const client = googleWorkspaceClient({
			id: "gw",
			type: "google-workspace",
			url: google.url,
			fetch: async (input, init) => {
				if (!String(input).startsWith(google.url))
					return google.fetch(input, init);
				const big = endless(200, { "content-type": "application/json" });
				read = big.read;
				return big.response;
			},
			google: {
				clientEmail: google.clientEmail,
				privateKey: google.privateKey,
				adminEmail: google.admin,
				tokenUrl: google.tokenUrl,
			},
		});
		const e = await failure(client.findByUserName("bo@example.com"));
		expect(e.message).toMatch(/larger than/);
		expect(e.retryable).toBe(true);
		expect(e.status).toBeNull();
		expect(read.pulled).toBeGreaterThan(0);
		expect(read.pulled).toBeLessThan(2 * MAX_RESPONSE_BYTES);
	});

	it("Microsoft Graph's answer over the cap", async () => {
		let read = { pulled: 0 };
		const client = entraIdClient({
			id: "e",
			type: "entra-id",
			url: "https://graph.microsoft.com/v1.0",
			entra: {
				tenantId: "00000000-0000-4000-8000-000000000001",
				clientId: "c",
				clientSecret: "s",
			},
			fetch: async (input) => {
				if (String(input).includes("/oauth2/"))
					return Response.json({
						access_token: "graph-token",
						token_type: "Bearer",
						expires_in: 3600,
					});
				// A lookup by filter is a list: its cap is the list's.
				const big = endless(
					200,
					{ "content-type": "application/json" },
					3 * MAX_LIST_RESPONSE_BYTES,
				);
				read = big.read;
				return big.response;
			},
		});
		const e = await failure(client.findByUserName("bo@example.com"));
		expect(e.message).toMatch(
			new RegExp(`larger than ${MAX_LIST_RESPONSE_BYTES} bytes`),
		);
		expect(e.retryable).toBe(true);
		expect(e.status).toBeNull();
		expect(read.pulled).toBeGreaterThan(MAX_LIST_RESPONSE_BYTES);
		expect(read.pulled).toBeLessThan(2 * MAX_LIST_RESPONSE_BYTES);
	});

	it("a list over 1 MiB, such as a page of a thousand users, is still read", async () => {
		const users = Array.from({ length: 1000 }, (_, i) => ({
			id: `u${i}`,
			userName: `user${i}@example.com`,
			active: true,
			// About 2 KiB a user, as a user with its Enterprise attributes can be.
			displayName: "x".repeat(2000),
		}));
		const body = JSON.stringify({ totalResults: 1000, Resources: users });
		expect(body.length).toBeGreaterThan(MAX_RESPONSE_BYTES);
		const page = await scimClient({
			url: "https://scim.example/v2",
			token: "t",
			fetch: async () =>
				new Response(body, {
					headers: { "content-type": "application/scim+json" },
				}),
		}).listUsers(null, 1000);
		expect(page.users).toHaveLength(1000);
	});

	it("a token endpoint's answer over the cap", async () => {
		const { read, response } = endless(200, {
			"content-type": "application/json",
		});
		const creds = credentials(
			{
				type: "oauth2",
				tokenUrl: "https://login.example/token",
				clientId: "c",
				clientSecret: "s",
			},
			{ fetch: async () => response },
		);
		const e = await failure(creds.headers());
		expect(e.message).toMatch(/^token request to login\.example: 200/);
		expect(e.message).toMatch(/larger than/);
		expect(e.retryable).toBe(true);
		expect(e.status).toBeNull();
		expect(read.pulled).toBeLessThan(2 * MAX_RESPONSE_BYTES);
	});

	it("a webhook receiver's error answer over the cap keeps its status's handling", async () => {
		const { read, response } = endless(500);
		const e = await failure(
			webhookClient({
				id: "hook",
				type: "webhook",
				url: "https://hooks.example/x",
				secret: "x".repeat(32),
				fetch: async () => response,
			}).create(ada),
		);
		expect(e).toMatchObject({ status: 500, retryable: true });
		expect(read.pulled).toBeLessThan(2 * MAX_RESPONSE_BYTES);
	});
});

describe("a connection that drops while the body is read", () => {
	const broken = () =>
		new Response(
			new ReadableStream<Uint8Array>({
				start(controller) {
					controller.enqueue(new TextEncoder().encode('{"id":"'));
					controller.error(new TypeError("terminated"));
				},
			}),
			{ status: 201, headers: { "content-type": "application/json" } },
		);

	it("is retried like any other network error, with backoff, and the create's pending link stays", async () => {
		const h = await createHost({
			retry: { maxAttempts: 1, baseDelayMs: 1000 },
		});
		h.app.failOn("POST", /^\/Users$/, { brokenBody: true });
		const u = await h.user("Ada Lovelace");
		const [job] = await h.jobs();
		expect(job).toMatchObject({
			userId: u.id,
			failed: false,
			lastStatus: null,
			lastError: expect.stringContaining("POST /Users"),
		});
		expect(new Date(job!.nextAttemptAt as Date).getTime()).toBeGreaterThan(
			Date.now(),
		);
		expect(await h.links()).toEqual([
			expect.objectContaining({ userId: u.id, remoteId: "" }),
		]);
	});

	it("at Google and at Microsoft Graph, too", async () => {
		const google = await mockGoogle();
		const g = await failure(
			googleWorkspaceClient({
				id: "gw",
				type: "google-workspace",
				url: google.url,
				fetch: async (input, init) =>
					String(input).startsWith(google.url)
						? broken()
						: google.fetch(input, init),
				google: {
					clientEmail: google.clientEmail,
					privateKey: google.privateKey,
					adminEmail: google.admin,
					tokenUrl: google.tokenUrl,
				},
			}).findByUserName("bo@example.com"),
		);
		const m = await failure(
			entraIdClient({
				id: "e",
				type: "entra-id",
				url: "https://graph.microsoft.com/v1.0",
				entra: {
					tenantId: "00000000-0000-4000-8000-000000000001",
					clientId: "c",
					clientSecret: "s",
				},
				fetch: async (input) =>
					String(input).includes("/oauth2/")
						? Response.json({
								access_token: "graph-token",
								token_type: "Bearer",
								expires_in: 3600,
							})
						: broken(),
			}).findByUserName("bo@example.com"),
		);
		for (const e of [g, m]) {
			expect(isScimError(e)).toBe(true);
			expect(e).toMatchObject({ status: null, retryable: true });
			expect(e.message).toContain("terminated");
		}
	});
});

describe("text from a target is cleaned before it's logged or stored", () => {
	const forged =
		"refused\r\n[scim] forged line\u2028\u2029\u001b[2J\u0085\u0000 end";

	it("a SCIM error's detail", async () => {
		const e = await failure(
			scimClient({
				url: "https://scim.example/v2",
				token: "t",
				fetch: async () => Response.json({ detail: forged }, { status: 400 }),
			}).create(ada),
		);
		expect(e.message).not.toMatch(UNSAFE);
		expect(e.message).toContain("refused");
		expect(e.message).toContain("[scim] forged line");
	});

	it("a redirect's Location", async () => {
		const e = await failure(
			scimClient({
				url: "https://scim.example/v2",
				token: "t",
				fetch: async () =>
					new Response(null, {
						status: 302,
						headers: {
							location: "https://elsewhere.example/\u001b[31mred\u0085",
						},
					}),
			}).create(ada),
		);
		expect(e.message).toMatch(
			/redirected \(302\) to https:\/\/elsewhere\.example\//,
		);
		expect(e.message).not.toMatch(UNSAFE);
	});

	it("Google's and Graph's error messages, and a webhook receiver's answer", async () => {
		const google = await mockGoogle();
		const g = await failure(
			googleWorkspaceClient({
				id: "gw",
				type: "google-workspace",
				url: google.url,
				fetch: async (input, init) =>
					String(input).startsWith(google.url)
						? Response.json(
								{ error: { code: 400, message: forged } },
								{ status: 400 },
							)
						: google.fetch(input, init),
				google: {
					clientEmail: google.clientEmail,
					privateKey: google.privateKey,
					adminEmail: google.admin,
					tokenUrl: google.tokenUrl,
				},
			}).findByUserName("bo@example.com"),
		);
		const m = await failure(
			entraIdClient({
				id: "e",
				type: "entra-id",
				url: "https://graph.microsoft.com/v1.0",
				entra: {
					tenantId: "00000000-0000-4000-8000-000000000001",
					clientId: "c",
					clientSecret: "s",
				},
				fetch: async (input) =>
					String(input).includes("/oauth2/")
						? Response.json({
								access_token: "graph-token",
								token_type: "Bearer",
								expires_in: 3600,
							})
						: Response.json(
								{ error: { code: "Request_BadRequest", message: forged } },
								{ status: 400 },
							),
			}).findByUserName("bo@example.com"),
		);
		const w = await failure(
			webhookClient({
				id: "hook",
				type: "webhook",
				url: "https://hooks.example/x",
				secret: "x".repeat(32),
				fetch: async () => new Response(forged, { status: 400 }),
			}).create(ada),
		);
		for (const e of [g, m, w]) {
			expect(e.message).toContain("[scim] forged line");
			expect(e.message).not.toMatch(UNSAFE);
		}
	});

	it("bidirectional controls in a SCIM error's detail are removed", async () => {
		const e = await failure(
			scimClient({
				url: "https://scim.example/v2",
				token: "t",
				fetch: async () =>
					Response.json(
						{
							detail:
								"refused \u202egnp.exe\u202c for \u2066admin\u2069 \u061c\u200e\u200f\u202a\u202b\u202d\u2067\u2068 end",
						},
						{ status: 400 },
					),
			}).create(ada),
		);
		expect(e.message).not.toMatch(UNSAFE);
		expect(e.message).toContain("refused gnp.exe for admin  end");
	});

	it("the length cut never splits a character in two", () => {
		// 299 letters, then a character outside the BMP (two UTF-16 units) across the 300th place.
		const text = `${"a".repeat(299)}\u{1F600}tail`;
		const cut = targetText(text, 300);
		expect(cut).toBe(`${"a".repeat(299)}\u{1F600}`);
		expect(cut.isWellFormed()).toBe(true);
		expect(targetText("\u{1F600}\u{1F600}", 1)).toBe("\u{1F600}");
	});

	it("the job's lastError and what onFailure is told", async () => {
		const failures: DeliveryFailure[] = [];
		const h = await createHost({
			retry: { maxAttempts: 1, baseDelayMs: 0 },
			onFailure: (f) => {
				failures.push(f);
			},
		});
		h.app.fail({ status: 400, detail: forged });
		await h.user("Ada Lovelace");
		const [job] = (await h.jobs()) as { lastError: string }[];
		expect(job?.lastError).toContain("[scim] forged line");
		expect(job?.lastError).not.toMatch(UNSAFE);
		expect(failures).toHaveLength(1);
		expect(failures[0]?.error).toBe(job?.lastError);
	});
});

it("the onFailure hook's timeout is cleared once the hook answers", async () => {
	vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
	try {
		let told = 0;
		const h = await createHost({
			retry: { maxAttempts: 1, baseDelayMs: 0 },
			onFailure: () => {
				told++;
			},
		});
		h.app.fail({ status: 400 });
		await h.user("Ada Lovelace");
		expect(told).toBe(1);
		// Nothing left waiting: a timer left behind would hold a worker (or a process) open for 5 s.
		expect(vi.getTimerCount()).toBe(0);
	} finally {
		vi.useRealTimers();
	}
});

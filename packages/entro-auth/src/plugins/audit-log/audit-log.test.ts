import type { EntroAuthPlugin } from "@entro-auth/core";
import { createAuthEndpoint, createAuthMiddleware } from "@entro-auth/core/api";
import {
	runWithRequestState,
	runWithTransaction,
} from "@entro-auth/core/context";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as z from "zod";
import { convertSetCookieToCookie } from "../../test-utils/headers";
import { getTestInstance } from "../../test-utils/test-instance";
import { accountEvents } from "../account-events";
import { admin } from "../admin";
import { organization } from "../organization";
import type { AuditLogRow } from ".";
import {
	AUDIT_LOG_ERROR_CODES,
	AUDIT_WRITE_WAIT_MS,
	auditLog,
	auditLogClient,
	storedPayload,
} from ".";

const PASSWORD = "a-password-for-the-trail";
const VISITOR = {
	"user-agent": "Audit-Test/1.0",
	"x-forwarded-for": "203.0.113.9",
};

async function setup(
	options: {
		auditLog?: Parameters<typeof auditLog>[0];
		/** Plugins listed before the audit log. */
		before?: NonNullable<Parameters<typeof getTestInstance>[0]>["plugins"];
		plugins?: NonNullable<Parameters<typeof getTestInstance>[0]>["plugins"];
		advanced?: NonNullable<Parameters<typeof getTestInstance>[0]>["advanced"];
	} = {},
) {
	const instance = await getTestInstance(
		{
			advanced: options.advanced,
			plugins: [
				...(options.before ?? []),
				admin(),
				organization(),
				auditLog(options.auditLog),
				...(options.plugins ?? []),
			],
		},
		{ clientOptions: { plugins: [auditLogClient()] } },
	);
	const context = await instance.auth.$context;
	const rows = () =>
		context.adapter.findMany<AuditLogRow>({
			model: "auditLog",
			sortBy: { field: "orderKey", direction: "asc" },
			limit: 10_000,
		});
	const signUp = async (email: string) => {
		const { user } = await instance.auth.api.signUpEmail({
			body: { email, password: PASSWORD, name: email.split("@")[0]! },
		});
		const { headers } = await instance.signInWithUser(email, PASSWORD);
		return { user, headers };
	};
	return { ...instance, context, rows, signUp };
}

describe("audit log", () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	describe("records", () => {
		it("each event with its actor, its subject, the address and the user agent", async () => {
			const { auth, rows, signUp } = await setup();
			const { user, headers } = await signUp("ada@example.com");
			for (const [name, value] of Object.entries(VISITOR)) {
				headers.set(name, value);
			}

			await auth.api.updateUser({ headers, body: { name: "Ada L." } });

			const updated = (await rows()).filter(
				(row) => row.type === "user.updated" && row.userId === user.id,
			);
			expect(updated).toHaveLength(1);
			expect(updated[0]).toMatchObject({
				userId: user.id,
				actorId: user.id,
				ipAddress: "203.0.113.9",
				userAgent: "Audit-Test/1.0",
			});
			expect(JSON.parse(updated[0]!.payload)).toEqual({ fields: "name" });
			// The sign-up and the sign-in before it.
			expect((await rows()).map((row) => row.type)).toEqual(
				expect.arrayContaining(["user.signed_up", "session.created"]),
			);
		});

		it("names the impersonating administrator", async () => {
			const { auth, context, rows, signUp } = await setup();
			const boss = await signUp("boss@example.com");
			await context.internalAdapter.updateUser(boss.user.id, { role: "admin" });
			const target = await signUp("target@example.com");
			const impersonating = await auth.api.impersonateUser({
				headers: boss.headers,
				body: { userId: target.user.id },
				asResponse: true,
			});
			const asTarget = convertSetCookieToCookie(impersonating.headers);

			await auth.api.updateUser({
				headers: asTarget,
				body: { name: "Changed" },
			});

			const row = (await rows()).find(
				(entry) =>
					entry.type === "user.updated" && entry.userId === target.user.id,
			);
			expect(row).toMatchObject({
				actorId: target.user.id,
				impersonatorId: boss.user.id,
			});
		});

		it("names the agent a request was authenticated as", async () => {
			// What the agent-auth plugin leaves on the context, without it.
			const agentStandIn = {
				id: "agent-stand-in",
				hooks: {
					before: [
						{
							matcher: () => true,
							handler: createAuthMiddleware(async (ctx) => {
								if (ctx.headers?.get("x-agent") !== "agent_1") return;
								(ctx.context as { agentSession?: unknown }).agentSession = {
									agentId: "agent_1",
								};
								return { context: ctx };
							}),
						},
					],
				},
			};
			const { auth, rows, signUp } = await setup({ plugins: [agentStandIn] });
			const { user, headers } = await signUp("agent@example.com");
			headers.set("x-agent", "agent_1");

			await auth.api.updateUser({ headers, body: { name: "By agent" } });

			const row = (await rows()).find(
				(entry) => entry.type === "user.updated" && entry.userId === user.id,
			);
			expect(row?.agentId).toBe("agent_1");
		});

		it("keeps no address when IP tracking is off", async () => {
			const { auth, rows, signUp } = await setup({
				advanced: { ipAddress: { disableIpTracking: true } },
			});
			const { headers } = await signUp("noip@example.com");
			headers.set("x-forwarded-for", "203.0.113.9");

			await auth.api.updateUser({ headers, body: { name: "No IP" } });

			const all = await rows();
			expect(all.length).toBeGreaterThan(0);
			expect(all.every((row) => row.ipAddress == null)).toBe(true);
		});

		it("never stores a password, its hash or a token", async () => {
			const { auth, context, rows, signUp } = await setup();
			const { user, headers } = await signUp("secret@example.com");
			const changed = await auth.api.changePassword({
				headers,
				body: {
					currentPassword: PASSWORD,
					newPassword: `${PASSWORD}-new`,
					revokeOtherSessions: true,
				},
			});
			const account = await context.internalAdapter.findCredentialAccount(
				user.id,
			);

			const stored = JSON.stringify(await rows());
			expect(stored).toContain("user.password_changed");
			expect(stored).not.toContain(PASSWORD);
			expect(stored).not.toContain(account!.password!);
			expect(stored).not.toContain(changed.token!);
		});
	});

	describe("writing", () => {
		it("records all 60 events of 30 concurrent sign-ups when each audit insert is delayed 40 ms", async () => {
			const { auth, context, rows } = await setup();
			// Each audit write takes a while, as on a busy database.
			const write = context.adapter.create.bind(context.adapter);
			vi.spyOn(context.adapter, "create").mockImplementation(async (query) => {
				if (query.model === "auditLog") {
					await new Promise((resolve) => setTimeout(resolve, 40));
				}
				return write(query);
			});
			const before = (await rows()).length;

			await Promise.all(
				Array.from({ length: 30 }, (_, index) =>
					auth.api.signUpEmail({
						body: {
							email: `crowd-${index}@example.com`,
							password: PASSWORD,
							name: `Crowd ${index}`,
						},
					}),
				),
			);

			// A sign-up and its session for each: none lost.
			const written = (await rows()).slice(before);
			expect(
				written.filter((row) => row.type === "user.signed_up"),
			).toHaveLength(30);
			expect(
				written.filter((row) => row.type === "session.created"),
			).toHaveLength(30);
		});

		it("logs a row the database refused, with its type and cause, and the request still succeeds", async () => {
			const logs: { level: string; message: string; args: unknown[] }[] = [];
			const instance = await getTestInstance(
				{
					plugins: [auditLog()],
					logger: {
						level: "error",
						log: (level, message, ...args) => {
							logs.push({ level, message, args });
						},
					},
				},
				{ disableTestUser: true },
			);
			const context = await instance.auth.$context;
			const write = context.adapter.create.bind(context.adapter);
			vi.spyOn(context.adapter, "create").mockImplementation(async (query) => {
				if (query.model === "auditLog") {
					throw new Error("the audit table is gone");
				}
				return write(query);
			});

			// Sign-up writes in a transaction.
			const { user } = await instance.auth.api.signUpEmail({
				body: { email: "kept@example.com", password: PASSWORD, name: "Kept" },
			});

			expect(user.id).toBeTruthy();
			const refused = logs.filter(
				(entry) =>
					entry.level === "error" &&
					entry.message.includes("user.signed_up") &&
					entry.args.some((arg) =>
						String(arg).includes("the audit table is gone"),
					),
			);
			expect(refused).toHaveLength(1);
		});

		it("stores a ban reason of 600 emoji cut to 512 and a 606-character user agent cut to 512, Unicode intact", async () => {
			const { auth, client, context, signUp } = await setup();
			const boss = await signUp("boss@example.com");
			await context.internalAdapter.updateUser(boss.user.id, { role: "admin" });
			const target = await signUp("target@example.com");
			const reason = "🛑".repeat(600);
			const agent = `Agënt/${"x".repeat(600)}`;
			boss.headers.set("user-agent", agent);

			await auth.api.banUser({
				headers: boss.headers,
				body: { userId: target.user.id, banReason: reason },
			});

			const page = await client.auditLog.list({
				query: { type: "user.banned" },
				fetchOptions: { headers: boss.headers },
			});
			const [banned] = page.data?.entries ?? [];
			expect(banned?.payload.reason).toBe("🛑".repeat(512));
			expect(banned?.userAgent).toBe(agent.slice(0, 512));
		});
	});

	describe("another plugin's failing after hook", () => {
		const failingFor = (userId: () => string) => ({
			id: "failing-after-hook",
			init: () => ({
				options: {
					databaseHooks: {
						user: {
							update: {
								after: async (user: { id: string }) => {
									if (user.id === userId()) {
										throw new Error("the other plugin failed");
									}
								},
							},
						},
					},
				},
			}),
		});

		it("in a transaction, loses neither write's row nor event, and the caller gets its error", async () => {
			const RECEIVER = "https://api.receiver.test/independent";
			const sent: string[] = [];
			const realFetch = globalThis.fetch;
			vi.stubGlobal(
				"fetch",
				async (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
					const url = input instanceof Request ? input.url : String(input);
					if (url !== RECEIVER) return realFetch(input, init);
					sent.push(String(init?.body));
					return new Response(null, { status: 200 });
				},
			);
			let failOn = "";
			try {
				const { rows, context, auth } = await setup({
					plugins: [
						accountEvents({
							url: RECEIVER,
							secret: `whsec_${btoa("independent-hooks")}`,
							events: ["user.updated"],
						}),
					],
					// Listed first, so its hook runs before theirs.
					before: [failingFor(() => failOn)],
				});
				const make = async (email: string) =>
					(
						await auth.api.signUpEmail({
							body: { email, password: PASSWORD, name: "P" },
						})
					).user.id;
				const a = await make("a@example.com");
				const b = await make("b@example.com");
				failOn = a;

				await expect(
					runWithRequestState(new WeakMap(), () =>
						runWithTransaction(context.adapter, async () => {
							await context.internalAdapter.updateUser(a, { name: "A" });
							await context.internalAdapter.updateUser(b, { name: "B" });
						}),
					),
				).rejects.toThrow("the other plugin failed");

				const updated = (await rows())
					.filter((row) => row.type === "user.updated")
					.map((row) => row.userId);
				expect(updated).toEqual([a, b]);
				expect(
					sent
						.map(
							(body) => JSON.parse(body) as { data: { user: { id: string } } },
						)
						.map((event) => event.data.user.id),
				).toEqual([a, b]);
			} finally {
				vi.unstubAllGlobals();
			}
		});

		it("outside a transaction, with auditLog() listed last, still records the write, and the caller gets its error", async () => {
			let failOn = "";
			const { rows, context, auth } = await setup({
				before: [failingFor(() => failOn)],
			});
			const { user } = await auth.api.signUpEmail({
				body: { email: "last@example.com", password: PASSWORD, name: "L" },
			});
			failOn = user.id;

			await expect(
				context.internalAdapter.updateUser(user.id, { name: "Changed" }),
			).rejects.toThrow("the other plugin failed");

			expect(
				(await rows()).filter(
					(row) => row.type === "user.updated" && row.userId === user.id,
				),
			).toHaveLength(1);
		});
	});

	describe("waiting for a write", () => {
		it("stops waiting for a hung insert after the bound, and the row still appears when it completes", async () => {
			const warnings: string[] = [];
			const instance = await getTestInstance(
				{
					plugins: [auditLog()],
					logger: {
						level: "warn",
						log: (level, message) => {
							if (level === "warn") warnings.push(message);
						},
					},
				},
				{ disableTestUser: true },
			);
			const context = await instance.auth.$context;
			await instance.auth.api.signUpEmail({
				body: { email: "hung@example.com", password: PASSWORD, name: "Hung" },
			});
			const write = context.adapter.create.bind(context.adapter);
			let release = () => {};
			const released = new Promise<void>((resolve) => {
				release = resolve;
			});
			vi.spyOn(context.adapter, "create").mockImplementation(async (query) => {
				// The table is locked: the insert waits until it is released.
				if (query.model === "auditLog") await released;
				return write(query);
			});
			const count = () =>
				context.adapter.count({
					model: "auditLog",
					where: [{ field: "type", value: "session.created" }],
				});
			const before = await count();

			const started = Date.now();
			await instance.auth.api.signInEmail({
				body: { email: "hung@example.com", password: PASSWORD },
			});
			const waited = Date.now() - started;

			expect(waited).toBeLessThan(AUDIT_WRITE_WAIT_MS + 500);
			expect(
				warnings.some((message) => message.includes("session.created")),
			).toBe(true);
			expect(await count()).toBe(before);
			release();
			await vi.waitFor(async () => expect(await count()).toBe(before + 1));
		});
	});

	describe("a payload too long to store", () => {
		it("cuts each long value and says so, keeping valid JSON", () => {
			const stored = storedPayload({
				fields: "f".repeat(5000),
				role: "member",
			});

			const parsed: unknown = JSON.parse(stored);
			expect(stored.length).toBeLessThanOrEqual(4000);
			expect(parsed).toEqual({
				fields: "f".repeat(256),
				role: "member",
				truncated: true,
			});
		});

		it("keeps only the marker when cutting each value is not enough", () => {
			const stored = storedPayload(
				Object.fromEntries(
					Array.from({ length: 30 }, (_, index) => [
						`key${index}`,
						"v".repeat(300),
					]),
				),
			);

			expect(JSON.parse(stored)).toEqual({ truncated: true });
		});
	});

	describe("retention", () => {
		it("refuses a retention that is not a whole number of days, 1 or more", () => {
			expect(() => auditLog({ retentionDays: 0.5 })).toThrow(/retentionDays/);
			expect(() => auditLog({ retentionDays: 0 })).toThrow(/retentionDays/);
			expect(() => auditLog({ retentionDays: 1 })).not.toThrow();
		});

		it("deletes the entries older than the retention and answers how many", async () => {
			const { auth, rows, signUp } = await setup({
				auditLog: { retentionDays: 30 },
			});
			await signUp("old@example.com");
			const old = await rows();

			vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
			vi.setSystemTime(Date.now() + 31 * 86_400_000);
			await signUp("new@example.com");
			const before = await rows();

			expect(await auth.api.pruneAuditLog({})).toEqual({ deleted: old.length });
			const left = await rows();
			expect(left.map((row) => row.id)).toEqual(
				before.slice(old.length).map((row) => row.id),
			);
		});

		it("deletes nothing without a retention", async () => {
			const { auth, rows, signUp } = await setup();
			await signUp("kept@example.com");
			const count = (await rows()).length;
			vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
			vi.setSystemTime(Date.now() + 3650 * 86_400_000);

			expect(await auth.api.pruneAuditLog({})).toEqual({ deleted: 0 });
			expect(await rows()).toHaveLength(count);
		});
	});

	describe("reading under a collation that ignores case", () => {
		it("stops reading when a filter in another case matches rows that are not the reader's", async () => {
			const instance = await getTestInstance(
				{ plugins: [auditLog()] },
				{ disableTestUser: true, testWith: "mysql" },
			);
			const { adapter } = await instance.auth.$context;
			const at = Date.now();
			for (let index = 0; index < 120; index++) {
				const occurredAt = new Date(at - index * 1000);
				await adapter.create({
					model: "auditLog",
					data: {
						type: "session.created",
						occurredAt,
						orderKey: `${occurredAt.toISOString()}~${index.toString(16).padStart(36, "0")}`,
						userId: "twin-reader",
						payload: "{}",
					},
				});
			}
			const reads = vi.spyOn(adapter, "findMany");
			// MySQL finds every row for this id, and none of them is its own.
			const other = await instance.auth.api.listAuditLog({
				query: { userId: "TWIN-READER", limit: 1 },
			});
			expect(other).toEqual({ entries: [], nextCursor: null });
			const made = reads.mock.calls.filter(
				([query]) => query.model === "auditLog",
			).length;
			// Each read took two rows and kept none: without a bound it is 60.
			expect(made).toBeGreaterThan(1);
			expect(made).toBeLessThanOrEqual(20);
			reads.mockRestore();

			const own = await instance.auth.api.listAuditLog({
				query: { userId: "twin-reader", limit: 5 },
			});
			expect(own.entries).toHaveLength(5);
			expect(own.nextCursor).not.toBeNull();
		});
	});

	describe("reading", () => {
		async function world(options?: Parameters<typeof auditLog>[0]) {
			const instance = await setup({ auditLog: options });
			const { auth, context, signUp } = instance;
			const boss = await signUp("boss@example.com");
			await context.internalAdapter.updateUser(boss.user.id, { role: "admin" });
			const alice = await signUp("alice@example.com");
			const bob = await signUp("bob@example.com");
			const carol = await signUp("carol@example.com");
			// Alice owns A, with Bob in it; Carol owns B.
			const a = await auth.api.createOrganization({
				headers: alice.headers,
				body: { name: "A", slug: "org-a" },
			});
			await auth.api.addMember({
				body: { userId: bob.user.id, organizationId: a!.id, role: "member" },
			});
			const b = await auth.api.createOrganization({
				headers: carol.headers,
				body: { name: "B", slug: "org-b" },
			});
			await auth.api.updateUser({
				headers: bob.headers,
				body: { name: "Bobby" },
			});
			return { ...instance, boss, alice, bob, carol, a: a!.id, b: b!.id };
		}

		it("server code reads every entry", async () => {
			const { auth, alice, bob } = await world();

			const page = await auth.api.listAuditLog({ query: { limit: 200 } });

			const users = new Set(page.entries.map((entry) => entry.userId));
			expect(users).toContain(alice.user.id);
			expect(users).toContain(bob.user.id);
		});

		it("a user reads their own entries, and only those", async () => {
			const { client, bob } = await world();

			const own = await client.auditLog.list({
				query: { limit: 200 },
				fetchOptions: { headers: bob.headers },
			});

			expect(own.error).toBeNull();
			expect(own.data?.entries.length).toBeGreaterThan(0);
			expect(
				own.data?.entries.every((entry) => entry.userId === bob.user.id),
			).toBe(true);
			expect(own.data?.entries.map((entry) => entry.type)).toContain(
				"user.updated",
			);
		});

		it("a user cannot read another user's entries", async () => {
			const { client, alice, bob } = await world();

			const other = await client.auditLog.list({
				query: { userId: alice.user.id },
				fetchOptions: { headers: bob.headers },
			});

			expect(other.error?.status).toBe(403);
			expect(other.error?.code).toBe(
				AUDIT_LOG_ERROR_CODES.NOT_ALLOWED_TO_READ_AUDIT_LOG.code,
			);
		});

		it("a request without a session reads nothing, over HTTP or forwarded by server code", async () => {
			const { auth, client } = await world();

			const anonymous = await client.auditLog.list({ query: {} });
			expect(anonymous.error?.status).toBe(401);
			await expect(
				auth.api.listAuditLog({ headers: new Headers(VISITOR), query: {} }),
			).rejects.toMatchObject({ statusCode: 401 });
		});

		it("an administrator reads everyone's entries", async () => {
			const { client, boss, alice, bob } = await world();

			const all = await client.auditLog.list({
				query: { limit: 200 },
				fetchOptions: { headers: boss.headers },
			});
			const aliceOnly = await client.auditLog.list({
				query: { userId: alice.user.id },
				fetchOptions: { headers: boss.headers },
			});

			const users = new Set(all.data?.entries.map((entry) => entry.userId));
			expect(users).toContain(alice.user.id);
			expect(users).toContain(bob.user.id);
			expect(aliceOnly.data?.entries.length).toBeGreaterThan(0);
			expect(
				aliceOnly.data?.entries.every(
					(entry) => entry.userId === alice.user.id,
				),
			).toBe(true);
		});

		it("an organization's owner reads that organization's entries", async () => {
			const { client, alice, bob, a } = await world();

			const page = await client.auditLog.list({
				query: { organizationId: a },
				fetchOptions: { headers: alice.headers },
			});

			expect(page.error).toBeNull();
			expect(
				page.data?.entries.every((entry) => entry.organizationId === a),
			).toBe(true);
			expect(
				page.data?.entries.map((entry) => [entry.type, entry.userId]),
			).toEqual(
				expect.arrayContaining([
					["organization.member_added", alice.user.id],
					["organization.member_added", bob.user.id],
				]),
			);
		});

		it("an organization's administrator reads that organization's entries", async () => {
			const { auth, client, alice, bob, a } = await world();
			const members = await auth.api.listMembers({
				headers: alice.headers,
				query: { organizationId: a },
			});
			const bobs = members.members.find(
				(entry) => entry.userId === bob.user.id,
			);
			await auth.api.updateMemberRole({
				headers: alice.headers,
				body: { memberId: bobs!.id, role: "admin", organizationId: a },
			});

			const page = await client.auditLog.list({
				query: { organizationId: a },
				fetchOptions: { headers: bob.headers },
			});

			expect(page.error).toBeNull();
			expect(page.data?.entries.map((entry) => entry.type)).toContain(
				"organization.member_role_changed",
			);
			expect(
				page.data?.entries.every((entry) => entry.organizationId === a),
			).toBe(true);
		});

		it("an organization's owner cannot read another organization's entries", async () => {
			const { client, alice, b } = await world();

			const other = await client.auditLog.list({
				query: { organizationId: b },
				fetchOptions: { headers: alice.headers },
			});

			expect(other.error?.status).toBe(403);
		});

		it("a user sees that someone else acted on their account, but not who, nor from where", async () => {
			const { auth, client, boss, bob } = await world();
			await auth.api.setRole({
				headers: boss.headers,
				body: { userId: bob.user.id, role: "user" },
			});

			const own = await client.auditLog.list({
				query: { type: "user.updated", limit: 200 },
				fetchOptions: { headers: bob.headers },
			});
			const byBoss = own.data?.entries.find((entry) => entry.actor === "other");
			const byBob = own.data?.entries.find((entry) => entry.actor === "self");

			expect(byBoss).toMatchObject({
				userId: bob.user.id,
				actorId: null,
				impersonatorId: null,
				ipAddress: null,
				userAgent: null,
				payload: { fields: "role" },
			});
			expect(JSON.stringify(byBoss)).not.toContain(boss.user.id);
			// What Bob did himself keeps his own address.
			expect(byBob).toMatchObject({ actorId: bob.user.id });
			expect(byBob?.ipAddress).not.toBeNull();
		});

		it("a user does not see the address of a request that named nobody, unless it was their own kind", async () => {
			const { auth, client, carol, a } = await world();
			const visitor = new Headers({
				...VISITOR,
				"x-forwarded-for": "198.51.100.77",
			});
			// Server code forwarding someone's request, with no session in it.
			await auth.api.addMember({
				headers: visitor,
				body: { userId: carol.user.id, organizationId: a, role: "member" },
			});

			const own = await client.auditLog.list({
				query: { limit: 200 },
				fetchOptions: { headers: carol.headers },
			});
			const added = own.data?.entries.find(
				(entry) =>
					entry.type === "organization.member_added" &&
					entry.organizationId === a,
			);
			const signedIn = own.data?.entries.find(
				(entry) => entry.type === "session.created",
			);

			expect(added).toMatchObject({
				actor: null,
				ipAddress: null,
				userAgent: null,
			});
			expect(JSON.stringify(own.data?.entries)).not.toContain("198.51.100.77");
			// Her own sign-in, made before any session existed, is hers, with
			// its address.
			expect(signedIn?.actor).toBe("self");
			expect(signedIn?.ipAddress).not.toBeNull();
		});

		it("with revealActorToUser, a user sees who acted, still not from where", async () => {
			const { auth, client, boss, bob } = await world({
				privacy: { revealActorToUser: true },
			});
			await auth.api.setRole({
				headers: boss.headers,
				body: { userId: bob.user.id, role: "user" },
			});

			const own = await client.auditLog.list({
				query: { type: "user.updated", limit: 200 },
				fetchOptions: { headers: bob.headers },
			});
			const byBoss = own.data?.entries.find((entry) => entry.actor === "other");

			expect(byBoss).toMatchObject({
				actorId: boss.user.id,
				ipAddress: null,
				userAgent: null,
				payload: { actorId: boss.user.id, fields: "role" },
			});
		});

		it.each([
			["by default", undefined],
			[
				"with every reveal option on but revealActorToUser",
				{ revealNetworkToOrganization: true },
			],
		])(
			"tells each reader that an impersonated action was someone else's, and hides the impersonator's address (%s)",
			async (_, privacy) => {
				const { auth, client, boss, alice, bob, a } = await world(
					privacy ? { privacy } : undefined,
				);
				const FROM_BOSS = {
					"x-forwarded-for": "198.51.100.66",
					"user-agent": "Boss-Laptop/1.0",
				};
				const as = async (userId: string) => {
					const impersonating = await auth.api.impersonateUser({
						headers: boss.headers,
						body: { userId },
						asResponse: true,
					});
					const headers = convertSetCookieToCookie(impersonating.headers);
					for (const [name, value] of Object.entries(FROM_BOSS)) {
						headers.set(name, value);
					}
					return headers;
				};
				// As Bob, a change to his own account; as Alice, a change in her
				// organization.
				await auth.api.updateUser({
					headers: await as(bob.user.id),
					body: { name: "Not Bob" },
				});
				const members = await auth.api.listMembers({
					headers: alice.headers,
					query: { organizationId: a },
				});
				const bobs = members.members.find(
					(entry) => entry.userId === bob.user.id,
				);
				await auth.api.updateMemberRole({
					headers: await as(alice.user.id),
					body: { memberId: bobs!.id, role: "admin", organizationId: a },
				});

				const forBob = await client.auditLog.list({
					query: { type: "user.updated" },
					fetchOptions: { headers: bob.headers },
				});
				const forAlice = await client.auditLog.list({
					query: {
						organizationId: a,
						type: "organization.member_role_changed",
					},
					fetchOptions: { headers: alice.headers },
				});
				const forAll = await auth.api.listAuditLog({
					query: { type: "user.updated", userId: bob.user.id },
				});
				// Newest first: the impersonated change.
				const [bobSees] = forBob.data?.entries ?? [];
				const [aliceSees] = forAlice.data?.entries ?? [];
				const [serverSees] = forAll.entries;

				expect(serverSees).toMatchObject({
					actor: "other",
					actorId: bob.user.id,
					impersonatorId: boss.user.id,
					ipAddress: "198.51.100.66",
					userAgent: "Boss-Laptop/1.0",
				});
				for (const seen of [bobSees, aliceSees]) {
					expect(seen).toMatchObject({
						actor: "other",
						actorId: null,
						impersonatorId: null,
						ipAddress: null,
						userAgent: null,
					});
				}
				// Nor does the payload name who acted.
				expect(aliceSees?.payload).not.toHaveProperty("actorId");
				expect(bobSees?.payload).not.toHaveProperty("actorId");
				expect(JSON.stringify([bobSees, aliceSees])).not.toContain(
					boss.user.id,
				);
				expect(JSON.stringify([bobSees, aliceSees])).not.toContain(
					"198.51.100.66",
				);
			},
		);

		it("does not show a user the address of the service that created their account", async () => {
			// What SCIM or any other provisioning code does: an account made on
			// a request that is not the person's own.
			const provisioning = {
				id: "provisioning-stand-in",
				endpoints: {
					provisionUser: createAuthEndpoint(
						"/provisioning-stand-in/users",
						{ method: "POST", body: z.object({ email: z.string() }) },
						async (ctx) => {
							const user = await ctx.context.internalAdapter.createUser(
								{
									email: ctx.body.email,
									name: "Provisioned",
									emailVerified: true,
								},
								{ method: "scim" },
							);
							await ctx.context.internalAdapter.linkAccount({
								userId: user.id,
								providerId: "credential",
								accountId: user.id,
								password: await ctx.context.password.hash(PASSWORD),
							});
							return ctx.json({ id: user.id });
						},
					),
				},
			} satisfies EntroAuthPlugin;
			const { auth, client, signInWithUser } = await setup({
				plugins: [provisioning],
			});
			const response = await auth.handler(
				new Request(
					"http://localhost:3000/api/auth/provisioning-stand-in/users",
					{
						method: "POST",
						headers: {
							"content-type": "application/json",
							origin: "http://localhost:3000",
							"x-forwarded-for": "192.0.2.50",
							"user-agent": "Provisioner/1.0",
						},
						body: JSON.stringify({ email: "provisioned@example.com" }),
					},
				),
			);
			expect(response.status).toBe(200);
			const { headers } = await signInWithUser(
				"provisioned@example.com",
				PASSWORD,
			);
			const own = await client.auditLog.list({
				query: {},
				fetchOptions: { headers },
			});

			const signedUp = own.data?.entries.find(
				(entry) => entry.type === "user.signed_up",
			);
			expect(signedUp).toMatchObject({ ipAddress: null, userAgent: null });
			expect(JSON.stringify(own.data?.entries)).not.toContain("192.0.2.50");
		});

		it("does not show a new user the address of the administrator whose request server code forwarded", async () => {
			const { auth, client, context, signUp, signInWithUser } = await setup();
			const boss = await signUp("boss@example.com");
			await context.internalAdapter.updateUser(boss.user.id, { role: "admin" });
			// An "add a user" page: server code passes on the admin's request.
			const forwarded = new Headers(boss.headers);
			forwarded.set("x-forwarded-for", "198.51.100.10");
			forwarded.set("user-agent", "AdminUA");
			await auth.api.signUpEmail({
				headers: forwarded,
				body: { email: "added@example.com", password: PASSWORD, name: "Added" },
			});
			const { headers } = await signInWithUser("added@example.com", PASSWORD);

			const own = await client.auditLog.list({
				query: { type: "user.signed_up" },
				fetchOptions: { headers },
			});

			expect(own.data?.entries).toMatchObject([
				{ actor: "other", actorId: null, ipAddress: null, userAgent: null },
			]);
			expect(JSON.stringify(own.data?.entries)).not.toContain("198.51.100.10");
		});

		it("shows a user the address of their own sign-up", async () => {
			const { auth, client, signInWithUser } = await setup();
			await auth.api.signUpEmail({
				headers: new Headers(VISITOR),
				body: { email: "self@example.com", password: PASSWORD, name: "Self" },
			});
			const { headers } = await signInWithUser("self@example.com", PASSWORD);

			const own = await client.auditLog.list({
				query: { type: "user.signed_up" },
				fetchOptions: { headers },
			});

			expect(own.data?.entries).toMatchObject([
				{
					actor: "self",
					ipAddress: "203.0.113.9",
					userAgent: "Audit-Test/1.0",
				},
			]);
		});

		it("an organization's owner sees no member's address unless asked to", async () => {
			const hidden = await world();
			const shown = await world({
				privacy: { revealNetworkToOrganization: true },
			});

			const read = (w: typeof hidden) =>
				w.client.auditLog.list({
					query: { organizationId: w.a },
					fetchOptions: { headers: w.alice.headers },
				});
			const without = (await read(hidden)).data?.entries ?? [];
			const withNetwork = (await read(shown)).data?.entries ?? [];

			expect(without.length).toBeGreaterThan(0);
			expect(
				without.every(
					(entry) =>
						entry.ipAddress === null &&
						entry.userAgent === null &&
						entry.impersonatorId === null,
				),
			).toBe(true);
			expect(withNetwork.some((entry) => entry.ipAddress !== null)).toBe(true);
		});

		it("an administrator and server code see every field", async () => {
			const { auth, client, boss, bob } = await world();
			await auth.api.setRole({
				headers: boss.headers,
				body: { userId: bob.user.id, role: "user" },
			});

			const asAdmin = await client.auditLog.list({
				query: { userId: bob.user.id, type: "user.updated", limit: 200 },
				fetchOptions: { headers: boss.headers },
			});
			const fromServer = await auth.api.listAuditLog({
				query: { userId: bob.user.id, type: "user.updated", limit: 200 },
			});

			for (const entries of [asAdmin.data?.entries, fromServer.entries]) {
				const byBoss = entries?.find((entry) => entry.actor === "other");
				expect(byBoss).toMatchObject({ actorId: boss.user.id });
				expect(byBoss?.ipAddress).not.toBeNull();
			}
		});

		it("an organization administrator whose role is taken away loses access at once", async () => {
			const { auth, client, alice, bob, a } = await world();
			const members = await auth.api.listMembers({
				headers: alice.headers,
				query: { organizationId: a },
			});
			const bobs = members.members.find(
				(entry) => entry.userId === bob.user.id,
			);
			await auth.api.updateMemberRole({
				headers: alice.headers,
				body: { memberId: bobs!.id, role: "admin", organizationId: a },
			});
			const read = () =>
				client.auditLog.list({
					query: { organizationId: a },
					fetchOptions: { headers: bob.headers },
				});
			expect((await read()).error).toBeNull();

			await auth.api.updateMemberRole({
				headers: alice.headers,
				body: { memberId: bobs!.id, role: "member", organizationId: a },
			});

			expect((await read()).error?.status).toBe(403);
		});

		it("a plain member cannot read the organization's entries", async () => {
			const { client, bob, a } = await world();

			const denied = await client.auditLog.list({
				query: { organizationId: a },
				fetchOptions: { headers: bob.headers },
			});

			expect(denied.error?.status).toBe(403);
		});

		it("pages with a cursor and filters by type and time", async () => {
			const { auth, bob } = await world();
			const all = await auth.api.listAuditLog({ query: { limit: 200 } });

			const first = await auth.api.listAuditLog({ query: { limit: 2 } });
			expect(first.entries).toHaveLength(2);
			expect(first.nextCursor).not.toBeNull();
			const second = await auth.api.listAuditLog({
				query: { limit: 2, cursor: first.nextCursor! },
			});
			expect(
				[...first.entries, ...second.entries].map((entry) => entry.id),
			).toEqual(all.entries.slice(0, 4).map((entry) => entry.id));

			const updates = await auth.api.listAuditLog({
				query: { type: "user.updated", userId: bob.user.id },
			});
			expect(updates.entries.map((entry) => entry.type)).toEqual([
				"user.updated",
			]);

			const future = await auth.api.listAuditLog({
				query: { from: new Date(Date.now() + 60_000).toISOString() },
			});
			expect(future.entries).toEqual([]);
		});

		it("lists entries written in one millisecond in the order they were written", async () => {
			const { auth, context, signUp } = await setup();
			const boss = await signUp("boss@example.com");
			await context.internalAdapter.updateUser(boss.user.id, { role: "admin" });
			const target = await signUp("ordered@example.com");
			vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
			// All in one millisecond: a ban, then the ban lifted.
			await auth.api.banUser({
				headers: boss.headers,
				body: { userId: target.user.id, banReason: "spam" },
			});
			await auth.api.unbanUser({
				headers: boss.headers,
				body: { userId: target.user.id },
			});

			const page = await auth.api.listAuditLog({
				query: { userId: target.user.id, limit: 200 },
			});
			const instant = new Date().toISOString();
			// Oldest first, the user's own events of that millisecond.
			const written = page.entries
				.filter(
					(entry) =>
						new Date(entry.occurredAt).toISOString() === instant &&
						entry.type.startsWith("user."),
				)
				.map((entry) => entry.type)
				.reverse();
			expect(written).toEqual([
				"user.banned",
				"user.updated",
				"user.unbanned",
				"user.updated",
			]);
		});

		it("pages through entries that share one millisecond, each exactly once", async () => {
			const { auth, signUp } = await setup();
			vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
			// Time stands still: every entry below has the same instant.
			for (let index = 0; index < 4; index++) {
				// oxlint-disable-next-line no-await-in-loop
				await signUp(`same-${index}@example.com`);
			}
			const instant = new Date().toISOString();
			const all = await auth.api.listAuditLog({ query: { limit: 200 } });
			const together = all.entries.filter(
				(entry) => new Date(entry.occurredAt).toISOString() === instant,
			);
			expect(together.length).toBeGreaterThan(8);

			const seen: string[] = [];
			let cursor: string | undefined;
			do {
				// oxlint-disable-next-line no-await-in-loop
				const page = await auth.api.listAuditLog({
					query: { limit: 3, ...(cursor ? { cursor } : {}) },
				});
				seen.push(...page.entries.map((entry) => entry.id));
				cursor = page.nextCursor ?? undefined;
			} while (cursor);

			expect(seen).toEqual(all.entries.map((entry) => entry.id));
			expect(new Set(seen).size).toBe(seen.length);
		});

		it("gives a cursor that says nothing about entries the reader cannot see", async () => {
			const { auth, client, bob, signUp } = await world();
			const read = () =>
				client.auditLog.list({
					query: { limit: 1 },
					fetchOptions: { headers: bob.headers },
				});
			const before = await read();

			// Others are busy meanwhile.
			for (let index = 0; index < 5; index++) {
				// oxlint-disable-next-line no-await-in-loop
				await signUp(`busy-${index}@example.com`);
			}
			const after = await read();

			const cursor = before.data?.nextCursor;
			expect(cursor).toBeTruthy();
			expect(after.data?.nextCursor).toBe(cursor);
			// It names the time of Bob's own last entry, and no count.
			const [last] = before.data?.entries ?? [];
			const decoded = atob(cursor!.replace(/-/g, "+").replace(/_/g, "/"));
			expect(decoded.startsWith(new Date(last!.occurredAt).toISOString())).toBe(
				true,
			);
			await expect(
				auth.api.listAuditLog({ query: { cursor: "not-a-cursor" } }),
			).rejects.toMatchObject({ statusCode: 400 });
		});
	});

	it("works beside accountEvents: each records what it observes", async () => {
		const RECEIVER = "https://api.receiver.test/audit-and-events";
		const sent: string[] = [];
		const realFetch = globalThis.fetch;
		vi.stubGlobal(
			"fetch",
			async (input: RequestInfo | URL, init?: RequestInit) => {
				const url = input instanceof Request ? input.url : String(input);
				if (url !== RECEIVER) return realFetch(input, init);
				sent.push(String(init?.body));
				return new Response(null, { status: 200 });
			},
		);
		try {
			const { auth, rows, signUp } = await setup({
				plugins: [
					accountEvents({
						url: RECEIVER,
						secret: `whsec_${btoa("audit-and-events")}`,
						events: ["user.updated"],
					}),
				],
			});
			const { user, headers } = await signUp("both@example.com");

			await auth.api.updateUser({ headers, body: { name: "Both" } });

			expect(sent.map((body) => JSON.parse(body).type)).toEqual([
				"user.updated",
			]);
			const updated = (await rows()).filter(
				(row) => row.type === "user.updated" && row.userId === user.id,
			);
			expect(updated).toHaveLength(1);
			expect(JSON.parse(updated[0]!.payload)).toEqual({ fields: "name" });
		} finally {
			vi.unstubAllGlobals();
		}
	});
});

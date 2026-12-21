import { createAuthMiddleware } from "@entro-auth/core/api";
import { afterEach, describe, expect, it, vi } from "vitest";
import { convertSetCookieToCookie } from "../../test-utils/headers";
import { getTestInstance } from "../../test-utils/test-instance";
import { accountEvents } from "../account-events";
import { admin } from "../admin";
import { organization } from "../organization";
import type { AuditLogRow } from ".";
import { AUDIT_LOG_ERROR_CODES, auditLog, auditLogClient } from ".";
import { sealEntry } from "./chain";
import { schema } from "./schema";

const PASSWORD = "a-password-for-the-trail";
const VISITOR = {
	"user-agent": "Audit-Test/1.0",
	"x-forwarded-for": "203.0.113.9",
};

async function setup(
	options: {
		auditLog?: Parameters<typeof auditLog>[0];
		plugins?: NonNullable<Parameters<typeof getTestInstance>[0]>["plugins"];
		advanced?: NonNullable<Parameters<typeof getTestInstance>[0]>["advanced"];
	} = {},
) {
	const instance = await getTestInstance(
		{
			advanced: options.advanced,
			plugins: [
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
			sortBy: { field: "sequence", direction: "asc" },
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

		it("still records when a plugin listed after it fails its own hook", async () => {
			const failing = {
				id: "failing-hook",
				init: () => ({
					options: {
						databaseHooks: {
							user: {
								update: {
									after: async () => {
										throw new Error("the other plugin failed");
									},
								},
							},
						},
					},
				}),
			};
			const { auth, rows, signUp } = await setup({ plugins: [failing] });
			const { user, headers } = await signUp("sturdy@example.com");

			await expect(
				auth.api.updateUser({ headers, body: { name: "Sturdy" } }),
			).rejects.toThrow();

			const updated = (await rows()).filter(
				(row) => row.type === "user.updated" && row.userId === user.id,
			);
			expect(updated).toHaveLength(1);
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

	describe("the hash chain", () => {
		it("verifies a trail nobody touched", async () => {
			const { auth, signUp } = await setup();
			await signUp("one@example.com");
			await signUp("two@example.com");

			const result = await auth.api.verifyAuditLog({});

			expect(result).toMatchObject({ valid: true });
			expect(result.checked).toBeGreaterThan(4);
			expect(result.valid && result.head?.hash).toMatch(/^[0-9a-f]{64}$/);
		});

		it("reports an entry whose contents were changed", async () => {
			const { auth, context, rows, signUp } = await setup();
			await signUp("one@example.com");
			const victim = (await rows())[2]!;

			await context.adapter.update({
				model: "auditLog",
				where: [{ field: "id", value: victim.id }],
				update: { userId: "someone-else" },
			});

			// The column no longer says what was hashed.
			expect(await auth.api.verifyAuditLog({})).toMatchObject({
				valid: false,
				broken: { sequence: victim.sequence, reason: "column" },
			});
		});

		it("reports an entry whose hashed record was changed", async () => {
			const { auth, context, rows, signUp } = await setup();
			await signUp("one@example.com");
			const victim = (await rows())[2]!;

			await context.adapter.update({
				model: "auditLog",
				where: [{ field: "id", value: victim.id }],
				update: { record: victim.record.replace(victim.type, "user.deleted") },
			});

			expect(await auth.api.verifyAuditLog({})).toMatchObject({
				valid: false,
				broken: { sequence: victim.sequence, reason: "hash" },
			});
		});

		it("reports an entry taken out of the middle", async () => {
			const { auth, context, rows, signUp } = await setup();
			await signUp("one@example.com");
			const all = await rows();
			const removed = all[2]!;

			await context.adapter.delete({
				model: "auditLog",
				where: [{ field: "id", value: removed.id }],
			});

			expect(await auth.api.verifyAuditLog({})).toMatchObject({
				valid: false,
				broken: { sequence: Number(removed.sequence) + 1, reason: "missing" },
			});
		});

		it("reports the first entries removed without a record of it", async () => {
			const { auth, context, rows, signUp } = await setup();
			await signUp("one@example.com");
			const [first, second] = await rows();

			await context.adapter.delete({
				model: "auditLog",
				where: [{ field: "id", value: first!.id }],
			});

			expect(await auth.api.verifyAuditLog({})).toMatchObject({
				valid: false,
				broken: { sequence: second!.sequence, reason: "start" },
			});
		});

		it("keeps every entry, in one unbroken order, when many are written at once", async () => {
			const { auth, rows } = await setup();

			await Promise.all(
				Array.from({ length: 12 }, (_, index) =>
					auth.api.signUpEmail({
						body: {
							email: `crowd-${index}@example.com`,
							password: PASSWORD,
							name: `Crowd ${index}`,
						},
					}),
				),
			);

			const all = await rows();
			const signedUp = all.filter((row) => row.type === "user.signed_up");
			// The test user's and twelve more.
			expect(signedUp).toHaveLength(13);
			expect(all.map((row) => Number(row.sequence))).toEqual(
				all.map((_, index) => index + 1),
			);
			expect(await auth.api.verifyAuditLog({})).toMatchObject({
				valid: true,
				checked: all.length,
			});
		});
	});

	describe("retention", () => {
		it("removes old entries in a bounded batch, records the removal, and still verifies", async () => {
			const { auth, rows, signUp } = await setup({
				auditLog: { retentionDays: 30 },
			});
			await signUp("old@example.com");
			const old = await rows();

			vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
			vi.setSystemTime(Date.now() + 31 * 86_400_000);
			await signUp("new@example.com");
			const before = await rows();

			const pruned = await auth.api.pruneAuditLog({ body: { limit: 2 } });
			expect(pruned).toEqual({ deleted: 2 });
			const afterFirst = await rows();
			expect(afterFirst[0]!.sequence).toBe(old[2]!.sequence);
			const anchor = afterFirst.at(-1)!;
			expect(anchor.type).toBe("audit_log.pruned");
			expect(JSON.parse(anchor.payload)).toMatchObject({
				throughSequence: Number(old[1]!.sequence),
				throughHash: old[1]!.hash,
			});
			expect(await auth.api.verifyAuditLog({})).toMatchObject({ valid: true });

			// The rest of the old ones; the new ones stay.
			await auth.api.pruneAuditLog({ body: {} });
			const left = await rows();
			const oldIds = new Set(old.map((row) => row.id));
			expect(left.some((row) => oldIds.has(row.id))).toBe(false);
			expect(
				before
					.filter((row) => !oldIds.has(row.id))
					.every((row) => left.some((kept) => kept.id === row.id)),
			).toBe(true);
			expect(await auth.api.verifyAuditLog({})).toMatchObject({ valid: true });
		});

		it("still reports the first remaining entry removed beyond what was recorded", async () => {
			const { auth, context, rows, signUp } = await setup({
				auditLog: { retentionDays: 30 },
			});
			await signUp("old@example.com");
			vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
			vi.setSystemTime(Date.now() + 31 * 86_400_000);
			await signUp("new@example.com");
			await auth.api.pruneAuditLog({ body: { limit: 2 } });
			const [first, second] = await rows();

			await context.adapter.delete({
				model: "auditLog",
				where: [{ field: "id", value: first!.id }],
			});

			expect(await auth.api.verifyAuditLog({})).toMatchObject({
				valid: false,
				broken: { sequence: second!.sequence, reason: "start" },
			});
		});

		it("still verifies after more removals than one read returns", async () => {
			const { auth, rows, signUp } = await setup({
				auditLog: { retentionDays: 30 },
				// One read answers three rows unless it asks for more.
				advanced: { database: { defaultFindManyLimit: 3 } },
			});
			await signUp("first@example.com");
			await signUp("second@example.com");
			vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
			vi.setSystemTime(Date.now() + 31 * 86_400_000);

			for (let removal = 0; removal < 5; removal++) {
				// oxlint-disable-next-line no-await-in-loop
				expect(await auth.api.pruneAuditLog({ body: { limit: 1 } })).toEqual({
					deleted: 1,
				});
			}

			const anchors = (await rows()).filter(
				(row) => row.type === "audit_log.pruned",
			);
			expect(anchors).toHaveLength(5);
			expect(await auth.api.verifyAuditLog({})).toMatchObject({ valid: true });
		});

		it("keeps everything without a retention", async () => {
			const { auth, rows, signUp } = await setup();
			await signUp("kept@example.com");
			const count = (await rows()).length;
			vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
			vi.setSystemTime(Date.now() + 3650 * 86_400_000);

			expect(await auth.api.pruneAuditLog({ body: {} })).toEqual({
				deleted: 0,
			});
			expect(await rows()).toHaveLength(count);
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
				hash: null,
				payload: { fields: "role" },
			});
			expect(JSON.stringify(byBoss)).not.toContain(boss.user.id);
			// What Bob did himself keeps his own address.
			expect(byBob).toMatchObject({ actorId: bob.user.id, hash: null });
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
			// Her own sign-in, which no session named either, keeps its address.
			expect(signedIn?.actor).toBeNull();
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

		it("a user does not see the address of an administrator impersonating them", async () => {
			const { auth, client, boss, bob } = await world();
			const impersonating = await auth.api.impersonateUser({
				headers: boss.headers,
				body: { userId: bob.user.id },
				asResponse: true,
			});
			const asBob = convertSetCookieToCookie(impersonating.headers);
			await auth.api.updateUser({ headers: asBob, body: { name: "Not Bob" } });

			const own = await client.auditLog.list({
				query: { limit: 200 },
				fetchOptions: { headers: bob.headers },
			});
			// Newest first: the change made while impersonated.
			const changed = own.data?.entries.find(
				(entry) =>
					entry.type === "user.updated" && entry.payload.fields === "name",
			);
			const opened = own.data?.entries.find(
				(entry) => entry.type === "session.created" && entry.actor === "other",
			);

			expect(changed).toMatchObject({
				impersonatorId: null,
				ipAddress: null,
				userAgent: null,
			});
			expect(opened).toMatchObject({
				actorId: null,
				ipAddress: null,
				payload: {},
			});
			expect(JSON.stringify(own.data?.entries)).not.toContain(boss.user.id);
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
						entry.impersonatorId === null &&
						entry.hash === null,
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
				expect(byBoss?.hash).toMatch(/^[0-9a-f]{64}$/);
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

			const first = await auth.api.listAuditLog({ query: { limit: 2 } });
			expect(first.entries).toHaveLength(2);
			expect(first.nextCursor).not.toBeNull();
			const second = await auth.api.listAuditLog({
				query: { limit: 2, cursor: first.nextCursor! },
			});
			expect(second.entries[0]!.sequence).toBeLessThan(
				first.entries[1]!.sequence,
			);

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

	describe("the chain's guarantees", () => {
		/** What someone with write access to the table, and no key, can add. */
		async function forgeRemoval(
			context: Awaited<ReturnType<typeof setup>>["context"],
			through: AuditLogRow,
			before: Date,
		) {
			const [last] = await context.adapter.findMany<AuditLogRow>({
				model: "auditLog",
				sortBy: { field: "sequence", direction: "desc" },
				limit: 1,
			});
			const entry = {
				type: "audit_log.pruned" as const,
				occurredAt: new Date(),
				payload: JSON.stringify({
					throughSequence: Number(through.sequence),
					throughHash: through.hash,
					before: before.toISOString(),
					removed: Number(through.sequence),
				}),
			};
			const sealed = await sealEntry(entry, {
				sequence: Number(last!.sequence) + 1,
				previousHash: last!.hash,
				key: null,
			});
			await context.adapter.create({ model: "auditLog", data: sealed });
			await context.adapter.deleteMany({
				model: "auditLog",
				where: [
					{
						field: "sequence",
						operator: "lte",
						value: Number(through.sequence),
					},
				],
			});
		}

		it("refuses a removal record when no retention is configured", async () => {
			const { auth, context, rows, signUp } = await setup();
			await signUp("one@example.com");
			const [, second] = await rows();

			await forgeRemoval(context, second!, new Date(0));

			expect(await auth.api.verifyAuditLog({})).toMatchObject({
				valid: false,
				broken: { reason: "removal" },
			});
		});

		it("refuses a removal whose cut-off is newer than the retention allows", async () => {
			const { auth, context, rows, signUp } = await setup({
				auditLog: { retentionDays: 30 },
			});
			await signUp("one@example.com");
			const [, second] = await rows();

			// Rows from today, cut as if they were old.
			await forgeRemoval(context, second!, new Date());

			expect(await auth.api.verifyAuditLog({})).toMatchObject({
				valid: false,
				broken: { reason: "removal" },
			});
		});

		it("names where the chain starts and every removal it accepted, to compare with a stored head", async () => {
			const { auth, context, rows, signUp } = await setup({
				auditLog: { retentionDays: 30 },
			});
			await signUp("one@example.com");
			const before = await auth.api.verifyAuditLog({});
			const [, second] = await rows();

			// A removal that looks like retention, without the key there is none.
			await forgeRemoval(
				context,
				second!,
				new Date(Date.now() - 40 * 86_400_000),
			);

			const after = await auth.api.verifyAuditLog({});
			expect(before).toMatchObject({ valid: true, first: 1, removals: [] });
			expect(after).toMatchObject({
				valid: true,
				first: Number(second!.sequence) + 1,
				removals: [{ throughSequence: Number(second!.sequence), removed: 2 }],
				modes: { keyed: 0 },
			});
		});

		it("with a key, refuses rows forged by someone without it", async () => {
			const keyed = { secret: "audit-signing-secret-of-at-least-32-chars" };
			const { auth, context, rows, signUp } = await setup({
				auditLog: { ...keyed, retentionDays: 30 },
			});
			await signUp("one@example.com");
			const fine = await auth.api.verifyAuditLog({});
			expect(fine).toMatchObject({ valid: true, modes: { plain: 0 } });
			const [, second] = await rows();

			await forgeRemoval(
				context,
				second!,
				new Date(Date.now() - 40 * 86_400_000),
			);

			expect(await auth.api.verifyAuditLog({})).toMatchObject({
				valid: false,
				broken: { reason: "downgraded" },
			});
		});

		it("says a keyed row cannot be checked without the key", async () => {
			const keyed = { secret: "audit-signing-secret-of-at-least-32-chars" };
			const { context, signUp } = await setup({ auditLog: keyed });
			await signUp("one@example.com");
			const all = await context.adapter.findMany<AuditLogRow>({
				model: "auditLog",
				sortBy: { field: "sequence", direction: "asc" },
				limit: 1000,
			});
			const other = await setup();
			for (const row of all) {
				const { id: _id, ...data } = row;
				// oxlint-disable-next-line no-await-in-loop
				await other.context.adapter.deleteMany({
					model: "auditLog",
					where: [{ field: "sequence", value: Number(row.sequence) }],
				});
				// oxlint-disable-next-line no-await-in-loop
				await other.context.adapter.create({ model: "auditLog", data });
			}

			expect(await other.auth.api.verifyAuditLog({})).toMatchObject({
				valid: false,
				broken: { sequence: 1, reason: "key" },
			});
		});

		it("does not depend on how precisely the database keeps the time", async () => {
			const { auth, context, rows, signUp } = await setup();
			await signUp("one@example.com");

			// As a column without fractional seconds would hold it.
			for (const row of await rows()) {
				const at = new Date(row.occurredAt);
				at.setMilliseconds(0);
				// oxlint-disable-next-line no-await-in-loop
				await context.adapter.update({
					model: "auditLog",
					where: [{ field: "id", value: row.id }],
					update: { occurredAt: at },
				});
			}

			expect(await auth.api.verifyAuditLog({})).toMatchObject({ valid: true });
		});

		it("stores free text as ASCII, so a column that is not Unicode keeps it whole", async () => {
			const { auth, context, rows, signUp } = await setup();
			const boss = await signUp("boss@example.com");
			await context.internalAdapter.updateUser(boss.user.id, { role: "admin" });
			const target = await signUp("target@example.com");
			boss.headers.set("user-agent", "Café/1.0");

			await auth.api.banUser({
				headers: boss.headers,
				body: { userId: target.user.id, banReason: "Ανεπιθύμητο" },
			});

			const banned = (await rows()).find((row) => row.type === "user.banned");
			expect(banned?.payload).toMatch(/^[\x20-\x7e]*$/);
			expect(JSON.parse(banned!.payload)).toMatchObject({
				reason: "Ανεπιθύμητο",
			});
			expect(banned?.userAgent).toBe("Caf\\u00e9/1.0");
			expect(await auth.api.verifyAuditLog({})).toMatchObject({ valid: true });
		});

		it("keeps the place as a big integer and hashes it the same in either shape", async () => {
			expect(schema.auditLog.fields.sequence).toMatchObject({
				type: "number",
				bigint: true,
				unique: true,
			});
			const entry = {
				type: "user.updated" as const,
				occurredAt: new Date("2026-12-21T10:00:00.123Z"),
				payload: "{}",
			};
			const asNumber = await sealEntry(entry, {
				sequence: 9_007_199,
				previousHash: null,
				key: null,
			});
			const asString = await sealEntry(entry, {
				sequence: "9007199",
				previousHash: null,
				key: null,
			});
			expect(asString.record).toBe(asNumber.record);
			expect(asString.hash).toBe(asNumber.hash);
		});

		it("is not misled by old rows removed while it reads", async () => {
			const { auth, context, signUp } = await setup({
				auditLog: { retentionDays: 30 },
			});
			await signUp("old@example.com");
			vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
			vi.setSystemTime(Date.now() + 31 * 86_400_000);
			await signUp("new@example.com");
			const read = context.adapter.findMany.bind(context.adapter);
			let pruned = false;
			vi.spyOn(context.adapter, "findMany").mockImplementation(
				async (query) => {
					const answer = await read(query);
					if (!pruned && query.model === "auditLog") {
						pruned = true;
						await auth.api.pruneAuditLog({ body: {} });
					}
					return answer;
				},
			);

			expect(await auth.api.verifyAuditLog({})).toMatchObject({ valid: true });
		});

		it("gives up on a row it cannot place within its time, and counts it", async () => {
			const { auth, context, signUp } = await setup();
			await signUp("one@example.com");
			const write = context.adapter.create.bind(context.adapter);
			vi.spyOn(context.adapter, "create").mockImplementation(async (query) => {
				if (query.model === "auditLog") {
					throw Object.assign(new Error("UNIQUE constraint failed"), {
						code: "SQLITE_CONSTRAINT_UNIQUE",
					});
				}
				return write(query);
			});
			const started = Date.now();

			await signUp("two@example.com");

			expect(Date.now() - started).toBeLessThan(1500);
			vi.restoreAllMocks();
			const result = await auth.api.verifyAuditLog({});
			expect(result.dropped).toBeGreaterThan(0);
		});
	});
});

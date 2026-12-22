import { auditLogClient, organizationClient } from "entro-auth/client/plugins";
import { organization } from "entro-auth/plugins";
import { auditLog } from "entro-auth/plugins/audit-log";
import { getTestInstance } from "entro-auth/test";
import { describe, expect, it } from "vitest";
import type { AuditLogClient, AuditLogOptions } from "./audit-log";
import { auditLogEventTypes, auditLogHandlers } from "./audit-log";
import { cookieJar } from "./cookie-jar";

const ada = {
	name: "Ada Lovelace",
	email: "ada@example.com",
	password: "correct horse battery",
};
const grace = {
	name: "Grace Hopper",
	email: "grace@example.com",
	password: "correct horse battery",
};
const ADDRESS = "203.0.113.7";

/**
 * Ada signs in from a known address, makes the Analytical organization and
 * makes Grace, added by server code, an admin of it.
 */
async function setup() {
	const { client, auth } = await getTestInstance(
		{ plugins: [organization(), auditLog()] },
		{
			disableTestUser: true,
			clientOptions: {
				plugins: [organizationClient(), auditLogClient(), cookieJar()],
				fetchOptions: { headers: { "x-forwarded-for": ADDRESS } },
			},
		},
	);
	const first = await auth.api.signUpEmail({ body: ada });
	const second = await auth.api.signUpEmail({ body: grace });
	await client.signIn.email({ email: ada.email, password: ada.password });
	const created = await client.organization.create({
		name: "Analytical",
		slug: "analytical",
	});
	const organizationId = created.data!.id;
	const added = await auth.api.addMember({
		body: { userId: second.user.id, role: "member", organizationId },
	});
	await client.organization.updateMemberRole({
		memberId: added!.id,
		role: "admin",
		organizationId,
	});
	const handlers = (options: AuditLogOptions = {}) =>
		auditLogHandlers(client, options);
	return {
		auth,
		handlers,
		organizationId,
		ada: first.user,
		grace: second.user,
	};
}

describe("audit log", () => {
	it("reads the viewer's own entries, named, with the address they came from", async () => {
		const { handlers, ada } = await setup();
		const { onLoad, eventTypes } = handlers();
		expect(eventTypes).toBe(auditLogEventTypes);

		// The sign-in from the browser, then the session the sign-up made on
		// the server, newest first.
		const { entries } = await onLoad({ type: "session.created" });
		expect(entries).toHaveLength(2);
		const [signIn, signUp] = entries;
		expect(signIn).toMatchObject({
			type: "session.created",
			actor: "self",
			actorId: ada.id,
			actorName: ada.name,
			user: { id: ada.id, name: ada.name },
			ipAddress: ADDRESS,
		});
		expect(signIn?.payload?.sessionId).toEqual(expect.any(String));
		// Server code sent no address: the field is absent, not empty.
		expect(signUp).toMatchObject({ actor: "self", actorName: ada.name });
		expect(signUp).not.toHaveProperty("ipAddress");
		// The viewer's own entries: none is about Grace.
		const all = await onLoad({});
		expect(all.entries.every((entry) => entry.user?.id === ada.id)).toBe(true);
	});

	it("reads an organization's entries without the network fields the server withholds", async () => {
		const { handlers, organizationId, ada, grace } = await setup();
		const { onLoad } = handlers({ organizationId });

		const { entries } = await onLoad({});
		expect(entries.map((entry) => entry.type)).toEqual([
			"organization.member_role_changed",
			"organization.member_added",
			"organization.member_added",
		]);
		const [changed, addedByServer] = entries;
		expect(changed).toMatchObject({
			actor: "other",
			actorId: ada.id,
			actorName: ada.name,
			user: { id: grace.id, name: grace.name },
			organization: { id: organizationId, name: "Analytical" },
		});
		// `revealNetworkToOrganization` is off: the fields are absent, not empty.
		expect(changed).not.toHaveProperty("ipAddress");
		expect(changed).not.toHaveProperty("userAgent");
		// Added by server code: nobody signed in, so no actor is named.
		expect(addedByServer).toMatchObject({
			actor: null,
			user: { id: grace.id, name: grace.name },
		});
		expect(addedByServer).not.toHaveProperty("actorId");
		expect(addedByServer).not.toHaveProperty("actorName");
	});

	it("pages back through a filter with the server's cursor", async () => {
		const { handlers, organizationId } = await setup();
		const { onLoad } = handlers({ organizationId, limit: 1 });

		const first = await onLoad({ type: "organization.member_added" });
		expect(first.entries).toHaveLength(1);
		expect(first.nextCursor).toEqual(expect.any(String));
		const second = await onLoad({
			type: "organization.member_added",
			cursor: first.nextCursor!,
		});
		expect(second.entries).toHaveLength(1);
		expect(second.entries[0]?.id).not.toBe(first.entries[0]?.id);
		expect(second.nextCursor).toBeNull();

		// A range that ends before anything happened holds nothing.
		const before = await onLoad({
			from: new Date("2020-01-01T00:00:00Z"),
			to: new Date("2020-01-31T23:59:59.999Z"),
		});
		expect(before.entries).toEqual([]);
	});

	it("marks a payload the server shortened and keeps its other values", async () => {
		const { auth, handlers, ada } = await setup();
		const context = await auth.$context;
		await context.adapter.create({
			model: "auditLog",
			data: {
				type: "user.updated",
				occurredAt: new Date(),
				orderKey: `${new Date().toISOString()}~${"f".repeat(36)}`,
				userId: ada.id,
				actorId: ada.id,
				payload: JSON.stringify({ fields: "name", truncated: true }),
			},
		});
		const { entries } = await handlers().onLoad({ type: "user.updated" });
		expect(entries[0]).toMatchObject({
			truncated: true,
			payload: { fields: "name" },
		});
		expect(entries[0]?.payload).not.toHaveProperty("truncated");
	});

	it("throws the server's refusal for a reader who may not read the organization", async () => {
		const { handlers } = await setup();
		const { onLoad } = handlers({ organizationId: "not-theirs", names: false });
		await expect(onLoad({})).rejects.toThrow(
			"You are not allowed to read these audit log entries",
		);
	});

	it("names the client plugins it is missing", () => {
		const client = {} as AuditLogClient;
		expect(() => auditLogHandlers(client)).toThrow(
			"Add auditLogClient() to the auth client's plugins.",
		);
		const withoutOrganization: AuditLogClient = {
			getSession: async () => ({ data: null, error: null }),
			auditLog: { list: async () => ({ data: null, error: null }) },
		};
		expect(() =>
			auditLogHandlers(withoutOrganization, { organizationId: "o" }),
		).toThrow("Add organizationClient() to the auth client's plugins.");
	});
});

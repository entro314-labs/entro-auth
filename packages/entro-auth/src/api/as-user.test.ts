import { describe, expect, it } from "vitest";
import { admin } from "../plugins/admin";
import { organization } from "../plugins/organization";
import { getTestInstance } from "../test-utils/test-instance";

async function rejection(promise: Promise<unknown>) {
	const error = await promise.then(
		() => null,
		(error: unknown) => error,
	);
	expect(error, "the call should have been refused").not.toBeNull();
	return error as {
		status?: string;
		message?: string;
		body?: { code?: string };
	};
}

/**
 * @see https://github.com/better-auth/better-auth/pull/11619
 */
describe("auth.api.$asUser", async () => {
	const { auth, db, signInWithTestUser, customFetchImpl } =
		await getTestInstance({
			plugins: [organization()],
		});
	const { headers, user } = await signInWithTestUser();
	const created = await auth.api.createOrganization({
		body: { name: "Home", slug: "home" },
		headers,
	});
	const sessionCount = () =>
		db.count({
			model: "session",
			where: [{ field: "userId", value: user.id }],
		});

	it("keeps refusing a session check without request headers", async () => {
		const error = await rejection(
			// @ts-expect-error: without $asUser, getSession needs request headers
			auth.api.getSession({}),
		);
		expect(error.message).toBe("Headers is required");
	});

	it("keeps refusing a session-bound call without headers or $asUser", async () => {
		const error = await rejection(
			// @ts-expect-error: without $asUser, listOrganizations needs request headers
			auth.api.listOrganizations({}),
		);
		expect(error.message).toBe("Headers is required");
		const noSession = await rejection(
			auth.api.listOrganizations({ headers: new Headers() }),
		);
		expect(noSession.body?.code).toBe("UNAUTHORIZED");
	});

	it("runs a call as the user without request headers", async () => {
		const organizations = await auth.api.$asUser(user.id).listOrganizations();
		expect(organizations.map((org) => org.id)).toEqual([created.id]);
	});

	it("answers getSession with the user it acts as", async () => {
		const session = await auth.api.$asUser(user.id).getSession({});
		expect(session?.user.id).toBe(user.id);
		expect(session?.session.userId).toBe(user.id);
	});

	it("checks the endpoint's rules against that user", async () => {
		const other = await auth.api.signUpEmail({
			body: {
				email: "other@example.com",
				password: "passwordpassword",
				name: "Other",
			},
		});
		const actor = auth.api.$asUser(other.user.id);
		expect(await actor.listOrganizations()).toEqual([]);
		const error = await rejection(
			actor.getFullOrganization({ query: { organizationId: created.id } }),
		);
		expect(error.status).toBe("FORBIDDEN");
	});

	it("writes no session and leaves the user's own sessions alone", async () => {
		const before = await sessionCount();
		await auth.api.$asUser(user.id).listOrganizations();
		await auth.api.$asUser(user.id).getSession({});
		expect(await sessionCount()).toBe(before);
		const own = await auth.api.getSession({ headers });
		expect(own?.user.id).toBe(user.id);
	});

	it("refuses endpoints that need a person to be present", async () => {
		const actor = auth.api.$asUser(user.id);
		const revoke = await rejection(actor.revokeSessions({}));
		expect(revoke.body?.code).toBe("SESSION_NOT_FRESH");
		const change = await rejection(
			actor.changePassword({
				body: {
					currentPassword: "test123456",
					newPassword: "a-new-password-123",
				},
			}),
		);
		expect(change.body?.code).toBe("SESSION_NOT_FRESH");
		// Nothing was revoked: the user's own session still works.
		const own = await auth.api.getSession({ headers });
		expect(own?.session.userId).toBe(user.id);
	});

	it("never sets a cookie for the session it acts in", async () => {
		const { headers: answered } = await auth.api
			.$asUser(user.id)
			.updateUser({ body: { name: "Renamed" }, returnHeaders: true });
		expect(answered.getSetCookie()).toEqual([]);
		const own = await auth.api.getSession({ headers });
		expect(own?.user.name).toBe("Renamed");
	});

	it("keeps a change to the current session for that call only", async () => {
		const { headers: answered, response } = await auth.api
			.$asUser(user.id)
			.setActiveOrganization({
				body: { organizationId: created.id },
				returnHeaders: true,
			});
		expect(response?.id).toBe(created.id);
		expect(answered.getSetCookie()).toEqual([]);
		const next = await auth.api.$asUser(user.id).getSession({});
		expect(next?.session.activeOrganizationId ?? null).toBeNull();
		const organizations = await auth.api.$asUser(user.id).listOrganizations();
		// @ts-expect-error: the answer keeps the endpoint's type
		expect(organizations[0]?.notAField).toBeUndefined();
	});

	it("refuses an unknown user", async () => {
		const error = await rejection(
			auth.api.$asUser("missing-user").listOrganizations(),
		);
		expect(error.body?.code).toBe("USER_NOT_FOUND");
	});

	it("does not take a session passed in a call's context as an actor", async () => {
		const actorSession = await auth.api.$asUser(user.id).getSession({});
		const error = await rejection(
			auth.api.listOrganizations({
				headers: new Headers(),
				context: { session: actorSession },
			} as Parameters<typeof auth.api.listOrganizations>[0]),
		);
		expect(error.body?.code).toBe("UNAUTHORIZED");
	});

	it("has no HTTP route and is not listed among the endpoints", async () => {
		expect(Object.keys(auth.api)).not.toContain("$asUser");
		const response = await customFetchImpl(
			"http://localhost:3000/api/auth/organization/list",
			{ method: "GET" },
		);
		expect(response.status).toBe(401);
	});
});

describe("auth.api.$asUser and validateSession", () => {
	it("refuses a banned user until the ban expires", async () => {
		const { auth, db, signInWithTestUser } = await getTestInstance({
			plugins: [admin()],
		});
		const { user } = await signInWithTestUser();
		await db.update({
			model: "user",
			where: [{ field: "id", value: user.id }],
			update: { banned: true, banExpires: new Date(Date.now() + 60_000) },
		});
		const error = await rejection(auth.api.$asUser(user.id).getSession({}));
		expect(error.body?.code).toBe("UNAUTHORIZED");

		await db.update({
			model: "user",
			where: [{ field: "id", value: user.id }],
			update: { banExpires: new Date(Date.now() - 60_000) },
		});
		const session = await auth.api.$asUser(user.id).getSession({});
		expect(session?.user.id).toBe(user.id);
	});

	it("refuses a user any plugin's validateSession rejects", async () => {
		const rejected = new Set<string>();
		const { auth, signInWithTestUser } = await getTestInstance({
			plugins: [
				{
					id: "test-session-gate",
					validateSession: ({ session }) => !rejected.has(session.userId),
				},
			],
		});
		const { user } = await signInWithTestUser();
		expect((await auth.api.$asUser(user.id).getSession({}))?.user.id).toBe(
			user.id,
		);
		rejected.add(user.id);
		const error = await rejection(
			auth.api.$asUser(user.id).updateUser({ body: { name: "No" } }),
		);
		expect(error.body?.code).toBe("UNAUTHORIZED");
	});
});

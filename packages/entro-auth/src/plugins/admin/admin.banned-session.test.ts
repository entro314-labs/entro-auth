import type { EntroAuthPlugin } from "@entro314labs/entro-auth-core";
import { createAuthEndpoint } from "@entro314labs/entro-auth-core/api";
import { describe, expect, it } from "vitest";
import { sessionMiddleware } from "../../api";
import { setCookieCache } from "../../cookies";
import { convertSetCookieToCookie } from "../../test-utils/headers";
import { getTestInstance } from "../../test-utils/test-instance";
import { admin } from ".";

const HOUR = 60 * 60 * 1000;

/**
 * Writes the caller's cookie cache with a copy of the user that carries a
 * ban, while the database holds none: a lookup that accepts it read only the
 * copy.
 */
const bannedCopy = {
	id: "banned-copy",
	endpoints: {
		writeBannedCopy: createAuthEndpoint(
			"/test/write-banned-copy",
			{ method: "POST", use: [sessionMiddleware] },
			async (ctx) => {
				const { session, user } = ctx.context.session;
				const banned = { ...user, banned: true, banExpires: null };
				await setCookieCache(ctx, { session, user: banned }, false);
				return ctx.json({ ok: true });
			},
		),
	},
} satisfies EntroAuthPlugin;

describe("admin: a banned user's sessions", () => {
	it("refuses an existing session at its next lookup, until the ban expires", async () => {
		const { auth, db, signInWithTestUser } = await getTestInstance({
			plugins: [admin()],
		});
		const { headers, user } = await signInWithTestUser();
		expect((await auth.api.getSession({ headers }))?.user.id).toBe(user.id);

		await db.update({
			model: "user",
			where: [{ field: "id", value: user.id }],
			update: { banned: true, banExpires: new Date(Date.now() + HOUR) },
		});
		expect(await auth.api.getSession({ headers })).toBeNull();
		await expect(auth.api.listSessions({ headers })).rejects.toMatchObject({
			statusCode: 401,
		});

		// The same rule as sign-in: a ban whose time is past no longer counts.
		await db.update({
			model: "user",
			where: [{ field: "id", value: user.id }],
			update: { banExpires: new Date(Date.now() - HOUR) },
		});
		expect((await auth.api.getSession({ headers }))?.user.id).toBe(user.id);
	});

	it("refuses a session without an end to its ban", async () => {
		const { auth, db, signInWithTestUser } = await getTestInstance({
			plugins: [admin()],
		});
		const { headers, user } = await signInWithTestUser();
		await db.update({
			model: "user",
			where: [{ field: "id", value: user.id }],
			update: { banned: true, banExpires: null },
		});
		expect(await auth.api.getSession({ headers })).toBeNull();
	});

	it("refuses a cookie-cache copy that carries the ban", async () => {
		const { auth, client, testUser, cookieSetter } = await getTestInstance({
			plugins: [admin(), bannedCopy],
			session: { cookieCache: { enabled: true, maxAge: 300 } },
		});
		const headers = new Headers();
		await client.signIn.email(
			{ email: testUser.email, password: testUser.password },
			{ onSuccess: cookieSetter(headers) },
		);
		expect(await auth.api.getSession({ headers })).not.toBeNull();

		const written = await auth.api.writeBannedCopy({
			headers,
			asResponse: true,
		});
		const cached = convertSetCookieToCookie(written.headers);
		// The token cookie is the same; only the cached copy changed.
		const withCopy = new Headers(headers);
		const copy = cached
			.get("cookie")
			?.split("; ")
			.find((pair) => pair.startsWith("entro-auth.session_data="));
		expect(copy).toBeDefined();
		withCopy.set(
			"cookie",
			`${(headers.get("cookie") ?? "")
				.split("; ")
				.filter((pair) => !pair.startsWith("entro-auth.session_data="))
				.join("; ")}; ${copy}`,
		);
		expect(await auth.api.getSession({ headers: withCopy })).toBeNull();
		// The database copy holds no ban: the same session read from there works.
		expect(
			await auth.api.getSession({
				headers: withCopy,
				query: { disableCookieCache: true },
			}),
		).not.toBeNull();
	});

	it("keeps the admin's own flows working", async () => {
		const { auth, db, signInWithTestUser } = await getTestInstance({
			plugins: [admin()],
		});
		const { headers: adminHeaders, user: adminUser } =
			await signInWithTestUser();
		await db.update({
			model: "user",
			where: [{ field: "id", value: adminUser.id }],
			update: { role: "admin" },
		});
		const created = await auth.api.createUser({
			body: {
				email: "member@example.com",
				password: "password-member",
				name: "Member",
			},
			headers: adminHeaders,
		});
		const target = created.user.id;
		await auth.api.banUser({
			body: { userId: target },
			headers: adminHeaders,
		});
		const listed = await auth.api.listUsers({
			query: {},
			headers: adminHeaders,
		});
		expect(listed.users.find((u) => u.id === target)?.banned).toBe(true);
		await auth.api.unbanUser({
			body: { userId: target },
			headers: adminHeaders,
		});

		const impersonation = await auth.api.impersonateUser({
			body: { userId: target },
			headers: adminHeaders,
			asResponse: true,
		});
		expect(impersonation.status).toBe(200);
		const asTarget = convertSetCookieToCookie(impersonation.headers);
		expect((await auth.api.getSession({ headers: asTarget }))?.user.id).toBe(
			target,
		);
		const stopped = await auth.api.stopImpersonating({
			headers: asTarget,
			asResponse: true,
		});
		expect(stopped.status).toBe(200);
	});
});

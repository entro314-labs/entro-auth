import { createLocalJWKSet, jwtVerify } from "jose";
import { describe, expect, it, vi } from "vitest";
import { organizationClient } from "../client/plugins";
import { jwt } from "../plugins/jwt";
import { organization } from "../plugins/organization";
import { getTestInstance } from "../test-utils/test-instance";
import { parseCookies } from "./cookie-utils";
import { getCookieCache } from "./index";

const cookieName = "entro-auth.session_data";

describe("cookie cache claims", async () => {
	const { auth, client, testUser, cookieSetter } = await getTestInstance(
		{
			session: {
				cookieCache: {
					enabled: true,
					strategy: "jwt",
					async claims(session, user, ctx) {
						const organizationId = session.activeOrganizationId;
						if (typeof organizationId !== "string") {
							return { email: user.email };
						}
						const member = await ctx.context.adapter.findOne<{ role: string }>({
							model: "member",
							where: [
								{ field: "organizationId", value: organizationId },
								{ field: "userId", value: user.id },
							],
						});
						return {
							email: user.email,
							org: { id: organizationId, role: member?.role },
						};
					},
				},
			},
			plugins: [
				organization(),
				jwt({
					sessionCookieCache: true,
					jwks: { keyPairConfig: { alg: "EdDSA" } },
				}),
			],
		},
		{ clientOptions: { plugins: [organizationClient()] } },
	);
	const context = await auth.$context;
	const headers = new Headers();
	const withCookies = { headers, onSuccess: cookieSetter(headers) };
	await client.signIn.email(
		{ email: testUser.email, password: testUser.password },
		{ onSuccess: cookieSetter(headers) },
	);
	const created = await client.organization.create(
		{ name: "Analytical", slug: "analytical" },
		withCookies,
	);
	const organizationId = created.data!.id;
	// Switching writes the session cookies, and with them the cache and its claims.
	await client.organization.setActive({ organizationId }, withCookies);
	const jwks = await auth.api.getJwks();
	const read = () =>
		getCookieCache(headers, {
			strategy: "jwt",
			isSecure: false,
			// The issuer is the server's origin, without the path its routes live under.
			jwt: { jwks, issuer: new URL(context.baseURL).origin },
		});

	it("reads a derived claim from the cookie with the JWKS alone, and no database", async () => {
		const adapterCalls = (
			["findOne", "findMany", "count", "create", "update"] as const
		).map((method) => vi.spyOn(context.adapter, method));

		const cached = await read();

		expect(cached?.claims).toEqual({
			email: testUser.email,
			org: { id: organizationId, role: "owner" },
		});
		// The fields the cache always carried are still beside them.
		expect(cached?.user.email).toBe(testUser.email);
		expect(cached?.session.activeOrganizationId).toBe(organizationId);
		for (const call of adapterCalls) expect(call).not.toHaveBeenCalled();
	});

	it("is a JWT any verifier holding the public keys accepts", async () => {
		const token = parseCookies(headers.get("cookie") ?? "").get(cookieName);
		const { payload } = await jwtVerify(token!, createLocalJWKSet(jwks));
		expect(payload.claims).toEqual({
			email: testUser.email,
			org: { id: organizationId, role: "owner" },
		});
	});

	it("computes the claims again when the cache is written again", async () => {
		const member = await context.adapter.findOne<{ id: string }>({
			model: "member",
			where: [{ field: "organizationId", value: organizationId }],
		});
		await context.adapter.update({
			model: "member",
			where: [{ field: "id", value: member!.id }],
			update: { role: "member" },
		});
		// Nothing rewrote the cookie yet: it says what was true when it was signed.
		expect((await read())?.claims?.org).toEqual({
			id: organizationId,
			role: "owner",
		});

		await client.getSession({
			query: { disableCookieCache: true },
			fetchOptions: withCookies,
		});
		expect((await read())?.claims?.org).toEqual({
			id: organizationId,
			role: "member",
		});
	});
});

describe("cookie cache claims - other strategies", () => {
	for (const strategy of ["compact", "jwe"] as const) {
		it(`carries the claims in a ${strategy} cache`, async () => {
			const { client, testUser, cookieSetter } = await getTestInstance({
				secret: "a-secret-that-is-long-enough-to-sign-with",
				session: {
					cookieCache: {
						enabled: true,
						strategy,
						claims: (_session, user) => ({ plan: "pro", email: user.email }),
					},
				},
			});
			const headers = new Headers();
			await client.signIn.email(
				{ email: testUser.email, password: testUser.password },
				{ onSuccess: cookieSetter(headers) },
			);

			const cached = await getCookieCache(headers, {
				strategy,
				isSecure: false,
				secret: "a-secret-that-is-long-enough-to-sign-with",
			});
			expect(cached?.claims).toEqual({ plan: "pro", email: testUser.email });
		});
	}

	it("adds nothing to the cache when no claims are configured", async () => {
		const { client, testUser, cookieSetter } = await getTestInstance({
			secret: "a-secret-that-is-long-enough-to-sign-with",
			session: { cookieCache: { enabled: true } },
		});
		const headers = new Headers();
		await client.signIn.email(
			{ email: testUser.email, password: testUser.password },
			{ onSuccess: cookieSetter(headers) },
		);

		const cached = await getCookieCache(headers, {
			isSecure: false,
			secret: "a-secret-that-is-long-enough-to-sign-with",
		});
		expect(cached?.user.email).toBe(testUser.email);
		expect(cached).not.toHaveProperty("claims");
	});
});

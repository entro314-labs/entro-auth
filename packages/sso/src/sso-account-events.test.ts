import { DatabaseSync } from "node:sqlite";
import type { User } from "entro-auth";
import type { AccountEvent, AccountEventType } from "entro-auth/plugins";
import { accountEvents, admin } from "entro-auth/plugins";
import type { AuditLogRow } from "entro-auth/plugins/audit-log";
import { auditLog } from "entro-auth/plugins/audit-log";
import { getHttpTestInstance } from "entro-auth/test";
import { Kysely } from "kysely";
import { OAuth2Server } from "oauth2-mock-server";
import {
	afterAll,
	afterEach,
	beforeAll,
	describe,
	expect,
	it,
	vi,
} from "vitest";
import { getMigrations } from "../../entro-auth/src/db/get-migration";
import { sso } from ".";

const RECEIVER = "https://api.receiver.test/sso-account-events";
const SECRET = `whsec_${btoa("sso-account-events-signing-key")}`;
const EMAIL = "lapsed.employee@example.com";

/** Stands in for the receiving service; every other request goes through. */
function receiver() {
	const events: AccountEvent<AccountEventType>[] = [];
	const realFetch = globalThis.fetch;
	vi.stubGlobal(
		"fetch",
		async (input: RequestInfo | URL, init?: RequestInit) => {
			const url = input instanceof Request ? input.url : String(input);
			if (url !== RECEIVER) return realFetch(input, init);
			events.push(
				JSON.parse(String(init?.body)) as AccountEvent<AccountEventType>,
			);
			return new Response(null, { status: 200 });
		},
	);
	return events;
}

type CookieJar = Map<string, string>;

function storeCookies(response: Response, cookies: CookieJar) {
	for (const setCookie of response.headers.getSetCookie()) {
		const [pair = ""] = setCookie.split(";");
		const separator = pair.indexOf("=");
		if (separator < 1) continue;
		const value = pair.slice(separator + 1);
		if (value) cookies.set(pair.slice(0, separator), value);
		else cookies.delete(pair.slice(0, separator));
	}
}

const cookieHeader = (cookies: CookieJar) =>
	[...cookies].map(([name, value]) => `${name}=${value}`).join("; ");

/**
 * An account that already exists when its owner first signs in through the
 * company's OIDC provider: its address not yet verified here, and banned
 * until yesterday. The callback, in one transaction, verifies the address
 * the provider vouches for, takes the name from the profile, and lifts the
 * lapsed ban as it opens the session.
 */
describe("SSO OIDC callback: account events and audit log", () => {
	const identityProvider = new OAuth2Server();
	const cleanups: Array<() => Promise<void>> = [];

	beforeAll(async () => {
		await identityProvider.issuer.keys.generate("RS256");
		identityProvider.service.on("beforeUserinfo", (response) => {
			response.body = {
				sub: "lapsed-employee",
				email: EMAIL,
				name: "Directory Name",
				email_verified: true,
			};
			response.statusCode = 200;
		});
		identityProvider.service.on("beforeTokenSigning", (token) => {
			token.payload.sub = "lapsed-employee";
			token.payload.email = EMAIL;
			token.payload.name = "Directory Name";
			token.payload.email_verified = true;
		});
		await identityProvider.start(undefined, "127.0.0.1");
	});

	afterAll(async () => {
		await identityProvider.stop();
	});

	afterEach(async () => {
		for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
		vi.unstubAllGlobals();
	});

	it("reports the verified address, the lifted ban and the profile change for that user", async () => {
		const events = receiver();
		const sqlite = new DatabaseSync(":memory:");
		const db = new Kysely({
			dialect: new (
				await import("@entro-auth/kysely-adapter/node-sqlite-dialect")
			).NodeSqliteDialect({ database: sqlite }),
		});
		const instance = await getHttpTestInstance(
			{
				database: { db, type: "sqlite", transaction: true },
				account: {
					accountLinking: {
						requireLocalEmailVerified: false,
						updateUserInfoOnLink: true,
					},
				},
				plugins: [
					admin(),
					sso({
						allowedPrivateOrigins: [identityProvider.issuer.url!],
						// The provider's word on the address is taken.
						trustEmailVerified: true,
						defaultSSO: [
							{
								domain: "example.com",
								providerId: "workforce",
								oidcConfig: {
									issuer: identityProvider.issuer.url!,
									clientId: "workforce-client",
									clientSecret: "workforce-secret",
									pkce: false,
									discoveryEndpoint: `${identityProvider.issuer.url}/.well-known/openid-configuration`,
								},
							},
						],
					}),
					accountEvents({
						url: RECEIVER,
						secret: SECRET,
						events: ["user.email_verified", "user.unbanned", "user.updated"],
					}),
					auditLog(),
				],
				trustedOrigins: [identityProvider.issuer.url!],
			},
			{ disableTestUser: true, testWith: "sqlite" },
		);
		await (await getMigrations(instance.auth.options)).runMigrations();
		cleanups.push(async () => {
			await db.destroy();
		});
		cleanups.push(() => instance.server.close());
		const context = await instance.auth.$context;
		const existing = await context.adapter.create<
			User & { banned: boolean; banReason: string; banExpires: Date }
		>({
			model: "user",
			data: {
				email: EMAIL,
				emailVerified: false,
				name: "Local Name",
				banned: true,
				banReason: "Left the company",
				banExpires: new Date(Date.now() - 86_400_000),
				createdAt: new Date(),
				updatedAt: new Date(),
			},
		});

		const cookies: CookieJar = new Map();
		const signIn = await fetch(`${instance.baseURL}/api/auth/sign-in/sso`, {
			method: "POST",
			headers: { "content-type": "application/json", origin: instance.baseURL },
			body: JSON.stringify({
				providerId: "workforce",
				callbackURL: `${instance.baseURL}/employee`,
			}),
		});
		storeCookies(signIn, cookies);
		const { url } = (await signIn.json()) as { url: string };
		const authorization = await fetch(url, { redirect: "manual" });
		const callback = await fetch(authorization.headers.get("location")!, {
			headers: { cookie: cookieHeader(cookies) },
			redirect: "manual",
		});

		expect(callback.headers.get("location")).toBe(
			`${instance.baseURL}/employee`,
		);
		const stored = await context.adapter.findOne<User & { banned: boolean }>({
			model: "user",
			where: [{ field: "id", value: existing.id }],
		});
		expect(stored).toMatchObject({
			emailVerified: true,
			name: "Directory Name",
			banned: false,
		});

		const reported = events.map((event) => ({
			type: event.type,
			user: "user" in event.data ? (event.data.user?.id ?? null) : null,
			metadata: "metadata" in event.data ? event.data.metadata : null,
		}));
		expect(reported).toEqual(
			expect.arrayContaining([
				{ type: "user.email_verified", user: existing.id, metadata: {} },
				{ type: "user.unbanned", user: existing.id, metadata: {} },
				{
					type: "user.updated",
					user: existing.id,
					metadata: { fields: "banExpires,banReason,banned" },
				},
			]),
		);
		expect(
			reported.some(
				(event) =>
					event.type === "user.updated" &&
					event.user === existing.id &&
					String(
						event.metadata && "fields" in event.metadata
							? event.metadata.fields
							: "",
					)
						.split(",")
						.includes("name"),
			),
		).toBe(true);
		expect(reported.every((event) => event.user === existing.id)).toBe(true);

		const rows = await context.adapter.findMany<AuditLogRow>({
			model: "auditLog",
			where: [{ field: "userId", value: existing.id }],
			sortBy: { field: "orderKey", direction: "asc" },
			limit: 100,
		});
		const types = rows.map((row) => row.type);
		expect(types).toEqual(
			expect.arrayContaining([
				"user.email_verified",
				"user.unbanned",
				"user.updated",
				"session.created",
			]),
		);
		const fields = rows
			.filter((row) => row.type === "user.updated")
			.map((row) => (JSON.parse(row.payload) as { fields?: string }).fields);
		expect(fields).toContain("banExpires,banReason,banned");
		expect(fields.some((list) => list?.split(",").includes("name"))).toBe(true);
	});

	it("reports a verified address once across two sign-ins that override the profile", async () => {
		const events = receiver();
		const sqlite = new DatabaseSync(":memory:");
		const db = new Kysely({
			dialect: new (
				await import("@entro-auth/kysely-adapter/node-sqlite-dialect")
			).NodeSqliteDialect({ database: sqlite }),
		});
		const instance = await getHttpTestInstance(
			{
				database: { db, type: "sqlite", transaction: true },
				account: { accountLinking: { requireLocalEmailVerified: false } },
				plugins: [
					sso({
						allowedPrivateOrigins: [identityProvider.issuer.url!],
						trustEmailVerified: true,
						defaultSSO: [
							{
								domain: "example.com",
								providerId: "workforce",
								oidcConfig: {
									issuer: identityProvider.issuer.url!,
									clientId: "workforce-client",
									clientSecret: "workforce-secret",
									pkce: false,
									// Every sign-in writes the provider's profile.
									overrideUserInfo: true,
									discoveryEndpoint: `${identityProvider.issuer.url}/.well-known/openid-configuration`,
								},
							},
						],
					}),
					accountEvents({
						url: RECEIVER,
						secret: SECRET,
						events: ["user.email_verified"],
					}),
				],
				trustedOrigins: [identityProvider.issuer.url!],
			},
			{ disableTestUser: true, testWith: "sqlite" },
		);
		await (await getMigrations(instance.auth.options)).runMigrations();
		cleanups.push(async () => {
			await db.destroy();
		});
		cleanups.push(() => instance.server.close());
		const context = await instance.auth.$context;
		const existing = await context.adapter.create<User>({
			model: "user",
			data: {
				email: EMAIL,
				emailVerified: false,
				name: "Local Name",
				createdAt: new Date(),
				updatedAt: new Date(),
			},
		});
		const signInOnce = async () => {
			const cookies: CookieJar = new Map();
			const signIn = await fetch(`${instance.baseURL}/api/auth/sign-in/sso`, {
				method: "POST",
				headers: {
					"content-type": "application/json",
					origin: instance.baseURL,
				},
				body: JSON.stringify({
					providerId: "workforce",
					callbackURL: `${instance.baseURL}/employee`,
				}),
			});
			storeCookies(signIn, cookies);
			const { url } = (await signIn.json()) as { url: string };
			const authorization = await fetch(url, { redirect: "manual" });
			const callback = await fetch(authorization.headers.get("location")!, {
				headers: { cookie: cookieHeader(cookies) },
				redirect: "manual",
			});
			expect(callback.headers.get("location")).toBe(
				`${instance.baseURL}/employee`,
			);
		};

		await signInOnce();
		await signInOnce();

		expect(events.map((event) => event.type)).toEqual(["user.email_verified"]);
		expect(events[0]).toMatchObject({ data: { user: { id: existing.id } } });
	});
});

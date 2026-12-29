import { organization } from "entro-auth/plugins";
import type { AuditLogRow } from "entro-auth/plugins/audit-log";
import { auditLog } from "entro-auth/plugins/audit-log";
import { getTestInstance } from "entro-auth/test";
import { describe, expect, it, vi } from "vitest";
import { sso } from ".";

const dnsMock = vi.hoisted(() => ({ resolveTxt: vi.fn() }));

vi.mock("node:dns/promises", () => ({ ...dnsMock, default: dnsMock }));

const IDP_CERTIFICATE = `-----BEGIN CERTIFICATE-----
MIICxDCCAawCCQCzwtqqB9Kw0DANBgkqhkiG9w0BAQsFADAkMSIwIAYDVQQDDBlC
ZXR0ZXIgQXV0aCBTQU1MIFRlc3QgSWRQMB4XDTI2MDczMTEwNTMxOVoXDTM2MDcy
ODEwNTMxOVowJDEiMCAGA1UEAwwZQmV0dGVyIEF1dGggU0FNTCBUZXN0IElkUDCC
ASIwDQYJKoZIhvcNAQEBBQADggEPADCCAQoCggEBALRWOQ6qPQ3u71sxOeEA51Yo
bjznwXMRlHhYdjugQLFgejMRMeWuBfy1DPxvrO4RxasYIe53JZQDKNM8nT2nCUS4
u11Tops6kW+bEaRsMyYVK9iJyk2rDagCukTNdqJ5IwZcq6cYnLaxYk88LqrsmGBT
f1fOyXuSCk8GcspWsHrEah9ALXeS2M6noP/Q3kLyLnyx6qq+JB19jR+yDCHujs68
as+9I8R0F6YJDK9H0i58nNxj4sbJcJ5NLHYYa8IDIiCUrfudRWMKlg2hwRP/vBkP
DGPbUS34PfGvAiAUtyObejV9CeIdJn4yH/zbIpueTRJh+6uO5Cmbio98XprME28C
AwEAATANBgkqhkiG9w0BAQsFAAOCAQEAUUPYWz+fzH34xWLhRpNXdk1OfNeVwYb7
pJGcPReh+0bl5WcyudwX3MaUYWtFkYU6XCX6zIfBrbQdm0J/KQdcdtITPQ/XESQo
BSu3NySpcqjyEwLleHI7k4urE03T0LwiaGywyVMYkxD8aQwIkoLOIFX6+5dnYnNv
DYuat3WCusVdr36EzsHdxkjLR9pjH/TOvb+a1V5EeUrvo/o0s3dmV53sYUu9o+uE
F/Aspp/I9A4sWaZ7gZuHLJWqu2JeVLqFSYDik8BINLgBT8WHsjlpxjOZbmF6TK2H
ygOFfRgdqY9FjlD0qkyBH2tqYhoOyIdIZi/4zTd3L3sLx18mib4KVA==
-----END CERTIFICATE-----`;

const IDP_ENTITY_ID = "https://idp.example.com/saml";

describe("changes to a connection in the audit log", () => {
	async function setup() {
		const instance = await getTestInstance({
			plugins: [
				organization(),
				sso({ domainVerification: { enabled: true } }),
				auditLog(),
			],
		});
		const registrant = await instance.signInWithTestUser();
		const register = (providerId: string, organizationId?: string) =>
			instance.auth.api.registerSSOProvider({
				body: {
					providerId,
					issuer: IDP_ENTITY_ID,
					domain: `${providerId}.example.com`,
					organizationId,
					samlConfig: {
						entryPoint: "https://idp.example.com/sso",
						cert: IDP_CERTIFICATE,
						callbackUrl: "http://localhost:3000/dashboard",
						idpMetadata: { entityID: IDP_ENTITY_ID },
						spMetadata: {
							entityID: "http://localhost:3000/api/auth/sso/saml2/sp/metadata",
						},
					},
				},
				headers: registrant.headers,
			});
		/** The entries about connections, oldest first, without the others. */
		const entries = async () => {
			const rows = await (
				await instance.auth.$context
			).adapter.findMany<AuditLogRow>({
				model: "auditLog",
				sortBy: { field: "orderKey", direction: "asc" },
			});
			return rows
				.filter((row) => row.type.startsWith("sso."))
				.map((row) => ({
					type: row.type,
					userId: row.userId,
					organizationId: row.organizationId,
					actorId: row.actorId,
					payload: JSON.parse(row.payload) as Record<string, unknown>,
				}));
		};
		return { ...instance, registrant, register, entries };
	}

	it("records a registration, an update, a verified domain and a deletion", async () => {
		const { auth, registrant, register, entries } = await setup();
		const userId = registrant.user.id;
		const created = await register("acme");
		await auth.api.updateSSOProvider({
			body: {
				providerId: "acme",
				domain: "acme.test",
				samlConfig: { entryPoint: "https://idp.example.com/sso2" },
			},
			headers: registrant.headers,
		});
		const { domainVerificationToken } =
			await auth.api.requestDomainVerification({
				body: { providerId: "acme" },
				headers: registrant.headers,
			});
		dnsMock.resolveTxt.mockResolvedValue([
			[`_entro-auth-token-acme=${domainVerificationToken}`],
		]);
		await auth.api.verifyDomain({
			body: { providerId: "acme" },
			headers: registrant.headers,
		});
		await auth.api.deleteSSOProvider({
			body: { providerId: "acme" },
			headers: registrant.headers,
		});

		expect(created.providerId).toBe("acme");
		const subject = { userId, organizationId: null, actorId: userId };
		const payload = { providerId: "acme", protocol: "saml" };
		expect(await entries()).toEqual([
			{ type: "sso.provider_registered", ...subject, payload },
			{
				type: "sso.provider_updated",
				...subject,
				payload: { ...payload, fields: "domain,samlConfig" },
			},
			{
				type: "sso.domain_verified",
				...subject,
				payload: { ...payload, domain: "acme.test" },
			},
			{ type: "sso.provider_deleted", ...subject, payload },
		]);
	});

	it("names the organization, and the member who changed another member's connection", async () => {
		const { auth, client, registrant, register, entries, signInWithUser } =
			await setup();
		const org = await auth.api.createOrganization({
			body: { name: "Acme", slug: "acme" },
			headers: registrant.headers,
		});
		const colleague = await client.signUp.email({
			email: "colleague@acme.test",
			password: "colleague-password",
			name: "Colleague",
		});
		const colleagueId = colleague.data!.user.id;
		await auth.api.addMember({
			body: { userId: colleagueId, role: "admin", organizationId: org!.id },
		});
		const { headers } = await signInWithUser(
			"colleague@acme.test",
			"colleague-password",
		);
		await register("acme-org", org!.id);
		await auth.api.updateSSOProvider({
			body: { providerId: "acme-org", domain: "acme-org.test" },
			headers,
		});

		// About the organization and nobody else: the registrant is named as
		// whoever acted, like the colleague after them.
		const about = { userId: null, organizationId: org!.id };
		const payload = { providerId: "acme-org", protocol: "saml" };
		expect(await entries()).toEqual([
			{
				type: "sso.provider_registered",
				...about,
				actorId: registrant.user.id,
				payload: { ...payload, actorId: registrant.user.id },
			},
			{
				type: "sso.provider_updated",
				...about,
				actorId: colleagueId,
				payload: { ...payload, fields: "domain", actorId: colleagueId },
			},
		]);
	});

	it("shows an organization's entries to its administrators, and no more to one who has left", async () => {
		const { auth, client, registrant, entries, signInWithUser } = await setup();
		const org = await auth.api.createOrganization({
			body: { name: "Acme", slug: "acme" },
			headers: registrant.headers,
		});
		const signedUp = await client.signUp.email({
			email: "leaver@acme.test",
			password: "leaver-password",
			name: "Leaver",
		});
		const leaverId = signedUp.data!.user.id;
		const membership = await auth.api.addMember({
			body: { userId: leaverId, role: "admin", organizationId: org!.id },
		});
		const leaver = await signInWithUser("leaver@acme.test", "leaver-password");
		// The one who will leave registers the organization's connection.
		await auth.api.registerSSOProvider({
			body: {
				providerId: "left-behind",
				issuer: IDP_ENTITY_ID,
				domain: "left-behind.example.com",
				organizationId: org!.id,
				samlConfig: {
					entryPoint: "https://idp.example.com/sso",
					cert: IDP_CERTIFICATE,
					callbackUrl: "http://localhost:3000/dashboard",
					idpMetadata: { entityID: IDP_ENTITY_ID },
					spMetadata: {
						entityID: "http://localhost:3000/api/auth/sso/saml2/sp/metadata",
					},
				},
			},
			headers: leaver.headers,
		});
		const typesFor = async (headers: Headers, organizationId?: string) =>
			(
				await auth.api.listAuditLog({
					headers,
					query: { limit: 200, ...(organizationId ? { organizationId } : {}) },
				})
			).entries
				.map((entry) => entry.type)
				.filter((type) => type.startsWith("sso."));
		// While an administrator, they read it as the organization's.
		expect(await typesFor(leaver.headers, org!.id)).toEqual([
			"sso.provider_registered",
		]);

		await auth.api.removeMember({
			body: { memberIdOrEmail: membership!.id, organizationId: org!.id },
			headers: registrant.headers,
		});
		await auth.api.updateSSOProvider({
			body: { providerId: "left-behind", domain: "kept.example.com" },
			headers: registrant.headers,
		});

		expect((await entries()).map((entry) => entry.type)).toEqual([
			"sso.provider_registered",
			"sso.provider_updated",
		]);
		// Gone from the organization: nothing of it among their own entries,
		// not even the registration they made, and its log is closed to them.
		expect(await typesFor(leaver.headers)).toEqual([]);
		await expect(typesFor(leaver.headers, org!.id)).rejects.toMatchObject({
			statusCode: 403,
		});
		expect(await typesFor(registrant.headers, org!.id)).toEqual([
			"sso.provider_updated",
			"sso.provider_registered",
		]);
	});

	it("records nothing for a registration that was refused", async () => {
		const { register, entries } = await setup();
		await register("taken");
		await expect(register("taken")).rejects.toMatchObject({
			status: "UNPROCESSABLE_ENTITY",
		});
		expect((await entries()).map((entry) => entry.type)).toEqual([
			"sso.provider_registered",
		]);
	});
});

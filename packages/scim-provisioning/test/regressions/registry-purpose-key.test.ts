// A stored target's credentials are encrypted with a key derived for that purpose from Entro
// Auth's secret, not with the secret itself, so the ciphertext can't be taken for (or made into)
// another plugin's, and rotating `secrets` still re-encrypts them with the newest version.
import { deriveEncryptionKey, symmetricDecrypt } from "entro-auth/crypto";
import { describe, expect, it } from "vitest";
import type { Adapter } from "../../src/outbox";
import {
	CREDENTIALS_PURPOSE,
	registrySource,
	seal,
	TARGET_MODEL,
} from "../../src/registry";
import { createHost } from "../support/host";
import { mockScim } from "../support/mock-scim";

type Host = Awaited<ReturnType<typeof createHost>>;

async function owner(h: Host) {
	const up = await h.auth.api.signUpEmail({
		body: {
			email: "olive@example.com",
			password: "correct-horse-battery",
			name: "Olive",
		},
	});
	await h.ctx.internalAdapter.updateUser(up.user.id, { emailVerified: true });
	const res = await h.auth.api.signInEmail({
		body: { email: "olive@example.com", password: "correct-horse-battery" },
		asResponse: true,
	});
	const headers = new Headers({
		cookie: res.headers
			.getSetCookie()
			.map((c) => c.split(";")[0])
			.join("; "),
	});
	const org = (await h.auth.api.createOrganization({
		body: { name: "Acme", slug: "acme" },
		headers,
	}))!;
	return { headers, org };
}

describe("registry: the key that encrypts stored credentials", () => {
	it("is derived for its purpose: the secret itself doesn't decrypt them", async () => {
		const remote = mockScim();
		const h = await createHost({
			targets: [],
			registry: { fetch: remote.fetch },
		});
		const { headers, org } = await owner(h);
		await h.auth.api.scimProvisioningCreateTarget({
			body: {
				organizationId: org.id,
				enabled: false,
				settings: { url: "https://app.example.com/scim/v2" },
				credentials: { token: "the-production-token" },
			},
			headers,
		});
		const [row] = await h.ctx.adapter.findMany<{ sealed: string }>({
			model: TARGET_MODEL,
		});
		await expect(
			symmetricDecrypt({ key: h.ctx.secretConfig, data: row!.sealed }),
		).rejects.toThrow();
		const plain = JSON.parse(
			await symmetricDecrypt({
				key: deriveEncryptionKey(h.ctx.secretConfig, CREDENTIALS_PURPOSE),
				data: row!.sealed,
			}),
		) as { credentials: unknown };
		expect(plain.credentials).toEqual({ token: "the-production-token" });
	});

	it("keeps the secret's versions, so credentials sealed before a rotation are read and sealed again", async () => {
		const h = await createHost({ targets: [], registry: {} });
		const old = deriveEncryptionKey(
			{
				keys: new Map([[1, "old-secret-that-is-at-least-32-characters-long"]]),
				currentVersion: 1,
			},
			CREDENTIALS_PURPOSE,
		);
		const rotated = deriveEncryptionKey(
			{
				keys: new Map([
					[2, "new-secret-that-is-at-least-32-characters-long"],
					[1, "old-secret-that-is-at-least-32-characters-long"],
				]),
				currentVersion: 2,
			},
			CREDENTIALS_PURPOSE,
		);
		const settings = { url: "https://app.example.com/scim/v2" };
		await h.ctx.adapter.create({
			model: TARGET_MODEL,
			data: {
				targetId: "t1",
				organizationId: "org1",
				type: "scim",
				config: JSON.stringify(settings),
				sealed: await seal(old, "t1", "org1", { token: "tok" }, settings),
				enabled: true,
				createdAt: new Date(),
				updatedAt: new Date(),
			},
		});
		const source = registrySource(
			[],
			h.ctx.adapter as unknown as Adapter,
			rotated,
			{},
			{ error: () => {} },
		);
		expect(await source.get("t1")).toMatchObject({ token: "tok" });
		const [row] = await h.ctx.adapter.findMany<{ sealed: string }>({
			model: TARGET_MODEL,
		});
		expect(row!.sealed.startsWith("$ba$2$")).toBe(true);
	});
});

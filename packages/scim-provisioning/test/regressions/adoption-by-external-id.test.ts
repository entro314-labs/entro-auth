// An account that already carries our externalId (at Entra ID, our immutableId) was taken as ours
// whether or not this server made it. An administrator who federates Entra with a SAML identity
// provider sets that very value on cloud accounts by hand; a SCIM app may have it on an account
// another tool made. With `adopt` off the create took the account over anyway (at Entra it was
// updated, switched back on, or restored from the recycle bin), recorded it as a fresh create, and
// a later delete removed the administrator's account. Now an account counts as ours only when this
// user has a pending create for it (a create of ours whose reply was lost) or a link to it; any
// other is taken over only with `adopt: true`, and then recorded as adopted: never deleted by us.
import { describe, expect, it } from "vitest";
import { defaultScimUser } from "../../src";
import { outbox } from "../../src/outbox";
import type { Adapter } from "../../src/outbox";
import { createHost } from "../support/host";
import type { GraphStoredUser } from "../support/mock-graph";

type Host = Awaited<ReturnType<typeof createHost>>;

/** The persistent NameID a host might send: known before the user exists, as an administrator would set it. */
const nameId = (email: string) => `nameid-${email}`;
const mapUser = (user: Parameters<typeof defaultScimUser>[0]) => ({
	...defaultScimUser(user),
	externalId: nameId(user.email),
});
const E = {
	id: "entra",
	type: "entra-id" as const,
	deprovision: "delete" as const,
	mapUser,
};
const EMAIL = "user1@example.com";

/** An Entra account an administrator made and federated: it already holds the user's NameID. */
const federated = (over: Partial<GraphStoredUser> = {}): GraphStoredUser => ({
	id: "admins-own",
	userPrincipalName: "ada.cloud@example.com",
	displayName: "Made By An Admin",
	mailNickname: "ada.cloud",
	accountEnabled: true,
	onPremisesImmutableId: nameId(EMAIL),
	...over,
});

/** Everything queued, run now, until nothing is left that can run. */
async function drain(h: Host) {
	for (let i = 0; i < 6 && (await h.jobs()).some((j) => !j.failed); i++) {
		await h.db
			.prepare('UPDATE "scimProvisioningJob" SET "nextAttemptAt" = 0')
			.run();
		await h.auth.api.scimProvisioningRun({ body: {} });
		await h.settle();
	}
}

/** The user's job, run once more from the start (as a reconcile or their next change would). */
async function again(h: Host, userId: string) {
	await h.db
		.prepare(
			'UPDATE "scimProvisioningJob" SET "nextAttemptAt" = 0, "failed" = 0, "attempts" = 0 WHERE "userId" = ?',
		)
		.run(userId);
	await h.auth.api.scimProvisioningRun({ body: {} });
	await h.settle();
}

describe("Entra ID: an account holding our immutableId that this server didn't make", () => {
	for (const [what, setup] of [
		["enabled", (h: Host) => h.graph.users.set("admins-own", federated())],
		[
			"disabled by an administrator",
			(h: Host) =>
				h.graph.users.set("admins-own", federated({ accountEnabled: false })),
		],
		[
			"with the same userPrincipalName",
			(h: Host) =>
				h.graph.users.set(
					"admins-own",
					federated({ userPrincipalName: EMAIL, mailNickname: "user1" }),
				),
		],
		[
			"in the recycle bin",
			(h: Host) =>
				h.graph.bin.set(
					"admins-own",
					federated({
						userPrincipalName: `adminsownada.cloud@example.com`,
						binnedUpn: "ada.cloud@example.com",
					}),
				),
		],
	] as const)
		it(`${what}: left alone without adopt, never linked, and never deleted later`, async () => {
			const h = await createHost({ targets: [E] });
			setup(h);
			const before = structuredClone(
				h.graph.users.get("admins-own") ?? h.graph.bin.get("admins-own"),
			);
			const u = await h.user("Ada Lovelace");
			expect(u.email).toBe(EMAIL);
			const unchanged = () => {
				expect(
					h.graph.users.get("admins-own") ?? h.graph.bin.get("admins-own"),
				).toEqual(before);
				expect(h.graph.bin.has("admins-own")).toBe(
					what === "in the recycle bin",
				);
			};
			unchanged();
			// Read, at most: never changed, switched on or restored.
			expect(
				h.graph.requests.filter(
					(r) => r.path.includes("/admins-own") && r.method !== "GET",
				),
			).toEqual([]);
			expect(await h.jobs()).toEqual([
				expect.objectContaining({
					userId: u.id,
					failed: true,
					lastError: expect.stringContaining("adopt: true"),
				}),
			]);
			expect(await h.links()).toEqual([]);
			// Tried again: still refused, still nothing linked (no pending link left behind as "ours").
			await again(h, u.id);
			unchanged();
			expect(await h.links()).toEqual([]);
			// The user leaves, with deprovision "delete": nothing of theirs there, so nothing deleted.
			await h.ctx.internalAdapter.updateUser(u.id, { banned: true });
			await h.settle();
			await drain(h);
			unchanged();
			expect(await h.links()).toEqual([]);
		});

	it("with adopt: true, an enabled one is taken over, recorded as adopted, and deactivated (never deleted) when the user leaves", async () => {
		const h = await createHost({ targets: [{ ...E, adopt: true }] });
		h.graph.users.set("admins-own", federated());
		const u = await h.user("Ada Lovelace");
		expect(h.graph.users.get("admins-own")).toMatchObject({
			displayName: "Ada Lovelace",
			userPrincipalName: EMAIL,
			accountEnabled: true,
		});
		expect(atGraphIds(h)).toEqual(["admins-own"]);
		expect(await h.links()).toEqual([
			expect.objectContaining({
				userId: u.id,
				remoteId: "admins-own",
				adopted: true,
			}),
		]);
		expect(await h.jobs()).toEqual([]);
		await h.ctx.internalAdapter.updateUser(u.id, { banned: true });
		await h.settle();
		await drain(h);
		expect(h.graph.users.get("admins-own")).toMatchObject({
			accountEnabled: false,
		});
		expect(h.graph.bin.size).toBe(0);
	});

	it("with adopt: true, a disabled one or one in the recycle bin still isn't switched back on", async () => {
		const h = await createHost({ targets: [{ ...E, adopt: true }] });
		h.graph.users.set("admins-own", federated({ accountEnabled: false }));
		const u = await h.user("Ada Lovelace");
		expect(h.graph.users.get("admins-own")).toEqual(
			federated({ accountEnabled: false }),
		);
		expect(await h.jobs()).toEqual([
			expect.objectContaining({
				userId: u.id,
				failed: true,
				lastError: expect.stringContaining("disabled"),
			}),
		]);
		expect(await h.links()).toEqual([]);

		const h2 = await createHost({ targets: [{ ...E, adopt: true }] });
		h2.graph.bin.set("admins-own", federated());
		const v = await h2.user("Ada Lovelace");
		expect(h2.graph.bin.has("admins-own")).toBe(true);
		expect(h2.graph.users.size).toBe(0);
		expect(await h2.jobs()).toEqual([
			expect.objectContaining({
				userId: v.id,
				failed: true,
				lastError: expect.stringContaining("recycle bin"),
			}),
		]);
		expect(await h2.links()).toEqual([]);
	});

	it("with adopt: true, a purge deactivates the adopted account and doesn't delete it", async () => {
		// The default externalId (the user's id): the box below runs without the auth context mapUser needs.
		const target = {
			id: "entra",
			type: "entra-id" as const,
			deprovision: "delete" as const,
			adopt: true,
		};
		const h = await createHost({
			decommission: true,
			targets: [{ ...target, decommission: true }],
		});
		// Marked for decommission: nothing is sent yet.
		const u = await h.user("Ada Lovelace");
		h.graph.users.set("admins-own", federated({ onPremisesImmutableId: u.id }));
		// Delivered with the target as it was before it was marked.
		const box = outbox(
			{
				decommission: true,
				targets: [
					{
						...target,
						url: h.graph.url,
						entra: {
							tenantId: h.graph.tenantId,
							clientId: h.graph.clientId,
							clientSecret: h.graph.clientSecret,
							tokenUrl: h.graph.tokenUrl,
						},
						fetch: h.graph.fetch,
					},
				],
			},
			h.ctx.adapter as unknown as Adapter,
			{ warn() {}, error() {} },
		);
		await box.resume("entra");
		for (let i = 0; i < 6 && (await h.jobs()).length; i++) {
			await h.db
				.prepare('UPDATE "scimProvisioningJob" SET "nextAttemptAt" = 0')
				.run();
			await box.runDue(200);
			await h.settle();
		}
		expect(await h.links()).toEqual([
			expect.objectContaining({ userId: u.id, adopted: true }),
		]);
		const state = async () =>
			(
				(await h.auth.api.scimProvisioningStatus({
					body: { targetId: "entra" },
				})) as {
					targets: { decommission?: { state: string; phase: string } | null }[];
				}
			).targets[0]?.decommission ?? null;
		const until = async (phase: string) => {
			for (let i = 0; i < 30; i++) {
				const s = await state();
				if (s?.phase === phase && s.state === "complete") return;
				await h.db
					.prepare('UPDATE "scimProvisioningJob" SET "nextAttemptAt" = 0')
					.run();
				await h.auth.api.scimProvisioningRun({ body: { limit: 200 } });
				await h.settle();
			}
			throw new Error(`no complete ${phase}: ${JSON.stringify(await state())}`);
		};
		await h.auth.api.scimProvisioningDecommission({
			body: { targetId: "entra", confirm: 1 },
		});
		await until("deactivate");
		await h.auth.api.scimProvisioningDecommission({
			body: { targetId: "entra", phase: "purge" } as never,
		});
		await until("purge");
		expect(h.graph.users.get("admins-own")).toMatchObject({
			accountEnabled: false,
		});
		expect(h.graph.bin.size).toBe(0);
	});

	it("a first create Graph refused (403, before admin consent) leaves no pending link: an account federated meanwhile isn't taken as ours", async () => {
		const h = await createHost({ targets: [E] });
		h.graph.refuse.create = true;
		const u = await h.user("Ada Lovelace");
		expect(h.graph.users.size).toBe(0);
		expect(await h.jobs()).toEqual([
			expect.objectContaining({ userId: u.id, failed: false, lastStatus: 403 }),
		]);
		// Refused: nothing was made, so nothing is pending.
		expect(await h.links()).toEqual([]);
		h.graph.users.set("admins-own", federated());
		await again(h, u.id);
		expect(h.graph.users.get("admins-own")).toEqual(federated());
		expect(await h.links()).toEqual([]);
		expect(await h.jobs()).toEqual([
			expect.objectContaining({
				userId: u.id,
				failed: true,
				lastError: expect.stringContaining("adopt: true"),
			}),
		]);
	});

	it("a create of ours whose reply was lost (a pending link) is still ours: found by its immutableId, live or in the bin", async () => {
		const h = await createHost({ targets: [E] });
		const u = await h.user("Ada Lovelace");
		const id = [...h.graph.users.keys()][0]!;
		// As after a lost reply: the link is pending, and the account went to the bin meanwhile.
		await h.db
			.prepare('UPDATE "scimProvisioningLink" SET "remoteId" = \'\'')
			.run();
		h.graph.bin.set(id, {
			...h.graph.users.get(id)!,
			binnedUpn: EMAIL,
			userPrincipalName: `${id.replace(/-/g, "")}${EMAIL}`,
		});
		h.graph.users.delete(id);
		await h.ctx.internalAdapter.updateUser(u.id, { name: "Ada Byron" });
		await h.settle();
		expect(h.graph.bin.size).toBe(0);
		expect(h.graph.users.get(id)).toMatchObject({
			displayName: "Ada Byron",
			accountEnabled: true,
		});
		expect(await h.links()).toEqual([
			expect.objectContaining({ remoteId: id, active: true }),
		]);
		expect((await h.links())[0]?.adopted).not.toBe(true);
	});
});

const atGraphIds = (h: Host) => [...h.graph.users.keys()];

describe("SCIM: an account with our externalId that this server didn't make", () => {
	const hand = (h: Host) =>
		h.app.users.set("hand", {
			id: "hand",
			userName: EMAIL,
			externalId: nameId(EMAIL),
			name: { givenName: "Made", familyName: "Elsewhere" },
			displayName: "Made Elsewhere",
			active: true,
		});

	it("is left alone without adopt, never linked, and never deleted later", async () => {
		const h = await createHost({
			targets: [{ id: "app", deprovision: "delete", mapUser }],
		});
		hand(h);
		const before = structuredClone(h.app.users.get("hand"));
		const u = await h.user("Ada Lovelace");
		expect(h.app.users.get("hand")).toEqual(before);
		expect(
			h.app.requests.filter(
				(r) => r.path.startsWith("/Users/hand") && r.method !== "GET",
			),
		).toEqual([]);
		expect(await h.jobs()).toEqual([
			expect.objectContaining({
				userId: u.id,
				failed: true,
				lastError: expect.stringContaining("adopt: true"),
			}),
		]);
		expect(await h.links()).toEqual([]);
		await again(h, u.id);
		expect(await h.links()).toEqual([]);
		await h.ctx.internalAdapter.updateUser(u.id, { banned: true });
		await h.settle();
		expect(h.app.users.get("hand")).toEqual(before);
	});

	it("after a first create the app refused (403), one made meanwhile is still left alone: by the retry, and when the user leaves", async () => {
		for (const then of ["retry", "leave"] as const) {
			const h = await createHost({
				targets: [{ id: "app", deprovision: "delete", mapUser }],
			});
			h.app.failOn("POST", /^\/Users$/, { status: 403 });
			const u = await h.user("Ada Lovelace");
			expect(await h.jobs()).toEqual([
				expect.objectContaining({ userId: u.id, failed: false }),
			]);
			// Refused: nothing was made, so nothing is pending.
			expect(await h.links()).toEqual([]);
			hand(h);
			const before = structuredClone(h.app.users.get("hand"));
			if (then === "retry") await again(h, u.id);
			else {
				await h.ctx.internalAdapter.updateUser(u.id, { banned: true });
				await h.settle();
				await again(h, u.id);
			}
			expect(h.app.users.get("hand")).toEqual(before);
			expect(await h.links()).toEqual([]);
		}
	});

	it("with adopt: true, it's taken over, recorded as adopted, and deactivated (never deleted) when the user leaves", async () => {
		const h = await createHost({
			targets: [{ id: "app", deprovision: "delete", mapUser, adopt: true }],
		});
		hand(h);
		const u = await h.user("Ada Lovelace");
		expect(h.app.users.get("hand")).toMatchObject({
			displayName: "Ada Lovelace",
			active: true,
		});
		expect(await h.links()).toEqual([
			expect.objectContaining({ remoteId: "hand", adopted: true }),
		]);
		await h.ctx.internalAdapter.updateUser(u.id, { banned: true });
		await h.settle();
		expect(h.app.users.get("hand")).toMatchObject({ active: false });
	});
});

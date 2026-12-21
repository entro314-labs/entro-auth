// Taking over an account that already exists at an app is opt-in for every target type. With
// `update: "put"` (the default), taking over replaces every attribute of an account an
// administrator made by hand there, so a target does it only with `adopt: true`; otherwise the
// create fails with an error that names the option, and the account is left as it was.
import { describe, expect, it } from "vitest";
import { createHost } from "../support/host";

type Host = Awaited<ReturnType<typeof createHost>>;

/** An account made by hand at the app, with a title our plugin doesn't send. */
async function madeByHand(h: Host) {
	await h.app.fetch(`${h.app.url}/Users`, {
		method: "POST",
		headers: { authorization: `Bearer ${h.app.token}` },
		body: JSON.stringify({
			userName: "hand@example.com",
			name: { givenName: "Hand", familyName: "Made" },
			title: "Set by an administrator",
		}),
	});
	return [...h.app.users.values()][0]!;
}

describe("adoption is off unless a target sets adopt", () => {
	it("a SCIM target without adopt: refused with an error naming the option, and the account untouched", async () => {
		const h = await createHost();
		const before = structuredClone(await madeByHand(h));
		const u = await h.ctx.internalAdapter.createUser(
			{ email: "hand@example.com", name: "Hand Made", emailVerified: true },
			{ method: "admin" },
		);
		await h.settle();
		expect(await h.jobs()).toEqual([
			expect.objectContaining({
				userId: u.id,
				failed: true,
				lastError: expect.stringContaining("adopt: true"),
			}),
		]);
		expect([...h.app.users.values()]).toEqual([before]);
		expect(h.app.requests.filter((r) => r.method === "PUT")).toEqual([]);
		expect(await h.links()).toEqual([]);
	});

	it("with adopt: true, the account is taken over (and marked adopted)", async () => {
		const h = await createHost({ targets: [{ id: "app", adopt: true }] });
		const before = await madeByHand(h);
		const u = await h.ctx.internalAdapter.createUser(
			{ email: "hand@example.com", name: "Hand Made", emailVerified: true },
			{ method: "admin" },
		);
		await h.settle();
		expect(await h.links()).toEqual([
			expect.objectContaining({
				userId: u.id,
				remoteId: before.id,
				adopted: true,
			}),
		]);
	});

	it("an app that ignores externalId, after a lost create reply: the job fails and says so, the pending link kept", async () => {
		// The account found may be the one our own create made, or one made by hand meanwhile: with
		// adoption off, it isn't taken, and the pending link stays so a later leave still looks for it.
		const h = await createHost({
			targets: [{ id: "app", keepsExternalId: false }],
			retry: { baseDelayMs: 0 },
		});
		h.app.fail({ lostReply: true });
		const u = await h.user();
		await h.auth.api.scimProvisioningRun({ body: {} });
		expect(h.app.users.size).toBe(1);
		expect(await h.jobs()).toEqual([
			expect.objectContaining({
				userId: u.id,
				failed: true,
				lastError: expect.stringMatching(
					/a create's reply was lost.*set adopt: true.*can't tell whether the app's account is ours/,
				),
			}),
		]);
		expect(await h.links()).toEqual([
			expect.objectContaining({ userId: u.id, remoteId: "" }),
		]);
	});
});

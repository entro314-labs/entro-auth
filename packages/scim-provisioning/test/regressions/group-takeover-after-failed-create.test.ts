// Found in review: at an app that drops externalId, a group made by hand AFTER our first create
// failed (503, timeout) was taken over on the retry: its 409 found a group with no externalId, and
// the pending link was taken as proof the group was ours, so its members were rewritten. A group
// without our externalId may be ours only if everyone in it is someone we'd put there, and even
// then nothing proves this server made it: our own create whose reply was lost is taken up only
// with `adopt: true` (recorded as adopted, so never deleted by us), and refused without it.
import { expect, it } from "vitest";
import { createHost } from "../support/host";

/** A host whose app answers the first POST /Groups with a 503 or a lost reply. */
async function setup(answer: "fail" | "lose", adopt = false) {
	const h = await createHost({
		targets: [
			{
				id: "app",
				groups: true,
				keepsExternalId: false,
				...(adopt ? { adopt: true } : {}),
			},
		],
		retry: { baseDelayMs: 0 },
	});
	h.app.failOn(
		"POST",
		/^\/Groups$/,
		answer === "fail" ? { status: 503 } : { lostReply: true },
	);
	const signUp = await h.auth.api.signUpEmail({
		body: {
			email: "owner@example.com",
			password: "correct-horse-battery",
			name: "Olive Owner",
		},
	});
	await h.ctx.internalAdapter.updateUser(signUp.user.id, {
		emailVerified: true,
	});
	await h.settle();
	const res = await h.auth.api.signInEmail({
		body: { email: "owner@example.com", password: "correct-horse-battery" },
		asResponse: true,
	});
	const headers = {
		cookie: res.headers
			.getSetCookie()
			.map((c) => c.split(";")[0])
			.join("; "),
	};
	return {
		h,
		headers,
		owner: [...h.app.users.values()].find(
			(u) => u.userName === "owner@example.com",
		)!,
	};
}

it("a hand-made group, made after our first create failed, isn't taken over", async () => {
	const { h, headers } = await setup("fail");
	await h.auth.api.createOrganization({
		body: { name: "Admins", slug: "admins" },
		headers,
	});
	await h.settle();
	expect(h.app.groups.size).toBe(0);
	// Meanwhile an admin at the app makes their own "Admins" group, with someone else in it.
	const at = {
		"content-type": "application/scim+json",
		authorization: `Bearer ${h.app.token}`,
	};
	const hand = (await (
		await h.app.fetch(`${h.app.url}/Users`, {
			method: "POST",
			headers: at,
			body: JSON.stringify({
				userName: "hand@example.com",
				name: { givenName: "Hand", familyName: "Made" },
			}),
		})
	).json()) as { id: string };
	await h.app.fetch(`${h.app.url}/Groups`, {
		method: "POST",
		headers: at,
		body: JSON.stringify({
			displayName: "Admins",
			members: [{ value: hand.id }],
		}),
	});
	await h.auth.api.scimProvisioningRun({ body: {} });
	await h.settle();
	expect([...h.app.groups.values()]).toEqual([
		expect.objectContaining({
			displayName: "Admins",
			members: [{ value: hand.id }],
		}),
	]);
});

it("our own group, whose create reply was lost, is refused without adopt (nothing shows we made it), and left as it is", async () => {
	const { h, headers, owner } = await setup("lose");
	await h.auth.api.createOrganization({
		body: { name: "Acme", slug: "acme" },
		headers,
	});
	await h.settle();
	await h.auth.api.scimProvisioningRun({ body: {} });
	await h.settle();
	expect([...h.app.groups.values()]).toEqual([
		expect.objectContaining({
			displayName: "Acme",
			members: [{ value: owner.id }],
		}),
	]);
	expect(
		await h.ctx.adapter.findMany({ model: "scimProvisioningGroupLink" }),
	).toEqual([]);
	expect((await h.jobs()).find((j) => j.kind === "group")).toMatchObject({
		failed: true,
		lastError: expect.stringContaining("set adopt: true"),
	});
});

it("with adopt: true, our own group, whose create reply was lost, is found and kept (no second group), as adopted", async () => {
	const { h, headers, owner } = await setup("lose", true);
	await h.auth.api.createOrganization({
		body: { name: "Acme", slug: "acme" },
		headers,
	});
	await h.settle();
	await h.auth.api.scimProvisioningRun({ body: {} });
	await h.settle();
	expect([...h.app.groups.values()]).toEqual([
		expect.objectContaining({
			displayName: "Acme",
			members: [{ value: owner.id }],
		}),
	]);
	const links = await h.ctx.adapter.findMany<{
		remoteId: string;
		adopted?: boolean | null;
	}>({
		model: "scimProvisioningGroupLink",
	});
	expect(links.map((l) => l.remoteId)).toEqual([
		[...h.app.groups.values()][0]!.id,
	]);
	expect(links.map((l) => l.adopted)).toEqual([true]);
});

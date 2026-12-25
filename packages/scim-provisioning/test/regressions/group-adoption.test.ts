// A group without our externalId (at an app that drops it) was taken as ours whenever a create of
// ours was pending and everyone in the group was someone we'd put there. The pending link stayed
// after a create the app refused (a 400) or kept refusing (days of 403s), so a group an
// administrator made meanwhile was rewritten to our members, linked as ours, and deleted with the
// organization, by a purge, or at once by a rename at an app that can't rename. Now such a group
// is taken over only with `adopt: true`, recorded as adopted, and never deleted by us (emptied
// instead); a refused create drops its pending link, as a user's does.
import { describe, expect, it } from "vitest";
import { createHost } from "../support/host";

type Host = Awaited<ReturnType<typeof createHost>>;

async function setup(o: { adopt?: boolean; recreate?: boolean } = {}) {
	const h = await createHost({
		targets: [
			{
				id: "app",
				groups: true,
				keepsExternalId: false,
				...(o.adopt ? { adopt: true } : {}),
				...(o.recreate ? { compat: { groupRename: "recreate" as const } } : {}),
			},
		],
		retry: { baseDelayMs: 0 },
	});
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
	const owner = [...h.app.users.values()].find(
		(u) => u.userName === "owner@example.com",
	)!;
	return { h, headers, owner };
}

/** An administrator's own group at the app: our organization's name, and only people we'd put there. */
async function handMade(h: Host, name: string, members: string[]) {
	const res = await h.app.fetch(`${h.app.url}/Groups`, {
		method: "POST",
		headers: {
			"content-type": "application/scim+json",
			authorization: `Bearer ${h.app.token}`,
		},
		body: JSON.stringify({
			displayName: name,
			members: members.map((value) => ({ value })),
		}),
	});
	return ((await res.json()) as { id: string }).id;
}

const groupLinks = (h: Host) =>
	h.ctx.adapter.findMany<{ remoteId: string; adopted?: boolean | null }>({
		model: "scimProvisioningGroupLink",
	});
const groupJob = async (h: Host) =>
	(await h.jobs()).find((j) => j.kind === "group");
/** Writes to one group at the app (anything but reading it). */
const writesTo = (h: Host, id: string) =>
	h.app.requests.filter(
		(r) => r.path === `/Groups/${id}` && r.method !== "GET",
	);
/** Everything queued, run now. */
async function run(h: Host) {
	await h.db
		.prepare('UPDATE "scimProvisioningJob" SET "nextAttemptAt" = 0')
		.run();
	await h.auth.api.scimProvisioningRun({ body: {} });
	await h.settle();
}

describe("a group this server didn't provably make", () => {
	it("a create the app refuses (400) drops its pending link, so a group made meanwhile is refused, not taken", async () => {
		const { h, headers, owner } = await setup();
		h.app.failOn("POST", /^\/Groups$/, { status: 400 });
		const org = await h.auth.api.createOrganization({
			body: { name: "Acme", slug: "acme" },
			headers,
		});
		await h.settle();
		expect(await groupLinks(h)).toEqual([]);
		const id = await handMade(h, "Acme", [owner.id]);
		// The organization changes: its group is delivered again.
		await h.auth.api.updateOrganization({
			body: { organizationId: org!.id, data: { logo: "https://x.example/l" } },
			headers,
		});
		await h.settle();
		await run(h);
		expect(writesTo(h, id)).toEqual([]);
		expect(await groupLinks(h)).toEqual([]);
		expect(await groupJob(h)).toMatchObject({ failed: true });
	});

	it("after a create that failed retryably (403), the group is left alone without adopt, and survives the organization's delete", async () => {
		const { h, headers, owner } = await setup();
		h.app.failOn("POST", /^\/Groups$/, { status: 403 });
		const org = await h.auth.api.createOrganization({
			body: { name: "Acme", slug: "acme" },
			headers,
		});
		await h.settle();
		const id = await handMade(h, "Acme", [owner.id]);
		await run(h);
		expect(writesTo(h, id)).toEqual([]);
		expect(await groupLinks(h)).toEqual([]);
		expect(await groupJob(h)).toMatchObject({
			failed: true,
			lastError: expect.stringContaining("adopt: true"),
		});
		await h.auth.api.deleteOrganization({
			body: { organizationId: org!.id },
			headers,
		});
		await h.settle();
		await run(h);
		expect(h.app.groups.get(id)).toMatchObject({
			displayName: "Acme",
			members: [{ value: owner.id }],
		});
		expect(writesTo(h, id)).toEqual([]);
	});

	it("a rename at an app that can't rename never deletes it", async () => {
		const { h, headers, owner } = await setup({ recreate: true });
		h.app.failOn("POST", /^\/Groups$/, { status: 403 });
		const org = await h.auth.api.createOrganization({
			body: { name: "Acme", slug: "acme" },
			headers,
		});
		await h.settle();
		const id = await handMade(h, "Acme", [owner.id]);
		await h.auth.api.updateOrganization({
			body: { organizationId: org!.id, data: { name: "Acme Corp" } },
			headers,
		});
		await h.settle();
		await run(h);
		expect(h.app.groups.get(id)).toMatchObject({
			displayName: "Acme",
			members: [{ value: owner.id }],
		});
		expect(writesTo(h, id)).toEqual([]);
		expect((await groupLinks(h)).filter((l) => l.remoteId === id)).toEqual([]);
	});

	it("with adopt: true it's taken over and recorded as adopted; the organization's delete empties it, never deletes it", async () => {
		const { h, headers, owner } = await setup({ adopt: true });
		h.app.failOn("POST", /^\/Groups$/, { status: 403 });
		const org = await h.auth.api.createOrganization({
			body: { name: "Acme", slug: "acme" },
			headers,
		});
		await h.settle();
		const id = await handMade(h, "Acme", [owner.id]);
		await run(h);
		expect(await groupLinks(h)).toEqual([
			expect.objectContaining({ remoteId: id, adopted: true }),
		]);
		expect(await groupJob(h)).toBeUndefined();
		await h.auth.api.deleteOrganization({
			body: { organizationId: org!.id },
			headers,
		});
		await h.settle();
		await run(h);
		expect(h.app.groups.get(id)).toMatchObject({
			displayName: "Acme",
			members: [],
		});
		expect(h.app.requests.some((r) => r.method === "DELETE")).toBe(false);
		expect(await groupLinks(h)).toEqual([]);
	});

	it("with adopt: true, a rename at an app that can't rename makes a new group and empties the adopted one, never deleting it", async () => {
		const { h, headers, owner } = await setup({ adopt: true, recreate: true });
		h.app.failOn("POST", /^\/Groups$/, { status: 403 });
		const org = await h.auth.api.createOrganization({
			body: { name: "Acme", slug: "acme" },
			headers,
		});
		await h.settle();
		const id = await handMade(h, "Acme", [owner.id]);
		await run(h);
		expect(await groupLinks(h)).toEqual([
			expect.objectContaining({ remoteId: id, adopted: true }),
		]);
		await h.auth.api.updateOrganization({
			body: { organizationId: org!.id, data: { name: "Acme Corp" } },
			headers,
		});
		await h.settle();
		await run(h);
		const renamed = [...h.app.groups.values()].find(
			(g) => g.displayName === "Acme Corp",
		)!;
		expect(renamed.members).toEqual([{ value: owner.id }]);
		expect(h.app.groups.get(id)).toMatchObject({
			displayName: "Acme",
			members: [],
		});
		// The new group is ours: no longer adopted.
		expect(await groupLinks(h)).toEqual([
			expect.objectContaining({ remoteId: renamed.id }),
		]);
		expect((await groupLinks(h))[0]?.adopted).not.toBe(true);
	});
});

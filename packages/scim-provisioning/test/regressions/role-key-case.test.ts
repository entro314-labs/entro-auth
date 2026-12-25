// Roles are named by people, so an organization can have both "Admin" and "admin". Their groups'
// keys must differ even where the database compares without case (MySQL), so a role with anything
// beyond [a-z0-9_-] is written encoded.
import { expect, it } from "vitest";
import { createHost } from "../support/host";

it('"Admin" and "admin" are two groups, with keys that differ without case too', async () => {
	const h = await createHost({
		targets: [
			{
				id: "app",
				roleGroups: true,
				// Group names compare without case at the app, so the two need names of their own.
				roleGroupName: (role) =>
					role === "Admin" ? "Head office" : "Administrators",
			},
		],
	});
	const org = await h.ctx.adapter.create<{ id: string }>({
		model: "organization",
		data: { name: "Acme", slug: "acme", createdAt: new Date() },
	});
	for (const [name, role] of [
		["Ann Upper", "Admin"],
		["Abe Lower", "admin"],
	] as const)
		await h.ctx.adapter.create({
			model: "member",
			data: {
				organizationId: org.id,
				userId: (await h.user(name)).id,
				role,
				createdAt: new Date(),
			},
		});
	await h.auth.api.scimProvisioningQueue({ body: { organizationId: org.id } });
	await h.settle();
	const links = await h.ctx.adapter.findMany<{
		key: string;
		subjectId: string;
	}>({ model: "scimProvisioningGroupLink" });
	expect(links.map((l) => [l.key, l.subjectId]).sort()).toEqual([
		[`app:role:${org.id}:admin`, `${org.id}:admin`],
		[`app:role:${org.id}:~41646d696e`, `${org.id}:Admin`],
	]);
	expect([...h.app.groups.values()].map((g) => g.members.length)).toEqual([
		1, 1,
	]);
});

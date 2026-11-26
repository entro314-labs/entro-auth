import { getTestInstance } from "@entro314labs/entro-auth/test";
import { describe, expect, it } from "vitest";
import { passkey } from ".";

const ORIGIN = "http://localhost:3000";

async function setup(freshAge = 600) {
	const { auth, client, signInWithTestUser } = await getTestInstance({
		baseURL: ORIGIN,
		session: { freshAge },
		plugins: [passkey()],
	});
	const { headers, user } = await signInWithTestUser();
	headers.set("origin", ORIGIN);
	const { adapter } = await auth.$context;
	const held = await adapter.create<{ id: string }>({
		model: "passkey",
		data: {
			userId: user.id,
			name: "This laptop",
			publicKey: "public-key",
			credentialID: "credential-id",
			counter: 0,
			deviceType: "multiDevice",
			backedUp: true,
			createdAt: new Date(),
		},
	});
	/** Makes the session look as if it signed in that many seconds ago. */
	const signedInAgo = (seconds: number) =>
		adapter.updateMany({
			model: "session",
			where: [{ field: "userId", value: user.id }],
			update: { createdAt: new Date(Date.now() - seconds * 1000) },
		});
	const remove = () =>
		client.$fetch<{ status: boolean }>("/passkey/delete-passkey", {
			method: "POST",
			headers,
			body: { id: held.id },
		});
	const count = () =>
		adapter.count({
			model: "passkey",
			where: [{ field: "userId", value: user.id }],
		});
	return { signedInAgo, remove, count };
}

describe("removing a passkey", () => {
	it("is refused from a session that signed in too long ago, and removes nothing", async () => {
		const { signedInAgo, remove, count } = await setup();
		await signedInAgo(60 * 60);

		const refused = await remove();

		expect(refused.error).toMatchObject({
			status: 403,
			code: "SESSION_NOT_FRESH",
		});
		expect(await count()).toBe(1);
	});

	it("goes through once the session is fresh again", async () => {
		const { signedInAgo, remove, count } = await setup();
		await signedInAgo(60 * 60);
		expect((await remove()).error?.status).toBe(403);

		await signedInAgo(0);
		const removed = await remove();

		expect(removed.data).toEqual({ status: true });
		expect(await count()).toBe(0);
	});

	it("control: asks for no fresh session where the app turned freshness off", async () => {
		const { signedInAgo, remove, count } = await setup(0);
		await signedInAgo(60 * 60);

		expect((await remove()).data).toEqual({ status: true });
		expect(await count()).toBe(0);
	});
});

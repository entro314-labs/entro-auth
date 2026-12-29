import { getTestInstance } from "entro-auth/test";
import { describe, expect, it } from "vitest";
import { getOpsisIDAssurance, opsisid } from ".";
import type { OpsisIDVerification } from ".";

// One of the purposes OpsisID grades: only those carry a level.
const PURPOSE = "rental_seeker";
const FUTURE = new Date("2099-01-01T00:00:00Z");
const PAST = new Date("2020-01-01T00:00:00Z");

async function setup() {
	const instance = await getTestInstance({
		plugins: [
			opsisid({
				issuer: "https://opsisid.test",
				clientId: "workspace",
				clientSecret: "key",
			}),
		],
	});
	const { user } = await instance.signInWithTestUser();
	const other = await instance.client.signUp.email({
		email: "somebody-else@example.com",
		password: "somebody-else-password",
		name: "Somebody Else",
	});
	const { adapter } = await instance.auth.$context;
	let count = 0;
	const store = (
		row: Partial<OpsisIDVerification> & { userId?: string } = {},
	) =>
		adapter.create({
			model: "opsisidVerification",
			data: {
				userId: user.id,
				sessionId: `vs_${++count}`,
				purpose: PURPOSE,
				country: "PL",
				status: "decided",
				outcome: "approved",
				level: 1,
				createdAt: new Date(),
				updatedAt: new Date(),
				...row,
			},
		});
	return { ...instance, userId: user.id, otherId: other.data!.user.id, store };
}

describe("the assurance a user's verifications support", () => {
	it("is nothing for a user who was never verified", async () => {
		const { auth, userId } = await setup();
		expect(
			await getOpsisIDAssurance(auth, userId, { purpose: PURPOSE }),
		).toBeNull();
	});

	it("counts only the user's own approved, decided and unlapsed verifications of the purpose", async () => {
		const { auth, userId, otherId, store } = await setup();
		// Each of these holds a higher level than the one that counts.
		await store({ status: "open", level: 3 });
		await store({ status: "review", level: 3 });
		await store({ status: "closed", level: 3 });
		await store({ outcome: "rejected", level: 3 });
		await store({ outcome: null, level: 3 });
		await store({ level: 3, validUntil: PAST });
		await store({ level: 3, purpose: "rental_lister" });
		await store({ level: -1 });
		await store({ level: 3, userId: otherId });
		await store({ level: null });
		expect(
			await getOpsisIDAssurance(auth, userId, { purpose: PURPOSE }),
		).toBeNull();

		await store({ level: 1, levelName: "basic", validUntil: FUTURE });
		expect(
			await getOpsisIDAssurance(auth, userId, { purpose: PURPOSE }),
		).toEqual({
			level: 1,
			levelName: "basic",
			verificationId: "vs_11",
			validUntil: FUTURE,
		});
		expect(
			await getOpsisIDAssurance(auth, otherId, { purpose: PURPOSE }),
		).toEqual({ level: 3, verificationId: "vs_9" });
	});

	it("takes the highest level that counts, and drops it the moment it lapses", async () => {
		const { auth, userId, store } = await setup();
		const lapses = new Date("2030-06-01T00:00:00Z");
		await store({ level: 1 });
		await store({ level: 2, validUntil: lapses });
		const at = (now: string) =>
			getOpsisIDAssurance(auth, userId, {
				purpose: PURPOSE,
				now: new Date(now),
			});
		expect((await at("2030-05-31T23:59:59Z"))?.level).toBe(2);
		expect((await at("2030-06-01T00:00:00Z"))?.level).toBe(1);
	});

	it("finds the highest level among more verifications than one read returns", async () => {
		const { auth, userId, store } = await setup();
		for (let made = 0; made < 105; made++) await store({ level: 1 });
		await store({ level: 2 });
		expect(
			(await getOpsisIDAssurance(auth, userId, { purpose: PURPOSE }))?.level,
		).toBe(2);
	});
});

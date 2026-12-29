import { getTestInstance } from "entro-auth/test";
import { describe, expect, it } from "vitest";
import {
	getOpsisIDAssurance,
	opsisid,
	opsisidAuthenticationContext,
	opsisidAuthnContext,
} from ".";
import type { OpsisIDVerification } from ".";

const PURPOSE = "identity_proofing";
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
		await store({ level: 3, purpose: "age_check" });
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
			verificationId: "vs_10",
			validUntil: FUTURE,
		});
		expect(
			await getOpsisIDAssurance(auth, otherId, { purpose: PURPOSE }),
		).toEqual({ level: 3, verificationId: "vs_8" });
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
});

describe("the class asserted to applications", () => {
	const classes = {
		1: "https://example.com/assurance/basic",
		3: "https://example.com/assurance/verified",
	};

	it("gives OpenID Connect the class of the highest configured level the user reaches", async () => {
		const { auth, userId, otherId, store } = await setup();
		const context = opsisidAuthenticationContext({
			auth: () => auth,
			purpose: PURPOSE,
			classes,
			unverified: "0",
		});
		expect(context.acrValuesSupported).toEqual([
			"0",
			"https://example.com/assurance/basic",
			"https://example.com/assurance/verified",
		]);
		const acrOf = async (id: string) =>
			(await context.resolve({ user: { id } })).acr;

		expect(await acrOf(userId)).toBe("0");
		await store({ level: 0 });
		expect(await acrOf(userId)).toBe("0");
		await store({ level: 2 });
		expect(await acrOf(userId)).toBe("https://example.com/assurance/basic");
		await store({ level: 5 });
		expect(await acrOf(userId)).toBe("https://example.com/assurance/verified");
		// Another person's verifications raise nothing for this one.
		expect(await acrOf(otherId)).toBe("0");
		expect(
			await context.resolve({ user: { id: userId }, amr: ["pwd", "otp"] }),
		).toEqual({
			acr: "https://example.com/assurance/verified",
			amr: ["pwd", "otp"],
		});
	});

	it("gives SAML the same class, with the levels weakest first", async () => {
		const { auth, userId, store } = await setup();
		const unspecified = "urn:oasis:names:tc:SAML:2.0:ac:classes:unspecified";
		const context = opsisidAuthnContext({
			auth: () => auth,
			purpose: PURPOSE,
			classes,
			unverified: unspecified,
		});
		expect(context.levels).toEqual([
			unspecified,
			"https://example.com/assurance/basic",
			"https://example.com/assurance/verified",
		]);
		expect(await context.current({ user: { id: userId } })).toBe(unspecified);
		await store({ level: 3 });
		expect(await context.current({ user: { id: userId } })).toBe(
			"https://example.com/assurance/verified",
		);
	});

	it("refuses classes that cannot be told apart", async () => {
		const { auth } = await setup();
		const base = { auth: () => auth, purpose: PURPOSE, unverified: "0" };
		const unusable: Record<number, string>[] = [
			{},
			{ 1: "0" },
			{ 1: "a", 2: "a" },
			{ 1.5: "a" },
		];
		for (const bad of unusable) {
			expect(
				() => opsisidAuthenticationContext({ ...base, classes: bad }),
				JSON.stringify(bad),
			).toThrow("OpsisID assurance classes");
		}
	});
});

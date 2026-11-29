import { afterEach, describe, expect, it, vi } from "vitest";
import { getTestInstance } from "../../test-utils/test-instance";
import { additionalEmails } from ".";
import { additionalEmailsClient } from "./client";

/**
 * More verified addresses than the one a person signs in with. An application
 * that decides something by "any address this person has proven" had only the
 * one to check.
 */
describe("additional emails", () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	const setup = async () => {
		const sent: { email: string; code: string; to: string }[] = [];
		const instance = await getTestInstance(
			{
				user: { deleteUser: { enabled: true } },
				plugins: [
					additionalEmails({
						async sendVerificationCode({ email, code, user }) {
							sent.push({ email, code, to: user.email });
						},
					}),
				],
			},
			{ clientOptions: { plugins: [additionalEmailsClient()] } },
		);
		const person = async (email: string) => {
			const password = "a-long-enough-password";
			await instance.auth.api.signUpEmail({
				body: { email, password, name: email },
			});
			const { headers } = await instance.signInWithUser(email, password);
			const user = await instance.db.findOne<{ id: string }>({
				model: "user",
				where: [{ field: "email", value: email }],
			});
			return { headers, password, email, id: user!.id };
		};
		const codeFor = (email: string) =>
			sent.findLast((mail) => mail.email === email)?.code ?? "";
		const add = async (headers: Headers, email: string) => {
			await instance.client.additionalEmail.request({
				email,
				fetchOptions: { headers },
			});
			return instance.client.additionalEmail.verify({
				email,
				code: codeFor(email),
				fetchOptions: { headers },
			});
		};
		const listed = async (headers: Headers) =>
			(
				await instance.client.additionalEmail.list({
					fetchOptions: { headers },
				})
			).data?.map((entry) => entry.email);
		return { ...instance, sent, person, codeFor, add, listed };
	};

	it("stores an address once its code has come back, and not before", async () => {
		const { client, sent, person, listed, auth } = await setup();
		const ada = await person("ada@example.com");

		const asked = await client.additionalEmail.request({
			email: "Ada@Work.example",
			fetchOptions: { headers: ada.headers },
		});
		expect(asked.data).toEqual({ status: true });
		expect(sent).toMatchObject([
			{ email: "ada@work.example", to: "ada@example.com" },
		]);
		expect(await listed(ada.headers)).toEqual([]);

		const verified = await client.additionalEmail.verify({
			email: "ada@work.example",
			code: sent[0]!.code,
			fetchOptions: { headers: ada.headers },
		});
		expect(verified.data).toEqual({ status: true });
		expect(await listed(ada.headers)).toEqual(["ada@work.example"]);

		// What server code decides by: the primary only once it is verified.
		expect(
			await auth.api.listVerifiedEmails({ body: { userId: ada.id } }),
		).toEqual(["ada@work.example"]);
		await (
			await auth.$context
		).internalAdapter.updateUser(ada.id, {
			emailVerified: true,
		});
		expect(
			await auth.api.listVerifiedEmails({ body: { userId: ada.id } }),
		).toEqual(["ada@example.com", "ada@work.example"]);
	});

	it("refuses a wrong code, and after three of them the right one too", async () => {
		const { client, person, codeFor, listed } = await setup();
		const ada = await person("ada@example.com");
		await client.additionalEmail.request({
			email: "ada@work.example",
			fetchOptions: { headers: ada.headers },
		});
		const guess = (code: string) =>
			client.additionalEmail.verify({
				email: "ada@work.example",
				code,
				fetchOptions: { headers: ada.headers },
			});

		for (const attempt of [1, 2, 3]) {
			// oxlint-disable-next-line no-await-in-loop
			expect((await guess("000000")).error?.code, `guess ${attempt}`).toBe(
				"INVALID_OTP",
			);
		}
		expect((await guess(codeFor("ada@work.example"))).error?.code).toBe(
			"TOO_MANY_ATTEMPTS",
		);
		expect(await listed(ada.headers)).toEqual([]);
	});

	it("answers the same and sends nothing for an address that is not free", async () => {
		const { client, auth, sent, person, add } = await setup();
		const ada = await person("ada@example.com");
		const bob = await person("bob@example.com");
		await (
			await auth.$context
		).internalAdapter.updateUser(bob.id, {
			emailVerified: true,
		});
		await add(bob.headers, "bob@work.example");
		sent.length = 0;

		for (const email of [
			"bob@example.com", // somebody's proven primary
			"bob@work.example", // somebody's extra
			"ada@example.com", // her own
		]) {
			// oxlint-disable-next-line no-await-in-loop
			const asked = await client.additionalEmail.request({
				email,
				fetchOptions: { headers: ada.headers },
			});
			expect(asked.data, email).toEqual({ status: true });
		}
		expect(sent).toEqual([]);
	});

	it("gives the address to whoever proves it first when two ask at once", async () => {
		const { client, person, codeFor, listed } = await setup();
		const ada = await person("ada@example.com");
		const bob = await person("bob@example.com");
		for (const who of [ada, bob]) {
			// oxlint-disable-next-line no-await-in-loop
			await client.additionalEmail.request({
				email: "shared@example.com",
				fetchOptions: { headers: who.headers },
			});
		}
		const bobsCode = codeFor("shared@example.com");

		// The helper reads the last code mailed to the address, which was
		// Bob's: ask for Ada's again.
		await client.additionalEmail.request({
			email: "shared@example.com",
			fetchOptions: { headers: ada.headers },
		});
		const first = await client.additionalEmail.verify({
			email: "shared@example.com",
			code: codeFor("shared@example.com"),
			fetchOptions: { headers: ada.headers },
		});
		const second = await client.additionalEmail.verify({
			email: "shared@example.com",
			code: bobsCode,
			fetchOptions: { headers: bob.headers },
		});

		expect(first.error).toBeNull();
		expect(second.error?.code).toBe("INVALID_OTP");
		expect(await listed(ada.headers)).toEqual(["shared@example.com"]);
		expect(await listed(bob.headers)).toEqual([]);
	});

	it("is not a way in", async () => {
		const { auth, person, add } = await setup();
		const ada = await person("ada@example.com");
		await add(ada.headers, "ada@work.example");

		expect(
			await auth.api.findUserByEmail({ body: { email: "ada@work.example" } }),
		).toBeNull();
		await expect(
			auth.api.signInEmail({
				body: { email: "ada@work.example", password: ada.password },
			}),
		).rejects.toMatchObject({ statusCode: 401 });
	});

	it("passes to the account that proves it as its own sign-in address", async () => {
		const { auth, person, add, listed } = await setup();
		const ada = await person("ada@example.com");
		await add(ada.headers, "contested@example.com");
		// Nothing stops a sign-up under it; the newest proof of the mailbox wins.
		const other = await person("contested@example.com");
		expect(await listed(ada.headers)).toEqual(["contested@example.com"]);

		await (
			await auth.$context
		).internalAdapter.updateUser(other.id, {
			emailVerified: true,
		});

		expect(await listed(ada.headers)).toEqual([]);
	});

	it("can be removed, and goes with the account", async () => {
		const { client, db, person, add, listed } = await setup();
		const ada = await person("ada@example.com");
		await add(ada.headers, "one@example.com");
		await add(ada.headers, "two@example.com");

		await client.additionalEmail.remove({
			email: "one@example.com",
			fetchOptions: { headers: ada.headers },
		});
		expect(await listed(ada.headers)).toEqual(["two@example.com"]);

		await client.deleteUser({
			password: ada.password,
			fetchOptions: { headers: ada.headers },
		});
		expect(await db.findMany({ model: "userEmail" })).toEqual([]);
	});

	it("asks for a session that signed in recently to add one", async () => {
		const { client, person } = await setup();
		const ada = await person("ada@example.com");
		vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
		vi.setSystemTime(Date.now() + 2 * 24 * 60 * 60 * 1000);

		const asked = await client.additionalEmail.request({
			email: "late@example.com",
			fetchOptions: { headers: ada.headers },
		});
		expect(asked.error).toMatchObject({
			status: 403,
			code: "SESSION_NOT_FRESH",
		});
	});
});

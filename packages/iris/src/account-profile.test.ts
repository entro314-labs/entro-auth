import { getTestInstance } from "entro-auth/test";
import { describe, expect, it, vi } from "vitest";
import { accountProfileHandlers, loadAccountProfile } from "./account-profile";
import { cookieJar } from "./cookie-jar";

const ada = {
	name: "Ada Lovelace",
	email: "ada@example.com",
	password: "correct horse battery",
};

async function setup() {
	const confirmations: { email: string; url: string }[] = [];
	const { client, auth } = await getTestInstance(
		{
			user: { changeEmail: { enabled: true } },
			emailVerification: {
				async sendVerificationEmail({ user, url }) {
					confirmations.push({ email: user.email, url });
				},
			},
		},
		{ disableTestUser: true, clientOptions: { plugins: [cookieJar()] } },
	);
	await auth.api.signUpEmail({ body: ada });
	return { client, confirmations };
}

describe("account profile", () => {
	it("throws when nobody is signed in", async () => {
		const { client } = await setup();
		await expect(loadAccountProfile(client)).rejects.toThrow(
			"Nobody is signed in.",
		);
	});

	it("loads the account and stores a new name", async () => {
		const { client } = await setup();
		await client.signIn.email({ email: ada.email, password: ada.password });
		expect(await loadAccountProfile(client)).toEqual({
			name: ada.name,
			email: ada.email,
			emailVerified: false,
		});

		const onChange = vi.fn();
		const handlers = accountProfileHandlers(client, { onChange });
		await handlers.onSave("Ada King");
		expect(onChange).toHaveBeenCalledTimes(1);
		expect((await loadAccountProfile(client)).name).toBe("Ada King");
		expect(handlers.onChangeEmail).toBeUndefined();
	});

	it("asks for a new address and throws the server's refusal of the same one", async () => {
		const { client, confirmations } = await setup();
		await client.signIn.email({ email: ada.email, password: ada.password });
		const handlers = accountProfileHandlers(client, {
			changeEmail: true,
			callbackURL: "/account",
		});

		await expect(handlers.onChangeEmail?.(ada.email)).rejects.toThrow(
			"Email is the same",
		);
		await handlers.onChangeEmail?.("ada@analytical.example");
		expect(confirmations).toHaveLength(1);
		expect(confirmations[0]?.url).toContain(
			`callbackURL=${encodeURIComponent("/account")}`,
		);
		// Still the old address: the change waits for the confirmation.
		expect((await loadAccountProfile(client)).email).toBe(ada.email);
	});
});

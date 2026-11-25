import { getTestInstance } from "@entro314labs/entro-auth/test";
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
	return { client, auth, confirmations };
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

	it("tells the app when a change of address needs a session that signed in recently", async () => {
		const { client, auth, confirmations } = await setup();
		await client.signIn.email({ email: ada.email, password: ada.password });
		const { adapter } = await auth.$context;
		// Older than the day a session stays fresh by default.
		await adapter.updateMany({
			model: "session",
			where: [{ field: "token", operator: "ne", value: "" }],
			update: { createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) },
		});
		const onSessionNotFresh = vi.fn();
		const handlers = accountProfileHandlers(client, {
			changeEmail: true,
			onSessionNotFresh,
		});
		await expect(
			handlers.onChangeEmail?.("ada@analytical.example"),
		).rejects.toThrow("Session is not fresh");
		expect(onSessionNotFresh).toHaveBeenCalledOnce();
		expect(confirmations).toHaveLength(0);
	});

	it("stores the URL of an uploaded photo, and removes it", async () => {
		const { client } = await setup();
		await client.signIn.email({ email: ada.email, password: ada.password });
		const uploaded: string[] = [];
		const handlers = accountProfileHandlers(client, {
			async uploadPhoto(file) {
				uploaded.push(file.name);
				return `https://cdn.example.com/${file.name}`;
			},
		});

		await handlers.onChangePhoto?.(new File(["pixels"], "ada.png"));
		expect(uploaded).toEqual(["ada.png"]);
		expect((await loadAccountProfile(client)).photo).toBe(
			"https://cdn.example.com/ada.png",
		);

		await handlers.onRemovePhoto?.();
		expect((await loadAccountProfile(client)).photo).toBeUndefined();
	});

	it("refuses a photo answered as a data URL, which the session cookie cannot hold", async () => {
		const { client } = await setup();
		await client.signIn.email({ email: ada.email, password: ada.password });
		const handlers = accountProfileHandlers(client, {
			uploadPhoto: async () => "data:image/png;base64,AAAA",
		});

		await expect(
			handlers.onChangePhoto?.(new File(["pixels"], "ada.png")),
		).rejects.toThrow("uploadPhoto has to answer the URL of the stored photo.");
		expect((await loadAccountProfile(client)).photo).toBeUndefined();
	});

	it("offers no photo handlers without a place to store one", async () => {
		const { client } = await setup();
		const handlers = accountProfileHandlers(client);
		expect(handlers.onChangePhoto).toBeUndefined();
		expect(handlers.onRemovePhoto).toBeUndefined();
	});
});

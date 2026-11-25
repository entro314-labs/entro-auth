import { waitlistClient } from "@entro314labs/entro-auth/client/plugins";
import { waitlist } from "@entro314labs/entro-auth/plugins";
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SignupForm } from "@/registry/blocks/signup-form/signup-form";
import { Waitlist } from "@/registry/blocks/waitlist/waitlist";
import { openInvitation, signUpHandlers, waitlistHandlers } from "../src";
import { cookieJar } from "../src/cookie-jar";
import { alert, eventually, field, render, submit, type } from "./dom";

const ada = {
	name: "Ada Lovelace",
	email: "ada@example.com",
	password: "correct horse battery",
};

/** A server whose sign-up is by invitation. */
async function server() {
	const invitations: { email: string; token: string }[] = [];
	const { client, auth, db } = await getTestInstance(
		{
			emailAndPassword: { enabled: true },
			plugins: [
				waitlist({
					async sendInvitation(invitation) {
						invitations.push(invitation);
					},
				}),
			],
		},
		{
			disableTestUser: true,
			clientOptions: { plugins: [waitlistClient(), cookieJar()] },
		},
	);
	const entries = () =>
		db.findMany<{ email: string; status: string }>({ model: "waitlist" });
	return { client, auth, invitations, entries };
}

describe("Iris UI Waitlist on an Entro Auth client", () => {
	afterEach(() => {
		document.body.replaceChildren();
	});

	it("adds an address to the list and confirms it", async () => {
		const { client, entries } = await server();
		const container = await render(<Waitlist {...waitlistHandlers(client)} />);

		const email = await field(container, 'input[type="email"]');
		await type(email, "not an address");
		await submit(email);
		await eventually(() =>
			expect(alert(container)).toContain("Enter a full email address"),
		);
		expect(await entries()).toEqual([]);

		await type(await field(container, 'input[type="email"]'), ada.email);
		await submit(await field(container, 'input[type="email"]'));
		await eventually(() =>
			expect(container.textContent).toContain("You are on the list"),
		);
		expect(container.textContent).toContain(ada.email);
		expect(await entries()).toMatchObject([
			{ email: ada.email, status: "waiting" },
		]);
	});

	it("opens an invitation, and SignupForm starts with its address and makes the account", async () => {
		const { client, auth, invitations, entries } = await server();
		// Without an invitation the form's sign-up is refused, in the server's words.
		const closed = await render(<SignupForm {...signUpHandlers(client)} />);
		await type(await field(closed, 'input[name="name"]'), ada.name);
		await type(await field(closed, 'input[name="email"]'), ada.email);
		const refusedPassword = await field(closed, 'input[name="password"]');
		await type(refusedPassword, ada.password);
		await submit(refusedPassword);
		await eventually(() =>
			expect(alert(closed)).toContain("An invitation is required"),
		);
		document.body.replaceChildren();

		await auth.api.inviteToWaitlist({ body: { email: ada.email } });
		await expect(openInvitation(client, "not-the-token")).rejects.toThrow(
			"not valid or has expired",
		);
		const invited = await openInvitation(client, invitations[0]?.token ?? "");
		expect(invited).toEqual({ email: ada.email });

		const onSignUp = vi.fn();
		const container = await render(
			<SignupForm
				email={invited.email}
				{...signUpHandlers(client)}
				onSignUp={onSignUp}
			/>,
		);
		const address = await field(container, 'input[name="email"]');
		expect((address as HTMLInputElement).value).toBe(ada.email);
		await type(await field(container, 'input[name="name"]'), ada.name);
		const password = await field(container, 'input[name="password"]');
		await type(password, ada.password);
		await submit(password);

		await eventually(() => expect(onSignUp).toHaveBeenCalledTimes(1));
		expect((await client.getSession()).data?.user).toMatchObject({
			email: ada.email,
			emailVerified: true,
		});
		expect(await entries()).toMatchObject([
			{ email: ada.email, status: "accepted" },
		]);
	});
});

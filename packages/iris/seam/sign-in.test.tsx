import { emailOTPClient } from "entro-auth/client/plugins";
import { emailOTP } from "entro-auth/plugins";
import { getTestInstance } from "entro-auth/test";
import { MotionGlobalConfig } from "motion/react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SignIn } from "@/registry/blocks/sign-in/sign-in";
import { signInHandlers } from "../src";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
MotionGlobalConfig.skipAnimations = true;

/** Types into a field the way a person does, so React sees the change. */
function type(input: HTMLInputElement, value: string) {
	const setValue = Object.getOwnPropertyDescriptor(
		HTMLInputElement.prototype,
		"value",
	)?.set;
	setValue?.call(input, value);
	input.dispatchEvent(new Event("input", { bubbles: true }));
}

function field(container: HTMLElement, selector: string) {
	const input = container.querySelector<HTMLInputElement>(selector);
	if (!input) throw new Error(`No field matches ${selector}`);
	return input;
}

describe("Iris UI SignIn on an Entro Auth client", () => {
	afterEach(() => {
		document.body.replaceChildren();
	});

	it("signs in with the code the server sent", async () => {
		const sent: { email: string; otp: string; type: string }[] = [];
		const { client, auth } = await getTestInstance(
			{
				plugins: [
					emailOTP({
						async sendVerificationOTP(message) {
							sent.push(message);
						},
					}),
				],
			},
			{ clientOptions: { plugins: [emailOTPClient()] } },
		);
		const onSignIn = vi.fn();
		const container = document.body.appendChild(document.createElement("div"));
		const root = createRoot(container);
		await act(async () => {
			root.render(<SignIn {...signInHandlers(client)} onSignIn={onSignIn} />);
		});

		const email = "ada@example.com";
		await act(async () => {
			type(field(container, 'input[type="email"]'), email);
		});
		await act(async () => {
			field(container, 'input[type="email"]').form?.requestSubmit();
		});
		await act(async () => {
			await vi.waitFor(() => expect(sent).toHaveLength(1));
		});
		expect(sent[0]).toMatchObject({ email, type: "sign-in" });

		const firstDigit = 'input[autocomplete="one-time-code"]';
		await act(async () => {
			await vi.waitFor(() => field(container, firstDigit));
		});
		// A wrong code first: the server's refusal is what the block shows.
		const wrong = sent[0]!.otp === "000000" ? "111111" : "000000";
		await act(async () => {
			type(field(container, firstDigit), wrong);
		});
		await act(async () => {
			await vi.waitFor(() =>
				expect(
					container.querySelector('[role="alert"]')?.textContent,
				).toContain("Invalid OTP"),
			);
		});
		expect(onSignIn).not.toHaveBeenCalled();

		await act(async () => {
			type(field(container, firstDigit), sent[0]!.otp);
		});
		await act(async () => {
			await vi.waitFor(() => expect(onSignIn).toHaveBeenCalledTimes(1));
		});
		expect(onSignIn).toHaveBeenCalledWith(
			expect.objectContaining({ email }),
			"Email code",
		);
		// The session the server opened; happy-dom keeps no cookies to ask with.
		const { internalAdapter } = await auth.$context;
		const stored = await internalAdapter.findUserByEmail(email);
		if (!stored) throw new Error("The server has no such user");
		expect(await internalAdapter.listSessions(stored.user.id)).toHaveLength(1);

		await act(async () => {
			root.unmount();
		});
	});
});

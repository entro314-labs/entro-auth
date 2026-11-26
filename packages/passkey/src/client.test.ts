import { describe, expect, it, vi } from "vitest";
import { getPasskeyActions, getPasskeyCeremonyEnd } from "./client";

const mocks = vi.hoisted(() => ({
	startRegistration: vi.fn(),
	startAuthentication: vi.fn(),
}));

vi.mock("@simplewebauthn/browser", () => ({
	startRegistration: mocks.startRegistration,
	startAuthentication: mocks.startAuthentication,
	WebAuthnError: class WebAuthnError extends Error {
		code: string;
		constructor(code: string, message?: string) {
			super(message ?? code);
			this.code = code;
		}
	},
}));

describe("passkey client", () => {
	it("merges registration extensions and returns WebAuthn response", async () => {
		const fetchMock = vi.fn(async (path: string, options?: any) => {
			if (path === "/passkey/generate-register-options") {
				return {
					data: {
						challenge: "challenge",
						rp: { name: "Test", id: "example.com" },
						user: { id: "user", name: "user" },
						pubKeyCredParams: [],
						extensions: { credProps: true },
					},
				};
			}
			if (path === "/passkey/verify-registration") {
				return {
					data: {
						id: "passkey-id",
						userId: "user",
					},
				};
			}
			return { data: null };
		});
		const listPasskeys = { set: vi.fn() };
		const store = { notify: vi.fn() };
		const actions = getPasskeyActions(fetchMock as any, {
			$listPasskeys: listPasskeys as any,
			$store: store as any,
		});

		mocks.startRegistration.mockResolvedValue({
			clientExtensionResults: { credProps: true },
			response: {
				transports: ["internal"],
			},
		});

		const result = await actions.passkey.addPasskey({
			extensions: { hmacCreateSecret: true },
			returnWebAuthnResponse: true,
			context: "onboarding-context",
		});

		expect(fetchMock).toHaveBeenCalledWith(
			"/passkey/generate-register-options",
			expect.objectContaining({
				query: expect.objectContaining({
					context: "onboarding-context",
				}),
			}),
		);

		expect(mocks.startRegistration).toHaveBeenCalledWith(
			expect.objectContaining({
				optionsJSON: expect.objectContaining({
					extensions: {
						credProps: true,
						hmacCreateSecret: true,
					},
				}),
			}),
		);
		expect(
			"webauthn" in result && result.webauthn?.clientExtensionResults,
		).toEqual({
			credProps: true,
		});
	});

	it("merges authentication extensions and returns WebAuthn response", async () => {
		const fetchMock = vi.fn(async (path: string) => {
			if (path === "/passkey/generate-authenticate-options") {
				return {
					data: {
						challenge: "challenge",
						rpId: "example.com",
						allowCredentials: [],
						userVerification: "preferred",
						extensions: { credProps: true },
					},
				};
			}
			if (path === "/passkey/verify-authentication") {
				return {
					data: {
						session: { id: "session" },
						user: { id: "user" },
					},
				};
			}
			return { data: null };
		});
		const listPasskeys = { set: vi.fn() };
		const store = { notify: vi.fn() };
		const actions = getPasskeyActions(fetchMock as any, {
			$listPasskeys: listPasskeys as any,
			$store: store as any,
		});

		mocks.startAuthentication.mockResolvedValue({
			clientExtensionResults: { credProps: true },
		});

		const result = await actions.signIn.passkey({
			// hmacGetSecret is a valid WebAuthn extension but not in standard type definitions
			extensions: { hmacGetSecret: true } as Record<string, unknown>,
			returnWebAuthnResponse: true,
		});

		expect(mocks.startAuthentication).toHaveBeenCalledWith(
			expect.objectContaining({
				optionsJSON: expect.objectContaining({
					extensions: {
						credProps: true,
						hmacGetSecret: true,
					},
				}),
			}),
		);
		expect(
			"webauthn" in result && result.webauthn?.clientExtensionResults,
		).toEqual({
			credProps: true,
		});
	});

	/**
	 * @see https://github.com/better-auth/better-auth/issues/9373
	 */
	it("returns an auth error without logging expected authentication ceremony failures", async () => {
		mocks.startAuthentication.mockRejectedValueOnce(
			new Error(
				"Resident credentials or empty 'allowCredentials' lists are not supported at this time.",
			),
		);
		const consoleError = vi
			.spyOn(console, "error")
			.mockImplementation(() => {});
		const fetchMock = vi.fn(async (path: string) => {
			if (path === "/passkey/generate-authenticate-options") {
				return {
					data: {
						challenge: "challenge",
						rpId: "example.com",
						allowCredentials: [],
						userVerification: "preferred",
					},
				};
			}
			if (path === "/passkey/verify-authentication") {
				throw new Error("verification should not run after ceremony failure");
			}
			return { data: null };
		});
		const listPasskeys = { set: vi.fn() };
		const store = { notify: vi.fn() };
		const actions = getPasskeyActions(fetchMock as any, {
			$listPasskeys: listPasskeys as any,
			$store: store as any,
		});

		try {
			const result = await actions.signIn.passkey({ autoFill: true });

			expect(result).toEqual({
				data: null,
				error: {
					code: "AUTH_CANCELLED",
					message: "Auth cancelled",
					status: 400,
					statusText: "BAD_REQUEST",
				},
			});
			expect(consoleError).not.toHaveBeenCalled();
			expect(fetchMock).not.toHaveBeenCalledWith(
				"/passkey/verify-authentication",
				expect.anything(),
			);
		} finally {
			consoleError.mockRestore();
		}
	});

	it("forwards createSession and notifies the session signal", async () => {
		const fetchMock = vi.fn(async (path: string) => {
			if (path === "/passkey/generate-register-options") {
				return {
					data: {
						challenge: "challenge",
						rp: { name: "Test", id: "example.com" },
						user: { id: "user", name: "user" },
						pubKeyCredParams: [],
					},
				};
			}
			if (path === "/passkey/verify-registration") {
				return {
					data: {
						id: "passkey-id",
						userId: "user",
						session: {
							id: "session-id",
							token: "session-token",
						},
						user: {
							id: "user",
						},
					},
				};
			}
			return { data: null };
		});
		const listPasskeys = { set: vi.fn() };
		const store = { notify: vi.fn() };
		const actions = getPasskeyActions(fetchMock as any, {
			$listPasskeys: listPasskeys as any,
			$store: store as any,
		});

		mocks.startRegistration.mockResolvedValue({
			clientExtensionResults: {},
			response: {
				transports: ["internal"],
			},
		});

		await actions.passkey.addPasskey({
			createSession: true,
		});

		expect(fetchMock).toHaveBeenCalledWith(
			"/passkey/verify-registration",
			expect.objectContaining({
				body: expect.objectContaining({
					createSession: true,
				}),
			}),
		);
		expect(listPasskeys.set).toHaveBeenCalled();
		expect(store.notify).toHaveBeenCalledWith("$sessionSignal");
	});

	it("does not notify the session signal when registration does not return a session", async () => {
		const fetchMock = vi.fn(async (path: string) => {
			if (path === "/passkey/generate-register-options") {
				return {
					data: {
						challenge: "challenge",
						rp: { name: "Test", id: "example.com" },
						user: { id: "user", name: "user" },
						pubKeyCredParams: [],
					},
				};
			}
			if (path === "/passkey/verify-registration") {
				return {
					data: {
						id: "passkey-id",
						userId: "user",
					},
				};
			}
			return { data: null };
		});
		const listPasskeys = { set: vi.fn() };
		const store = { notify: vi.fn() };
		const actions = getPasskeyActions(fetchMock as any, {
			$listPasskeys: listPasskeys as any,
			$store: store as any,
		});

		mocks.startRegistration.mockResolvedValue({
			clientExtensionResults: {},
			response: {
				transports: ["internal"],
			},
		});

		await actions.passkey.addPasskey();

		expect(listPasskeys.set).toHaveBeenCalled();
		expect(store.notify).not.toHaveBeenCalledWith("$sessionSignal");
	});

	it("hands the hints of one call to the browser, over the server's", async () => {
		const fetchMock = vi.fn(async (path: string) => {
			if (path === "/passkey/generate-register-options") {
				return {
					data: {
						challenge: "challenge",
						rp: { name: "Test", id: "example.com" },
						user: { id: "user", name: "user" },
						pubKeyCredParams: [],
						hints: ["hybrid"],
					},
				};
			}
			if (path === "/passkey/generate-authenticate-options") {
				return { data: { challenge: "challenge", hints: ["hybrid"] } };
			}
			return { data: { id: "passkey-id", userId: "user" } };
		});
		const actions = getPasskeyActions(fetchMock as any, {
			$listPasskeys: { set: vi.fn() } as any,
			$store: { notify: vi.fn() } as any,
		});
		mocks.startRegistration.mockResolvedValue({ response: {} });
		mocks.startAuthentication.mockResolvedValue({ response: {} });

		await actions.passkey.addPasskey({ hints: ["client-device"] });
		await actions.signIn.passkey({ hints: ["security-key", "client-device"] });
		expect(mocks.startRegistration).toHaveBeenLastCalledWith(
			expect.objectContaining({
				optionsJSON: expect.objectContaining({ hints: ["client-device"] }),
			}),
		);
		expect(mocks.startAuthentication).toHaveBeenLastCalledWith(
			expect.objectContaining({
				optionsJSON: expect.objectContaining({
					hints: ["security-key", "client-device"],
				}),
			}),
		);

		// Without hints of its own, a call leaves the server's as they came.
		await actions.passkey.addPasskey();
		await actions.signIn.passkey();
		expect(mocks.startRegistration).toHaveBeenLastCalledWith(
			expect.objectContaining({
				optionsJSON: expect.objectContaining({ hints: ["hybrid"] }),
			}),
		);
		expect(mocks.startAuthentication).toHaveBeenLastCalledWith(
			expect.objectContaining({
				optionsJSON: expect.objectContaining({ hints: ["hybrid"] }),
			}),
		);
	});

	describe("how a ceremony ended", () => {
		const optionsFor = (path: string) =>
			path === "/passkey/generate-register-options"
				? {
						challenge: "challenge",
						rp: { name: "Test", id: "example.com" },
						user: { id: "user", name: "user" },
						pubKeyCredParams: [],
					}
				: { challenge: "challenge" };
		const actionsOver = (verify: () => Promise<unknown>) => {
			const fetchMock = vi.fn(async (path: string) =>
				path.includes("options") ? { data: optionsFor(path) } : verify(),
			);
			return getPasskeyActions(fetchMock as any, {
				$listPasskeys: { set: vi.fn() } as any,
				$store: { notify: vi.fn() } as any,
			});
		};
		const webAuthnError = async (code: string) => {
			const { WebAuthnError } = await import("@simplewebauthn/browser");
			return new (WebAuthnError as unknown as new (code: string) => Error)(
				code,
			);
		};
		const verified = () => Promise.resolve({ data: { id: "passkey-id" } });

		it("says a closed sheet was cancelled, on each ceremony, and keeps the code it had", async () => {
			const actions = actionsOver(verified);
			// What the browser's NotAllowedError arrives as.
			const closed = await webAuthnError(
				"ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY",
			);
			mocks.startAuthentication.mockRejectedValue(closed);
			mocks.startRegistration.mockRejectedValue(closed);

			const signIn = await actions.signIn.passkey();
			expect(signIn.error).toMatchObject({
				code: "ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY",
				reason: "cancelled",
			});
			const second = await actions.passkey.verifySecondFactor();
			expect(second.error).toMatchObject({ reason: "cancelled" });
			const added = await actions.passkey.addPasskey();
			expect(added.error).toMatchObject({
				code: "ERROR_PASSTHROUGH_SEE_CAUSE_PROPERTY",
				reason: "cancelled",
			});

			mocks.startRegistration.mockRejectedValue(
				await webAuthnError("ERROR_CEREMONY_ABORTED"),
			);
			expect((await actions.passkey.addPasskey()).error).toMatchObject({
				code: "ERROR_CEREMONY_ABORTED",
				reason: "cancelled",
			});
		});

		it("says a device that already holds a passkey of the account is already registered", async () => {
			const actions = actionsOver(verified);
			mocks.startRegistration.mockRejectedValue(
				await webAuthnError("ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED"),
			);

			const added = await actions.passkey.addPasskey();
			expect(added.error).toMatchObject({
				code: "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED",
				reason: "already-registered",
			});
			expect(getPasskeyCeremonyEnd(added.error)).toBe("already-registered");
			// An error the server answered with, or none at all, ended nothing.
			expect(
				getPasskeyCeremonyEnd({ code: "SESSION_NOT_FRESH" }),
			).toBeUndefined();
			expect(getPasskeyCeremonyEnd(null)).toBeUndefined();
		});

		it("gives no reason for a failure, though sign-in codes it as cancelled", async () => {
			// A browser without WebAuthn, and a domain the passkey is not for.
			mocks.startAuthentication.mockRejectedValue(
				new Error("WebAuthn is not supported in this browser"),
			);
			mocks.startRegistration.mockRejectedValue(
				await webAuthnError("ERROR_INVALID_RP_ID"),
			);
			const actions = actionsOver(verified);

			const unsupported = await actions.signIn.passkey();
			expect(unsupported.error).toMatchObject({ code: "AUTH_CANCELLED" });
			expect(getPasskeyCeremonyEnd(unsupported.error)).toBeUndefined();
			const wrongDomain = await actions.passkey.addPasskey();
			expect(wrongDomain.error).toMatchObject({ code: "ERROR_INVALID_RP_ID" });
			expect(getPasskeyCeremonyEnd(wrongDomain.error)).toBeUndefined();

			// The sheet answered, and the request that carries the answer failed.
			mocks.startAuthentication.mockResolvedValue({ response: {} });
			const offline = actionsOver(() =>
				Promise.reject(new Error("Failed to fetch")),
			);
			const lost = await offline.signIn.passkey();
			expect(lost.error).toMatchObject({ code: "AUTH_CANCELLED" });
			expect(lost.error).not.toHaveProperty("reason");
		});
	});
});

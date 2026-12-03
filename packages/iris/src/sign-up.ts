import type { AuthProvider, SignUpResult } from "./contract";
import type { ClientResponse, SignInData } from "./response";
import { unwrap } from "./response";
import { need, providerIds } from "./sign-in";

/** What the Iris UI `SignupForm` block collects. */
export interface SignupDetails {
	name: string;
	email: string;
	/** Empty with `credential: "passkey"`, where the form asks for none. */
	password: string;
	productUpdates: boolean;
}

/**
 * The part of an Entro Auth client the handlers call. `emailOTPClient` adds
 * `emailOtp` and `signIn.emailOtp`, which confirming by code needs, and
 * `passkeyClient` adds `passkey`, for an account that has one in place of a
 * password.
 */
export interface SignUpClient {
	signUp: {
		email(
			input: { name: string; email: string; password: string } & Record<
				string,
				unknown
			>,
		): Promise<ClientResponse<{ token: string | null }>>;
	};
	signIn: {
		social(input: {
			provider: string;
			callbackURL?: string;
			errorCallbackURL?: string;
		}): Promise<ClientResponse<unknown>>;
		emailOtp?(
			input: { email: string; otp: string; name?: string } & Record<
				string,
				unknown
			>,
		): Promise<ClientResponse<SignInData>>;
	};
	sendVerificationEmail(input: {
		email: string;
		callbackURL?: string;
	}): Promise<ClientResponse<unknown>>;
	emailOtp?: {
		verifyEmail(input: {
			email: string;
			otp: string;
		}): Promise<ClientResponse<unknown>>;
		sendVerificationOtp(input: {
			email: string;
			type: "email-verification" | "sign-in";
		}): Promise<ClientResponse<unknown>>;
	};
	passkey?: {
		addPasskey(): Promise<ClientResponse<unknown> | undefined>;
	};
}

export interface SignUpHandlerOptions {
	/**
	 * What the account signs in with: a password when left out. `"passkey"`
	 * makes an account that has none. The form's details ask for a code by
	 * email, the code signs in, which creates the account, and the block's last
	 * step adds a passkey to it from a button. That step can be skipped and a
	 * passkey can be lost, so the sign-in page has to offer the emailed code.
	 *
	 * It needs `emailOTPClient` and `passkeyClient` on the client, `emailOTP`
	 * with sign up left on and `passkey` on the server, and `confirmEmail` is
	 * not read. An address that already has an account is signed into it, and
	 * the passkey is added there; where that account has two-factor on, the code
	 * step says to sign in instead.
	 */
	credential?: "password" | "passkey";
	/**
	 * With `credential: "passkey"`: what the code step says when the address
	 * belongs to an account that has two-factor on, in your own words and
	 * language. English when left out.
	 */
	existingAccountMessage?: string;
	/**
	 * How a new address is confirmed, when the server has
	 * `requireEmailVerification` on: by the `link` of `sendVerificationEmail`, or
	 * by the `code` the `emailOTP` plugin sends on sign up. Leave it out when
	 * accounts are ready at once.
	 */
	confirmEmail?: "link" | "code";
	/** Offer single sign-on. */
	social?: boolean;
	/** Where the browser lands after single sign-on or the confirmation link. */
	callbackURL?: string;
	/**
	 * Where it lands when single sign-on is refused, with the reason in
	 * `error`. Your sign-up page, as a rule. Without it the browser lands on
	 * the server's own error page.
	 */
	errorCallbackURL?: string;
	/**
	 * The user fields your server stores beyond name, email and password, such
	 * as the product updates choice. Each needs a matching `user.additionalFields`
	 * entry on the server.
	 */
	fields?: (details: SignupDetails) => Record<string, unknown>;
}

/** The handler props of the Iris UI `SignupForm` block. */
export interface SignUpHandlers {
	onSubmit: (details: SignupDetails) => Promise<SignUpResult>;
	onResendConfirmation?: (email: string) => Promise<void>;
	onConfirmCode?: (email: string, code: string) => Promise<void>;
	/** With `credential: "passkey"`: adds a passkey to the account just made. */
	onCreatePasskey?: () => Promise<void>;
	onProvider?: (provider: AuthProvider) => Promise<SignUpResult>;
}

/**
 * Sign up with no password. The code proves the address, which a passkey does
 * not, and the session it opens is what lets the passkey be added.
 */
function passkeyHandlers(
	client: SignUpClient,
	options: SignUpHandlerOptions,
): SignUpHandlers {
	const emailOtp = need(client.emailOtp, "emailOTPClient");
	const passkey = need(client.passkey, "passkeyClient");
	const signInByCode = need(client.signIn.emailOtp, "emailOTPClient");
	// The details of the form, kept for the step that creates the account.
	let pending: SignupDetails | undefined;
	const send = async (email: string) => {
		unwrap(await emailOtp.sendVerificationOtp({ email, type: "sign-in" }));
	};
	return {
		async onSubmit(details) {
			pending = details;
			await send(details.email);
			return { confirmEmail: "code" };
		},
		onResendConfirmation: send,
		async onConfirmCode(email, code) {
			const details = pending?.email === email ? pending : undefined;
			const signedIn = unwrap(
				await signInByCode({
					...(details && options.fields?.(details)),
					...(details && { name: details.name }),
					email,
					otp: code,
				}),
			);
			if (signedIn?.twoFactorRedirect) {
				// The address has an account that asks for a second step, so no
				// session opened and there is nothing to add a passkey to.
				throw new Error(
					options.existingAccountMessage ??
						"This address already has an account. Sign in to add a passkey.",
				);
			}
		},
		async onCreatePasskey() {
			const added = await passkey.addPasskey();
			if (added) unwrap(added);
		},
	};
}

/**
 * The handler props that connect an Iris UI `SignupForm` block to an Entro
 * Auth client.
 *
 * @example
 * ```tsx
 * const handlers = signUpHandlers(authClient, {
 * 	confirmEmail: "code",
 * 	social: true,
 * 	callbackURL: "/welcome",
 * });
 *
 * <SignupForm {...handlers} providers={["Google", "Facebook"]} />
 * ```
 *
 * @example An account with a passkey and no password
 * ```tsx
 * <SignupForm
 * 	credential="passkey"
 * 	{...signUpHandlers(authClient, { credential: "passkey" })}
 * />
 * ```
 */
export function signUpHandlers(
	client: SignUpClient,
	options: SignUpHandlerOptions = {},
): SignUpHandlers {
	const { callbackURL, errorCallbackURL } = options;
	const withCallback = callbackURL ? { callbackURL } : {};
	const handlers: SignUpHandlers =
		options.credential === "passkey"
			? passkeyHandlers(client, options)
			: passwordHandlers(client, options);
	if (options.social) {
		handlers.onProvider = async (provider) => {
			unwrap(
				await client.signIn.social({
					provider: providerIds[provider],
					...withCallback,
					...(errorCallbackURL ? { errorCallbackURL } : {}),
				}),
			);
			// Nothing to return: the client has sent the browser to the provider.
		};
	}
	return handlers;
}

function passwordHandlers(
	client: SignUpClient,
	options: SignUpHandlerOptions,
): SignUpHandlers {
	const { confirmEmail, callbackURL } = options;
	const withCallback = callbackURL ? { callbackURL } : {};
	const handlers: SignUpHandlers = {
		async onSubmit(details) {
			const { name, email, password } = details;
			const created = unwrap(
				await client.signUp.email({
					...options.fields?.(details),
					name,
					email,
					password,
					...withCallback,
				}),
			);
			// No session yet: the server is waiting for the address to be confirmed.
			const result: SignUpResult =
				confirmEmail && !created?.token ? { confirmEmail } : {};
			return result;
		},
	};
	if (confirmEmail === "link") {
		handlers.onResendConfirmation = async (email) => {
			unwrap(await client.sendVerificationEmail({ email, ...withCallback }));
		};
	}
	if (confirmEmail === "code") {
		const emailOtp = need(client.emailOtp, "emailOTPClient");
		handlers.onConfirmCode = async (email, code) => {
			unwrap(await emailOtp.verifyEmail({ email, otp: code }));
		};
		handlers.onResendConfirmation = async (email) => {
			unwrap(
				await emailOtp.sendVerificationOtp({
					email,
					type: "email-verification",
				}),
			);
		};
	}
	return handlers;
}

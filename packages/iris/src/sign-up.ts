import type { AuthProvider, SignUpResult } from "./contract";
import type { ClientResponse } from "./response";
import { unwrap } from "./response";
import { need, providerIds } from "./sign-in";

/** What the Iris UI `SignupForm` block collects. */
export interface SignupDetails {
	name: string;
	email: string;
	password: string;
	productUpdates: boolean;
}

/**
 * The part of an Entro Auth client the handlers call. `emailOTPClient` adds
 * `emailOtp`, which confirming by code needs.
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
			type: "email-verification";
		}): Promise<ClientResponse<unknown>>;
	};
}

export interface SignUpHandlerOptions {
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
	onProvider?: (provider: AuthProvider) => Promise<SignUpResult>;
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
 */
export function signUpHandlers(
	client: SignUpClient,
	options: SignUpHandlerOptions = {},
): SignUpHandlers {
	const { confirmEmail, callbackURL, errorCallbackURL } = options;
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

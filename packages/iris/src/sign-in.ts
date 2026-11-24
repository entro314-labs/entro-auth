import type { AuthProvider, AuthResult } from "./contract";
import type { ClientResponse, SignInData } from "./response";
import { toResult, unwrap } from "./response";

/**
 * The part of an Entro Auth client the handlers call. A client created with the
 * `emailOTPClient` plugin has the required members; `passkeyClient` adds
 * `signIn.passkey`.
 */
export interface SignInClient {
	emailOtp: {
		sendVerificationOtp(input: {
			email: string;
			type: "sign-in";
		}): Promise<ClientResponse<unknown>>;
	};
	signIn: {
		emailOtp(input: {
			email: string;
			otp: string;
		}): Promise<ClientResponse<SignInData>>;
		social(input: {
			provider: string;
			callbackURL?: string;
		}): Promise<ClientResponse<unknown>>;
		passkey?(): Promise<ClientResponse<SignInData>>;
	};
	signOut(): Promise<ClientResponse<unknown>>;
}

export interface SignInHandlerOptions {
	/** Where the browser lands after single sign-on. */
	callbackURL?: string;
}

/** The handler props of the Iris UI `SignIn` block. */
export interface SignInHandlers {
	onSendCode: (email: string) => Promise<void>;
	onVerifyCode: (email: string, code: string) => Promise<AuthResult>;
	onProvider: (provider: AuthProvider) => Promise<AuthResult>;
	onSignOut: () => Promise<void>;
	onPasskey?: () => Promise<AuthResult>;
}

const providerIds: Record<AuthProvider, string> = {
	Google: "google",
	Apple: "apple",
	GitHub: "github",
	Facebook: "facebook",
};

/**
 * The handler props that connect an Iris UI `SignIn` block to an Entro Auth
 * client.
 *
 * @example
 * ```tsx
 * const handlers = signInHandlers(authClient, { callbackURL: "/dashboard" });
 *
 * <SignIn {...handlers} onSignIn={() => router.push("/dashboard")} />
 * ```
 */
export function signInHandlers(
	client: SignInClient,
	options: SignInHandlerOptions = {},
): SignInHandlers {
	const signInWithPasskey = client.signIn.passkey?.bind(client.signIn);
	return {
		async onSendCode(email) {
			unwrap(
				await client.emailOtp.sendVerificationOtp({ email, type: "sign-in" }),
			);
		},
		async onVerifyCode(email, code) {
			return toResult(
				unwrap(await client.signIn.emailOtp({ email, otp: code })),
			);
		},
		async onProvider(provider) {
			unwrap(
				await client.signIn.social({
					provider: providerIds[provider],
					...(options.callbackURL ? { callbackURL: options.callbackURL } : {}),
				}),
			);
			// Nothing to return: the client has sent the browser to the provider.
		},
		async onSignOut() {
			unwrap(await client.signOut());
		},
		...(signInWithPasskey && {
			async onPasskey() {
				return toResult(unwrap(await signInWithPasskey()));
			},
		}),
	};
}

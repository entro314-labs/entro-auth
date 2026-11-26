import type { AuthProvider, AuthResult, SecondFactorMethod } from "./contract";
import type { ClientResponse, SignInData } from "./response";
import { toResult, unwrap } from "./response";

type Credentials<Key extends string> = Record<Key | "password", string>;

/**
 * The part of an Entro Auth client the handlers call. Every client has the
 * required members. Client plugins add the optional ones: `emailOTPClient` the
 * emailed code, `usernameClient` usernames, `magicLinkClient` the sign-in
 * link, `passkeyClient` passkeys and `twoFactorClient` the second step.
 */
export interface SignInClient {
	emailOtp?: {
		sendVerificationOtp(input: {
			email: string;
			type: "sign-in";
		}): Promise<ClientResponse<unknown>>;
	};
	signIn: {
		emailOtp?(input: {
			email: string;
			otp: string;
		}): Promise<ClientResponse<SignInData>>;
		email(input: Credentials<"email">): Promise<ClientResponse<SignInData>>;
		username?(
			input: Credentials<"username">,
		): Promise<ClientResponse<SignInData>>;
		magicLink?(input: {
			email: string;
			callbackURL?: string;
		}): Promise<ClientResponse<unknown>>;
		social(input: {
			provider: string;
			callbackURL?: string;
			errorCallbackURL?: string;
		}): Promise<ClientResponse<unknown>>;
		passkey?(): Promise<ClientResponse<SignInData>>;
	};
	requestPasswordReset(input: {
		email: string;
		redirectTo?: string;
	}): Promise<ClientResponse<unknown>>;
	twoFactor?: {
		verifyTotp(input: { code: string }): Promise<ClientResponse<SignInData>>;
		verifyOtp(input: { code: string }): Promise<ClientResponse<SignInData>>;
		verifyBackupCode(input: {
			code: string;
		}): Promise<ClientResponse<SignInData>>;
		sendOtp(): Promise<ClientResponse<unknown>>;
	};
	/** `passkeyClient`: a passkey as the second step. */
	passkey?: {
		verifySecondFactor(): Promise<ClientResponse<SignInData>>;
	};
	signOut(): Promise<ClientResponse<unknown>>;
}

/** A way in the `SignIn` block can offer. */
export type SignInMethod =
	| "email-code"
	| "password"
	| "magic-link"
	| "passkey"
	| "social";

export interface SignInHandlerOptions {
	/**
	 * The ways in your server has set up. The block offers these and no others.
	 * They have to be named: a client answers for any plugin, installed or not,
	 * so it cannot be asked.
	 */
	methods: SignInMethod[];
	/** Where the browser lands after single sign-on or a sign-in link. */
	callbackURL?: string;
	/**
	 * Where it lands when single sign-on is refused, with the reason in
	 * `error`: an account that has to be linked first, a second step whose
	 * provider is not linked, a provider that gave no address. Your sign-in
	 * page, as a rule. Without it the browser lands on the server's own error
	 * page.
	 */
	errorCallbackURL?: string;
	/**
	 * Your page that takes the reset token and the new password. With the
	 * `password` method, adds "Forgot password?".
	 */
	resetPasswordURL?: string;
}

/**
 * The handler props of the Iris UI `SignIn` block. The block offers only the
 * ways in that have a handler here.
 */
export interface SignInHandlers {
	onSignOut: () => Promise<void>;
	onSendCode?: (email: string) => Promise<void>;
	onVerifyCode?: (email: string, code: string) => Promise<AuthResult>;
	onPassword?: (identifier: string, password: string) => Promise<AuthResult>;
	onForgotPassword?: (email: string) => Promise<void>;
	onSendLink?: (email: string) => Promise<void>;
	onPasskey?: () => Promise<AuthResult>;
	onProvider?: (provider: AuthProvider) => Promise<AuthResult>;
	onSecondFactor?: (
		code: string,
		method: SecondFactorMethod,
	) => Promise<AuthResult>;
	onSendSecondFactor?: () => Promise<void>;
}

const SECOND_STEPS: readonly SecondFactorMethod[] = ["passkey", "totp", "otp"];

/**
 * The second step a redirect came back owing. A sign-in that leaves the page
 * (a provider, a sign-in link) cannot answer the block; when the account has
 * two-factor on, the server marks the address it returns to instead, with
 * `twoFactorRedirect=true` and the steps the account can take. Call this
 * with that address on the page it lands on: it answers what a handler would
 * have, or nothing when the sign-in went through.
 *
 * @example
 * ```ts
 * const owed = secondFactorFromRedirect(window.location.href);
 * if (owed) showSecondStep(owed.secondFactor);
 * ```
 */
export function secondFactorFromRedirect(
	address: string | URL,
): { secondFactor: SecondFactorMethod[] } | undefined {
	const { searchParams } = new URL(address, "http://localhost");
	if (searchParams.get("twoFactorRedirect") !== "true") return undefined;
	const answered = (searchParams.get("twoFactorMethods") ?? "").split(",");
	// Backup codes are not named in the address; the block offers them once
	// a step is open and the server refuses the ones an account does not have.
	return {
		secondFactor: SECOND_STEPS.filter((step) => answered.includes(step)),
	};
}

/** The server's name for each provider the blocks can show. */
export const providerIds: Record<AuthProvider, string> = {
	Google: "google",
	Apple: "apple",
	GitHub: "github",
	Facebook: "facebook",
};

/** A client member a method needs, or the plugin to add when it is missing. */
export function need<Member>(
	member: Member | undefined,
	plugin: string,
): Member {
	if (!member) {
		throw new Error(`Add ${plugin}() to the auth client's plugins.`);
	}
	return member;
}

/**
 * The handler props that connect an Iris UI `SignIn` block to an Entro Auth
 * client, one set per method you name. Pass the block the `providers` your
 * server has configured as well.
 *
 * @example
 * ```tsx
 * const handlers = signInHandlers(authClient, {
 * 	methods: ["password", "email-code", "social"],
 * 	resetPasswordURL: "/reset-password",
 * 	callbackURL: "/dashboard",
 * });
 *
 * <SignIn
 * 	{...handlers}
 * 	providers={["Google", "Facebook"]}
 * 	onSignIn={() => router.push("/dashboard")}
 * />
 * ```
 */
export function signInHandlers(
	client: SignInClient,
	options: SignInHandlerOptions,
): SignInHandlers {
	const { signIn } = client;
	const { callbackURL, errorCallbackURL, resetPasswordURL } = options;
	const offers = (method: SignInMethod) => options.methods.includes(method);
	const withCallback = callbackURL ? { callbackURL } : {};
	const handlers: SignInHandlers = {
		async onSignOut() {
			unwrap(await client.signOut());
		},
	};
	// Any way in can be answered with a second step, when the account has
	// two-factor on. The client plugins are asked for only when one is taken.
	if (options.methods.length > 0) {
		handlers.onSecondFactor = async (code, method) => {
			if (method === "passkey") {
				const passkey = need(client.passkey, "passkeyClient");
				return toResult(unwrap(await passkey.verifySecondFactor()));
			}
			const twoFactor = need(client.twoFactor, "twoFactorClient");
			const verified =
				method === "totp"
					? await twoFactor.verifyTotp({ code })
					: method === "otp"
						? await twoFactor.verifyOtp({ code })
						: await twoFactor.verifyBackupCode({ code });
			return toResult(unwrap(verified));
		};
		handlers.onSendSecondFactor = async () => {
			unwrap(await need(client.twoFactor, "twoFactorClient").sendOtp());
		};
	}
	if (offers("email-code")) {
		const emailOtp = need(client.emailOtp, "emailOTPClient");
		const verifyCode = need(signIn.emailOtp, "emailOTPClient");
		handlers.onSendCode = async (email) => {
			unwrap(await emailOtp.sendVerificationOtp({ email, type: "sign-in" }));
		};
		handlers.onVerifyCode = async (email, code) =>
			toResult(unwrap(await verifyCode({ email, otp: code })));
	}
	if (offers("password")) {
		handlers.onPassword = async (identifier, password) => {
			if (identifier.includes("@")) {
				return toResult(
					unwrap(await signIn.email({ email: identifier, password })),
				);
			}
			const withUsername = need(signIn.username, "usernameClient");
			return toResult(
				unwrap(await withUsername({ username: identifier, password })),
			);
		};
		if (resetPasswordURL) {
			handlers.onForgotPassword = async (email) => {
				unwrap(
					await client.requestPasswordReset({
						email,
						redirectTo: resetPasswordURL,
					}),
				);
			};
		}
	}
	if (offers("magic-link")) {
		const sendLink = need(signIn.magicLink, "magicLinkClient");
		handlers.onSendLink = async (email) => {
			unwrap(await sendLink({ email, ...withCallback }));
		};
	}
	if (offers("passkey")) {
		const withPasskey = need(signIn.passkey, "passkeyClient");
		handlers.onPasskey = async () => toResult(unwrap(await withPasskey()));
	}
	if (offers("social")) {
		handlers.onProvider = async (provider) => {
			unwrap(
				await signIn.social({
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

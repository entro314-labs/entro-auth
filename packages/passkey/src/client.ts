import type {
	ClientFetchOption,
	ClientStore,
	EntroAuthClientPlugin,
} from "@entro-auth/core";
import type { EntroFetch } from "@entro-auth/fetch";
import type {
	PublicKeyCredentialCreationOptionsJSON,
	PublicKeyCredentialHint,
	PublicKeyCredentialRequestOptionsJSON,
} from "@simplewebauthn/browser";
import {
	startAuthentication,
	startRegistration,
	WebAuthnError,
} from "@simplewebauthn/browser";
import type {
	AuthenticationExtensionsClientInputs,
	AuthenticationExtensionsClientOutputs,
	AuthenticationResponseJSON,
	RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { useAuthQuery } from "entro-auth/client";
import type { Session, User } from "entro-auth/types";
import { atom } from "nanostores";
import type { passkey } from ".";
import type { PasskeyCeremony } from "./ceremony";
import { passkeyCeremonyEnd } from "./ceremony";
import { PASSKEY_ERROR_CODES } from "./error-codes";
import type { Passkey } from "./types";
import { PACKAGE_VERSION } from "./version";

/** Options for a request that answers with `Response`. */
type FetchOptionsFor<Response> = ClientFetchOption<any, any, any, Response>;

type AuthenticatedResponse = { session: Session; user: User };

type SecondFactorResponse = { token: string; user: User };

type AddPasskeyResponse = Passkey & {
	session?: Session;
	user?: User;
};

export const getPasskeyActions = (
	$fetch: EntroFetch,
	{
		$listPasskeys,
		$store,
		ceremony,
	}: {
		$listPasskeys: ReturnType<typeof atom<any>>;
		$store: ClientStore;
		ceremony?: PasskeyCeremony | undefined;
	},
) => {
	// The app's own sheet when it handed one in, else the browser's. The
	// browser-only switches (autofill, automatic registration) go to the browser
	// alone.
	const register: typeof startRegistration = ceremony
		? ({ optionsJSON }) => ceremony.create(optionsJSON)
		: startRegistration;
	const authenticate: typeof startAuthentication = ceremony
		? ({ optionsJSON }) => ceremony.get(optionsJSON)
		: startAuthentication;
	const signInPasskey = async (
		opts?:
			| {
					autoFill?: boolean;
					extensions?: AuthenticationExtensionsClientInputs;
					/**
					 * Where the browser should look for the passkey first, for this
					 * call. Overrides the server's `authentication.hints`.
					 */
					hints?: PublicKeyCredentialHint[];
					returnWebAuthnResponse?: boolean;
					fetchOptions?: FetchOptionsFor<AuthenticatedResponse>;
			  }
			| undefined,
		options?: FetchOptionsFor<AuthenticatedResponse> | undefined,
	) => {
		const response = await $fetch<PublicKeyCredentialRequestOptionsJSON>(
			"/passkey/generate-authenticate-options",
			{
				method: "GET",
				throw: false,
			},
		);
		if (!response.data) {
			return response;
		}
		const mergedExtensions =
			response.data.extensions || opts?.extensions
				? {
						...(response.data.extensions || {}),
						...(opts?.extensions || {}),
					}
				: undefined;
		let res: AuthenticationResponseJSON;
		try {
			res = await authenticate({
				optionsJSON: {
					...response.data,
					extensions: mergedExtensions,
					...(opts?.hints ? { hints: opts.hints } : {}),
				},
				useBrowserAutofill: opts?.autoFill,
			});
		} catch (err) {
			return {
				data: null,
				error: {
					code: err instanceof WebAuthnError ? err.code : "AUTH_CANCELLED",
					reason: passkeyCeremonyEnd(err),
					message: PASSKEY_ERROR_CODES.AUTH_CANCELLED.message,
					status: 400,
					statusText: "BAD_REQUEST",
				},
			};
		}
		try {
			const { clientExtensionResults, ...responseBody } = res;
			const verified = await $fetch<AuthenticatedResponse>(
				"/passkey/verify-authentication",
				{
					body: {
						response: responseBody,
					},
					...opts?.fetchOptions,
					...options,
					method: "POST",
					throw: false,
				},
			);
			$listPasskeys.set(Math.random());
			$store.notify("$sessionSignal");

			if (opts?.returnWebAuthnResponse) {
				return {
					...verified,
					webauthn: {
						response: res,
						clientExtensionResults:
							clientExtensionResults as AuthenticationExtensionsClientOutputs,
					},
				};
			}

			return verified;
		} catch (err) {
			// Error logs ran on the front-end
			console.error(`[Entro Auth] Error verifying passkey`, err);
			return {
				data: null,
				error: {
					code: "AUTH_CANCELLED",
					message: PASSKEY_ERROR_CODES.AUTH_CANCELLED.message,
					status: 400,
					statusText: "BAD_REQUEST",
				},
			};
		}
	};

	const registerPasskey = async (
		opts?:
			| {
					fetchOptions?: FetchOptionsFor<AddPasskeyResponse>;
					/**
					 * Account name shown by the authenticator. Also used as the stored
					 * passkey label unless you provide `label`.
					 */
					name?: string | undefined;
					/**
					 * Label shown when users manage their passkeys in your app.
					 * Leaves the authenticator's account name unchanged.
					 */
					label?: string | undefined;

					/**
					 * The type of attachment for the passkey. Defaults to both
					 * platform and cross-platform allowed, with platform preferred.
					 */
					authenticatorAttachment?: "platform" | "cross-platform";
					/**
					 * Optional context for passkey-first registration flows.
					 */
					context?: string | null;
					/**
					 * Create a session after successfully registering the passkey.
					 */
					createSession?: boolean;
					/**
					 * Optional WebAuthn extensions to include during registration.
					 */
					extensions?: AuthenticationExtensionsClientInputs;
					/**
					 * Where the browser should offer to keep the passkey first, for
					 * this call. Overrides the server's `registration.hints`.
					 */
					hints?: PublicKeyCredentialHint[];

					/**
					 * Try to silently create a passkey with the password manager that the user just signed
					 * in with.
					 * @default false
					 */
					useAutoRegister?: boolean;
					/**
					 * Return WebAuthn response and extension results.
					 */
					returnWebAuthnResponse?: boolean;
			  }
			| undefined,
		fetchOpts?: FetchOptionsFor<AddPasskeyResponse> | undefined,
	) => {
		const options = await $fetch<PublicKeyCredentialCreationOptionsJSON>(
			"/passkey/generate-register-options",
			{
				method: "GET",
				query: {
					...(opts?.authenticatorAttachment && {
						authenticatorAttachment: opts.authenticatorAttachment,
					}),
					...(opts?.name && {
						name: opts.name,
					}),
					...(opts?.context && {
						context: opts.context,
					}),
				},
				throw: false,
			},
		);

		if (!options.data) {
			return options;
		}
		try {
			const mergedExtensions =
				options.data.extensions || opts?.extensions
					? {
							...(options.data.extensions || {}),
							...(opts?.extensions || {}),
						}
					: undefined;
			const res = await register({
				optionsJSON: {
					...options.data,
					extensions: mergedExtensions,
					...(opts?.hints ? { hints: opts.hints } : {}),
				},
				useAutoRegister: opts?.useAutoRegister,
			});
			const { clientExtensionResults, ...responseBody } = res;
			const verified = await $fetch<AddPasskeyResponse>(
				"/passkey/verify-registration",
				{
					...opts?.fetchOptions,
					...fetchOpts,
					body: {
						response: responseBody,
						name: opts?.label ?? opts?.name,
						...(opts?.createSession && {
							createSession: true,
						}),
					},
					method: "POST",
					throw: false,
				},
			);

			if (!verified.data) {
				return verified;
			}
			$listPasskeys.set(Math.random());
			if (verified.data.session) {
				$store.notify("$sessionSignal");
			}
			if (opts?.returnWebAuthnResponse) {
				return {
					...verified,
					webauthn: {
						response: res as RegistrationResponseJSON,
						clientExtensionResults:
							clientExtensionResults as AuthenticationExtensionsClientOutputs,
					},
				};
			}
			return verified;
		} catch (e) {
			if (e instanceof WebAuthnError) {
				if (e.code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED") {
					return {
						data: null,
						error: {
							code: e.code,
							reason: passkeyCeremonyEnd(e),
							message: PASSKEY_ERROR_CODES.PREVIOUSLY_REGISTERED.message,
							status: 400,
							statusText: "BAD_REQUEST",
						},
					};
				}
				if (e.code === "ERROR_CEREMONY_ABORTED") {
					return {
						data: null,
						error: {
							code: e.code,
							reason: passkeyCeremonyEnd(e),
							message: PASSKEY_ERROR_CODES.REGISTRATION_CANCELLED.message,
							status: 400,
							statusText: "BAD_REQUEST",
						},
					};
				}
				return {
					data: null,
					error: {
						code: e.code,
						reason: passkeyCeremonyEnd(e),
						message: e.message,
						status: 400,
						statusText: "BAD_REQUEST",
					},
				};
			}
			// A sheet of the app's own that ended without a passkey: reported as
			// the browser's is, not as a failure.
			const ended = passkeyCeremonyEnd(e);
			if (ended) {
				const exists = ended === "already-registered";
				return {
					data: null,
					error: {
						code: exists
							? "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED"
							: "ERROR_CEREMONY_ABORTED",
						reason: ended,
						message: exists
							? PASSKEY_ERROR_CODES.PREVIOUSLY_REGISTERED.message
							: PASSKEY_ERROR_CODES.REGISTRATION_CANCELLED.message,
						status: 400,
						statusText: "BAD_REQUEST",
					},
				};
			}
			return {
				data: null,
				error: {
					code: "UNKNOWN_ERROR",
					message:
						e instanceof Error
							? e.message
							: PASSKEY_ERROR_CODES.UNKNOWN_ERROR.message,
					status: 500,
					statusText: "INTERNAL_SERVER_ERROR",
				},
			};
		}
	};

	const verifySecondFactor = async (
		opts?:
			| {
					trustDevice?: boolean;
					fetchOptions?: FetchOptionsFor<SecondFactorResponse>;
			  }
			| undefined,
	) => {
		const response = await $fetch<PublicKeyCredentialRequestOptionsJSON>(
			"/two-factor/passkey-options",
			{
				method: "GET",
				throw: false,
			},
		);
		if (!response.data) {
			return response;
		}
		let res: AuthenticationResponseJSON;
		try {
			res = await authenticate({ optionsJSON: response.data });
		} catch (err) {
			return {
				data: null,
				error: {
					code: err instanceof WebAuthnError ? err.code : "AUTH_CANCELLED",
					reason: passkeyCeremonyEnd(err),
					message: PASSKEY_ERROR_CODES.AUTH_CANCELLED.message,
					status: 400,
					statusText: "BAD_REQUEST",
				},
			};
		}
		const { clientExtensionResults: _, ...responseBody } = res;
		const verified = await $fetch<SecondFactorResponse>(
			"/two-factor/verify-passkey",
			{
				body: {
					response: responseBody,
					trustDevice: opts?.trustDevice,
				},
				...opts?.fetchOptions,
				method: "POST",
				throw: false,
			},
		);
		$store.notify("$sessionSignal");
		return verified;
	};

	return {
		signIn: {
			/**
			 * Sign in with a registered passkey
			 */
			passkey: signInPasskey,
		},
		passkey: {
			/**
			 * Add a passkey to the user account
			 */
			addPasskey: registerPasskey,
			/**
			 * Take the second step of a password sign in with a passkey of the
			 * account. Needs `passkey({ secondFactor: true })` and the two-factor
			 * plugin on the server.
			 */
			verifySecondFactor,
		},
		/**
		 * Inferred Internal Types
		 */
		$Infer: {} as {
			Passkey: Passkey;
		},
	};
};

export interface PasskeyClientOptions {
	/**
	 * Runs the passkey ceremonies in place of the browser. For an app with no
	 * `navigator.credentials`, such as a React Native app: hand in the calls to
	 * the platform's own passkey sheet.
	 */
	ceremony?: PasskeyCeremony | undefined;
}

export const passkeyClient = (options?: PasskeyClientOptions | undefined) => {
	const $listPasskeys = atom<any>();
	return {
		id: "passkey",
		version: PACKAGE_VERSION,
		$InferServerPlugin: {} as ReturnType<typeof passkey>,
		getActions: ($fetch, $store) =>
			getPasskeyActions($fetch, {
				$listPasskeys,
				$store,
				ceremony: options?.ceremony,
			}),
		getAtoms($fetch) {
			const listPasskeys = useAuthQuery<Passkey[]>(
				$listPasskeys,
				"/passkey/list-user-passkeys",
				$fetch,
				{
					method: "GET",
				},
			);
			return {
				listPasskeys,
				$listPasskeys,
			};
		},
		pathMethods: {
			"/passkey/register": "POST",
			"/passkey/authenticate": "POST",
		},
		atomListeners: [
			{
				matcher(path) {
					return (
						path === "/passkey/verify-registration" ||
						path === "/passkey/delete-passkey" ||
						path === "/passkey/update-passkey" ||
						path === "/sign-out"
					);
				},
				signal: "$listPasskeys",
			},
			{
				matcher: (path) => path === "/passkey/verify-authentication",
				signal: "$sessionSignal",
			},
		],
		$ERROR_CODES: PASSKEY_ERROR_CODES,
	} satisfies EntroAuthClientPlugin;
};

export type * from "@simplewebauthn/server";
export type { PasskeyCeremony, PasskeyCeremonyEnd } from "./ceremony";
export { getPasskeyCeremonyEnd, passkeyCeremonyEnded } from "./ceremony";
export * from "./error-codes";
export type * from "./types";

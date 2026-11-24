import type { ClientResponse } from "./response";
import { unwrap } from "./response";

/** The part of an Entro Auth client the handler calls. Every client has it. */
export interface ResetPasswordClient {
	resetPassword(input: {
		newPassword: string;
		token: string;
	}): Promise<ClientResponse<unknown>>;
}

/** The props of the Iris UI `ResetPassword` block. */
export interface ResetPasswordHandlers {
	/** The link carried no token: it was used, or it ran out. */
	expired: boolean;
	onSubmit: (password: string) => Promise<void>;
}

/**
 * The props that connect an Iris UI `ResetPassword` block to an Entro Auth
 * client, on the page named as `resetPasswordURL` in `signInHandlers`. The
 * server sends the browser there with a `token` query parameter, or without one
 * when the link no longer works.
 *
 * @example
 * ```tsx
 * const token = new URLSearchParams(location.search).get("token");
 *
 * <ResetPassword
 * 	{...resetPasswordHandlers(authClient, token)}
 * 	onSignIn={() => router.push("/sign-in")}
 * />
 * ```
 */
export function resetPasswordHandlers(
	client: ResetPasswordClient,
	token: string | null | undefined,
): ResetPasswordHandlers {
	return {
		expired: !token,
		async onSubmit(password) {
			unwrap(
				await client.resetPassword({
					newPassword: password,
					token: token ?? "",
				}),
			);
		},
	};
}

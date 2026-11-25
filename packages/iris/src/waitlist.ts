import type { ClientResponse } from "./response";
import { unwrap } from "./response";
import { need } from "./sign-in";

/** The part of an Entro Auth client the handlers call: the `waitlistClient` plugin. */
export interface WaitlistClient {
	waitlist?: {
		join(input: { email: string }): Promise<ClientResponse<unknown>>;
		acceptInvitation(input: {
			token: string;
		}): Promise<ClientResponse<{ email: string }>>;
	};
}

/** The props of the Iris UI `Waitlist` block. */
export interface WaitlistHandlers {
	onJoin: (email: string) => Promise<void>;
}

/**
 * The props that connect an Iris UI `Waitlist` block to an Entro Auth client
 * with the `waitlist` plugin. The server answers the same for any address, so
 * the block's confirmation tells nobody which addresses are known.
 *
 * @example
 * ```tsx
 * <Waitlist
 * 	{...waitlistHandlers(authClient)}
 * 	onSignIn={() => router.push("/sign-in")}
 * />
 * ```
 */
export function waitlistHandlers(client: WaitlistClient): WaitlistHandlers {
	return {
		async onJoin(email) {
			unwrap(await need(client.waitlist, "waitlistClient").join({ email }));
		},
	};
}

/**
 * Opens the invitation a link carries, on the page the link leads to, and
 * answers the invited address for the sign-up form to start with. From then on
 * this browser may create the account, in any way your application offers.
 * Throws the server's refusal for a token that is unknown, replaced, expired
 * or already used.
 *
 * @example
 * ```tsx
 * const token = new URLSearchParams(location.search).get("token") ?? "";
 * const { email } = await openInvitation(authClient, token);
 *
 * <SignupForm email={email} {...signUpHandlers(authClient)} />
 * ```
 */
export async function openInvitation(
	client: WaitlistClient,
	token: string,
): Promise<{ email: string }> {
	const opened = unwrap(
		await need(client.waitlist, "waitlistClient").acceptInvitation({ token }),
	);
	if (!opened) throw new Error("The invitation could not be opened.");
	return opened;
}

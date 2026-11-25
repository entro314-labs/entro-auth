import type { ClientResponse } from "./response";
import { unwrap } from "./response";

/** What the Iris UI `AccountProfile` block draws. */
export interface AccountProfileData {
	name: string;
	email: string;
	photo?: string;
	emailVerified: boolean;
}

/** The handler props of the block. */
export interface AccountProfileHandlers {
	onSave: (name: string) => Promise<void>;
	onChangePhoto?: (file: File) => Promise<void>;
	onRemovePhoto?: () => Promise<void>;
	onChangeEmail?: (email: string) => Promise<void>;
}

/** The part of an Entro Auth client the block needs. Every client has it. */
export interface AccountProfileClient {
	getSession(): Promise<
		ClientResponse<{
			user: {
				name: string;
				email: string;
				emailVerified: boolean;
				image?: string | null | undefined;
			};
		}>
	>;
	updateUser(
		input: { name: string } | { image: string | null },
	): Promise<ClientResponse<unknown>>;
	changeEmail(input: {
		newEmail: string;
		callbackURL?: string;
	}): Promise<ClientResponse<unknown>>;
}

export interface AccountProfileOptions {
	/**
	 * Offer "Change email". The server needs `user.changeEmail.enabled`, which a
	 * client cannot tell, so this is yours to say.
	 */
	changeEmail?: boolean;
	/**
	 * Store a photo and answer the URL it is served from. The auth server keeps
	 * only that URL, and carries it in the session cookie, so a `data:` URL is
	 * refused: it would not fit. Adds "Change photo" and "Remove photo".
	 */
	uploadPhoto?: (file: File) => Promise<string>;
	/** Where the confirmation link of a new address lands. */
	callbackURL?: string;
	/** Called after a change, to load the data again. */
	onChange?: () => void;
	/**
	 * Called when the server refuses a change of address because this session
	 * signed in too long ago (`SESSION_NOT_FRESH`), which it does unless the
	 * current address has to confirm the change. Send the person to sign in
	 * again and back here. The handler still throws the server's message.
	 */
	onSessionNotFresh?: () => void;
}

/**
 * Loads what the Iris UI `AccountProfile` block draws. Throws when nobody is
 * signed in.
 */
export async function loadAccountProfile(
	client: AccountProfileClient,
): Promise<AccountProfileData> {
	const user = unwrap(await client.getSession())?.user;
	if (!user) throw new Error("Nobody is signed in.");
	return {
		name: user.name,
		email: user.email,
		emailVerified: user.emailVerified,
		...(user.image ? { photo: user.image } : {}),
	};
}

/**
 * The handler props that connect an Iris UI `AccountProfile` block to an Entro
 * Auth client.
 *
 * @example
 * ```tsx
 * const data = await loadAccountProfile(authClient);
 *
 * <AccountProfile
 * 	{...data}
 * 	{...accountProfileHandlers(authClient, { changeEmail: true, onChange: reload })}
 * />
 * ```
 */
export function accountProfileHandlers(
	client: AccountProfileClient,
	options: AccountProfileOptions = {},
): AccountProfileHandlers {
	const { callbackURL, onChange, onSessionNotFresh, uploadPhoto } = options;
	const handlers: AccountProfileHandlers = {
		async onSave(name) {
			unwrap(await client.updateUser({ name }));
			onChange?.();
		},
	};
	if (uploadPhoto) {
		handlers.onChangePhoto = async (file) => {
			const url = await uploadPhoto(file);
			if (url.startsWith("data:")) {
				throw new Error(
					"uploadPhoto has to answer the URL of the stored photo.",
				);
			}
			unwrap(await client.updateUser({ image: url }));
			onChange?.();
		};
		handlers.onRemovePhoto = async () => {
			unwrap(await client.updateUser({ image: null }));
			onChange?.();
		};
	}
	if (options.changeEmail) {
		handlers.onChangeEmail = async (email) => {
			unwrap(
				await client.changeEmail({
					newEmail: email,
					...(callbackURL ? { callbackURL } : {}),
				}),
				onSessionNotFresh,
			);
			onChange?.();
		};
	}
	return handlers;
}

import type {
	AuthProvider,
	DeleteAccountResult,
	IdentityWay,
} from "./contract";
import type { ClientResponse } from "./response";
import { unwrap } from "./response";
import { need, providerIds } from "./sign-in";

/** A section of the Iris UI `AccountSecurity` block. */
export type AccountSecuritySection =
	| "password"
	| "two-factor"
	| "passkeys"
	| "sessions"
	| "connections"
	| "delete-account";

/** A second step the block can turn on. */
export type TwoFactorMethod = "totp" | "passkey";

/** What the block draws: one member per section that has data. */
export interface AccountSecurityData {
	twoFactor?: boolean;
	/** Set when `twoFactorMethods` is among the options. */
	twoFactorMethods?: TwoFactorMethod[];
	passkeys?: { id: string; name: string; detail?: string }[];
	sessions?: {
		id: string;
		device: string;
		detail?: string;
		current?: boolean;
	}[];
	connections?: { provider: AuthProvider; account?: string }[];
	/**
	 * How this account can answer "is it you?", the first way shown first.
	 * Empty when it has none here (an account without a password and without
	 * two-factor, where `emailCode` is not among the options): the block then
	 * shows the server's refusal.
	 */
	identityWays?: IdentityWay[];
}

/** The handler props of the block. */
export interface AccountSecurityHandlers {
	onChangePassword?: (current: string, next: string) => Promise<void>;
	onEnableTwoFactor?: (
		password: string,
		method: TwoFactorMethod,
	) => Promise<{ uri?: string; backupCodes: string[] }>;
	onConfirmTwoFactor?: (code: string, method: TwoFactorMethod) => Promise<void>;
	onDisableTwoFactor?: (password: string) => Promise<void>;
	onAddPasskey?: () => Promise<void>;
	onRemovePasskey?: (id: string) => Promise<void>;
	onRevokeSession?: (id: string) => Promise<void>;
	onRevokeOtherSessions?: () => Promise<void>;
	onConnect?: (provider: AuthProvider) => Promise<void>;
	onDisconnect?: (provider: AuthProvider) => Promise<void>;
	/**
	 * Proves it is them, for a change the server refused because the session
	 * signed in too long ago. The block asks in place, calls this, and repeats
	 * the change. The value is the password or the code; a passkey has none.
	 */
	onConfirmIdentity?: (way: IdentityWay, value: string) => Promise<void>;
	/**
	 * Sends a code to the account's own address, for the `"email-code"` way of
	 * answering "is it you?". Set when `emailCode` is among the options.
	 */
	onSendIdentityCode?: () => Promise<void>;
	/**
	 * Deletes the account. Where the server holds the deletion of an
	 * organization's only owner (`confirmSoleOwnerDeletion`), the first call
	 * answers `soleOwnerOf`; the block asks, and calls again with the ids the
	 * person accepted leaving without an owner.
	 */
	onDeleteAccount?: (acknowledged?: string[]) => Promise<DeleteAccountResult>;
}

/**
 * What the server answers when deleting the account would leave organizations
 * without an owner, and `confirmSoleOwnerDeletion` is on.
 */
const SOLE_OWNER = "YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION";

/** A session as `/list-devices` gives it: named by its id, without its token. */
interface Device {
	id: string;
	current: boolean;
	userAgent?: string | null | undefined;
	ipAddress?: string | null | undefined;
	updatedAt: Date | string;
}

/**
 * The part of an Entro Auth client the block needs. `twoFactorClient` adds
 * `twoFactor` and `passkeyClient` adds `passkey`.
 */
export interface AccountSecurityClient {
	getSession(): Promise<
		ClientResponse<{
			// Only a server with the two-factor plugin has the last member.
			user: {
				id: string;
				email?: string | undefined;
				twoFactorEnabled?: boolean | null | undefined;
			};
		}>
	>;
	changePassword(input: {
		currentPassword: string;
		newPassword: string;
		revokeOtherSessions?: boolean;
	}): Promise<ClientResponse<unknown>>;
	listDevices(): Promise<ClientResponse<Device[]>>;
	revokeSession(input: { id: string }): Promise<ClientResponse<unknown>>;
	revokeOtherSessions(): Promise<ClientResponse<unknown>>;
	listAccounts(): Promise<ClientResponse<{ id: string; providerId: string }[]>>;
	linkSocial(input: {
		provider: string;
		callbackURL?: string;
		errorCallbackURL?: string;
	}): Promise<ClientResponse<unknown>>;
	/** Makes the session fresh again for the account's password. */
	renewSession(input: { password: string }): Promise<ClientResponse<unknown>>;
	unlinkAccount(input: { accountId: string }): Promise<ClientResponse<unknown>>;
	/** Every client has it; a wrapped one may leave it out with the section. */
	deleteUser?(input: {
		callbackURL?: string;
	}): Promise<ClientResponse<{ success: boolean; message: string }>>;
	/** From `organizationClient`, for an account that owns organizations alone. */
	organization?: {
		acknowledgeSoleOwnerDeletion(input: {
			organizationIds: string[];
		}): Promise<ClientResponse<unknown>>;
	};
	/** From `emailOTPClient`: a code to the account's address renews the session. */
	emailOtp?: {
		sendVerificationOtp(input: {
			email: string;
			type: "sign-in";
		}): Promise<ClientResponse<unknown>>;
		renewSession(input: { otp: string }): Promise<ClientResponse<unknown>>;
	};
	twoFactor?: {
		enable(input: { password: string; method?: TwoFactorMethod }): Promise<
			ClientResponse<{
				method?: string;
				totpURI?: string;
				backupCodes?: string[];
			}>
		>;
		verifyTotp(input: { code: string }): Promise<ClientResponse<unknown>>;
		verifyBackupCode(input: { code: string }): Promise<ClientResponse<unknown>>;
		disable(input: { password: string }): Promise<ClientResponse<unknown>>;
		listMethods?(): Promise<ClientResponse<{ methods: string[] }>>;
	};
	passkey?: {
		listUserPasskeys(): Promise<
			ClientResponse<
				{ id: string; name?: string | undefined; createdAt: Date | string }[]
			>
		>;
		addPasskey(): Promise<ClientResponse<unknown> | undefined>;
		deletePasskey(input: { id: string }): Promise<ClientResponse<unknown>>;
		verifySecondFactor(): Promise<ClientResponse<unknown>>;
	};
}

export interface AccountSecurityOptions {
	/**
	 * The sections your server supports. They have to be named: a client answers
	 * for any plugin, installed or not, so it cannot be asked.
	 */
	sections: AccountSecuritySection[];
	/**
	 * The second steps an account can turn on: the authenticator app when left
	 * out. `"passkey"` needs `secondFactor: true` on the server's passkey plugin
	 * and `passkeyClient`, and is offered to an account that has a passkey.
	 */
	twoFactorMethods?: TwoFactorMethod[];
	/**
	 * Offer a code emailed to the account's own address as a way to answer "is
	 * it you?". It is the way an account without a password has: one made
	 * through a provider, or with a passkey. Needs the `emailOTP` plugin on the
	 * server and `emailOTPClient`. An account with two-factor on is not offered
	 * it: the server takes only its second step.
	 */
	emailCode?: boolean;
	/** Called after a change, to load the data again. */
	onChange?: () => void;
	/**
	 * Called when the server refuses a change because this session signed in
	 * too long ago (`SESSION_NOT_FRESH`): connecting or disconnecting a
	 * provider, adding a passkey, two-factor without a password. Leave it out
	 * and the block asks "is it you?" in place (`onConfirmIdentity`), then
	 * repeats the change. Pass it to handle the refusal your own way, such as
	 * sending the person to sign in again: the block then does not ask, and
	 * shows the server's message.
	 */
	onSessionNotFresh?: () => void;
	/** Where the browser lands after connecting a provider. */
	callbackURL?: string;
	/**
	 * Where it lands when the provider's account could not be connected, with
	 * the reason in `error`: another address than the account's, or an account
	 * that belongs to someone else. The page the block is on, as a rule.
	 * Without it the browser lands on the server's own error page.
	 */
	errorCallbackURL?: string;
	/** Sign the other devices out when the password changes. */
	revokeOtherSessions?: boolean;
	/**
	 * Called once the account is deleted. The session is gone with it: send
	 * the person somewhere that needs none.
	 */
	onAccountDeleted?: () => void;
	/**
	 * Where the browser lands after the emailed link deleted the account, on a
	 * server that confirms a deletion by email.
	 */
	deletedCallbackURL?: string;
	/** How a date reads beside a session or a passkey. */
	formatDate?: (date: Date) => string;
	/**
	 * How a session is named from what its user agent tells: "Chrome on macOS"
	 * when left out. Either part is missing when it could not be told.
	 */
	formatDevice?: (device: SessionDevice) => string;
}

/** The browser and the system of a session, as far as its user agent tells them. */
export interface SessionDevice {
	browser?: string;
	system?: string;
}

const browsers: [RegExp, string][] = [
	[/Edg\//, "Edge"],
	[/OPR\//, "Opera"],
	[/Firefox\//, "Firefox"],
	[/Chrome\//, "Chrome"],
	[/Safari\//, "Safari"],
];
const systems: [RegExp, string][] = [
	[/iPhone/, "iPhone"],
	[/iPad/, "iPad"],
	[/Android/, "Android"],
	[/Windows/, "Windows"],
	[/Mac OS X/, "macOS"],
	[/Linux/, "Linux"],
];

/** The browser and the system in a user agent, as far as they can be told. */
function deviceOf(userAgent: string | null | undefined): SessionDevice {
	const find = (table: [RegExp, string][]) =>
		table.find(([pattern]) => pattern.test(userAgent ?? ""))?.[1];
	return { browser: find(browsers), system: find(systems) };
}

/** "Chrome on macOS". */
function deviceName({ browser, system }: SessionDevice) {
	if (browser && system) return `${browser} on ${system}`;
	return browser ?? system ?? "Unknown device";
}

const providerNames = new Map(
	Object.entries(providerIds).map(([name, id]) => [id, name as AuthProvider]),
);

/**
 * Loads what the Iris UI `AccountSecurity` block draws, for the sections
 * named. Call it again after a change (see `onChange`).
 */
export async function loadAccountSecurity(
	client: AccountSecurityClient,
	options: AccountSecurityOptions,
): Promise<AccountSecurityData> {
	const shows = (section: AccountSecuritySection) =>
		options.sections.includes(section);
	const formatDate =
		options.formatDate ?? ((date: Date) => date.toLocaleDateString());
	const formatDevice = options.formatDevice ?? deviceName;
	const data: AccountSecurityData = {};
	const current = unwrap(await client.getSession());
	const listPasskeys = async () =>
		unwrap(await need(client.passkey, "passkeyClient").listUserPasskeys()) ??
		[];
	const offersPasskey = !!options.twoFactorMethods?.includes("passkey");
	const twoFactorOn = !!current?.user.twoFactorEnabled;
	// With two-factor on, a passkey of the account can also answer "is it you?".
	const passkeys =
		shows("passkeys") || (offersPasskey && (shows("two-factor") || twoFactorOn))
			? await listPasskeys()
			: [];
	if (shows("two-factor")) {
		data.twoFactor = twoFactorOn;
		if (options.twoFactorMethods) {
			// A passkey can only be the second step of an account that has one.
			data.twoFactorMethods = options.twoFactorMethods.filter(
				(method) => method !== "passkey" || passkeys.length > 0,
			);
		}
	}
	if (shows("passkeys")) {
		data.passkeys = passkeys.map(({ id, name, createdAt }) => ({
			id,
			name: name || "Passkey",
			detail: formatDate(new Date(createdAt)),
		}));
	}
	if (shows("sessions")) {
		// By id, from the list that carries no token and that a session of any
		// age may read.
		data.sessions = (unwrap(await client.listDevices()) ?? []).map(
			(device) => ({
				id: device.id,
				device: formatDevice(deviceOf(device.userAgent)),
				detail: [device.ipAddress, formatDate(new Date(device.updatedAt))]
					.filter(Boolean)
					.join(" · "),
				current: device.current,
			}),
		);
	}
	// The accounts say whether there is a password to prove it with; an
	// account with two-factor on proves it by its second step instead.
	const accounts =
		shows("connections") || !twoFactorOn
			? (unwrap(await client.listAccounts()) ?? [])
			: [];
	if (shows("connections")) {
		data.connections = accounts.flatMap(({ providerId }) => {
			const provider = providerNames.get(providerId);
			return provider ? [{ provider }] : [];
		});
	}
	if (twoFactorOn) {
		// The server takes a password for no account with two-factor on. It
		// says which steps the account set up, so an app is offered only to an
		// account that has one. A server from before that answer says nothing:
		// then the steps the app offers are, a wrong one is refused, and the
		// block lets the person take another.
		const setUp = (await client.twoFactor?.listMethods?.())?.data?.methods;
		const offersApp =
			!options.twoFactorMethods || options.twoFactorMethods.includes("totp");
		data.identityWays = [
			...(offersPasskey && passkeys.length > 0 ? (["passkey"] as const) : []),
			...(offersApp && (!setUp || setUp.includes("totp"))
				? (["totp"] as const)
				: []),
			"backup-code",
		];
	} else {
		data.identityWays = [
			...(accounts.some(({ providerId }) => providerId === "credential")
				? (["password"] as const)
				: []),
			...(options.emailCode ? (["email-code"] as const) : []),
		];
	}
	return data;
}

/**
 * The handler props that connect an Iris UI `AccountSecurity` block to an
 * Entro Auth client, for the sections named.
 *
 * @example
 * ```tsx
 * const options = { sections: ["password", "sessions"], onChange: reload };
 * const data = await loadAccountSecurity(authClient, options);
 *
 * <AccountSecurity {...data} {...accountSecurityHandlers(authClient, options)} />
 * ```
 */
export function accountSecurityHandlers(
	client: AccountSecurityClient,
	options: AccountSecurityOptions,
): AccountSecurityHandlers {
	const shows = (section: AccountSecuritySection) =>
		options.sections.includes(section);
	const { callbackURL, errorCallbackURL, onChange, onSessionNotFresh } =
		options;
	/** The data of a call, or its error thrown, the app told first when it asks to sign in again. */
	const answer = <Data>(response: ClientResponse<Data>) =>
		unwrap(response, onSessionNotFresh);
	/** Runs a client call, throws its error, then asks for the data again. */
	async function change<Data>(call: Promise<ClientResponse<Data> | undefined>) {
		const response = await call;
		const data = response ? answer(response) : null;
		onChange?.();
		return data;
	}
	const handlers: AccountSecurityHandlers = {
		// Each way renews the session, which makes it fresh. A wrong password or
		// code is thrown as the server worded it, for the block to show.
		async onConfirmIdentity(way, value) {
			if (way === "password") {
				unwrap(await client.renewSession({ password: value }));
				return;
			}
			if (way === "email-code") {
				const emailOtp = need(client.emailOtp, "emailOTPClient");
				unwrap(await emailOtp.renewSession({ otp: value }));
				return;
			}
			if (way === "passkey") {
				const passkey = need(client.passkey, "passkeyClient");
				unwrap(await passkey.verifySecondFactor());
				return;
			}
			const twoFactor = need(client.twoFactor, "twoFactorClient");
			unwrap(
				way === "totp"
					? await twoFactor.verifyTotp({ code: value })
					: await twoFactor.verifyBackupCode({ code: value }),
			);
		},
	};
	if (options.emailCode) {
		// To the address the session is signed in with, never one that is typed.
		handlers.onSendIdentityCode = async () => {
			const emailOtp = need(client.emailOtp, "emailOTPClient");
			const email = unwrap(await client.getSession())?.user.email;
			if (!email) {
				throw new Error("This session has no email address to send a code to.");
			}
			unwrap(await emailOtp.sendVerificationOtp({ email, type: "sign-in" }));
		};
	}
	if (shows("password")) {
		handlers.onChangePassword = async (current, next) => {
			await change(
				client.changePassword({
					currentPassword: current,
					newPassword: next,
					...(options.revokeOtherSessions ? { revokeOtherSessions: true } : {}),
				}),
			);
		};
	}
	if (shows("two-factor")) {
		const twoFactor = need(client.twoFactor, "twoFactorClient");
		handlers.onEnableTwoFactor = async (password, method) => {
			if (method === "passkey") {
				// Two-factor stays off until a passkey of the account is used.
				const setup = answer(await twoFactor.enable({ password, method }));
				return { backupCodes: setup?.backupCodes ?? [] };
			}
			const setup = answer(await twoFactor.enable({ password }));
			if (!setup?.totpURI) {
				throw new Error("The server has no authenticator app setup.");
			}
			return { uri: setup.totpURI, backupCodes: setup.backupCodes ?? [] };
		};
		handlers.onConfirmTwoFactor = async (code, method) => {
			if (method === "passkey") {
				const passkey = need(client.passkey, "passkeyClient");
				await change(passkey.verifySecondFactor());
				return;
			}
			await change(twoFactor.verifyTotp({ code }));
		};
		handlers.onDisableTwoFactor = async (password) => {
			await change(twoFactor.disable({ password }));
		};
	}
	if (shows("passkeys")) {
		const passkey = need(client.passkey, "passkeyClient");
		handlers.onAddPasskey = async () => {
			await change(passkey.addPasskey());
		};
		handlers.onRemovePasskey = async (id) => {
			await change(passkey.deletePasskey({ id }));
		};
	}
	if (shows("sessions")) {
		handlers.onRevokeSession = async (id) => {
			await change(client.revokeSession({ id }));
		};
		handlers.onRevokeOtherSessions = async () => {
			await change(client.revokeOtherSessions());
		};
	}
	if (shows("connections")) {
		handlers.onConnect = async (provider) => {
			answer(
				await client.linkSocial({
					provider: providerIds[provider],
					...(callbackURL ? { callbackURL } : {}),
					...(errorCallbackURL ? { errorCallbackURL } : {}),
				}),
			);
			// The client has sent the browser to the provider.
		};
		handlers.onDisconnect = async (provider) => {
			// The server unlinks by the account's own id, which the block never sees.
			const account = (answer(await client.listAccounts()) ?? []).find(
				({ providerId }) => providerId === providerIds[provider],
			);
			if (!account) throw new Error(`${provider} is not connected.`);
			await change(client.unlinkAccount({ accountId: account.id }));
		};
	}
	if (shows("delete-account")) {
		handlers.onDeleteAccount = async (acknowledged) => {
			if (acknowledged?.length) {
				const organization = need(client.organization, "organizationClient");
				answer(
					await organization.acknowledgeSoleOwnerDeletion({
						organizationIds: acknowledged,
					}),
				);
			}
			if (!client.deleteUser) {
				throw new Error("This client cannot delete the account.");
			}
			const response = await client.deleteUser(
				options.deletedCallbackURL
					? { callbackURL: options.deletedCallbackURL }
					: {},
			);
			// Not a failure: a question for the person, which the block asks.
			if (response.error?.code === SOLE_OWNER) {
				return {
					soleOwnerOf: (response.error.organizations ?? []).map(
						({ id, name }) => ({ id, name }),
					),
				};
			}
			const deleted = answer(response);
			if (deleted?.message === "Verification email sent") {
				return { confirmByEmail: true };
			}
			options.onAccountDeleted?.();
		};
	}
	return handlers;
}

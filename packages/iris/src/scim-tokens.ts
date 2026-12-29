import { fieldError } from "./contract";

type ScimScope =
	| "scim.users.read"
	| "scim.users.write"
	| "scim.groups.read"
	| "scim.groups.write";

/** A credential as the managed SCIM catalog answers it. Never its token. */
interface ManagedCredential {
	credentialId: string;
	name?: string | null | undefined;
	status: "active" | "expired" | "revoked" | "decommissioned";
	expiresAt: Date | string;
	createdAt: Date | string;
	lastUsedAt: Date | string | null;
}

/** The fields of the block's form, as a `FieldError` names them. */
export type ScimTokenField = "name" | "expiry";

/** What the Iris UI `ScimTokens` block draws. */
export interface ScimTokensData {
	baseUrl: string;
	tokens: {
		id: string;
		name?: string;
		hint?: string;
		createdAt: Date | string;
		expiresAt?: Date | string | null;
		lastUsedAt?: Date | string | null;
		state: "active" | "expired" | "revoked";
	}[];
	/** The catalog keeps the name a token was made with. */
	names: true;
	/** The catalog requires an expiry. */
	neverExpires: false;
}

/** The handler props of the block. */
export interface ScimTokensHandlers {
	onCreate: (input: {
		name?: string;
		expiresInDays: number | null;
	}) => Promise<{ token: string }>;
	onRevoke: (id: string) => Promise<void>;
}

/**
 * The server calls the block needs: `auth.api` with `scim({
 * managedConnections })`. They run on the server only, so these handlers do
 * too: behind your own route or server action, after your server has checked
 * that the person may manage the provisioning domain.
 */
export interface ScimTokensServer {
	listSCIMManagedConnections(input: {
		body: { provisioningDomainId: string };
	}): Promise<{
		connections: { connectionId: string; status: string }[];
	}>;
	getSCIMManagedConnection(input: {
		body: { connectionId: string; provisioningDomainId: string };
	}): Promise<{ credentials: ManagedCredential[] }>;
	createSCIMManagedConnection(input: {
		body: {
			creationRequestId: string;
			provisioningDomainId: string;
			actorId: string;
			scopes: ScimScope[];
			expiresAt: Date;
			name?: string;
		};
	}): Promise<{ token: string }>;
	rotateSCIMManagedCredential(input: {
		body: {
			connectionId: string;
			provisioningDomainId: string;
			actorId: string;
			scopes: ScimScope[];
			expiresAt: Date;
			name?: string;
		};
	}): Promise<{ token: string }>;
	revokeSCIMManagedCredential(input: {
		body: {
			connectionId: string;
			provisioningDomainId: string;
			credentialId: string;
			actorId: string;
		};
	}): Promise<unknown>;
}

export interface ScimTokensOptions {
	/**
	 * Where the directory provisions: the organization's id, as a rule. Only
	 * this domain's connections are read or changed.
	 */
	provisioningDomainId: string;
	/** Your auth server's address with its base path: `https://app.example.com/api/auth`. */
	baseURL: string;
	/** Who makes the change: the user id the catalog records with it. */
	actorId?: string;
	/** What a new token may do. Every user and group scope by default. */
	scopes?: ScimScope[];
	/** Called after a change, to load the data again. */
	onChange?: () => void;
}

/** The most characters the catalog keeps of a token's name. */
const NAME_MAX_LENGTH = 100;

const allScopes: ScimScope[] = [
	"scim.users.read",
	"scim.users.write",
	"scim.groups.read",
	"scim.groups.write",
];

/** Joins a connection and one of its credentials into the block's id. */
const SEPARATOR = ":";

/** A server refusal as the block shows it: its message, or its status. */
function refusal(error: unknown): Error {
	if (typeof error === "object" && error !== null) {
		const body = "body" in error ? error.body : undefined;
		const message =
			typeof body === "object" &&
			body !== null &&
			"message" in body &&
			typeof body.message === "string"
				? body.message
				: error instanceof Error
					? error.message
					: "";
		if (message) return new Error(message);
	}
	return new Error("Request failed");
}

async function call<Result>(work: () => Promise<Result>): Promise<Result> {
	try {
		return await work();
	} catch (error) {
		throw refusal(error);
	}
}

/** The connections of the domain that can take and revoke tokens. */
async function activeConnections(
	api: ScimTokensServer,
	provisioningDomainId: string,
) {
	const { connections } = await call(() =>
		api.listSCIMManagedConnections({ body: { provisioningDomainId } }),
	);
	return connections.filter((connection) => connection.status === "active");
}

/**
 * Loads what the Iris UI `ScimTokens` block draws: the SCIM base URL and the
 * tokens of the provisioning domain's connections, never a token itself. Run
 * it on the server. Call it again after a change (see `onChange`).
 */
export async function loadScimTokens(
	api: ScimTokensServer,
	options: ScimTokensOptions,
): Promise<ScimTokensData> {
	const { provisioningDomainId } = options;
	const now = Date.now();
	const tokens: ScimTokensData["tokens"] = [];
	for (const { connectionId } of await activeConnections(
		api,
		provisioningDomainId,
	)) {
		const { credentials } = await call(() =>
			api.getSCIMManagedConnection({
				body: { connectionId, provisioningDomainId },
			}),
		);
		for (const credential of credentials) {
			if (credential.status === "decommissioned") continue;
			// The catalog marks a credential expired lazily; its time says it.
			const state =
				credential.status === "active" &&
				new Date(credential.expiresAt).getTime() <= now
					? "expired"
					: credential.status;
			tokens.push({
				id: `${connectionId}${SEPARATOR}${credential.credentialId}`,
				...(credential.name ? { name: credential.name } : {}),
				// A token starts with its credential id, which is safe to show.
				hint: credential.credentialId,
				createdAt: credential.createdAt,
				expiresAt: credential.expiresAt,
				lastUsedAt: credential.lastUsedAt,
				state,
			});
		}
	}
	return {
		baseUrl: `${options.baseURL.replace(/\/+$/, "")}/scim/v2`,
		tokens,
		names: true,
		neverExpires: false,
	};
}

/** A random id for a new connection's creation, 32 hex digits. */
function creationRequestId() {
	return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
		byte.toString(16).padStart(2, "0"),
	).join("");
}

/**
 * The handler props that connect an Iris UI `ScimTokens` block to the
 * managed SCIM catalog of `@entro-auth/scim`. The catalog's calls are for the
 * server only, so run these there, behind a route or server action of yours
 * that has checked the person may manage `provisioningDomainId`, and pass
 * their `actorId`.
 *
 * The first token makes the domain's connection; the next ones are added to
 * it, as an overlapping credential. `onCreate` answers the token once and
 * keeps nothing: the catalog stores only its digest.
 *
 * @example
 * ```ts
 * // A server action
 * export async function createToken(input: { expiresInDays: number | null }) {
 * 	const { organizationId, userId } = await requireOrganizationAdmin();
 * 	return scimTokensHandlers(auth.api, {
 * 		provisioningDomainId: organizationId,
 * 		baseURL: "https://app.example.com/api/auth",
 * 		actorId: userId,
 * 	}).onCreate(input);
 * }
 * ```
 */
export function scimTokensHandlers(
	api: ScimTokensServer,
	options: ScimTokensOptions & { actorId: string },
): ScimTokensHandlers {
	const { provisioningDomainId, actorId } = options;
	const scopes = options.scopes ?? allScopes;
	return {
		onCreate: async ({ name: given, expiresInDays }) => {
			if (expiresInDays === null || !(expiresInDays > 0)) {
				throw fieldError("expiry", "Choose when the token expires.");
			}
			const name = given?.trim() || undefined;
			if (name && name.length > NAME_MAX_LENGTH) {
				throw fieldError(
					"name",
					`Use a name of ${NAME_MAX_LENGTH} characters or fewer.`,
				);
			}
			const expiresAt = new Date(Date.now() + expiresInDays * 86_400_000);
			const [connection] = await activeConnections(api, provisioningDomainId);
			const { token } = await call(() =>
				connection
					? api.rotateSCIMManagedCredential({
							body: {
								connectionId: connection.connectionId,
								provisioningDomainId,
								actorId,
								scopes,
								expiresAt,
								...(name ? { name } : {}),
							},
						})
					: api.createSCIMManagedConnection({
							body: {
								creationRequestId: creationRequestId(),
								provisioningDomainId,
								actorId,
								scopes,
								expiresAt,
								...(name ? { name } : {}),
							},
						}),
			);
			options.onChange?.();
			return { token };
		},
		onRevoke: async (id) => {
			const at = id.indexOf(SEPARATOR);
			if (at < 1) throw new Error(`Not a token id: ${id}`);
			await call(() =>
				api.revokeSCIMManagedCredential({
					body: {
						connectionId: id.slice(0, at),
						credentialId: id.slice(at + 1),
						provisioningDomainId,
						actorId,
					},
				}),
			);
			options.onChange?.();
		},
	};
}

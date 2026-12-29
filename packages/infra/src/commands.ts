import type { GenericEndpointContext } from "@entro-auth/core";
import { createAuthEndpoint } from "@entro-auth/core/api";
import type { Where } from "@entro-auth/core/db/adapter";
import { base64Url } from "@entro-auth/core/utils/base64";
import * as z from "zod";
import type { InfraOptions } from "./client";
import { infraRequest, isInfraError } from "./client";

/** How far a command's timestamp may be from the app's clock, in seconds. */
const COMMAND_WINDOW_SECONDS = 300;
/** How long the service's keys are kept before they are read again. */
const KEYS_TTL = 60 * 60 * 1000;
/**
 * A signature that does not verify reads the keys again, but not more often
 * than this: anyone can send a bad signature.
 */
const KEYS_REREAD_INTERVAL = 60 * 1000;

const SIGNATURE_HEADER = "entro-auth-signature";

/**
 * The most a command's body may be, in bytes. A command is a few hundred
 * bytes of JSON; anyone can post to the endpoint, so what it reads before the
 * signature is checked has to be bounded.
 */
const COMMAND_MAX_BYTES = 64 * 1024;

/**
 * Reads a request's body as text, or answers `null` once it passes
 * `maxBytes`: the stream is cancelled there and the rest is never read.
 */
async function readCapped(
	request: Request,
	maxBytes: number,
): Promise<string | null> {
	const declared = Number(request.headers.get("content-length"));
	if (Number.isFinite(declared) && declared > maxBytes) {
		await request.body?.cancel().catch(() => {});
		return null;
	}
	if (!request.body) return "";
	const reader = request.body.getReader();
	const chunks: Uint8Array[] = [];
	let size = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		size += value.byteLength;
		if (size > maxBytes) {
			await reader.cancel().catch(() => {});
			return null;
		}
		chunks.push(value);
	}
	const bytes = new Uint8Array(size);
	let offset = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return new TextDecoder().decode(bytes);
}

const keysSchema = z.object({
	keys: z.array(
		z.object({ kid: z.string(), alg: z.string(), publicKey: z.string() }),
	),
});

const appSchema = z.object({ id: z.string().min(1), name: z.string() });

const commandSchema = z.object({
	id: z.string().min(1).max(200),
	app: z.string(),
	audience: z.string(),
	command: z.string(),
	params: z.record(z.string(), z.unknown()).optional(),
});

const userIdSchema = z.object({ userId: z.string().min(1) });
const paramSchemas = {
	"users.list": z.object({
		search: z.string().optional(),
		limit: z.number().int().min(1).max(100),
		offset: z.number().int().min(0).optional(),
	}),
	"user.get": userIdSchema,
	"user.ban": userIdSchema.extend({ reason: z.string().optional() }),
	"user.unban": userIdSchema,
	"user.revoke_sessions": userIdSchema,
	"user.delete": userIdSchema,
};

function isCommandName(value: string): value is keyof typeof paramSchemas {
	return Object.hasOwn(paramSchemas, value);
}

/**
 * The service's public keys for commands, read from
 * `GET /infra/v1/command-keys` and kept for an hour.
 */
export function commandKeys(options: InfraOptions | undefined) {
	let cached: { keys: CryptoKey[]; readAt: number } | undefined;
	let lastAttempt = 0;
	let reading: Promise<CryptoKey[]> | undefined;

	/** One read at a time; concurrent commands share it. */
	function read(): Promise<CryptoKey[]> {
		reading ??= (async () => {
			lastAttempt = Date.now();
			try {
				const answer = await infraRequest(options, {
					method: "GET",
					path: "/infra/v1/command-keys",
					anonymous: true,
					schema: keysSchema,
				});
				const keys: CryptoKey[] = [];
				for (const key of answer.keys) {
					if (key.alg !== "EdDSA") continue;
					const raw = base64Url.decode(key.publicKey);
					if (raw.length !== 32) continue;
					keys.push(
						await crypto.subtle.importKey(
							"raw",
							new Uint8Array(raw),
							{ name: "Ed25519" },
							false,
							["verify"],
						),
					);
				}
				cached = { keys, readAt: Date.now() };
				return keys;
			} finally {
				reading = undefined;
			}
		})();
		return reading;
	}

	/** Whether a read may be made now: not more than one a minute. */
	const mayRead = () => Date.now() - lastAttempt >= KEYS_REREAD_INTERVAL;

	async function anyVerifies(
		keys: CryptoKey[],
		data: Uint8Array<ArrayBuffer>,
		signatures: Uint8Array<ArrayBuffer>[],
	) {
		for (const key of keys) {
			for (const signature of signatures) {
				if (await crypto.subtle.verify("Ed25519", key, signature, data)) {
					return true;
				}
			}
		}
		return false;
	}

	return {
		/**
		 * Whether one of the signatures is the service's over `data`. The keys
		 * are kept for an hour and read again once when none verifies; reads,
		 * failed ones included, are at most one a minute, since anyone can send
		 * a request with a bad signature. Rejects when no keys could be read.
		 */
		async verify(
			data: Uint8Array<ArrayBuffer>,
			signatures: Uint8Array<ArrayBuffer>[],
		): Promise<boolean> {
			const fresh =
				cached !== undefined && Date.now() - cached.readAt < KEYS_TTL;
			let keys: CryptoKey[];
			if (cached && (fresh || !mayRead())) {
				keys = cached.keys;
			} else if (mayRead()) {
				keys = await read();
			} else {
				throw new Error(
					"the service's keys could not be read in the last minute",
				);
			}
			if (await anyVerifies(keys, data, signatures)) return true;
			if (!mayRead()) return false;
			return anyVerifies(await read(), data, signatures);
		},
	};
}

/**
 * The app's own id at the service, read with its key from
 * `GET /infra/v1/app` on the first command and kept for the life of the
 * plugin instance (it never changes for a key). A failed read is not kept.
 */
export function appIdentity(options: InfraOptions | undefined) {
	let pending: Promise<string> | undefined;
	return {
		id(): Promise<string> {
			pending ??= infraRequest(options, {
				method: "GET",
				path: "/infra/v1/app",
				schema: appSchema,
			}).then(
				(app) => app.id,
				(error: unknown) => {
					pending = undefined;
					throw error;
				},
			);
			return pending;
		},
	};
}

/** `t=<seconds>,v1=<signature>`: the time and the signatures, or null. */
function parseSignature(header: string | null) {
	if (!header) return null;
	let time: number | undefined;
	const signatures: Uint8Array<ArrayBuffer>[] = [];
	for (const part of header.split(",")) {
		const [name, value] = part.trim().split("=", 2);
		if (!value) continue;
		if (name === "t" && /^\d+$/.test(value)) time = Number(value);
		if (name === "v1" && /^[A-Za-z0-9_-]+$/.test(value)) {
			signatures.push(new Uint8Array(base64Url.decode(value)));
		}
	}
	return time === undefined || !signatures.length ? null : { time, signatures };
}

/** A user as a command answers with it. */
function userOutput(user: {
	id: string;
	name: string;
	email: string;
	emailVerified: boolean;
	createdAt: Date;
}) {
	return {
		id: user.id,
		name: user.name,
		email: user.email,
		emailVerified: user.emailVerified,
		createdAt: new Date(user.createdAt).toISOString(),
		banned: Reflect.get(user, "banned") === true,
	};
}

/** What the endpoint needs from `dash()`. */
export interface CommandHost {
	options: InfraOptions | undefined;
	keys: ReturnType<typeof commandKeys>;
	app: ReturnType<typeof appIdentity>;
	/** Whether the endpoint is on: a key, and `commands` not false. */
	isOn(): boolean;
	/** Marks the request as a command, so its events carry `actor: "dashboard"`. */
	begin(ctx: GenericEndpointContext): Promise<void>;
	/** Records that a user's sessions were ended. */
	revoked(
		ctx: GenericEndpointContext,
		user: { id: string; email: string },
	): Promise<void>;
}

/**
 * `POST /dash/command`: what the dashboard asks of the app, signed by the
 * service. The signature is the only authentication; a request without a
 * valid one changes nothing, and a signed command is taken once.
 */
export function commandEndpoint(host: CommandHost) {
	return createAuthEndpoint(
		"/dash/command",
		{
			method: "POST",
			// The signature covers the raw body, so the router must not read it.
			disableBody: true,
			requireRequest: true,
			metadata: { scope: "server" },
		},
		async (ctx) => {
			const answer = (
				status: 400 | 401 | 404 | 409 | 413 | 503,
				code: string,
				message: string,
			) => {
				ctx.setStatus(status);
				return ctx.json({ error: { code, message } });
			};
			if (!host.isOn()) {
				return answer(404, "not_found", "Commands are not enabled");
			}
			const refused = () =>
				answer(
					401,
					"invalid_signature",
					"The command's signature is not valid",
				);

			// The header first: a request without a signature of this moment is
			// refused before any of its body is read.
			const signature = parseSignature(
				ctx.request.headers.get(SIGNATURE_HEADER),
			);
			if (!signature) return refused();
			const now = Math.floor(Date.now() / 1000);
			if (Math.abs(now - signature.time) > COMMAND_WINDOW_SECONDS) {
				return refused();
			}
			// A header is easy to write, so the body is read only up to what a
			// command can be.
			const raw = await readCapped(ctx.request, COMMAND_MAX_BYTES);
			if (raw === null) {
				return answer(413, "too_large", "The command is too large");
			}
			let verified = false;
			try {
				verified = await host.keys.verify(
					new TextEncoder().encode(`${signature.time}.${raw}`),
					signature.signatures,
				);
			} catch (error) {
				ctx.context.logger.error(
					`dash: a command was refused because the service's keys could not be read: ${
						isInfraError(error) ? error.message : String(error)
					}`,
				);
				return refused();
			}
			if (!verified) return refused();

			let json: unknown;
			try {
				json = JSON.parse(raw);
			} catch {
				return answer(400, "invalid_command", "The command is not JSON");
			}
			const parsed = commandSchema.safeParse(json);
			if (!parsed.success) {
				return answer(400, "invalid_command", "The command is not well formed");
			}
			const own = ctx.context.baseURL.replace(/\/+$/, "");
			if (!own || parsed.data.audience.replace(/\/+$/, "") !== own) {
				return refused();
			}
			// One key signs for every connected app, and an address is only what
			// a key holder reported: the app id, which only this app's key
			// reads, is what ties the command to this app's workspace.
			let ownApp: string;
			try {
				ownApp = await host.app.id();
			} catch (error) {
				ctx.context.logger.error(
					`dash: a command was refused because the app's id could not be read: ${
						isInfraError(error) ? error.message : String(error)
					}`,
				);
				return answer(
					503,
					"unavailable",
					"The app cannot read its own id at Entro Auth Infrastructure",
				);
			}
			if (parsed.data.app !== ownApp) return refused();
			const name = parsed.data.command;
			if (!isCommandName(name)) {
				return answer(400, "invalid_command", `Unknown command ${name}`);
			}

			// A command runs once. Its id is kept in the app's database for as
			// long as its timestamp stays acceptable, so a copy of the signed
			// request, a read included, cannot be sent a second time. Only a
			// command that passed every check above spends its id.
			let first: boolean;
			try {
				first = await ctx.context.internalAdapter.reserveVerificationValue({
					identifier: `infra-command:${parsed.data.id}`,
					value: name,
					expiresAt: new Date(
						(signature.time + COMMAND_WINDOW_SECONDS + 1) * 1000,
					),
				});
			} catch (error) {
				ctx.context.logger.error(
					`dash: a command was refused because its id could not be recorded: ${
						error instanceof Error ? error.message : String(error)
					}`,
				);
				return answer(
					503,
					"unavailable",
					"The app cannot record the command's id",
				);
			}
			if (!first) {
				return answer(409, "replayed", "This command was already received");
			}
			// Reading the record back is what lets the library sweep expired ones
			// (it does so on reads, at most once in a while): an app with no other
			// verification traffic would otherwise keep every command's id.
			await ctx.context.internalAdapter.findVerificationValue(
				`infra-command:${parsed.data.id}`,
			);

			await host.begin(ctx);
			const adapter = ctx.context.internalAdapter;
			const params = parsed.data.params ?? {};
			const notFound = () => answer(404, "user_not_found", "No such user");
			// A database hook of the app may veto the change; the contract has no
			// code for that, so it is answered as a command the app cannot do.
			const vetoed = () =>
				answer(400, "not_supported", `The app refused ${name} for this user`);
			const invalid = () =>
				answer(400, "invalid_command", `The params of ${name} are not valid`);

			if (name === "users.list") {
				const input = paramSchemas[name].safeParse(params);
				if (!input.success) return invalid();
				const where: Where[] | undefined = input.data.search
					? [{ field: "email", operator: "contains", value: input.data.search }]
					: undefined;
				const users = await adapter.listUsers(
					input.data.limit,
					input.data.offset ?? 0,
					{ field: "createdAt", direction: "desc" },
					where,
				);
				const total = await adapter.countTotalUsers(where);
				return ctx.json({ users: users.map(userOutput), total });
			}

			const input = paramSchemas[name].safeParse(params);
			if (!input.success) return invalid();
			const { userId } = input.data;
			if (
				(name === "user.ban" || name === "user.unban") &&
				!ctx.context.hasPlugin("admin")
			) {
				return answer(
					400,
					"not_supported",
					"Banning needs the admin plugin, which this app does not use",
				);
			}
			const user = await adapter.findUserById(userId);
			if (!user) return notFound();

			switch (name) {
				case "user.get": {
					const sessions = await adapter.listSessions(userId);
					return ctx.json({
						user: userOutput(user),
						sessions: sessions.map((session) => ({
							id: session.id,
							createdAt: new Date(session.createdAt).toISOString(),
							expiresAt: new Date(session.expiresAt).toISOString(),
							ipAddress: session.ipAddress || null,
							userAgent: session.userAgent || null,
						})),
					});
				}
				case "user.ban": {
					const reason = stringParam(params, "reason");
					const banned = await adapter.updateUser(userId, {
						banned: true,
						banReason: reason || "No reason",
						banExpires: null,
						updatedAt: new Date(),
					});
					if (!banned) return vetoed();
					await adapter.deleteUserSessions(userId);
					await host.revoked(ctx, user);
					return ctx.json({ user: userOutput(banned) });
				}
				case "user.unban": {
					const unbanned = await adapter.updateUser(userId, {
						banned: false,
						banReason: null,
						banExpires: null,
						updatedAt: new Date(),
					});
					if (!unbanned) return vetoed();
					return ctx.json({ user: userOutput(unbanned) });
				}
				case "user.revoke_sessions":
					await adapter.deleteUserSessions(userId);
					await host.revoked(ctx, user);
					return ctx.json({ revoked: true });
				case "user.delete":
					await adapter.deleteUser(userId);
					if (await adapter.findUserById(userId)) return vetoed();
					await adapter.deleteUserSessions(userId);
					return ctx.json({ deleted: true });
			}
			return invalid();
		},
	);
}

function stringParam(params: Record<string, unknown>, key: string) {
	const value = params[key];
	return typeof value === "string" ? value : undefined;
}

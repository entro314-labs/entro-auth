import { admin } from "entro-auth/plugins";
import { getTestInstance } from "entro-auth/test";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as z from "zod";
import { dash } from "./dash";
import type { DashOptions } from "./dash";
import { errorAnswer, fakeService } from "./fake-service";

const BASE = "http://localhost:3000/api/auth";
const AUDIENCE = "http://localhost:3000/api/auth";

function base64url(bytes: ArrayBuffer) {
	return btoa(String.fromCharCode(...new Uint8Array(bytes)))
		.replaceAll("+", "-")
		.replaceAll("/", "_")
		.replace(/=+$/, "");
}

/** A key pair as the service holds one. */
async function signer() {
	const pair = await crypto.subtle.generateKey({ name: "Ed25519" }, true, [
		"sign",
		"verify",
	]);
	const publicKey = base64url(
		await crypto.subtle.exportKey("raw", pair.publicKey),
	);
	return {
		key: { kid: crypto.randomUUID(), alg: "EdDSA", publicKey },
		async sign(time: number, body: string) {
			return base64url(
				await crypto.subtle.sign(
					"Ed25519",
					pair.privateKey,
					new TextEncoder().encode(`${time}.${body}`),
				),
			);
		},
	};
}

type Signer = Awaited<ReturnType<typeof signer>>;

/** A secondary storage that lives for one test. */
function memoryStorage() {
	const values = new Map<string, string>();
	return {
		get: async (key: string) => values.get(key) ?? null,
		getAndDelete: async (key: string) => {
			const value = values.get(key) ?? null;
			values.delete(key);
			return value;
		},
		increment: async (key: string) => {
			const next = Number(values.get(key) ?? 0) + 1;
			values.set(key, String(next));
			return next;
		},
		set: async (key: string, value: string) => {
			values.set(key, value);
		},
		delete: async (key: string) => {
			values.delete(key);
		},
	};
}

/** What a command answers, as far as the tests read it. */
const answerSchema = z
	.object({
		error: z.object({ code: z.string(), message: z.string() }).optional(),
		total: z.number().optional(),
		users: z
			.array(z.object({ email: z.string(), banned: z.boolean() }).loose())
			.optional(),
		user: z.object({ banned: z.boolean() }).loose().optional(),
		sessions: z.array(z.record(z.string(), z.unknown())).optional(),
	})
	.loose();

async function setup(
	options: {
		admin?: boolean;
		dash?: Partial<DashOptions>;
		answer?: Parameters<typeof fakeService>[0];
		/** Keep the origin and CSRF checks on, as in production. */
		productionChecks?: boolean;
		/** Refuse every deletion, as an app's own hook may. */
		vetoDeletes?: boolean;
		/** Keep verification values in secondary storage only, not in the database. */
		secondaryStorage?: boolean;
	} = {},
) {
	const service_ = await signer();
	let published = [service_.key];
	const service = fakeService(
		(request) =>
			options.answer?.(request) ??
			(request.path === "/infra/v1/command-keys"
				? Response.json({ keys: published })
				: undefined),
	);
	const tasks: Promise<unknown>[] = [];
	const instance = await getTestInstance(
		{
			advanced: {
				...(options.productionChecks
					? { disableOriginCheck: false, disableCSRFCheck: false }
					: {}),
				backgroundTasks: {
					handler: (task: Promise<unknown>) => {
						tasks.push(task);
					},
				},
			},
			...(options.vetoDeletes
				? { databaseHooks: { user: { delete: { before: async () => false } } } }
				: {}),
			...(options.secondaryStorage
				? { secondaryStorage: memoryStorage() }
				: {}),
			plugins: [
				dash({ apiKey: "ei_test", fetch: service.fetch, ...options.dash }),
				...(options.admin === false ? [] : [admin()]),
			],
		},
		{ disableTestUser: true },
	);
	const { auth } = instance;
	const settle = async () => {
		while (tasks.length) await Promise.all(tasks.splice(0));
	};
	const context = await auth.$context;
	const signUp = async (email: string) => {
		const { user } = await auth.api.signUpEmail({
			body: {
				email,
				password: "correct-horse-battery",
				name: email.split("@")[0] ?? "",
			},
		});
		return user.id;
	};
	const send = async (
		command: string,
		params: Record<string, unknown>,
		overrides: {
			time?: number;
			audience?: string;
			app?: string;
			by?: Signer;
			/** The command's id; a new one each call unless given. */
			id?: string;
		} = {},
	) => {
		const body = JSON.stringify({
			id: overrides.id ?? crypto.randomUUID(),
			app: overrides.app ?? "ca_test",
			audience: overrides.audience ?? AUDIENCE,
			command,
			params,
		});
		const time = overrides.time ?? Math.floor(Date.now() / 1000);
		const signature = await (overrides.by ?? service_).sign(time, body);
		const response = await auth.handler(
			new Request(`${BASE}/dash/command`, {
				method: "POST",
				headers: {
					"content-type": "application/json",
					"entro-auth-signature": `t=${time},v1=${signature}`,
				},
				body,
			}),
		);
		return {
			status: response.status,
			body: answerSchema.parse(await response.json()),
		};
	};
	return {
		...instance,
		context,
		service,
		settle,
		signUp,
		send,
		publish: (keys: Signer["key"][]) => {
			published = keys;
		},
	};
}

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllEnvs();
});

describe("dashboard commands", () => {
	it("runs a signed ban, ends the user's sessions and records it as the dashboard's", async () => {
		const { context, send, service, settle, signUp } = await setup();
		const userId = await signUp("ada@example.com");
		expect(await context.internalAdapter.listSessions(userId)).toHaveLength(1);
		await settle();
		service.requests.length = 0;

		const answer = await send("user.ban", { userId, reason: "spam" });

		expect(answer).toMatchObject({
			status: 200,
			body: { user: { id: userId, email: "ada@example.com", banned: true } },
		});
		const stored = await context.internalAdapter.findUserById(userId);
		expect(Reflect.get(Object(stored), "banned")).toBe(true);
		expect(Reflect.get(Object(stored), "banReason")).toBe("spam");
		expect(await context.internalAdapter.listSessions(userId)).toHaveLength(0);
		await settle();
		expect(
			service.events().map((event) => [event.type, event.metadata?.actor]),
		).toEqual([
			["user.updated", "dashboard"],
			["session.revoked", "dashboard"],
		]);
	});

	it("lists and reads users, newest first, without session tokens", async () => {
		const { send, signUp } = await setup();
		await signUp("ada@example.com");
		const graceId = await signUp("grace@example.com");

		const list = await send("users.list", { limit: 10, offset: 0 });
		const search = await send("users.list", { search: "grace", limit: 10 });
		const one = await send("user.get", { userId: graceId });

		expect(list.status).toBe(200);
		expect(list.body.total).toBe(2);
		expect(list.body.users?.map((user) => user.email)).toEqual([
			"grace@example.com",
			"ada@example.com",
		]);
		expect(search.body).toMatchObject({
			total: 1,
			users: [{ email: "grace@example.com", banned: false }],
		});
		expect(one.body.sessions).toHaveLength(1);
		expect(Object.keys(one.body.sessions?.[0] ?? {}).sort()).toEqual([
			"createdAt",
			"expiresAt",
			"id",
			"ipAddress",
			"userAgent",
		]);
	});

	it("deletes a user and revokes sessions", async () => {
		const { context, send, service, settle, signUp } = await setup();
		const adaId = await signUp("ada@example.com");
		const graceId = await signUp("grace@example.com");
		await settle();
		service.requests.length = 0;

		expect(await send("user.revoke_sessions", { userId: graceId })).toEqual({
			status: 200,
			body: { revoked: true },
		});
		expect(await send("user.delete", { userId: adaId })).toEqual({
			status: 200,
			body: { deleted: true },
		});
		expect(await send("user.delete", { userId: adaId })).toMatchObject({
			status: 404,
			body: { error: { code: "user_not_found" } },
		});

		expect(await context.internalAdapter.findUserById(adaId)).toBeNull();
		expect(await context.internalAdapter.listSessions(graceId)).toHaveLength(0);
		await settle();
		expect(
			service.events().map((event) => [event.type, event.metadata?.actor]),
		).toEqual([
			["session.revoked", "dashboard"],
			["user.deleted", "dashboard"],
		]);
	});

	it("does not report a deletion the app's own hook refused", async () => {
		const { context, send, signUp } = await setup({ vetoDeletes: true });
		const userId = await signUp("ada@example.com");

		expect(await send("user.delete", { userId })).toMatchObject({
			status: 400,
			body: { error: { code: "not_supported" } },
		});
		expect(await context.internalAdapter.findUserById(userId)).not.toBeNull();
		expect(await context.internalAdapter.listSessions(userId)).toHaveLength(1);
	});

	it("answers invalid_command for an unknown command or params", async () => {
		const { send } = await setup();
		expect(await send("user.rename", { userId: "x" })).toMatchObject({
			status: 400,
			body: { error: { code: "invalid_command" } },
		});
		expect(await send("users.list", { limit: 500 })).toMatchObject({
			status: 400,
			body: { error: { code: "invalid_command" } },
		});
	});

	it("answers not_supported for a ban without the admin plugin", async () => {
		const { context, send, signUp } = await setup({ admin: false });
		const userId = await signUp("ada@example.com");

		expect(await send("user.ban", { userId })).toMatchObject({
			status: 400,
			body: { error: { code: "not_supported" } },
		});
		expect(await context.internalAdapter.listSessions(userId)).toHaveLength(1);
		expect((await send("user.get", { userId })).body.user?.banned).toBe(false);
	});

	it("takes a signed command from the service with the origin and CSRF checks on", async () => {
		const { auth, context, send, signUp } = await setup({
			productionChecks: true,
		});
		expect(context.skipOriginCheck).toBe(false);
		const userId = await signUp("ada@example.com");

		// The service sends no Origin and no cookie.
		expect((await send("user.revoke_sessions", { userId })).status).toBe(200);
		expect(await context.internalAdapter.listSessions(userId)).toHaveLength(0);

		// A browser on another site, with the user's cookies, is stopped before
		// the endpoint runs; without a signature it would be refused there too.
		const forged = await auth.handler(
			new Request(`${BASE}/dash/command`, {
				method: "POST",
				headers: {
					"content-type": "application/json",
					origin: "https://evil.example.com",
					cookie: "entro-auth.session_token=anything",
				},
				body: "{}",
			}),
		);
		expect(forged.status).toBe(403);
	});

	it("reads the app's id once, across commands", async () => {
		const { send, service, signUp } = await setup();
		const userId = await signUp("ada@example.com");

		await send("user.get", { userId });
		await send("user.get", { userId });
		await send("users.list", { limit: 5 });

		const reads = service.requests.filter(
			(request) => request.path === "/infra/v1/app",
		);
		expect(reads).toHaveLength(1);
		expect(reads[0]?.headers.get("authorization")).toBe("Bearer ei_test");
		const keyReads = service.requests.filter(
			(request) => request.path === "/infra/v1/command-keys",
		);
		expect(keyReads).toHaveLength(1);
		expect(keyReads[0]?.headers.get("authorization")).toBeNull();
	});

	it("reads the keys again when a signature does not verify with the ones it has", async () => {
		vi.useFakeTimers({ toFake: ["Date"] });
		const { context, publish, send, signUp } = await setup();
		const userId = await signUp("ada@example.com");
		await send("user.get", { userId });

		// The service rotates its key; the app still holds the old one.
		const rotated = await signer();
		publish([rotated.key]);
		vi.setSystemTime(Date.now() + 2 * 60 * 1000);

		expect(
			(await send("user.revoke_sessions", { userId }, { by: rotated })).status,
		).toBe(200);
		expect(await context.internalAdapter.listSessions(userId)).toHaveLength(0);
	});
});

describe("refused commands change nothing", () => {
	async function refused(
		overrides: Parameters<Awaited<ReturnType<typeof setup>>["send"]>[2],
		expected: { status: number; code: string },
		options: Parameters<typeof setup>[0] = {},
	) {
		const instance = await setup(options);
		const userId = await instance.signUp("ada@example.com");
		const answer = await instance.send("user.delete", { userId }, overrides);
		expect(answer).toMatchObject({
			status: expected.status,
			body: { error: { code: expected.code } },
		});
		expect(
			await instance.context.internalAdapter.findUserById(userId),
		).not.toBeNull();
		expect(
			await instance.context.internalAdapter.listSessions(userId),
		).toHaveLength(1);
		return instance;
	}

	it("refuses a signature by another key", async () => {
		await refused(
			{ by: await signer() },
			{ status: 401, code: "invalid_signature" },
		);
	});

	it("reads none of a body that comes without a signature, and stops at the cap of one that has a header", async () => {
		const instance = await setup();
		/** An endless body that counts what was taken from it. */
		const endless = () => {
			const state = { pulled: 0, cancelled: false };
			const chunk = new Uint8Array(16 * 1024).fill(0x61);
			const body = new ReadableStream<Uint8Array>(
				{
					pull(controller) {
						state.pulled += chunk.byteLength;
						controller.enqueue(chunk);
					},
					cancel() {
						state.cancelled = true;
					},
				},
				{ highWaterMark: 0 },
			);
			return { state, body };
		};
		const post = (
			body: ReadableStream<Uint8Array>,
			headers: Record<string, string>,
		) =>
			instance.auth.handler(
				new Request(`${BASE}/dash/command`, {
					method: "POST",
					headers: { "content-type": "application/json", ...headers },
					body,
					// @ts-expect-error -- a streamed body needs it, and the DOM types lack it
					duplex: "half",
				}),
			);

		const unsigned = endless();
		const refusedUnread = await post(unsigned.body, {});
		expect(refusedUnread.status).toBe(401);
		expect(unsigned.state.pulled).toBe(0);

		// Anyone can write a header with the current time.
		const headed = endless();
		const refusedLarge = await post(headed.body, {
			"entro-auth-signature": `t=${Math.floor(Date.now() / 1000)},v1=AAAA`,
		});
		expect(refusedLarge.status).toBe(413);
		expect(await refusedLarge.json()).toMatchObject({
			error: { code: "too_large" },
		});
		expect(headed.state.cancelled).toBe(true);
		// The cap and at most the chunks around it, never the stream.
		expect(headed.state.pulled).toBeLessThanOrEqual(64 * 1024 + 2 * 16 * 1024);

		// A length that says too much is refused on its word.
		const declared = await instance.auth.handler(
			new Request(`${BASE}/dash/command`, {
				method: "POST",
				headers: {
					"content-type": "application/json",
					"content-length": String(10 * 1024 * 1024),
					"entro-auth-signature": `t=${Math.floor(Date.now() / 1000)},v1=AAAA`,
				},
				body: "{}",
			}),
		);
		expect(declared.status).toBe(413);
	});

	it("refuses a stale timestamp", async () => {
		await refused(
			{ time: Math.floor(Date.now() / 1000) - 301 },
			{ status: 401, code: "invalid_signature" },
		);
	});

	it("refuses another audience", async () => {
		await refused(
			{ audience: "https://other.example.com/api/auth" },
			{ status: 401, code: "invalid_signature" },
		);
	});

	it("refuses a command for another app, signed and fresh and for this address", async () => {
		await refused(
			{ app: "ca_someone_else" },
			{ status: 401, code: "invalid_signature" },
		);
	});

	it("refuses every command when the app's id cannot be read", async () => {
		const instance = await refused(
			{},
			{ status: 503, code: "unavailable" },
			{
				answer: (request) =>
					request.path === "/infra/v1/app"
						? errorAnswer(401, "unauthorized", "Unknown key")
						: undefined,
			},
		);
		expect(
			instance.service.requests.filter(
				(request) => request.path === "/infra/v1/app",
			),
		).toHaveLength(1);
	});

	it("does not read the keys again for every bad request while the service is down", async () => {
		let down = true;
		const instance = await setup({
			answer: (request) =>
				request.path === "/infra/v1/command-keys" && down
					? errorAnswer(503, "unavailable", "Down")
					: undefined,
		});
		const userId = await instance.signUp("ada@example.com");

		for (let i = 0; i < 3; i++) {
			expect((await instance.send("user.delete", { userId })).status).toBe(401);
		}
		down = false;

		expect(
			instance.service.requests.filter(
				(request) => request.path === "/infra/v1/command-keys",
			),
		).toHaveLength(1);
		expect(
			await instance.context.internalAdapter.findUserById(userId),
		).not.toBeNull();
	});

	it("runs a command once: the same signed request sent again is refused", async () => {
		const { context, send, signUp } = await setup();
		const userId = await signUp("ada@example.com");
		const id = crypto.randomUUID();
		const time = Math.floor(Date.now() / 1000);

		const first = await send("user.ban", { userId }, { id, time });
		expect(first.status).toBe(200);
		// The ban is lifted by hand, so a replay that ran would set it again.
		await context.internalAdapter.updateUser(userId, { banned: false });
		const replay = await send("user.ban", { userId }, { id, time });

		expect(replay).toMatchObject({
			status: 409,
			body: { error: { code: "replayed" } },
		});
		const stored = await context.internalAdapter.findUserById(userId);
		expect(Reflect.get(Object(stored), "banned")).toBe(false);
	});

	it("does not hand a replayed read its answer", async () => {
		const { send, signUp } = await setup();
		await signUp("ada@example.com");
		const id = crypto.randomUUID();
		const time = Math.floor(Date.now() / 1000);

		const first = await send("users.list", { limit: 10 }, { id, time });
		const replay = await send("users.list", { limit: 10 }, { id, time });

		expect(first.body.users).toHaveLength(1);
		expect(replay.status).toBe(409);
		expect(replay.body.users).toBeUndefined();
	});

	it("runs no command when the id cannot be recorded in the database", async () => {
		const { context, send, signUp } = await setup({ secondaryStorage: true });
		const userId = await signUp("ada@example.com");

		const answer = await send("user.ban", { userId });

		expect(answer).toMatchObject({
			status: 503,
			body: { error: { code: "unavailable" } },
		});
		const stored = await context.internalAdapter.findUserById(userId);
		expect(Reflect.get(Object(stored), "banned")).not.toBe(true);
	});

	it("does not spend a command's id on a request it refuses", async () => {
		const { send, signUp } = await setup();
		const userId = await signUp("ada@example.com");
		const id = crypto.randomUUID();

		const forged = await send("user.ban", { userId }, { id, app: "ca_other" });
		const real = await send("user.ban", { userId }, { id });

		expect(forged.status).toBe(401);
		expect(real.status).toBe(200);
	});

	it("refuses a request without a signature", async () => {
		const { auth, context, signUp } = await setup();
		const userId = await signUp("ada@example.com");
		const response = await auth.handler(
			new Request(`${BASE}/dash/command`, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({
					id: "1",
					app: "ca_test",
					audience: AUDIENCE,
					command: "user.delete",
					params: { userId },
				}),
			}),
		);
		expect(response.status).toBe(401);
		expect(await context.internalAdapter.findUserById(userId)).not.toBeNull();
	});

	it("answers 404 without a key or with commands off", async () => {
		vi.stubEnv("ENTRO_AUTH_API_KEY", "");
		await refused(
			{},
			{ status: 404, code: "not_found" },
			{ dash: { apiKey: undefined } },
		);
		vi.unstubAllEnvs();
		await refused(
			{},
			{ status: 404, code: "not_found" },
			{ dash: { commands: false } },
		);
	});
});

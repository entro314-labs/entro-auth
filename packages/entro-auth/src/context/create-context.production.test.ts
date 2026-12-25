import type { EntroAuthOptions } from "@entro-auth/core";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
	vi.stubEnv("NODE_ENV", "production");
	vi.stubEnv("TEST", "1");
});

import { getAdapter } from "../db/adapter-kysely";
import { DEFAULT_SECRET } from "../utils/constants";
import { createAuthContext } from "./create-context";

afterAll(() => vi.unstubAllEnvs());

const secret = "prod-config-test-secret-0123456789-abcdefghijk";

async function init(overrides: Partial<EntroAuthOptions> = {}) {
	const options: EntroAuthOptions = {
		baseURL: "https://example.test",
		secret,
		...overrides,
	};
	return createAuthContext(await getAdapter(options), options);
}

it("keeps origin validation enabled in production", async () => {
	const ctx = await init({ secrets: [{ version: 2, value: secret }] });
	expect(ctx.skipOriginCheck).toBe(false);
});

it("rejects the built-in secret in production", async () => {
	await expect(init({ secret: DEFAULT_SECRET })).rejects.toThrow(
		"default secret",
	);
});

it.each([0, 1])(
	"rejects the built-in secret at key index %s",
	async (index) => {
		const secrets = [
			{ version: 2, value: secret },
			{ version: 1, value: secret },
		];
		secrets[index]!.value = DEFAULT_SECRET;
		await expect(init({ secrets })).rejects.toThrow("default secret");
	},
);

it("rejects an explicitly configured built-in legacy secret with versioned keys", async () => {
	await expect(
		init({ secret: DEFAULT_SECRET, secrets: [{ version: 2, value: secret }] }),
	).rejects.toThrow("default secret");
});

it("enables default rate limiting from Workerd global NODE_ENV binding when process.env.NODE_ENV is unset", async () => {
	const { NODE_ENV: _, ...envWithoutNodeEnv } = process.env;
	vi.stubGlobal("process", { ...process, env: envWithoutNodeEnv });
	vi.stubGlobal("navigator", { userAgent: "Cloudflare-Workers" });
	vi.stubGlobal("NODE_ENV", "production");
	try {
		vi.resetModules();
		const { createAuthContext: createFreshAuthContext } =
			await import("./create-context");
		const options: EntroAuthOptions = {
			baseURL: "https://example.test",
			secret,
		};
		const ctx = await createFreshAuthContext(
			await getAdapter(options),
			options,
		);
		expect(ctx.rateLimit.enabled).toBe(true);
	} finally {
		vi.unstubAllGlobals();
		vi.resetModules();
	}
});

it("refuses a secret shorter than 32 characters in production", async () => {
	await expect(init({ secret: "short-secret-0123456789" })).rejects.toThrow(
		"at least 32 characters",
	);
});

it("refuses a short current key in production", async () => {
	await expect(
		init({ secrets: [{ version: 2, value: "short-current-key" }] }),
	).rejects.toThrow("at least 32 characters");
});

it("accepts a short older key, which still has values to read and verify", async () => {
	const ctx = await init({
		secrets: [
			{ version: 2, value: secret },
			{ version: 1, value: "short-older-key" },
		],
	});
	expect(ctx.secret).toBe(secret);
});

describe("an earlier secret that is too short to vouch for cookies", () => {
	const current = { version: 2, value: secret };
	const older = "short-older-key";

	async function warnings(overrides: Partial<EntroAuthOptions>) {
		const logged: string[] = [];
		await init({
			secret: undefined,
			...overrides,
			logger: {
				log(level, message) {
					if (level === "warn") logged.push(message);
				},
			},
		});
		expect(logged.join()).not.toContain(older);
		return logged.filter((message) => message.includes("verifies cookies"));
	}

	afterEach(() => {
		vi.stubEnv("ENTRO_AUTH_SECRET", undefined);
		vi.stubEnv("AUTH_SECRET", undefined);
	});

	it("is named in a warning when it is in `secrets`", async () => {
		const secrets = [current, { version: 1, value: older }];
		expect(await warnings({ secrets })).toEqual([
			expect.stringContaining("version 1 in `secrets`"),
		]);
	});

	it("is named in a warning when it is set beside `secrets`", async () => {
		const secrets = [current];
		expect(await warnings({ secrets, secret: older })).toEqual([
			expect.stringContaining("the `secret` option"),
		]);
		for (const name of ["AUTH_SECRET", "ENTRO_AUTH_SECRET"]) {
			vi.stubEnv(name, older);
			expect(await warnings({ secrets })).toEqual([
				expect.stringContaining(`\`${name}\``),
			]);
		}
	});

	it("is named once when it is set in both places", async () => {
		const secrets = [current, { version: 1, value: older }];
		expect(await warnings({ secrets, secret: older })).toHaveLength(1);
	});

	it("is not warned about when every secret is long enough", async () => {
		const secrets = [current, { version: 1, value: `${secret}-older` }];
		expect(await warnings({ secrets, secret: `${secret}-legacy` })).toEqual([]);
		expect(await warnings({ secret })).toEqual([]);
	});
});

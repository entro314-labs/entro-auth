// The test host: Entro Auth on node:sqlite (a real database, so unique
// constraints and DELETE ... RETURNING behave as in production), with the
// schema created by Entro Auth's own migrator. Verification values are stored
// in the database and the rate limit is on with database storage, which is
// what the plugin asks of a deployment.
import { entroAuth } from "entro-auth";
import type { EntroAuthOptions, EntroAuthPlugin } from "entro-auth";
import { admin } from "entro-auth/plugins";
import { samlIdp } from "../../src/index";
import { baseOptions } from "./config";
import type { TestSamlOptions } from "./config";

export const BASE_URL = "https://auth.test";
export const AUTH_BASE = `${BASE_URL}/api/auth`;

/**
 * Always false. Kept for tests whose branches are about the host they were first written for, not
 * about the runtime: they run in workerd too. A test that needs Node uses `onWorkers`.
 */
export const isWorkerd = false;
/** Whether this is the Workers run (`test:workers`): no source tree, child processes or `require.resolve`. */
export const onWorkers = navigator.userAgent === "Cloudflare-Workers";

export interface HostOptions {
	saml?: TestSamlOptions | undefined;
	/** Extra Entro Auth options merged over the host's own. */
	auth?: Partial<EntroAuthOptions> | undefined;
	/** Share one database between several auth instances (separate isolates in miniature). */
	database?: HostDatabase | undefined;
	/**
	 * `geolocationTracking: false` lets sessions live in secondary storage only;
	 * the default keeps them in the database as well.
	 */
	cloudflare?: { geolocationTracking?: boolean } | undefined;
	/** More Entro Auth plugins (e.g. organization). */
	plugins?: EntroAuthPlugin[] | undefined;
	/** Options for the admin plugin (roles / access control). */
	adminOptions?: Parameters<typeof admin>[0] | undefined;
}

export type HostDatabase = {
	kind: "sqlite";
	db: import("node:sqlite").DatabaseSync;
};

/** A fresh node:sqlite database. */
export async function createHostDatabase(): Promise<HostDatabase> {
	const { DatabaseSync } = await import("node:sqlite");
	return { kind: "sqlite", db: new DatabaseSync(":memory:") };
}

const migrated = new WeakMap<object, Promise<void>>();

export async function createHost(options: HostOptions = {}) {
	const database = options.database ?? (await createHostDatabase());
	const auth = entroAuth(hostOptions(database, options));
	// Entro Auth's own migrator creates the default (camelCase) schema, plugins
	// included, once per database even when several hosts share it.
	let done = migrated.get(database.db);
	if (!done) {
		done = (async () => {
			const { getMigrations } = await import("entro-auth/db/migration");
			await (
				await getMigrations((await auth.$context).options)
			).runMigrations();
		})();
		migrated.set(database.db, done);
	}
	await done;
	return { auth, database };
}

export function hostOptions(
	database: HostDatabase,
	options: HostOptions = {},
): EntroAuthOptions {
	const storeSessionInDatabase =
		options.cloudflare?.geolocationTracking ?? true;
	return {
		baseURL: BASE_URL,
		secret: "test-secret-that-is-at-least-32-characters-long",
		database: database.db,
		emailAndPassword: { enabled: true },
		verification: { storeInDatabase: true },
		rateLimit: { enabled: true, storage: "database" },
		session: { storeSessionInDatabase },
		...options.auth,
		// Merged, not replaced: a test that sets one advanced option keeps the
		// client address header, without which every simulated browser shares
		// one rate-limit bucket.
		advanced: {
			...options.auth?.advanced,
			database: {
				validateSchema: true,
				...options.auth?.advanced?.database,
			},
			ipAddress: {
				ipAddressHeaders: ["cf-connecting-ip"],
				...options.auth?.advanced?.ipAddress,
			},
		},
		plugins: [
			admin(options.adminOptions),
			...(options.plugins ?? []),
			samlIdp(baseOptions(options.saml)),
		],
	};
}

/** Sign up a user and return the session cookie header for follow-up requests. */
export async function signUp(
	auth: { handler(r: Request): Promise<Response> },
	email = "alice@example.com",
) {
	const res = await auth.handler(
		new Request(`${AUTH_BASE}/sign-up/email`, {
			method: "POST",
			headers: { "content-type": "application/json", origin: BASE_URL },
			body: JSON.stringify({
				email,
				password: "correct-horse-battery",
				name: "Alice Example",
			}),
		}),
	);
	if (res.status !== 200)
		throw new Error(`sign-up failed: ${res.status} ${await res.text()}`);
	const cookie = res.headers
		.getSetCookie()
		.map((c) => c.split(";")[0])
		.join("; ");
	const body = (await res.json()) as { user: { id: string } };
	return { cookie, userId: body.user.id };
}

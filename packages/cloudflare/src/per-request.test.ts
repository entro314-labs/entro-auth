import { DatabaseSync } from "node:sqlite";
import { entroAuth } from "entro-auth";
import { getMigrations } from "entro-auth/db/migration";
import { afterEach, describe, expect, it, vi } from "vitest";
import { perRequest } from "./per-request";

function setup() {
	const events: string[] = [];
	let opened = 0;
	const withAuth = perRequest({
		open: () => {
			opened += 1;
			events.push(`open ${opened}`);
			return { id: opened };
		},
		build: (db) => ({ db }),
		close: async (db) => {
			events.push(`close ${db.id}`);
		},
	});
	return { events, withAuth };
}

describe("perRequest", () => {
	it("opens a connection, builds on it, runs, and closes it", async () => {
		const { events, withAuth } = setup();

		const answer = await withAuth(async (auth) => {
			events.push(`run on ${auth.db.id}`);
			return "done";
		});

		expect(answer).toBe("done");
		expect(events).toEqual(["open 1", "run on 1", "close 1"]);
	});

	it("gives every call its own connection, also when they overlap", async () => {
		const { events, withAuth } = setup();
		let release = () => {};
		const first = withAuth(
			(auth) =>
				new Promise<number>((resolve) => {
					release = () => resolve(auth.db.id);
				}),
		);
		const second = await withAuth(async (auth) => auth.db.id);
		release();

		expect([await first, second]).toEqual([1, 2]);
		expect(events).toEqual(["open 1", "open 2", "close 2", "close 1"]);
	});

	it("closes the connection when the work fails, and the failure is what is thrown", async () => {
		const { events, withAuth } = setup();

		await expect(
			withAuth(async () => {
				throw new Error("the work failed");
			}),
		).rejects.toThrow("the work failed");
		expect(events).toEqual(["open 1", "close 1"]);
	});

	it("throws the work's failure, not the close's, when both fail", async () => {
		const withAuth = perRequest({
			open: () => ({}),
			build: (db) => db,
			close: async () => {
				throw new Error("the close failed");
			},
		});

		await expect(
			withAuth(async () => {
				throw new Error("the work failed");
			}),
		).rejects.toThrow("the work failed");
	});

	it("throws the close's failure when the work succeeded", async () => {
		const withAuth = perRequest({
			open: () => ({}),
			build: (db) => db,
			close: async () => {
				throw new Error("the close failed");
			},
		});

		await expect(withAuth(async () => "done")).rejects.toThrow(
			"the close failed",
		);
	});
});

describe("the schema check with perRequest", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	const options = {
		baseURL: "http://localhost:3000",
		secret: "test-secret-that-is-at-least-32-chars-long!!",
		emailAndPassword: { enabled: true },
		disabledPaths: ["/sign-out"],
		logger: { disabled: true },
	};

	/** Counts the requests' statements and those that read the catalog. */
	async function setupAuth({
		migrated = true,
		validateSchema,
	}: { migrated?: boolean; validateSchema?: false } = {}) {
		const database = new DatabaseSync(":memory:");
		const migrate = async () => {
			await (await getMigrations({ ...options, database })).runMigrations();
		};
		if (migrated) await migrate();
		const statements: string[] = [];
		const prepare = database.prepare.bind(database);
		const connection = () =>
			new Proxy(database, {
				get(target, property) {
					if (property === "prepare") {
						return (sql: string) => {
							statements.push(sql);
							return prepare(sql);
						};
					}
					const value: unknown = Reflect.get(target, property, target);
					return typeof value === "function" ? value.bind(target) : value;
				},
			});
		const newWithAuth = () =>
			perRequest({
				open: connection,
				build: (db) =>
					entroAuth({
						...options,
						database: db,
						advanced: { database: { validateSchema } },
					}),
				close: async () => {},
			});
		const withAuth = newWithAuth();
		const get = async (path = "/ok", run = withAuth) => {
			const before = statements.length;
			const { status } = await run((auth) =>
				auth.handler(new Request(`http://localhost:3000/api/auth${path}`)),
			);
			return { status, statements: statements.length - before };
		};
		return { database, migrate, newWithAuth, withAuth, get, statements };
	}

	it("reads the catalog once for all the instances after a pass", async () => {
		const { get, newWithAuth, withAuth } = await setupAuth();

		const first = await get();
		expect(first.status).toBe(200);
		expect(first.statements).toBeGreaterThan(0);
		expect(await get()).toEqual({ status: 200, statements: 0 });
		expect(await get()).toEqual({ status: 200, statements: 0 });

		// Server calls and transactions run the check on their own paths.
		const { user } = await withAuth((auth) =>
			auth.api.signUpEmail({
				body: { name: "Ada", email: "ada@example.com", password: "password12" },
			}),
		);
		expect(user.email).toBe("ada@example.com");
		// Another perRequest may have another database.
		expect(await get("/ok", newWithAuth())).toEqual(first);
	});

	it("checks again after a mismatch, so a migration is enough to recover", async () => {
		const { get, migrate } = await setupAuth({ migrated: false });

		expect((await get()).status).toBe(500);
		const second = await get();
		expect(second.status).toBe(500);
		expect(second.statements).toBeGreaterThan(0);

		await migrate();
		expect((await get()).status).toBe(200);
		expect(await get()).toEqual({ status: 200, statements: 0 });
	});

	it("does not take an answer given before the check for a pass", async () => {
		const { get } = await setupAuth({ migrated: false });

		expect(await get("/sign-out")).toEqual({ status: 404, statements: 0 });
		expect((await get()).status).toBe(500);
	});

	it("keeps a pass when the work after it fails", async () => {
		const { get, withAuth } = await setupAuth();

		await expect(
			withAuth(async (auth) => {
				await auth.api.ok();
				throw new Error("the work failed");
			}),
		).rejects.toThrow("the work failed");
		expect(await get()).toEqual({ status: 200, statements: 0 });
	});

	it("runs a lookup for each of the first requests that overlap on Workers", async () => {
		vi.stubGlobal("navigator", { userAgent: "Cloudflare-Workers" });
		const alone = await (await setupAuth()).get();
		const { get, statements } = await setupAuth();

		const answers = await Promise.all([get(), get(), get()]);
		expect(answers.map(({ status }) => status)).toEqual([200, 200, 200]);
		expect(statements).toHaveLength(alone.statements * 3);
		expect(await get()).toEqual({ status: 200, statements: 0 });
	});

	it("leaves a check that is turned off alone", async () => {
		const { get } = await setupAuth({ migrated: false, validateSchema: false });
		expect(await get()).toEqual({ status: 200, statements: 0 });
		expect(await get()).toEqual({ status: 200, statements: 0 });
	});

	it("leaves an instance that cannot start for the work to report", async () => {
		const withAuth = perRequest({
			open: () => ({}),
			build: () => ({ $context: Promise.reject(new Error("no context")) }),
			close: async () => {},
		});
		await expect(withAuth(async () => "handled")).resolves.toBe("handled");
	});
});

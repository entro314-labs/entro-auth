import { afterEach, describe, expect, it, vi } from "vitest";
import { send, withCookies } from "../test-utils/secret-rotation";
import { getTestInstance } from "../test-utils/test-instance";

afterEach(() => {
	vi.restoreAllMocks();
});

const storages = [
	{ name: "the database", secondary: false, session: undefined },
	{
		name: "secondary storage with rows",
		secondary: true,
		session: { storeSessionInDatabase: true },
	},
	{
		name: "secondary storage with rows that are preserved",
		secondary: true,
		session: { storeSessionInDatabase: true, preserveSessionInDatabase: true },
	},
];

/**
 * `session.delete.before` returning `false` keeps the session it is asked
 * about, however many are ended at the same time.
 */
describe.each(storages)(
	"a session that a hook keeps (sessions in $name)",
	({ secondary, session }) => {
		const setup = async () => {
			const stored = new Map<string, string>();
			const hook = { keep: "", fail: false };
			const ended: string[] = [];
			const instance = await getTestInstance(
				{
					session,
					...(secondary && {
						secondaryStorage: {
							get: (key) => stored.get(key) ?? null,
							set: (key, value) => {
								stored.set(key, value);
							},
							delete: (key) => {
								stored.delete(key);
							},
							getAndDelete: (key) => {
								const value = stored.get(key) ?? null;
								stored.delete(key);
								return value;
							},
							increment: (key) => {
								const count = Number(stored.get(key) ?? 0) + 1;
								stored.set(key, String(count));
								return count;
							},
						},
					}),
					databaseHooks: {
						session: {
							delete: {
								before: async ({ token }) => {
									if (hook.fail) throw new Error("the hook failed");
									if (token === hook.keep) return false;
								},
								after: async ({ token }) => {
									ended.push(token);
								},
							},
						},
					},
				},
				{ disableTestUser: true },
			);
			const body = {
				email: "person@test.com",
				password: "password-1234",
				name: "Person",
			};
			const enter = async (path: string) => {
				const answer = await send(instance, path, { body });
				return {
					token: String((await answer.clone().json()).token),
					cookies: withCookies(answer),
				};
			};
			const first = await enter("/sign-up/email");
			const kept = await enter("/sign-in/email");
			const last = await enter("/sign-in/email");
			hook.keep = kept.token;
			const { adapter, internalAdapter } = await instance.auth.$context;
			const found = await internalAdapter.findSession(first.token);
			const isLive = async ({ cookies }: { cookies: Headers }) =>
				(await (
					await send(instance, "/get-session", { headers: cookies })
				).json()) !== null;
			return {
				instance,
				adapter,
				internalAdapter,
				userId: String(found?.user.id),
				first,
				kept,
				last,
				hook,
				ended,
				live: async () => ({
					first: await isLive(first),
					kept: await isLive(kept),
					last: await isLive(last),
				}),
			};
		};
		type World = Awaited<ReturnType<typeof setup>>;
		const ways: Record<string, (world: World) => Promise<unknown>> = {
			deleteUserSessions: ({ internalAdapter, userId }) =>
				internalAdapter.deleteUserSessions(userId),
			deleteSessions: ({ internalAdapter, first, kept, last }) =>
				internalAdapter.deleteSessions([first.token, kept.token, last.token]),
			"/revoke-sessions": async ({ instance, first }) => {
				const answer = await send(instance, "/revoke-sessions", {
					headers: first.cookies,
					body: {},
				});
				expect(answer.status).toBe(200);
			},
		};

		it.each(Object.keys(ways))("does not keep the others (%s)", async (way) => {
			const world = await setup();
			await ways[way]?.(world);
			expect(await world.live()).toEqual({
				first: false,
				kept: true,
				last: false,
			});
			expect(world.ended.sort()).toEqual(
				[world.first.token, world.last.token].sort(),
			);
		});

		it.each(Object.keys(ways))(
			"does not ask an adapter for more than it was asked for before (%s)",
			async (way) => {
				const world = await setup();
				const operators: unknown[] = [];
				for (const method of ["deleteMany", "updateMany"] as const) {
					const write = world.adapter[method];
					vi.spyOn(world.adapter, method).mockImplementation(
						async (query: Parameters<typeof write>[0]) => {
							operators.push(...query.where.map(({ operator }) => operator));
							return write(query as never);
						},
					);
				}
				await ways[way]?.(world);
				expect(operators).toContain("in");
				expect(operators).not.toContain("not_in");
			},
		);

		// Guards: as it was.
		it.each(Object.keys(ways))(
			"guard: ends every one when no hook keeps any (%s)",
			async (way) => {
				const world = await setup();
				world.hook.keep = "";
				await ways[way]?.(world);
				expect(await world.live()).toEqual({
					first: false,
					kept: false,
					last: false,
				});
			},
		);

		it("guard: is not one whose hook failed, for deleteSessions", async () => {
			const world = await setup();
			world.hook.fail = true;
			await expect(ways.deleteSessions?.(world)).rejects.toThrow(
				"the hook failed",
			);
			// Its cached copy is gone. A row that serves a session is still there.
			const served = !session?.preserveSessionInDatabase;
			expect(await world.live()).toEqual({
				first: served,
				kept: served,
				last: served,
			});
		});
	},
);

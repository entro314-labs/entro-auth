import { afterEach, describe, expect, it, vi } from "vitest";
import { send, withCookies } from "../../test-utils/secret-rotation";
import { getTestInstance } from "../../test-utils/test-instance";
import { bearer } from ".";

const OLD = "old-password-1";
const NEW = "new-password-1";

afterEach(() => {
	vi.restoreAllMocks();
});

/**
 * `/change-password` with a bearer token gives the token of the new session in
 * `set-auth-token`, also when it answers that the change was not finished. The
 * cookies of another user's session that come along stay as they are.
 */
describe.each([false, true])(
	"a password change by bearer token (another user's cookie beside it: %s)",
	(beside) => {
		const setup = async () => {
			const instance = await getTestInstance(
				{
					emailAndPassword: {
						enabled: true,
						password: {
							hash: async (password) => `hash:${password}`,
							verify: async ({ hash, password }) => hash === `hash:${password}`,
						},
					},
					session: { cookieCache: { enabled: true } },
					plugins: [bearer()],
				},
				{ disableTestUser: true },
			);
			const join = async (email: string) => {
				const joined = await send(instance, "/sign-up/email", {
					body: { email, password: OLD, name: email },
				});
				return {
					token: joined.headers.get("set-auth-token"),
					cookies: withCookies(joined),
				};
			};
			const x = await join("x@test.com");
			const y = await join("y@test.com");
			const by = (token: string | null) => {
				const headers = beside ? new Headers(y.cookies) : new Headers();
				headers.set("authorization", `Bearer ${token}`);
				return headers;
			};
			const whose = async (headers: Headers) => {
				const read = await send(instance, "/get-session", { headers });
				return (await read.json())?.user.email ?? null;
			};
			const { internalAdapter } = await instance.auth.$context;
			const change = (newPassword = NEW, currentPassword = OLD) =>
				send(instance, "/change-password", {
					headers: by(x.token),
					body: { currentPassword, newPassword, revokeOtherSessions: true },
				});
			const yIsUntouched = async (answer: Response) => {
				expect(answer.headers.getSetCookie()).toEqual([]);
				expect(await whose(y.cookies)).toBe("y@test.com");
			};
			return { x, by, whose, internalAdapter, change, yIsUntouched };
		};

		it("hands over the new session's token", async () => {
			const { x, by, whose, change, yIsUntouched } = await setup();
			const answer = await change();
			expect(answer.status).toBe(200);
			const token = answer.headers.get("set-auth-token");
			expect(token).toBeTruthy();
			expect(token).not.toBe(x.token);
			expect(token?.split(".")[0]).toBe((await answer.json()).token);
			expect(await whose(by(token))).toBe("x@test.com");
			// The old one stands for nothing: the cookie beside it counts then.
			expect(await whose(by(x.token))).toBe(beside ? "y@test.com" : null);
			await yIsUntouched(answer);
		});

		it("hands it over with the error when the revocation failed", async () => {
			const { x, by, whose, internalAdapter, change, yIsUntouched } =
				await setup();
			const remove = internalAdapter.deleteUserSessions;
			let calls = 0;
			vi.spyOn(internalAdapter, "deleteUserSessions").mockImplementation(
				async (userId) => {
					calls += 1;
					if (calls === 2) throw new Error("the store is down");
					return remove(userId);
				},
			);
			const answer = await change();
			expect(answer.status).toBe(500);
			expect((await answer.clone().json()).code).toBe(
				"PASSWORD_CHANGED_BUT_NOT_FINISHED",
			);
			const token = answer.headers.get("set-auth-token");
			expect(token).toBeTruthy();
			expect(token).not.toBe(x.token);
			expect(await whose(by(token))).toBe("x@test.com");
			await yIsUntouched(answer);
		});

		it("hands over none when no session could be made", async () => {
			const { x, by, whose, internalAdapter, change, yIsUntouched } =
				await setup();
			vi.spyOn(internalAdapter, "createSession").mockRejectedValueOnce(
				new Error("the store is down"),
			);
			const answer = await change();
			expect(answer.status).toBe(500);
			expect((await answer.clone().json()).code).toBe(
				"PASSWORD_CHANGED_BUT_NOT_FINISHED",
			);
			expect(answer.headers.get("set-auth-token")).toBeNull();
			expect(await whose(by(x.token))).toBe(beside ? "y@test.com" : null);
			if (beside) await yIsUntouched(answer);
		});

		it("hands over none when the new session came too late", async () => {
			const { x, by, whose, internalAdapter, change, yIsUntouched } =
				await setup();
			const create = internalAdapter.createSession;
			vi.spyOn(internalAdapter, "createSession").mockImplementationOnce(
				async (...args) => {
					const session = await create(...args);
					await internalAdapter.updatePassword(args[0], "hash:the-owners-1");
					return session;
				},
			);
			const answer = await change();
			expect(answer.status).toBe(500);
			expect(answer.headers.get("set-auth-token")).toBeNull();
			expect(await whose(by(x.token))).toBe(beside ? "y@test.com" : null);
			if (beside) await yIsUntouched(answer);
		});

		it("hands over none when the change is refused, and keeps the session", async () => {
			const { x, by, whose, change, yIsUntouched } = await setup();
			const answer = await change(NEW, "not-the-password");
			expect(answer.status).toBe(400);
			expect(answer.headers.get("set-auth-token")).toBeNull();
			expect(await whose(by(x.token))).toBe("x@test.com");
			await yIsUntouched(answer);
		});
	},
);

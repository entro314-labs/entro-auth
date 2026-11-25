import type { SecondaryStorage } from "@entro314labs/entro-auth-core/db";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getTestInstance } from "../test-utils/test-instance";

/**
 * Renewing a session gives it a new token and makes it fresh, and leaves it
 * the same session: same id, same expiry. Whatever was issued under that id
 * (an OAuth grant, for one) stays valid, which ending the session and making
 * another would not allow. The old token stops working at once.
 */
function stringStorage(store: Map<string, string>): SecondaryStorage {
	return {
		set(key, value) {
			store.set(key, value);
		},
		get(key) {
			return store.get(key) ?? null;
		},
		getAndDelete(key) {
			const value = store.get(key) ?? null;
			store.delete(key);
			return value;
		},
		increment(key) {
			const count = Number(store.get(key) ?? 0) + 1;
			store.set(key, String(count));
			return count;
		},
		delete(key) {
			store.delete(key);
		},
	};
}

const HOUR = 60 * 60 * 1000;

const setups = [
	{ name: "the database alone" },
	{ name: "secondary storage alone", secondary: true },
	{
		name: "secondary storage with the database behind it",
		secondary: true,
		session: { storeSessionInDatabase: true },
	},
	{
		name: "secondary storage with sessions preserved in the database",
		secondary: true,
		session: { storeSessionInDatabase: true, preserveSessionInDatabase: true },
	},
] as const;

async function arrange(
	setup: (typeof setups)[number],
	hooks?: { vetoUpdates?: boolean },
) {
	const store = new Map<string, string>();
	const ended = vi.fn();
	const { auth, signInWithTestUser } = await getTestInstance({
		...("secondary" in setup ? { secondaryStorage: stringStorage(store) } : {}),
		...("session" in setup ? { session: setup.session } : {}),
		databaseHooks: {
			session: {
				delete: {
					before: async () => {
						ended();
					},
				},
				...(hooks?.vetoUpdates
					? { update: { before: async () => false } }
					: {}),
			},
		},
	});
	const { user } = await signInWithTestUser();
	const { internalAdapter } = await auth.$context;
	return { internalAdapter, user, store, ended };
}

afterEach(() => {
	vi.useRealTimers();
});

describe.each(setups)("renewSession with $name", (setup) => {
	it("gives the session a new token and a new start, and keeps the session", async () => {
		vi.useFakeTimers({ now: new Date("2026-01-01T10:00:00Z") });
		const { internalAdapter, user, ended } = await arrange(setup);
		const session = await internalAdapter.createSession(user.id);
		const before = await internalAdapter.listSessions(user.id);
		vi.setSystemTime(new Date("2026-01-01T11:00:00Z"));

		const renewed = await internalAdapter.renewSession(session.token);

		expect(renewed).toMatchObject({ id: session.id, userId: user.id });
		expect(renewed?.token).not.toBe(session.token);
		expect(new Date(renewed!.createdAt).getTime()).toBe(Date.now());
		expect(new Date(renewed!.expiresAt).getTime()).toBe(
			new Date(session.expiresAt).getTime(),
		);
		// The old token is dead, the new one finds the same session.
		expect(await internalAdapter.findSession(session.token)).toBeNull();
		const found = await internalAdapter.findSession(renewed!.token);
		expect(found?.session.id).toBe(session.id);
		expect(
			Date.now() - new Date(found!.session.createdAt).getTime(),
		).toBeLessThan(1000);
		// One session took no other's place, and none was ended.
		const after = await internalAdapter.listSessions(user.id);
		expect(after.map(({ id }) => id).sort()).toEqual(
			before.map(({ id }) => id).sort(),
		);
		expect(ended).not.toHaveBeenCalled();
	});

	it("renews once: the token that was replaced renews nothing", async () => {
		const { internalAdapter, user } = await arrange(setup);
		const session = await internalAdapter.createSession(user.id);
		const [first, second] = await Promise.all([
			internalAdapter.renewSession(session.token),
			internalAdapter.renewSession(session.token),
		]);
		expect([first, second].filter(Boolean)).toHaveLength(1);
		expect(await internalAdapter.renewSession(session.token)).toBeNull();
	});

	it("does not renew a session that has expired", async () => {
		vi.useFakeTimers({ now: new Date("2026-01-01T10:00:00Z") });
		const { internalAdapter, user } = await arrange(setup);
		const session = await internalAdapter.createSession(user.id, true);
		vi.setSystemTime(new Date(Date.now() + 25 * HOUR));
		expect(await internalAdapter.renewSession(session.token)).toBeNull();
	});

	it("renews nothing when an update hook refuses, and leaves the session as it was", async () => {
		const { internalAdapter, user } = await arrange(setup, {
			vetoUpdates: true,
		});
		const session = await internalAdapter.createSession(user.id);
		expect(await internalAdapter.renewSession(session.token)).toBeNull();
		expect((await internalAdapter.findSession(session.token))?.session.id).toBe(
			session.id,
		);
	});
});

describe("renewSession with secondary storage", () => {
	it("does not renew a session that a sign-out of every device already ended", async () => {
		vi.useFakeTimers({ now: new Date("2026-01-01T10:00:00Z") });
		const { internalAdapter, user, store } = await arrange(setups[1]);
		const session = await internalAdapter.createSession(user.id);
		const cached = store.get(session.token)!;
		vi.setSystemTime(new Date("2026-01-01T10:05:00Z"));
		await internalAdapter.deleteUserSessions(user.id);
		// A copy the eviction missed: the cutoff is what says it is over.
		store.set(session.token, cached);

		expect(await internalAdapter.renewSession(session.token)).toBeNull();
	});

	it("keeps the session on its old token when the new one cannot be stored", async () => {
		const store = new Map<string, string>();
		const storage = stringStorage(store);
		let failing = false;
		const { auth, signInWithTestUser } = await getTestInstance({
			secondaryStorage: {
				...storage,
				set(key, value, ttl) {
					if (failing && !key.startsWith("active-sessions-")) {
						failing = false;
						throw new Error("storage is down");
					}
					return storage.set(key, value, ttl);
				},
			},
		});
		const { user } = await signInWithTestUser();
		const { internalAdapter } = await auth.$context;
		const session = await internalAdapter.createSession(user.id);

		failing = true;
		await expect(internalAdapter.renewSession(session.token)).rejects.toThrow(
			"storage is down",
		);
		expect((await internalAdapter.findSession(session.token))?.session.id).toBe(
			session.id,
		);
	});
});

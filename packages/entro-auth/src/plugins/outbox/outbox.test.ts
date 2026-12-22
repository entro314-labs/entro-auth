import { runWithTransaction } from "@entro-auth/core/context";
import { afterEach, describe, expect, it, vi } from "vitest";
import { entroAuth } from "../../auth/full";
import { getTestInstance } from "../../test-utils/test-instance";
import type { OutboxEvent, OutboxRow } from ".";
import { outbox } from ".";

/**
 * Work that follows something the library did, kept until it is done. A hook
 * that failed after the write used to leave the two sides apart for good.
 */
describe("outbox", () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	const setup = async (options: Parameters<typeof outbox>[0] = {}) => {
		const seen: OutboxEvent[] = [];
		let failing = false;
		const instance = await getTestInstance({
			plugins: [
				outbox({
					...options,
					handlers: {
						mirror: async (event) => {
							seen.push(event);
							if (failing) throw new Error("the other side is down");
						},
						...options.handlers,
					},
				}),
			],
		});
		const rows = () =>
			instance.db.findMany<OutboxRow>({ model: "outboxEvent" });
		return {
			...instance,
			seen,
			rows,
			fail: (value: boolean) => {
				failing = value;
			},
		};
	};
	const later = (seconds: number) => {
		vi.useFakeTimers({ now: Date.now(), toFake: ["Date"] });
		vi.setSystemTime(Date.now() + seconds * 1000);
	};

	it("hands a recorded event to its handler, with the key it was recorded under", async () => {
		const { auth, seen, rows } = await setup();

		const recorded = await auth.api.enqueueOutboxEvent({
			body: { topic: "mirror", payload: { userId: "u1" }, key: "user:u1:made" },
		});

		expect(recorded).toMatchObject({ duplicate: false });
		expect(seen).toEqual([
			{
				id: recorded.id,
				topic: "mirror",
				key: "user:u1:made",
				payload: { userId: "u1" },
				attempt: 1,
			},
		]);
		expect(await rows()).toMatchObject([{ status: "delivered", attempts: 1 }]);
	});

	it("does not fail the call when the handler throws, and tries again once the wait is over", async () => {
		const { auth, seen, rows, fail } = await setup();
		fail(true);
		await expect(
			auth.api.enqueueOutboxEvent({ body: { topic: "mirror" } }),
		).resolves.toMatchObject({ duplicate: false });
		expect(await rows()).toMatchObject([
			{ status: "pending", attempts: 1, lastError: "the other side is down" },
		]);

		// Not yet due: thirty seconds after the first attempt.
		fail(false);
		expect(await auth.api.deliverOutbox({})).toEqual({
			delivered: 0,
			failed: 0,
			remaining: 1,
		});
		expect(seen).toHaveLength(1);

		later(31);
		expect(await auth.api.deliverOutbox({})).toEqual({
			delivered: 1,
			failed: 0,
			remaining: 0,
		});
		expect(seen.map((event) => event.attempt)).toEqual([1, 2]);
		expect(seen[1]?.key).toBe(seen[0]?.key);
	});

	it("records one event for one key", async () => {
		const { auth, seen, rows } = await setup();
		const body = { topic: "mirror", key: "once" };

		await auth.api.enqueueOutboxEvent({ body });
		const second = await auth.api.enqueueOutboxEvent({ body });

		expect(second).toEqual({ id: null, duplicate: true });
		expect(seen).toHaveLength(1);
		expect(await rows()).toHaveLength(1);
	});

	it("gives a due event to one of two deliveries that run at once", async () => {
		const { auth, seen, fail } = await setup();
		fail(true);
		await auth.api.enqueueOutboxEvent({ body: { topic: "mirror" } });
		fail(false);
		later(31);

		const outcomes = await Promise.all([
			auth.api.deliverOutbox({}),
			auth.api.deliverOutbox({}),
		]);

		expect(seen).toHaveLength(2);
		expect(outcomes.map((outcome) => outcome.delivered).sort()).toEqual([0, 1]);
	});

	it("stops at the last attempt and leaves the event to be looked at", async () => {
		const { auth, seen, rows, fail } = await setup({
			maxAttempts: 2,
			retryAfter: () => 1,
		});
		fail(true);
		await auth.api.enqueueOutboxEvent({ body: { topic: "mirror" } });
		later(2);
		expect(await auth.api.deliverOutbox({})).toEqual({
			delivered: 0,
			failed: 1,
			remaining: 0,
		});
		later(3600);
		await auth.api.deliverOutbox({});

		expect(seen).toHaveLength(2);
		expect(await rows()).toMatchObject([{ status: "failed", attempts: 2 }]);
	});

	it("lists events by status and topic, newest first and a page at a time", async () => {
		const { auth, fail } = await setup({
			maxAttempts: 1,
			handlers: { other: () => {} },
		});
		fail(true);
		await auth.api.enqueueOutboxEvent({
			body: { topic: "mirror", key: "m1", payload: { userId: "u1" } },
		});
		later(1);
		await auth.api.enqueueOutboxEvent({ body: { topic: "mirror", key: "m2" } });
		later(1);
		await auth.api.enqueueOutboxEvent({ body: { topic: "other", key: "o1" } });

		const all = await auth.api.listOutboxEvents({});
		expect(all.total).toBe(3);
		expect(all.events.map((event) => event.key)).toEqual(["o1", "m2", "m1"]);

		const failed = await auth.api.listOutboxEvents({
			query: { status: "failed", topic: "mirror", limit: 1, offset: 1 },
		});
		expect(failed.total).toBe(2);
		expect(failed.events).toMatchObject([
			{
				key: "m1",
				payload: '{"userId":"u1"}',
				status: "failed",
				attempts: 1,
				lastError: "the other side is down",
			},
		]);
		expect(
			(await auth.api.listOutboxEvents({ query: { topic: "other" } })).events,
		).toMatchObject([{ key: "o1", status: "delivered" }]);
	});

	it("tries failed events again from the first attempt, and leaves the others alone", async () => {
		const { auth, seen, rows, fail } = await setup({
			maxAttempts: 1,
			handlers: {
				broken: () => {
					throw new Error("still broken");
				},
			},
		});
		fail(true);
		const first = await auth.api.enqueueOutboxEvent({
			body: { topic: "mirror", key: "m1" },
		});
		await auth.api.enqueueOutboxEvent({ body: { topic: "mirror", key: "m2" } });
		await auth.api.enqueueOutboxEvent({ body: { topic: "broken", key: "b1" } });
		fail(false);
		await auth.api.enqueueOutboxEvent({ body: { topic: "mirror", key: "ok" } });
		const attemptsBefore = seen.length;

		expect(
			await auth.api.retryOutboxEvents({ body: { ids: [first.id!] } }),
		).toEqual({ retried: 1 });
		expect((await rows()).find((row) => row.key === "m1")).toMatchObject({
			status: "pending",
			attempts: 0,
			lastError: null,
		});
		expect(await auth.api.deliverOutbox({})).toMatchObject({ delivered: 1 });
		expect(seen.slice(attemptsBefore)).toMatchObject([
			{ key: "m1", attempt: 1 },
		]);

		// The rest of the topic: not the one delivered, nor the other topic.
		expect(
			await auth.api.retryOutboxEvents({ body: { topic: "mirror" } }),
		).toEqual({ retried: 1 });
		// Every failed event.
		expect(await auth.api.retryOutboxEvents({})).toEqual({ retried: 1 });
		expect(await auth.api.retryOutboxEvents({})).toEqual({ retried: 0 });
		await auth.api.deliverOutbox({});
		expect(
			Object.fromEntries((await rows()).map((row) => [row.key, row.status])),
		).toEqual({
			m1: "delivered",
			m2: "delivered",
			b1: "failed",
			ok: "delivered",
		});
	});

	it("says which topic has no handler, as a failed attempt", async () => {
		const { auth, rows } = await setup();
		await auth.api.enqueueOutboxEvent({ body: { topic: "nobody-listens" } });
		expect(await rows()).toMatchObject([
			{
				status: "pending",
				lastError: 'No handler is configured for "nobody-listens"',
			},
		]);
	});

	it("goes with the library's transaction: rolled back, the event was never recorded", async () => {
		const { auth, seen, rows } = await setup();
		const { adapter } = await auth.$context;

		await expect(
			runWithTransaction(adapter, async () => {
				await auth.api.enqueueOutboxEvent({ body: { topic: "mirror" } });
				// Not delivered while the transaction is open.
				expect(seen).toHaveLength(0);
				throw new Error("the write this belonged to failed");
			}),
		).rejects.toThrow("the write this belonged to failed");

		expect(seen).toHaveLength(0);
		expect(await rows()).toEqual([]);
	});

	it("removes a delivered event once it has been kept long enough", async () => {
		const { auth, rows } = await setup({ keepDeliveredFor: 60 });
		await auth.api.enqueueOutboxEvent({ body: { topic: "mirror", key: "k" } });
		await auth.api.deliverOutbox({});
		expect(await rows()).toHaveLength(1);

		later(61);
		await auth.api.deliverOutbox({});
		expect(await rows()).toEqual([]);
	});

	it("without a database hands the event over once and says so at start", async () => {
		const log = vi.fn();
		const handled: OutboxEvent[] = [];
		const auth = entroAuth({
			baseURL: "http://localhost:3000",
			secret: "outbox-test-secret-outbox-test-secret-outbox",
			logger: { level: "warn", log },
			plugins: [
				outbox({
					handlers: {
						mirror: (event) => {
							handled.push(event);
						},
					},
				}),
			],
		});

		await auth.api.enqueueOutboxEvent({
			body: { topic: "mirror", key: "stateless" },
		});

		expect(handled).toMatchObject([{ key: "stateless", attempt: 1 }]);
		expect(
			log.mock.calls.some(
				([level, message]) =>
					level === "warn" && String(message).includes("no database here"),
			),
		).toBe(true);
	});
});

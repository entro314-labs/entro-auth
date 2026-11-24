import { describe, expect, it } from "vitest";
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

// Smaller findings of the third review:
// F5: onFailure said "failed" for a delivery that was going out again at once, and could hang the
//     worker; F6: a group's hold lasted 10 minutes or more though it's renewed while it runs;
// F7: webhook URLs couldn't have a query string (Azure Functions' ?code=);
// F10: a webhook event id could be reused for different content.
import { describe, expect, it, vi } from "vitest";
import { scimProvisioning } from "../../src";
import type { FetchLike } from "../../src/http";
import { createHost } from "../support/host";

describe("F5: onFailure", () => {
	it("isn't told about a delivery that's going out again at once (bumped during it)", async () => {
		const seen: unknown[] = [];
		const h = await createHost({
			retry: { maxAttempts: 1, baseDelayMs: 0 },
			onFailure: (f) => void seen.push(f),
		});
		const ada = await h.user("Ada Lovelace");
		const release = h.app.hold();
		await h.ctx.internalAdapter.updateUser(ada.id, { name: "Ada King" }); // delivery starts, held
		await new Promise((r) => setTimeout(r, 50));
		await h.ctx.internalAdapter.updateUser(ada.id, { name: "Ada Byron" }); // bumped meanwhile
		h.app.failOn("PUT", /^\/Users\//, { status: 400, detail: "refused once" });
		release();
		await h.settle();
		expect(seen).toEqual([]); // the bumped version went out and succeeded
		expect([...h.app.users.values()][0]?.displayName).toBe("Ada Byron");
	});

	it("a hook that never answers doesn't hold the delivery for ever", async () => {
		vi.useFakeTimers({ toFake: ["setTimeout"] });
		try {
			const h = await createHost({
				retry: { maxAttempts: 1, baseDelayMs: 0 },
				onFailure: () => new Promise(() => {}),
			});
			const error = vi.spyOn(h.ctx.logger, "error");
			h.app.fail({ status: 400 });
			let done = false;
			const pending = h.user("Ada Lovelace").finally(() => (done = true));
			// Until it's done, not once: D1 answers in real time, so the hook's timer may start late.
			while (!done) await vi.advanceTimersByTimeAsync(1_000);
			await pending;
			expect(error).toHaveBeenCalledWith(
				expect.stringContaining("onFailure threw: no answer within 5 s"),
			);
		} finally {
			vi.useRealTimers();
		}
	});
});

it("F6: a group delivery holds its job for about a minute, not ten (its hold is renewed while it runs)", async () => {
	const h = await createHost({ targets: [{ id: "app", groups: true }] });
	const signUp = await h.auth.api.signUpEmail({
		body: {
			email: "owner@example.com",
			password: "correct-horse-battery",
			name: "Olive Owner",
		},
	});
	await h.ctx.internalAdapter.updateUser(signUp.user.id, {
		emailVerified: true,
	});
	await h.settle();
	const res = await h.auth.api.signInEmail({
		body: { email: "owner@example.com", password: "correct-horse-battery" },
		asResponse: true,
	});
	const release = h.app.hold();
	await h.auth.api.createOrganization({
		body: { name: "Acme", slug: "acme" },
		headers: {
			cookie: res.headers
				.getSetCookie()
				.map((c) => c.split(";")[0])
				.join("; "),
		},
	});
	await new Promise((r) => setTimeout(r, 100));
	const job = (
		(await h.jobs()) as { key: string; lockedUntil: Date | string }[]
	).find((j) => j.key.includes(":group:"));
	expect(new Date(job!.lockedUntil).getTime() - Date.now()).toBeLessThan(
		65_000,
	);
	release();
	await h.settle();
});

describe("F7: webhook URLs", () => {
	it("may have a query string, which reaches the receiver; SCIM URLs still may not", async () => {
		const urls: string[] = [];
		const fetch: FetchLike = async (input) => {
			urls.push(String(input));
			return new Response(null, { status: 204 });
		};
		const make = (target: Record<string, unknown>) => () =>
			scimProvisioning({ targets: [target] as never });
		expect(
			make({
				id: "hook",
				type: "webhook",
				url: "https://fn.example.net/api/scim?code=abc",
				secret: "s".repeat(32),
				fetch,
			}),
		).not.toThrow();
		expect(
			make({
				id: "app",
				url: "https://app.example.com/scim/v2?x=1",
				token: "t",
			}),
		).toThrow(/query/);
		const { webhookClient } = await import("../../src/webhook");
		await webhookClient({
			id: "hook",
			type: "webhook",
			url: "https://fn.example.net/api/scim?code=abc",
			secret: "s".repeat(32),
			fetch,
		}).remove("u1");
		expect(urls).toEqual(["https://fn.example.net/api/scim?code=abc"]);
	});
});

it("F10: a webhook retry whose content changed (a write that bypassed the hooks) gets a new id", async () => {
	const h = await createHost({
		targets: [{ id: "hook", type: "webhook" }],
		retry: { baseDelayMs: 0 },
	});
	h.webhook.fail(503);
	const ada = await h.user("Ada Lovelace");
	// Renamed straight in the database: no new change, so the same job version is retried.
	await h.ctx.adapter.update({
		model: "user",
		where: [{ field: "id", value: ada.id }],
		update: { name: "Ada King" },
	});
	await h.auth.api.scimProvisioningRun({ body: {} });
	await h.settle();
	const [first, retried] = h.webhook.attempts;
	expect(retried).toBeDefined();
	expect(retried).not.toBe(first);
});

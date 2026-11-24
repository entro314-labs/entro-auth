import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TokenClient } from "./client";
import { tokenStore } from "./client";
import { DEFAULT_TOKEN_COOKIE } from "./token";

function token(sub: string, secondsLeft: number): string {
	const part = (value: unknown) =>
		btoa(JSON.stringify(value)).replaceAll("=", "");
	const exp = Math.floor(Date.now() / 1000) + secondsLeft;
	return `${part({ alg: "EdDSA" })}.${part({ sub, exp })}.signature`;
}

/** A cookie jar that behaves like `document.cookie` for what the store does with it. */
function browser(protocol = "https:") {
	const jar = new Map<string, string>();
	const written: string[] = [];
	vi.stubGlobal("location", { protocol });
	vi.stubGlobal("document", {
		get cookie() {
			return [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
		},
		set cookie(assignment: string) {
			written.push(assignment);
			const [pair = "", ...attributes] = assignment.split("; ");
			const [name = "", value = ""] = pair.split("=");
			if (attributes.includes("Max-Age=0")) jar.delete(name);
			else jar.set(name, value);
		},
	});
	return { jar, written };
}

function client(...answers: Awaited<ReturnType<TokenClient["token"]>>[]) {
	const token = vi.fn(async () => {
		const next = answers.shift();
		if (!next) throw new Error("the client was asked once too often");
		return next;
	});
	return { token };
}

describe("the session token in the browser", () => {
	beforeEach(() => {
		vi.useFakeTimers({ toFake: ["Date"] });
		// A whole second, so a token's remaining time is a whole number too.
		vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
	});
	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it("asks once, keeps the token in the cookie, and answers it from then on", async () => {
		const { jar, written } = browser();
		const fresh = token("ada", 900);
		const asked = client({ data: { token: fresh }, error: null });
		const tokens = tokenStore(asked);

		expect(await tokens.get()).toBe(fresh);
		expect(await tokens.get()).toBe(fresh);

		expect(asked.token).toHaveBeenCalledTimes(1);
		expect(jar.get(DEFAULT_TOKEN_COOKIE)).toBe(fresh);
		expect(written[0]).toMatch(/; Path=\/; Max-Age=900; SameSite=Lax; Secure$/);
	});

	it("leaves Secure out on a plain http page", async () => {
		const { written } = browser("http:");
		const tokens = tokenStore(
			client({ data: { token: token("ada", 900) }, error: null }),
		);

		await tokens.get();

		expect(written[0]).toMatch(/SameSite=Lax$/);
	});

	it("shares one request between calls that overlap", async () => {
		browser();
		const fresh = token("ada", 900);
		const asked = client({ data: { token: fresh }, error: null });
		const tokens = tokenStore(asked);

		expect(await Promise.all([tokens.get(), tokens.get()])).toEqual([
			fresh,
			fresh,
		]);
		expect(asked.token).toHaveBeenCalledTimes(1);
	});

	it("uses the token an earlier page kept, without asking", async () => {
		const { jar } = browser();
		const earlier = token("ada", 600);
		jar.set(DEFAULT_TOKEN_COOKIE, earlier);
		const asked = client();
		const tokens = tokenStore(asked);

		expect(tokens.keptSubject()).toBe("ada");
		expect(await tokens.get()).toBe(earlier);
		expect(asked.token).not.toHaveBeenCalled();
	});

	it("asks again once the token is about to run out", async () => {
		browser();
		const first = token("ada", 900);
		const asked = client({ data: { token: first }, error: null });
		const tokens = tokenStore(asked);
		await tokens.get();

		vi.advanceTimersByTime(880_000);
		const second = token("ada", 900);
		asked.token.mockResolvedValueOnce({ data: { token: second }, error: null });

		expect(await tokens.get()).toBe(second);
	});

	it("answers null when nobody is signed in, and does not ask again", async () => {
		const { jar } = browser();
		const asked = client({ data: null, error: { status: 401 } });
		const tokens = tokenStore(asked);

		expect(await tokens.get()).toBeNull();
		expect(await tokens.get()).toBeNull();

		expect(asked.token).toHaveBeenCalledTimes(1);
		expect(jar.has(DEFAULT_TOKEN_COOKIE)).toBe(false);
	});

	it("asks again after forget, and drops the kept token", async () => {
		const { jar } = browser();
		const first = token("ada", 900);
		const second = token("grace", 900);
		const asked = client(
			{ data: { token: first }, error: null },
			{ data: { token: second }, error: null },
		);
		const tokens = tokenStore(asked);
		await tokens.get();

		tokens.forget();

		expect(jar.has(DEFAULT_TOKEN_COOKIE)).toBe(false);
		expect(tokens.keptSubject()).toBeNull();
		expect(await tokens.get()).toBe(second);
	});

	it("asks again after forget when nobody was signed in", async () => {
		browser();
		const fresh = token("ada", 900);
		const asked = client(
			{ data: null, error: { status: 401 } },
			{ data: { token: fresh }, error: null },
		);
		const tokens = tokenStore(asked);
		await tokens.get();

		tokens.forget();

		expect(await tokens.get()).toBe(fresh);
	});

	it("throws when the token cannot be fetched, and asks again next time", async () => {
		browser();
		const fresh = token("ada", 900);
		const asked = client(
			{ data: null, error: { status: 503 } },
			{ data: { token: fresh }, error: null },
		);
		const tokens = tokenStore(asked);

		await expect(tokens.get()).rejects.toThrow("HTTP 503");
		expect(await tokens.get()).toBe(fresh);
	});

	it("throws when the server answers a token that is already spent", async () => {
		browser();
		const tokens = tokenStore(
			client({ data: { token: token("ada", -5) }, error: null }),
		);

		await expect(tokens.get()).rejects.toThrow("spent");
	});

	it("keeps the token under the name it was given", async () => {
		const { jar } = browser();
		const fresh = token("ada", 900);
		const tokens = tokenStore(client({ data: { token: fresh }, error: null }), {
			tokenCookie: "app.token",
		});

		await tokens.get();

		expect(jar.get("app.token")).toBe(fresh);
	});
});

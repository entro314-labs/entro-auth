import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(import("@entro314labs/entro-auth-fetch"), () => ({
	entroFetch: vi.fn(),
}));

import { entroFetch } from "@entro314labs/entro-auth-fetch";

import { wechat } from "./wechat";

const mockedEntroFetch = vi.mocked(entroFetch);

const options = {
	clientId: "wx-app",
	clientSecret: "wx-secret",
};

function profileResponse(profile: Record<string, unknown>) {
	return { data: profile, error: null } as Awaited<
		ReturnType<typeof entroFetch>
	>;
}

describe("wechat.getUserInfo (no provider email)", () => {
	beforeEach(() => {
		mockedEntroFetch.mockReset();
	});

	it("creates a non-routable placeholder email keyed to unionid", async () => {
		mockedEntroFetch.mockResolvedValue(
			profileResponse({
				openid: "open-123",
				unionid: "union-abc",
				nickname: "WeChat User",
				headimgurl: "https://example.com/avatar.png",
			}),
		);
		const provider = wechat(options);
		const res = await provider.getUserInfo({
			accessToken: "access-token",
			openid: "open-123",
		} as any);

		expect(res?.user.email).toBe("union-abc@wechat.placeholder.invalid");
		expect(res?.user.emailVerified).toBe(false);
		expect(res?.user).not.toHaveProperty("id");
		expect(typeof provider.accountSubject).toBe("function");
		if (typeof provider.accountSubject !== "function" || !res) return;
		expect(
			await provider.accountSubject({
				tokens: { accessToken: "access-token" },
				profile: res.data,
			}),
		).toBe("union-abc");
	});

	it("falls back to openid for the placeholder when unionid is absent", async () => {
		mockedEntroFetch.mockResolvedValue(
			profileResponse({
				openid: "open-456",
				nickname: "No Union",
				headimgurl: "https://example.com/avatar.png",
			}),
		);
		const provider = wechat(options);
		const res = await provider.getUserInfo({
			accessToken: "access-token",
			openid: "open-456",
		} as any);

		expect(res?.user.email).toBe("open-456@wechat.placeholder.invalid");
		expect(res?.user.emailVerified).toBe(false);
	});

	it("lets mapProfileToUser supply a real email", async () => {
		mockedEntroFetch.mockResolvedValue(
			profileResponse({
				openid: "open-789",
				unionid: "union-xyz",
				nickname: "Mapped User",
				headimgurl: "https://example.com/avatar.png",
			}),
		);
		const provider = wechat({
			...options,
			mapProfileToUser: () => ({ email: "real@example.com" }),
		});
		const res = await provider.getUserInfo({
			accessToken: "access-token",
			openid: "open-789",
		} as any);

		expect(res?.user.email).toBe("real@example.com");
	});

	it("returns null when the token carries no openid", async () => {
		const provider = wechat(options);
		const res = await provider.getUserInfo({
			accessToken: "access-token",
		} as any);

		expect(res).toBeNull();
		expect(mockedEntroFetch).not.toHaveBeenCalled();
	});
});

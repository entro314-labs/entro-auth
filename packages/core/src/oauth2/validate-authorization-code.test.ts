import http from "node:http";
import { describe, expect, it } from "vitest";
import {
	authorizationCodeRequest,
	validateAuthorizationCode,
} from "./validate-authorization-code";

describe("authorizationCodeRequest", () => {
	it("sends caller headers next to client authentication", async () => {
		const { headers } = await authorizationCodeRequest({
			code: "auth-code",
			redirectURI: "https://rp.example.com/callback",
			options: { clientId: "test-client", clientSecret: "test-secret" },
			authentication: "basic",
			headers: { "X-Custom-Header": "test-value", Accept: "text/plain" },
		});

		expect(headers["x-custom-header"]).toBe("test-value");
		expect(headers.accept).toBe("text/plain");
		expect(headers.authorization).toMatch(/^Basic /);
	});

	it.each(["Authorization", "authorization", "AUTHORIZATION"])(
		"rejects a caller %s header",
		async (name) => {
			await expect(
				authorizationCodeRequest({
					code: "auth-code",
					redirectURI: "https://rp.example.com/callback",
					options: { clientId: "test-client" },
					tokenEndpointAuth: { method: "none" },
					headers: { [name]: "Bearer provider-token" },
				}),
			).rejects.toThrow('method: "custom"');
		},
	);

	it("lets a custom method set the authorization header", async () => {
		const { headers } = await authorizationCodeRequest({
			code: "auth-code",
			redirectURI: "https://rp.example.com/callback",
			options: { clientId: "test-client" },
			tokenEndpointAuth: {
				method: "custom",
				customizeRequest: ({ headers }) => {
					headers.authorization = "Provider custom-credential";
				},
			},
			headers: { "X-Custom-Header": "test-value" },
		});

		expect(headers.authorization).toBe("Provider custom-credential");
		expect(headers["x-custom-header"]).toBe("test-value");
	});

	it("lets a custom method read and write headers in any casing", async () => {
		const { headers } = await authorizationCodeRequest({
			code: "auth-code",
			redirectURI: "https://rp.example.com/callback",
			options: { clientId: "test-client" },
			headers: { "X-Custom-Header": "caller" },
			tokenEndpointAuth: {
				method: "custom",
				customizeRequest: ({ headers }) => {
					expect(headers["X-Custom-Header"]).toBe("caller");
					headers.Authorization = "first";
					headers.authorization = "Custom hook";
				},
			},
		});

		expect(new Headers(headers).get("authorization")).toBe("Custom hook");
	});
});

/**
 * @see https://github.com/better-auth/better-auth/issues/13086
 */
describe("validateAuthorizationCode timeout", () => {
	async function stalledTokenEndpoint(
		handler: http.RequestListener,
		run: (tokenEndpoint: string) => Promise<void>,
	) {
		const server = http.createServer(handler);
		await new Promise<void>((resolve) =>
			server.listen(0, "127.0.0.1", () => resolve()),
		);
		const address = server.address();
		if (!address || typeof address === "string") {
			throw new Error("Expected numeric server port");
		}
		try {
			await run(`http://127.0.0.1:${address.port}/token`);
		} finally {
			server.closeAllConnections();
			await new Promise<void>((resolve) => server.close(() => resolve()));
		}
	}

	function exchange(tokenEndpoint: string) {
		return Promise.race([
			validateAuthorizationCode({
				code: "auth-code",
				redirectURI: "http://localhost:3000/api/auth/callback/test",
				options: {
					clientId: "test-client",
					clientSecret: "test-secret",
					timeout: 50,
				},
				tokenEndpoint,
			}),
			new Promise((_, reject) =>
				setTimeout(
					() => reject(new Error("validateAuthorizationCode hung")),
					1_000,
				),
			),
		]);
	}

	it("aborts when the token endpoint never answers within ProviderOptions.timeout", async () => {
		await stalledTokenEndpoint(
			() => {
				// Accept the connection and never reply.
			},
			async (tokenEndpoint) => {
				await expect(exchange(tokenEndpoint)).rejects.toThrow(/timed out/i);
			},
		);
	});

	it("aborts when the token endpoint sends headers and stalls the body", async () => {
		await stalledTokenEndpoint(
			(_req, res) => {
				res.writeHead(200, { "content-type": "application/json" });
				res.flushHeaders();
				// Never end the body.
			},
			async (tokenEndpoint) => {
				await expect(exchange(tokenEndpoint)).rejects.toThrow(/timed out/i);
			},
		);
	});
});

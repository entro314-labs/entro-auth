import { getTestInstance } from "@entro314labs/entro-auth/test";
import { describe, expect, it } from "vitest";
import { cloudflare } from "./cloudflare";

const options = {
	rateLimit: { enabled: true, window: 60, max: 100 },
} as const;

async function wrongPassword(
	auth: { handler: (request: Request) => Promise<Response> },
	address: string,
) {
	const response = await auth.handler(
		new Request("http://localhost:3000/api/auth/sign-in/email", {
			method: "POST",
			headers: {
				"content-type": "application/json",
				origin: "http://localhost:3000",
				"cf-connecting-ip": address,
			},
			body: JSON.stringify({ email: "nobody@example.com", password: "wrong" }),
		}),
	);
	return response.status;
}

/**
 * Sign in allows three attempts in ten seconds, counted per client address.
 * Without an address every visitor shares one count, so one person's wrong
 * passwords lock everybody out. On Workers the address is in
 * `cf-connecting-ip`, which nothing reads by default.
 */
describe("the client address on Cloudflare", () => {
	it("counts attempts per visitor", async () => {
		const { auth } = await getTestInstance({
			...options,
			plugins: [cloudflare()],
		});
		const one = "203.0.113.9";
		const other = "203.0.113.77";

		const first = [
			await wrongPassword(auth, one),
			await wrongPassword(auth, one),
			await wrongPassword(auth, one),
			await wrongPassword(auth, one),
		];

		expect(first).toEqual([401, 401, 401, 429]);
		// Somebody else is not held back by that.
		expect(await wrongPassword(auth, other)).toBe(401);
	});

	it("leaves the headers alone when the app names its own", async () => {
		const { auth } = await getTestInstance({
			...options,
			advanced: { ipAddress: { ipAddressHeaders: ["x-real-ip"] } },
			plugins: [cloudflare()],
		});

		const context = await auth.$context;

		expect(context.options.advanced?.ipAddress?.ipAddressHeaders).toEqual([
			"x-real-ip",
		]);
	});
});

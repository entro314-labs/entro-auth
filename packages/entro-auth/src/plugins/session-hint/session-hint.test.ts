import { afterEach, describe, expect, it, vi } from "vitest";
import { parseSetCookieHeader } from "../../cookies";
import { getTestInstance } from "../../test-utils/test-instance";
import { sessionHint } from ".";
import { sessionHintClient } from "./client";

describe("session hint", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	const cookiesOf = (headers: Headers) =>
		parseSetCookieHeader(headers.get("set-cookie") ?? "");

	it("sets a readable cookie beside the session cookie, for as long as it lasts", async () => {
		const { auth, testUser } = await getTestInstance({
			plugins: [sessionHint()],
		});
		const { headers } = await auth.api.signInEmail({
			body: { email: testUser.email, password: testUser.password },
			returnHeaders: true,
		});
		const cookies = cookiesOf(headers);
		const session = cookies.get("entro-auth.session_token");
		const hint = cookies.get("entro-auth.session_hint");

		expect(session?.value).toBeTruthy();
		expect(session?.httponly).toBe(true);
		expect(hint?.value).toBe("1");
		// A script has to be able to read it, and it says nothing of the session.
		expect(hint?.httponly).toBeUndefined();
		expect(hint?.["max-age"]).toBe(session?.["max-age"]);
		expect(hint?.path).toBe(session?.path);
		expect(hint?.samesite).toBe(session?.samesite);
	});

	it("removes the hint when the session cookie is removed", async () => {
		const { auth, signInWithTestUser } = await getTestInstance({
			plugins: [sessionHint()],
		});
		const { headers } = await signInWithTestUser();
		const { headers: signedOut } = await auth.api.signOut({
			headers,
			returnHeaders: true,
		});
		const cookies = cookiesOf(signedOut);

		expect(cookies.get("entro-auth.session_token")?.["max-age"]).toBe(0);
		expect(cookies.get("entro-auth.session_hint")?.value).toBe("");
		expect(cookies.get("entro-auth.session_hint")?.["max-age"]).toBe(0);
	});

	it("leaves a response that does not touch the session cookie alone", async () => {
		const { auth } = await getTestInstance({ plugins: [sessionHint()] });
		const response = await auth.handler(
			new Request("http://localhost:3000/api/auth/get-session"),
		);
		expect(response.status).toBe(200);
		expect(cookiesOf(response.headers).has("entro-auth.session_hint")).toBe(
			false,
		);
	});

	it("uses the configured name on both sides", async () => {
		const { auth, testUser } = await getTestInstance({
			plugins: [sessionHint({ cookieName: "app.signed_in" })],
		});
		const { headers } = await auth.api.signInEmail({
			body: { email: testUser.email, password: testUser.password },
			returnHeaders: true,
		});
		expect(cookiesOf(headers).get("app.signed_in")?.value).toBe("1");
		expect(cookiesOf(headers).has("entro-auth.session_hint")).toBe(false);

		const read = sessionHintClient({ cookieName: "app.signed_in" }).getActions()
			.hasSessionHint;
		vi.stubGlobal("document", { cookie: "other=1; app.signed_in=1" });
		expect(read()).toBe(true);
		vi.stubGlobal("document", { cookie: "entro-auth.session_hint=1" });
		expect(read()).toBe(false);
	});

	it("reads no hint where there is no document, and none from an empty jar", () => {
		const read = sessionHintClient().getActions().hasSessionHint;
		expect(read()).toBe(false);
		vi.stubGlobal("document", { cookie: "" });
		expect(read()).toBe(false);
		vi.stubGlobal("document", { cookie: "entro-auth.session_hint=1" });
		expect(read()).toBe(true);
	});
});

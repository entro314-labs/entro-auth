import { auditLogClient } from "entro-auth/client/plugins";
import { auditLog } from "entro-auth/plugins/audit-log";
import { getTestInstance } from "entro-auth/test";
import { afterEach, describe, expect, it } from "vitest";
import { AuditLog } from "@/registry/blocks/audit-log/audit-log";
import { auditLogHandlers } from "../src";
import { cookieJar } from "../src/cookie-jar";
import { cleanup, eventually, render } from "./dom";

const ada = {
	name: "Ada Lovelace",
	email: "ada@example.com",
	password: "correct horse battery",
};

describe("Iris UI AuditLog on an Entro Auth client", () => {
	afterEach(cleanup);

	it("shows the viewer's sign-in with its time, actor and address, and none where the server has none", async () => {
		const { client, auth } = await getTestInstance(
			{ plugins: [auditLog()] },
			{
				disableTestUser: true,
				clientOptions: {
					plugins: [auditLogClient(), cookieJar()],
					fetchOptions: { headers: { "x-forwarded-for": "203.0.113.7" } },
				},
			},
		);
		await auth.api.signUpEmail({ body: ada });
		await client.signIn.email({ email: ada.email, password: ada.password });

		const container = await render(<AuditLog {...auditLogHandlers(client)} />);
		const rows = await eventually(() => {
			const found = [...container.querySelectorAll("tbody tr")];
			expect(found.length).toBeGreaterThan(1);
			return found;
		});
		expect(container.querySelector("thead")?.textContent).toContain(
			"Time (UTC)",
		);
		// Newest first: the sign-in from the browser, with its address.
		expect(rows[0]?.textContent).toContain("Signed in");
		expect(rows[0]?.textContent).toContain(ada.name);
		expect(rows[0]?.textContent).toContain("203.0.113.7");
		// The session the sign-up made on the server came with no address: it
		// reads as none, not as an empty value.
		const serverMade = rows.find(
			(row) =>
				row.textContent?.includes("Signed in") &&
				!row.textContent.includes("203.0.113.7"),
		);
		expect(serverMade?.textContent).toContain("None");
	});
});

import { emailOTP, magicLink, organization } from "entro-auth/plugins";
import { getTestInstance } from "entro-auth/test";
import { describe, expect, it, vi } from "vitest";
import { isInfraError } from "./client";
import { getAuditLogs } from "./events";
import { errorAnswer, fakeService } from "./fake-service";
import type { SendEmailInput, SendSMSInput } from "./messaging";
import { infraEmail, sendEmail, sendSMS } from "./messaging";

async function rejection(promise: Promise<unknown>) {
	try {
		await promise;
	} catch (error) {
		return error;
	}
	throw new Error("expected a rejection");
}

describe("sendEmail and sendSMS", () => {
	it("send the contract's body to the given address with the key", async () => {
		const service = fakeService();
		const options = {
			apiKey: "ei_test",
			apiUrl: "https://infra.example.test/",
			apiOptions: { headers: { "x-trace": "t1" } },
			fetch: service.fetch,
		};

		await sendEmail(
			{
				template: "invitation",
				to: "ada@example.com",
				variables: {
					url: "https://app.example.com/accept/inv_1",
					inviter: "Grace",
					organization: "Analytical",
				},
			},
			options,
		);
		await sendSMS(
			{
				template: "sign-in-code",
				to: "+306900000000",
				variables: { code: "123456" },
			},
			options,
		);

		expect(
			service.requests.map((request) => [request.method, request.path]),
		).toEqual([
			["POST", "/infra/v1/email/send"],
			["POST", "/infra/v1/sms/send"],
		]);
		expect(service.requests[0]?.body).toEqual({
			template: "invitation",
			to: "ada@example.com",
			variables: {
				url: "https://app.example.com/accept/inv_1",
				inviter: "Grace",
				organization: "Analytical",
			},
		});
		expect(service.requests[1]?.body).toEqual({
			template: "sign-in-code",
			to: "+306900000000",
			variables: { code: "123456" },
		});
		expect(service.requests[0]?.headers.get("authorization")).toBe(
			"Bearer ei_test",
		);
		expect(service.requests[0]?.headers.get("x-trace")).toBe("t1");
	});

	it("reject with the service's status, code and message", async () => {
		const service = fakeService((request) =>
			request.path === "/infra/v1/sms/send"
				? errorAnswer(
						503,
						"sms_not_configured",
						"No SMS provider is configured",
					)
				: errorAnswer(400, "invalid_request", "variables.url must be https"),
		);
		const options = { apiKey: "ei_test", fetch: service.fetch };

		const email = await rejection(
			sendEmail(
				{
					template: "magic-link",
					to: "ada@example.com",
					variables: { url: "ftp://x" },
				},
				options,
			),
		);
		const sms = await rejection(
			sendSMS(
				{
					template: "verification-code",
					to: "+306900000000",
					variables: { code: "1" },
				},
				options,
			),
		);

		expect(
			isInfraError(email) && [email.status, email.code, email.message],
		).toEqual([400, "invalid_request", "variables.url must be https"]);
		expect(isInfraError(sms) && [sms.status, sms.code, sms.message]).toEqual([
			503,
			"sms_not_configured",
			"No SMS provider is configured",
		]);
	});

	it("reject an answer that is not the contract's error with its status", async () => {
		const service = fakeService(
			() => new Response("Bad gateway", { status: 502 }),
		);
		const error = await rejection(
			sendEmail(
				{
					template: "sign-in-code",
					to: "ada@example.com",
					variables: { code: "1" },
				},
				{ apiKey: "ei_test", fetch: service.fetch },
			),
		);
		expect(isInfraError(error) && [error.status, error.code]).toEqual([
			502,
			"http_502",
		]);
	});

	it("reject without a key, before any request", async () => {
		vi.stubEnv("ENTRO_AUTH_API_KEY", "");
		const service = fakeService();
		const error = await rejection(
			sendEmail(
				{
					template: "sign-in-code",
					to: "ada@example.com",
					variables: { code: "1" },
				},
				{ fetch: service.fetch },
			),
		);
		expect(isInfraError(error) && error.code).toBe("missing_api_key");
		expect(service.requests).toEqual([]);
		vi.unstubAllEnvs();
	});

	it("type the variables by template", () => {
		// The expectations are the compiler's: each line below must not compile.
		const linkWithCode: SendEmailInput = {
			template: "magic-link",
			to: "a@b.c",
			// @ts-expect-error a link template takes a url, not a code
			variables: { code: "1" },
		};
		// @ts-expect-error an invitation needs the inviter and the organization
		const invitationWithoutNames: SendEmailInput = {
			template: "invitation",
			to: "a@b.c",
			variables: { url: "https://x" },
		};
		const smsReset: SendSMSInput = {
			// @ts-expect-error there is no reset template for SMS
			template: "reset-password-code",
			to: "+1",
			variables: { code: "1" },
		};
		expect([linkWithCode, invitationWithoutNames, smsReset]).toHaveLength(3);
	});
});

describe("infraEmail()", () => {
	it("sends the e-mail OTP plugin's sign-in code, which then signs in", async () => {
		const service = fakeService();
		const email = infraEmail({ apiKey: "ei_test", fetch: service.fetch });
		const { auth } = await getTestInstance(
			{
				plugins: [emailOTP({ sendVerificationOTP: email.sendVerificationOTP })],
			},
			{ disableTestUser: true },
		);

		await auth.api.sendVerificationOTP({
			body: { email: "ada@example.com", type: "sign-in" },
		});
		const sent = service.requests.find(
			(request) => request.path === "/infra/v1/email/send",
		);
		expect(sent?.body).toMatchObject({
			template: "sign-in-code",
			to: "ada@example.com",
		});
		const code = Reflect.get(
			Reflect.get(Object(sent?.body), "variables"),
			"code",
		);
		expect(code).toMatch(/^\d{6}$/);

		const signedIn = await auth.api.signInEmailOTP({
			body: { email: "ada@example.com", otp: String(code) },
		});
		expect(signedIn.user.email).toBe("ada@example.com");
	});

	it("fits the core options and plugins it is made for", async () => {
		const service = fakeService();
		const email = infraEmail({ apiKey: "ei_test", fetch: service.fetch });
		// The compiler checks each callback against the option it is given to.
		const { auth } = await getTestInstance(
			{
				emailAndPassword: {
					enabled: true,
					sendResetPassword: email.sendResetPassword,
				},
				emailVerification: {
					sendVerificationEmail: email.sendVerificationEmail,
				},
				plugins: [
					magicLink({ sendMagicLink: email.sendMagicLink }),
					organization({
						sendInvitationEmail: email.invitation(
							(invitation) => `https://app.example.com/accept/${invitation.id}`,
						),
					}),
				],
			},
			{ disableTestUser: true },
		);

		await auth.api.signUpEmail({
			body: {
				email: "ada@example.com",
				password: "correct-horse-battery",
				name: "Ada",
			},
		});
		await auth.api.requestPasswordReset({ body: { email: "ada@example.com" } });
		await auth.api.sendVerificationEmail({
			body: { email: "ada@example.com" },
		});
		await auth.api.signInMagicLink({
			body: { email: "ada@example.com" },
			headers: new Headers(),
		});

		const sent = service.requests.map((request) => request.body);
		expect(sent).toMatchObject([
			{ template: "reset-password", to: "ada@example.com" },
			{ template: "verification-link", to: "ada@example.com" },
			{ template: "magic-link", to: "ada@example.com" },
		]);
		for (const body of sent) {
			const url = String(
				Reflect.get(Reflect.get(Object(body), "variables"), "url"),
			);
			expect(url.startsWith("http://localhost:3000/api/auth/")).toBe(true);
		}
	});

	it("builds the invitation link and names the inviter and the organization", async () => {
		const service = fakeService();
		const send = infraEmail({
			apiKey: "ei_test",
			fetch: service.fetch,
		}).invitation(
			(invitation) => `https://app.example.com/accept/${invitation.id}`,
		);
		await send({
			id: "inv_1",
			email: "grace@example.com",
			organization: { name: "Analytical" },
			inviter: { user: { name: "", email: "ada@example.com" } },
		});
		expect(service.requests[0]?.body).toEqual({
			template: "invitation",
			to: "grace@example.com",
			variables: {
				url: "https://app.example.com/accept/inv_1",
				inviter: "ada@example.com",
				organization: "Analytical",
			},
		});
	});
});

describe("getAuditLogs", () => {
	it("sends the filters and returns typed events and the next cursor", async () => {
		const service = fakeService(() =>
			Response.json({
				data: [
					{
						id: "evt_1",
						type: "user.signed_in",
						occurredAt: "2026-12-21T08:00:00.000Z",
						receivedAt: "2026-12-21T08:00:01.000Z",
						user: { id: "u_1", email: "ada@example.com", name: "Ada" },
						country: "GR",
						metadata: { method: "password" },
					},
				],
				nextCursor: "c_2",
			}),
		);

		const page = await getAuditLogs(
			{
				type: "user.signed_in",
				userId: "u_1",
				from: new Date("2026-12-01T00:00:00.000Z"),
				limit: 20,
				cursor: "c_1",
			},
			{ apiKey: "ei_test", fetch: service.fetch },
		);

		const [request] = service.requests;
		expect([request?.method, request?.path]).toEqual([
			"GET",
			"/infra/v1/events",
		]);
		expect(Object.fromEntries(request?.search ?? [])).toEqual({
			type: "user.signed_in",
			userId: "u_1",
			from: "2026-12-01T00:00:00.000Z",
			limit: "20",
			cursor: "c_1",
		});
		expect(page.nextCursor).toBe("c_2");
		expect(page.data[0]).toEqual({
			id: "evt_1",
			type: "user.signed_in",
			occurredAt: "2026-12-21T08:00:00.000Z",
			receivedAt: "2026-12-21T08:00:01.000Z",
			user: { id: "u_1", email: "ada@example.com", name: "Ada" },
			sessionId: null,
			organizationId: null,
			ip: null,
			userAgent: null,
			country: "GR",
			success: true,
			metadata: { method: "password" },
		});
	});
});

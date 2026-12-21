import * as z from "zod";
import type { InfraOptions } from "./client";
import { infraRequest } from "./client";

/** E-mail templates that carry a code. */
export type EmailCodeTemplate =
	| "verification-code"
	| "sign-in-code"
	| "reset-password-code";

/** E-mail templates that carry a link. */
export type EmailLinkTemplate =
	| "verification-link"
	| "reset-password"
	| "magic-link";

/**
 * One of the service's own e-mails. The template decides the variables, so a
 * wrong or missing variable is a type error.
 */
export type SendEmailInput =
	| {
			template: EmailCodeTemplate;
			to: string;
			variables: { code: string };
	  }
	| {
			template: EmailLinkTemplate;
			to: string;
			/** `url` is https, or http on localhost. */
			variables: { url: string };
	  }
	| {
			template: "invitation";
			to: string;
			variables: { url: string; inviter: string; organization: string };
	  };

/** A code sent by text message. `to` is an E.164 number. */
export interface SendSMSInput {
	template: "verification-code" | "sign-in-code";
	to: string;
	variables: { code: string };
}

const sentSchema = z.object({ sent: z.literal(true) });

/**
 * Sends one of the service's e-mail templates from `no-reply@entroauth.com`,
 * with the connected app's name as the sender's name. An app may send 200
 * e-mails a day.
 *
 * Rejects with an {@link InfraError} carrying the service's `code` and
 * message (`invalid_request`, `rate_limited`, ...) or `missing_api_key`.
 *
 * @example
 * ```ts
 * import { sendEmail } from "@entro-auth/infra";
 *
 * await sendEmail({
 *   template: "verification-code",
 *   to: "ada@example.com",
 *   variables: { code: "123456" },
 * });
 * ```
 */
export async function sendEmail(
	input: SendEmailInput,
	options?: InfraOptions | undefined,
): Promise<void> {
	await infraRequest(options, {
		method: "POST",
		path: "/infra/v1/email/send",
		body: {
			template: input.template,
			to: input.to,
			variables: input.variables,
		},
		schema: sentSchema,
	});
}

/**
 * Sends a code by text message. Text messages are a paid add-on a workspace
 * turns on for an app: until then it rejects with an {@link InfraError} whose
 * code is `sms_not_enabled`, and on a deployment without an SMS provider with
 * `sms_not_configured`.
 *
 * @example
 * ```ts
 * import { sendSMS } from "@entro-auth/infra";
 * import { phoneNumber } from "entro-auth/plugins";
 *
 * phoneNumber({
 *   sendOTP: ({ phoneNumber, code }) =>
 *     sendSMS({ template: "verification-code", to: phoneNumber, variables: { code } }),
 * });
 * ```
 */
export async function sendSMS(
	input: SendSMSInput,
	options?: InfraOptions | undefined,
): Promise<void> {
	await infraRequest(options, {
		method: "POST",
		path: "/infra/v1/sms/send",
		body: {
			template: input.template,
			to: input.to,
			variables: input.variables,
		},
		schema: sentSchema,
	});
}

/** The template for each `emailOTP` code type. */
const OTP_TEMPLATES = {
	"sign-in": "sign-in-code",
	"email-verification": "verification-code",
	"forget-password": "reset-password-code",
	// The service has no template of its own for confirming a new address.
	"change-email": "verification-code",
} as const satisfies Record<string, EmailCodeTemplate>;

/** What the organization plugin's `sendInvitationEmail` is given, as far as the e-mail needs it. */
export interface InvitationEmailData {
	/** The invitation's id. */
	id: string;
	email: string;
	organization: { name: string };
	inviter: { user: { name: string; email: string } };
}

/** Callbacks for the core options and plugins that send e-mail. */
export interface InfraEmailHandlers {
	/** For `emailVerification.sendVerificationEmail` (template `verification-link`). */
	sendVerificationEmail(data: {
		user: { email: string };
		url: string;
	}): Promise<void>;
	/** For `emailAndPassword.sendResetPassword` (template `reset-password`). */
	sendResetPassword(data: {
		user: { email: string };
		url: string;
	}): Promise<void>;
	/**
	 * For `emailOTP({ sendVerificationOTP })`: `sign-in` sends
	 * `sign-in-code`, `forget-password` sends `reset-password-code`, and
	 * `email-verification` and `change-email` send `verification-code`.
	 */
	sendVerificationOTP(data: {
		email: string;
		otp: string;
		type: keyof typeof OTP_TEMPLATES;
	}): Promise<void>;
	/** For `magicLink({ sendMagicLink })` (template `magic-link`). */
	sendMagicLink(data: { email: string; url: string }): Promise<void>;
	/**
	 * For `organization({ sendInvitationEmail })` (template `invitation`).
	 * The plugin gives no link, so `url` builds the page of your app where
	 * the invitation is accepted.
	 */
	invitation(
		url: (data: InvitationEmailData) => string,
	): (data: InvitationEmailData) => Promise<void>;
}

/**
 * Ready-made e-mail callbacks that send through Entro Auth Infrastructure,
 * so wiring each one is a single line.
 *
 * @example
 * ```ts
 * import { entroAuth } from "entro-auth";
 * import { emailOTP, magicLink, organization } from "entro-auth/plugins";
 * import { infraEmail } from "@entro-auth/infra";
 *
 * const email = infraEmail();
 *
 * export const auth = entroAuth({
 *   emailAndPassword: { enabled: true, sendResetPassword: email.sendResetPassword },
 *   emailVerification: { sendVerificationEmail: email.sendVerificationEmail },
 *   plugins: [
 *     emailOTP({ sendVerificationOTP: email.sendVerificationOTP }),
 *     magicLink({ sendMagicLink: email.sendMagicLink }),
 *     organization({
 *       sendInvitationEmail: email.invitation(
 *         (invitation) => `https://app.example.com/accept-invitation/${invitation.id}`,
 *       ),
 *     }),
 *   ],
 * });
 * ```
 */
export function infraEmail(
	options?: InfraOptions | undefined,
): InfraEmailHandlers {
	return {
		sendVerificationEmail: ({ user, url }) =>
			sendEmail(
				{ template: "verification-link", to: user.email, variables: { url } },
				options,
			),
		sendResetPassword: ({ user, url }) =>
			sendEmail(
				{ template: "reset-password", to: user.email, variables: { url } },
				options,
			),
		sendVerificationOTP: ({ email, otp, type }) =>
			sendEmail(
				{ template: OTP_TEMPLATES[type], to: email, variables: { code: otp } },
				options,
			),
		sendMagicLink: ({ email, url }) =>
			sendEmail(
				{ template: "magic-link", to: email, variables: { url } },
				options,
			),
		invitation: (url) => (data) =>
			sendEmail(
				{
					template: "invitation",
					to: data.email,
					variables: {
						url: url(data),
						inviter: data.inviter.user.name || data.inviter.user.email,
						organization: data.organization.name,
					},
				},
				options,
			),
	};
}

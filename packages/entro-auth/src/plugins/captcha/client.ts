/*
 * For a client that sends the captcha's answer itself (a browser showing the
 * widget, see `createTurnstileWidget`), and for one that shows the hosted
 * challenge page (`challengePage` on the server plugin) in a web view. Nothing
 * here reaches the server plugin's code.
 */

export { EXTERNAL_ERROR_CODES as CAPTCHA_ERROR_CODES } from "./error-codes";
export { CAPTCHA_RESPONSE_HEADER } from "./response-header";
export type {
	CaptchaWidget,
	CaptchaWidgetError,
	CaptchaWidgetErrorCode,
	TurnstileWidgetOptions,
} from "./turnstile-widget";
export {
	createTurnstileWidget,
	isCaptchaWidgetError,
} from "./turnstile-widget";

/** The path of the hosted challenge page, under the auth base path. */
export const CAPTCHA_CHALLENGE_PATH = "/captcha/challenge";

/**
 * JavaScript to run in the web view showing the challenge page once a token
 * has been spent: it asks the widget for the next one.
 */
export const CAPTCHA_CHALLENGE_RESET_SCRIPT =
	"window.entroAuthCaptchaReset && window.entroAuthCaptchaReset(); true;";

/** What the challenge page says to the web view around it. */
export type CaptchaChallengeMessage =
	| {
			/** The challenge was passed. The token is good for one request. */
			type: "token";
			token: string;
	  }
	| {
			/** The widget failed; `code` is the provider's error code. */
			type: "error";
			code: string;
	  }
	| {
			/** The last token ran out unused; a new one is on its way. */
			type: "expired";
	  }
	| {
			/** The visitor has to do something: show the web view. */
			type: "interactive";
	  }
	| {
			/** The visitor is done: the web view can be hidden again. */
			type: "idle";
	  };

/**
 * Reads one message of the challenge page, as the web view's message event
 * carries it. Anything else a page could post is answered with `null`.
 */
export function readCaptchaChallengeMessage(
	data: unknown,
): CaptchaChallengeMessage | null {
	if (typeof data !== "string") return null;
	let message: unknown;
	try {
		message = JSON.parse(data);
	} catch {
		return null;
	}
	if (typeof message !== "object" || message === null || !("type" in message)) {
		return null;
	}
	switch (message.type) {
		case "token":
			return "token" in message &&
				typeof message.token === "string" &&
				message.token.length > 0
				? { type: "token", token: message.token }
				: null;
		case "error":
			return {
				type: "error",
				code: "code" in message ? String(message.code) : "",
			};
		case "expired":
		case "interactive":
		case "idle":
			return { type: message.type };
		default:
			return null;
	}
}

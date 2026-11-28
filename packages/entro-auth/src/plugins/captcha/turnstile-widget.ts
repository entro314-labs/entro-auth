import { CAPTCHA_RESPONSE_HEADER } from "./response-header";

/*
 * Cloudflare Turnstile in a page of your own, for a browser that sends the
 * captcha's answer itself. The widget hands over a token that is good for one
 * request; this keeps one ready and gives it out as request headers.
 *
 * Nothing here touches the page until `createTurnstileWidget` is called.
 */

const SCRIPT_URL =
	"https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const SCRIPT_SELECTOR =
	'script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]';

interface TurnstileApi {
	render: (
		container: HTMLElement,
		options: {
			sitekey: string;
			appearance: "always" | "execute" | "interaction-only";
			language?: string;
			callback: (token: string) => void;
			"error-callback": (code?: string) => void;
			"expired-callback": () => void;
		},
	) => string;
	reset: (widgetId: string) => void;
	remove: (widgetId: string) => void;
}

type TurnstileWindow = Window & { turnstile?: TurnstileApi };

/** Why a widget gave no token. */
export type CaptchaWidgetErrorCode =
	/** The provider's script did not load, or the widget reported an error. */
	| "CAPTCHA_WIDGET_FAILED"
	/** No token came within `timeout`. */
	| "CAPTCHA_WIDGET_TIMEOUT"
	/** The widget was taken off the page while a token was awaited. */
	| "CAPTCHA_WIDGET_REMOVED";

/**
 * What `take` rejects with. `code` says why, so an application can say it in
 * its own words; `providerCode` is the provider's own error code, when it
 * gave one.
 */
export type CaptchaWidgetError = Error & {
	code: CaptchaWidgetErrorCode;
	providerCode?: string;
};

function widgetError(
	code: CaptchaWidgetErrorCode,
	providerCode?: string,
): CaptchaWidgetError {
	return Object.assign(
		new Error(
			providerCode
				? `The captcha widget gave no token (${code}, ${providerCode})`
				: `The captcha widget gave no token (${code})`,
		),
		providerCode ? { code, providerCode } : { code },
	);
}

/** Whether an error is one `take` rejected with. */
export function isCaptchaWidgetError(
	error: unknown,
): error is CaptchaWidgetError {
	return (
		error instanceof Error &&
		"code" in error &&
		typeof error.code === "string" &&
		error.code.startsWith("CAPTCHA_WIDGET_")
	);
}

export interface TurnstileWidgetOptions {
	/** The widget's site key (the public one). */
	siteKey: string;
	/**
	 * When the widget shows itself. The default keeps it out of sight unless
	 * the visitor has to do something.
	 *
	 * @default "interaction-only"
	 */
	appearance?: "always" | "execute" | "interaction-only";
	/** The widget's language, as Turnstile names them. Its default follows the browser. */
	language?: string;
	/**
	 * How long `take` waits for a token, in milliseconds.
	 *
	 * @default 30000
	 */
	timeout?: number;
}

export interface CaptchaWidget {
	/**
	 * The request headers that carry a fresh token: pass them with the one
	 * request the captcha guards. It waits for a token when none is ready,
	 * and asks the widget for the next one straight away, since a token is
	 * spent by the request it goes with.
	 *
	 * Rejects with a {@link CaptchaWidgetError}.
	 */
	take: () => Promise<Record<string, string>>;
	/** Takes the widget off the page. A `take` still waiting is rejected. */
	remove: () => void;
}

/** The provider's script, loaded once per page however many widgets ask. */
let scriptLoading: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
	const page: TurnstileWindow = window;
	if (page.turnstile) return Promise.resolve(page.turnstile);
	if (scriptLoading) return scriptLoading;

	scriptLoading = new Promise<TurnstileApi>((resolve, reject) => {
		const present = document.querySelector<HTMLScriptElement>(SCRIPT_SELECTOR);
		const script = present ?? document.createElement("script");
		const failed = () => {
			// The next widget may try again: a failed load is not kept.
			scriptLoading = null;
			reject(widgetError("CAPTCHA_WIDGET_FAILED"));
		};
		script.addEventListener("load", () => {
			if (page.turnstile) resolve(page.turnstile);
			else failed();
		});
		script.addEventListener("error", failed);
		if (!present) {
			script.src = SCRIPT_URL;
			script.async = true;
			script.defer = true;
			document.head.append(script);
		}
	});
	return scriptLoading;
}

/**
 * Puts a Turnstile widget in `container` and keeps a token ready.
 *
 * @example
 * ```ts
 * const widget = createTurnstileWidget(element, { siteKey });
 * await authClient.signIn.email(
 *   { email, password },
 *   { headers: await widget.take() },
 * );
 * ```
 */
export function createTurnstileWidget(
	container: HTMLElement,
	options: TurnstileWidgetOptions,
): CaptchaWidget {
	const timeout = options.timeout ?? 30_000;
	let api: TurnstileApi | null = null;
	let widgetId: string | null = null;
	let token: string | null = null;
	let removed = false;
	// What went wrong before anyone was waiting, kept for the next `take`.
	let failure: CaptchaWidgetError | null = null;
	let waiter: {
		resolve: (token: string) => void;
		reject: (error: CaptchaWidgetError) => void;
	} | null = null;

	const fail = (error: CaptchaWidgetError) => {
		if (waiter) {
			waiter.reject(error);
			waiter = null;
		} else {
			failure = error;
		}
	};

	loadTurnstile().then(
		(loaded) => {
			if (removed) return;
			api = loaded;
			widgetId = loaded.render(container, {
				sitekey: options.siteKey,
				appearance: options.appearance ?? "interaction-only",
				...(options.language ? { language: options.language } : {}),
				callback: (value) => {
					failure = null;
					if (waiter) {
						waiter.resolve(value);
						waiter = null;
					} else {
						token = value;
					}
				},
				"error-callback": (code) => {
					token = null;
					fail(widgetError("CAPTCHA_WIDGET_FAILED", code));
				},
				"expired-callback": () => {
					token = null;
					if (widgetId !== null) loaded.reset(widgetId);
				},
			});
		},
		(error: CaptchaWidgetError) => {
			fail(error);
		},
	);

	return {
		take: async () => {
			if (removed) throw widgetError("CAPTCHA_WIDGET_REMOVED");

			const held = token;
			token = null;
			let value = held;
			if (value === null) {
				const earlier = failure;
				failure = null;
				if (earlier) {
					// The widget failed while nobody waited: say so now, and
					// let it try again for the next call.
					if (api && widgetId !== null) api.reset(widgetId);
					throw earlier;
				}
				value = await new Promise<string>((resolve, reject) => {
					const timer = setTimeout(() => {
						waiter = null;
						reject(widgetError("CAPTCHA_WIDGET_TIMEOUT"));
					}, timeout);
					waiter = {
						resolve: (next) => {
							clearTimeout(timer);
							resolve(next);
						},
						reject: (error) => {
							clearTimeout(timer);
							reject(error);
						},
					};
				});
			}

			// A token is spent by the request it goes with: have the next ready.
			if (api && widgetId !== null) api.reset(widgetId);
			return { [CAPTCHA_RESPONSE_HEADER]: value };
		},
		remove: () => {
			removed = true;
			token = null;
			if (waiter) {
				waiter.reject(widgetError("CAPTCHA_WIDGET_REMOVED"));
				waiter = null;
			}
			if (api && widgetId !== null) api.remove(widgetId);
			widgetId = null;
		},
	};
}

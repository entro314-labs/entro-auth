import type { Provider } from "./types";

/**
 * Upper bound (in milliseconds) for a single provider verification request.
 * Without it, a hanging provider would tie up the request indefinitely before
 * any rate limiting applies, so every verify handler aborts at this deadline
 * and fails closed.
 */
export const CAPTCHA_VERIFY_TIMEOUT_MS = 10_000;

export const defaultEndpoints = [
	"/sign-up/email",
	"/sign-in/email",
	"/request-password-reset",
];

/**
 * Endpoints that still answer under a name they had before, keyed by that
 * older name. Protecting the current name protects the older one too: the two
 * do the same thing, and a list written against the current names would
 * otherwise leave the older one open.
 */
export const olderEndpointNames: Record<string, string> = {
	"/forget-password/email-otp": "/email-otp/request-password-reset",
};

export const Providers = {
	CLOUDFLARE_TURNSTILE: "cloudflare-turnstile",
	GOOGLE_RECAPTCHA: "google-recaptcha",
	HCAPTCHA: "hcaptcha",
	CAPTCHAFOX: "captchafox",
	VERCEL_BOTID: "vercel-botid",
} as const;

export const siteVerifyMap: Record<
	Exclude<Provider, typeof Providers.VERCEL_BOTID>,
	string
> = {
	[Providers.CLOUDFLARE_TURNSTILE]:
		"https://challenges.cloudflare.com/turnstile/v0/siteverify",
	[Providers.GOOGLE_RECAPTCHA]:
		"https://www.google.com/recaptcha/api/siteverify",
	[Providers.HCAPTCHA]: "https://api.hcaptcha.com/siteverify",
	[Providers.CAPTCHAFOX]: "https://api.captchafox.com/siteverify",
};

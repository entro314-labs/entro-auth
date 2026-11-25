export const TWO_FACTOR_COOKIE_NAME = "two_factor";
export const TRUST_DEVICE_COOKIE_NAME = "trust_device";
export const TRUST_DEVICE_COOKIE_MAX_AGE = 30 * 24 * 60 * 60; // 30 days

// TODO(totp-attempt-cap): replace with a configurable budget shared across factors.
export const DEFAULT_TWO_FACTOR_ALLOWED_ATTEMPTS = 5;

// Account-level lockout: consecutive failed second-factor verifications across
// challenges and factors, capped per account (NIST SP 800-63B §5.2.2).
export const DEFAULT_ACCOUNT_LOCKOUT_MAX_FAILED_ATTEMPTS = 10;
export const DEFAULT_ACCOUNT_LOCKOUT_DURATION_SECONDS = 15 * 60;

/**
 * The `secret` of a two-factor row that holds backup codes and no
 * authenticator app: two-factor by passkey issues such a row. No real secret
 * is ever empty, since they are stored encrypted.
 */
export const BACKUP_CODES_ONLY = "";

/**
 * The ways in that prove something only the account's holder knows, which the
 * second step follows by default.
 */
export const CREDENTIAL_SIGN_IN_PATHS = [
	"/sign-in/email",
	"/sign-in/username",
	"/sign-in/phone-number",
] as const;

/**
 * Every way in that ends in a session for someone who had none, for
 * `enforceOn: "all"`. A passkey is left out, having a rule of its own
 * (`passkey({ secondFactor: true })`); so are the ones that start from a
 * session that already took the second step (a one-time token, switching
 * between sessions) and the anonymous sign-in, which has no account behind it.
 */
export const ALL_SIGN_IN_PATHS = [
	...CREDENTIAL_SIGN_IN_PATHS,
	"/sign-in/email-otp",
	"/email-otp/verify-email",
	"/verify-email",
	"/magic-link/verify",
	"/sign-in/social",
	"/callback/:id",
	// The OAuth proxy finishes a provider sign-in on endpoints of its own.
	"/callback/:id/oauth-proxy",
	"/oauth-proxy-callback",
	"/one-tap/callback",
	"/siwe/verify",
	"/phone-number/verify",
	"/sso/callback/:providerId",
	"/sso/callback",
	"/sso/saml2/sp/acs/:providerId",
] as const;

/**
 * Added to the address a held-back sign-in redirects to, where the answer is
 * a redirect and not JSON: the page there asks for the second step.
 */
export const TWO_FACTOR_REDIRECT_PARAM = "twoFactorRedirect";

/**
 * Beside it, the second steps the account can take, separated by commas: what
 * a JSON answer carries as `twoFactorMethods`.
 */
export const TWO_FACTOR_METHODS_PARAM = "twoFactorMethods";

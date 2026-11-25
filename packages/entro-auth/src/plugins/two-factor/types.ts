import type {
	EntroAuthPlugin,
	LiteralString,
} from "@entro314labs/entro-auth-core";
import type { InferOptionSchema, User } from "../../types";
import type { BackupCodeOptions } from "./backup-codes";
import type { OTPOptions } from "./otp";
import type { schema } from "./schema";
import type { TOTPOptions } from "./totp";

export interface TwoFactorOptions {
	/**
	 * Application Name
	 */
	issuer?: string | undefined;
	/**
	 * The name of the table that stores the two factor
	 * authentication data.
	 *
	 * @default "twoFactor"
	 */
	twoFactorTable?: string | undefined;
	/**
	 * TOTP OPtions
	 */
	totpOptions?: Omit<TOTPOptions, "issuer"> | undefined;
	/**
	 * OTP Options
	 */
	otpOptions?: OTPOptions | undefined;
	/**
	 * Backup code options
	 */
	backupCodeOptions?: BackupCodeOptions | undefined;
	/**
	 * Skip verification on enabling two factor authentication.
	 * @default false
	 */
	skipVerificationOnEnable?: boolean | undefined;
	/**
	 * Allow enabling and managing 2FA without a password when the user does not
	 * have a credential account (e.g. passkey-only users).
	 * When enabled, password is still required if a credential account exists.
	 * @default false
	 */
	allowPasswordless?: boolean | undefined;
	/**
	 * Which ways of signing in a pending second step is required on.
	 *
	 * - `"all"`: a password sign-in, an emailed code, a magic link, a social
	 *   or SSO provider, One Tap, Sign-In with Ethereum, a phone code, and a
	 *   verification that signs in. A way in that answers with a redirect keeps
	 *   its redirect, with `twoFactorRedirect=true` added to the address, so
	 *   that address must be a page a signed-out visitor can reach.
	 * - `"credentials"`: a password sign-in by email, username or phone number
	 *   only. With any other way in enabled, control of the mailbox (or of a
	 *   provider account with the same verified address) then signs in to an
	 *   account with two-factor on.
	 *
	 * A passkey sign-in is governed by `passkey({ secondFactor: true })`.
	 * @default "all"
	 */
	enforceOn?: "credentials" | "all" | undefined;
	/**
	 * Custom schema for the two factor plugin
	 */
	schema?: InferOptionSchema<typeof schema> | undefined;
	/**
	 * Maximum age (in seconds) for the two-factor verification cookie.
	 * This controls how long users have to complete the 2FA flow
	 * after signing in.
	 *
	 * @default 600 (10 minutes)
	 */
	twoFactorCookieMaxAge?: number | undefined;
	/**
	 * Maximum age (in seconds) for the trusted device cookie.
	 * When a user opts to trust a device, this controls how long
	 * the device stays trusted before requiring 2FA again.
	 *
	 * @default 2592000 (30 days)
	 */
	trustDeviceMaxAge?: number | undefined;
	/**
	 * Account-level lockout for failed second-factor verifications during
	 * sign-in. Caps consecutive failed attempts per account, across challenges
	 * and factors, and resets on a successful verification.
	 */
	accountLockout?:
		| {
				/**
				 * Whether account-level lockout is enforced.
				 * @default true
				 */
				enabled?: boolean | undefined;
				/**
				 * Consecutive failed verifications, across challenges and factors,
				 * before the account is locked.
				 * @default 10
				 */
				maxFailedAttempts?: number | undefined;
				/**
				 * How long the account stays locked, in seconds.
				 * @default 900 (15 minutes)
				 */
				durationSeconds?: number | undefined;
		  }
		| undefined;
}

export interface UserWithTwoFactor extends User {
	/**
	 * If the user has enabled two factor authentication.
	 */
	twoFactorEnabled: boolean;
}

export interface TwoFactorProvider {
	id: LiteralString;
	version?: string | undefined;
	endpoints?: EntroAuthPlugin["endpoints"] | undefined;
}

export interface TwoFactorTable {
	id: string;
	userId: string;
	/**
	 * The authenticator app secret, encrypted. Empty (`BACKUP_CODES_ONLY`) on a
	 * row that holds backup codes and no app, as two-factor by passkey issues.
	 */
	secret: string;
	backupCodes: string;
	verified: boolean;
	failedVerificationCount?: number;
	lockedUntil?: Date | null;
}

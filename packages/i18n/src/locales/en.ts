import type { TranslationDictionary } from "../types";

/**
 * English translations (default)
 */
export const en: TranslationDictionary = {
	USER_NOT_FOUND: "User not found",
	FAILED_TO_CREATE_USER: "Failed to create user",
	FAILED_TO_CREATE_SESSION: "Failed to create session",
	FAILED_TO_UPDATE_USER: "Failed to update user",
	FAILED_TO_DELETE_USER: "Failed to delete user",
	FAILED_TO_GET_SESSION: "Failed to get session",
	INVALID_PASSWORD: "Invalid password",
	INVALID_EMAIL: "Invalid email",
	INVALID_EMAIL_OR_PASSWORD: "Invalid email or password",
	INVALID_USER: "Invalid user",
	SOCIAL_ACCOUNT_ALREADY_LINKED: "Social account already linked",
	PROVIDER_NOT_FOUND: "Provider not found",
	INVALID_TOKEN: "Invalid token",
	TOKEN_EXPIRED: "Token expired",
	FAILED_TO_GET_USER_INFO: "Failed to get user info",
	USER_EMAIL_NOT_FOUND: "User email not found",
	EMAIL_NOT_VERIFIED: "Email not verified",
	PASSWORD_TOO_SHORT: "Password too short",
	PASSWORD_TOO_LONG: "Password too long",
	USER_ALREADY_EXISTS: "User already exists",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
		"User already exists. Use another email.",
	EMAIL_CAN_NOT_BE_UPDATED: "Email cannot be updated",
	CREDENTIAL_ACCOUNT_NOT_FOUND: "Credential account not found",
	SESSION_EXPIRED: "Session expired. Re-authenticate to perform this action.",
	FAILED_TO_UNLINK_LAST_ACCOUNT: "You can't unlink your last account",
	ACCOUNT_NOT_FOUND: "Account not found",
	USER_ALREADY_HAS_PASSWORD:
		"User already has a password. Provide that to delete the account.",
	VERIFICATION_EMAIL_NOT_ENABLED: "Verification email isn't enabled",
	EMAIL_ALREADY_VERIFIED: "Email is already verified",
	EMAIL_MISMATCH: "Email mismatch",
	SESSION_NOT_FRESH: "Session is not fresh",
	LINKED_ACCOUNT_ALREADY_EXISTS: "Linked account already exists",
	VALIDATION_ERROR: "Validation error",
	MISSING_FIELD: "Field is required",
	PASSWORD_ALREADY_SET: "User already has a password set",
	ID_TOKEN_NOT_SUPPORTED: "id_token not supported",
	INVALID_ID_TOKEN_NONCE: "Missing, expired, or unknown id_token nonce",
	ID_TOKEN_NONCE_NOT_ENABLED:
		"Issued id_token nonces are not enabled for this provider",
	CHANGE_EMAIL_DISABLED: "Change email is disabled",
	CROSS_SITE_NAVIGATION_LOGIN_BLOCKED:
		"Cross-site navigation login blocked. This request appears to be a CSRF attack.",
	INVALID_ORIGIN: "Invalid origin",
	INVALID_CALLBACK_URL: "Invalid callbackURL",
	INVALID_REDIRECT_URL: "Invalid redirectURL",
	INVALID_ERROR_CALLBACK_URL: "Invalid errorCallbackURL",
	INVALID_NEW_USER_CALLBACK_URL: "Invalid newUserCallbackURL",
	MISSING_OR_NULL_ORIGIN: "Missing or null Origin",
	CALLBACK_URL_REQUIRED: "callbackURL is required",
	FAILED_TO_CREATE_VERIFICATION: "Unable to create verification",
	FIELD_NOT_ALLOWED: "Field not allowed to be set",
	ASYNC_VALIDATION_NOT_SUPPORTED: "Async validation is not supported",
	METHOD_NOT_ALLOWED_DEFER_SESSION_REQUIRED:
		"POST method requires deferSessionRefresh to be enabled in session config",
	BODY_MUST_BE_AN_OBJECT: "Body must be an object",
	TOO_MANY_REQUESTS: "Too many requests. Please try again later.",
	// Email OTP plugin
	OTP_EXPIRED: "OTP expired",
	INVALID_OTP: "Invalid OTP",
	TOO_MANY_ATTEMPTS: "Too many attempts",
	SEND_VERIFICATION_NOT_IMPLEMENTED:
		"send email verification is not implemented",
	INVALID_OTP_TYPE: "Invalid OTP type",
	OTP_IS_HASHED: "OTP is hashed, cannot return the plain text OTP",
	CHANGE_EMAIL_WITH_OTP_DISABLED: "Change email with OTP is disabled",
	EMAIL_IS_THE_SAME: "Email is the same",
	CURRENT_EMAIL_OTP_REQUIRED: "OTP is required to verify current email",
	EMAIL_ALREADY_IN_USE: "Email already in use",
	OTP_VERIFICATION_FAILED: "Unable to complete OTP verification",
	// Two-factor plugin
	OTP_NOT_ENABLED: "OTP not enabled",
	OTP_NOT_CONFIGURED: "OTP is not available",
	OTP_HAS_EXPIRED: "OTP has expired",
	TOTP_NOT_ENABLED: "TOTP not enabled",
	TOTP_ALREADY_ENABLED: "TOTP is already enabled",
	TOTP_NOT_CONFIGURED: "TOTP is not available",
	PASSKEY_NOT_CONFIGURED: "Passkeys are not available as a second factor",
	PASSKEY_NOT_REGISTERED: "Register a passkey first",
	SETUP_ALREADY_STARTED:
		"Another two-factor setup was started at the same time. Start again.",
	SECOND_FACTOR_CHANGE_IN_PROGRESS:
		"Another change to this account's passkeys or two-factor is not done yet. Try again.",
	SECOND_FACTOR_CHANGE_TIMED_OUT:
		"This change to the account's two-factor took too long and was stopped. Check whether two-factor is on, then start again.",
	TWO_FACTOR_NOT_ENABLED: "Two factor isn't enabled",
	BACKUP_CODES_NOT_ENABLED: "Backup codes aren't enabled",
	INVALID_BACKUP_CODE: "Invalid backup code",
	INVALID_CODE: "Invalid code",
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE:
		"Too many attempts. Please request a new code.",
	ACCOUNT_TEMPORARILY_LOCKED:
		"Too many failed verification attempts. Your account is temporarily locked. Please try again later.",
	INVALID_TWO_FACTOR_COOKIE: "Invalid two factor cookie",
	FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE:
		"Failed to invalidate two-factor challenge",
	SECOND_FACTOR_REQUIRED:
		"This account has two-factor on. Check a code from its second step instead.",
	PROVIDER_NOT_LINKED:
		"This sign-in method is not linked to the account. Sign in another way, then link it from your account.",
	// Organization plugin
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION:
		"You are not allowed to create a new organization",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS:
		"You have reached the maximum number of organizations",
	ORGANIZATION_ALREADY_EXISTS: "Organization already exists",
	ORGANIZATION_SLUG_ALREADY_TAKEN: "Organization slug already taken",
	ORGANIZATION_NOT_FOUND: "Organization not found",
	ORGANIZATION_DELETION_DISABLED: "Organization deletion is disabled",
	USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION:
		"User is not a member of the organization",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_ORGANIZATION:
		"You are not allowed to update this organization",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_ORGANIZATION:
		"You are not allowed to delete this organization",
	NO_ACTIVE_ORGANIZATION: "No active organization",
	USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION:
		"User is already a member of this organization",
	MEMBER_NOT_FOUND: "Member not found",
	ROLE_NOT_FOUND: "Role not found",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM:
		"You are not allowed to create a new team",
	TEAM_ALREADY_EXISTS: "Team already exists",
	TEAM_NOT_FOUND: "Team not found",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
		"You cannot leave the organization as the only owner",
	YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION:
		"You are the only owner of an organization. Confirm that it can be left without an owner before deleting your account",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER:
		"You cannot leave the organization without an owner",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER:
		"You are not allowed to delete this member",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION:
		"You are not allowed to invite users to this organization",
	USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
		"User is already invited to this organization",
	INVITATION_NOT_FOUND: "Invitation not found",
	YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION:
		"You are not the recipient of the invitation",
	EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
		"Email verification required before accepting or rejecting invitation",
	EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
		"Email verification required to view or list invitations for the session email",
	YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION:
		"You are not allowed to cancel this invitation",
	YOU_ARE_NOT_ALLOWED_TO_LIST_INVITATIONS:
		"You are not allowed to list invitations for this organization",
	INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION:
		"Inviter is no longer a member of the organization",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE:
		"You are not allowed to invite a user with this role",
	FAILED_TO_RETRIEVE_INVITATION: "Failed to retrieve invitation",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS:
		"You have reached the maximum number of teams",
	UNABLE_TO_REMOVE_LAST_TEAM: "Unable to remove last team",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER:
		"You are not allowed to update this member",
	ORGANIZATION_MEMBERSHIP_LIMIT_REACHED:
		"Organization membership limit reached",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION:
		"You are not allowed to create teams in this organization",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_TEAMS_IN_THIS_ORGANIZATION:
		"You are not allowed to delete teams in this organization",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_TEAM:
		"You are not allowed to update this team",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_TEAM:
		"You are not allowed to delete this team",
	INVITATION_LIMIT_REACHED: "Invitation limit reached",
	INVITATION_EMAIL_NOT_SENT:
		"The invitation email could not be sent, so nobody was invited",
	TEAM_MEMBER_LIMIT_REACHED: "Team member limit reached",
	USER_IS_NOT_A_MEMBER_OF_THE_TEAM: "User is not a member of the team",
	YOU_CAN_NOT_ACCESS_THE_MEMBERS_OF_THIS_TEAM:
		"You are not allowed to list the members of this team",
	YOU_DO_NOT_HAVE_AN_ACTIVE_TEAM: "You do not have an active team",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM_MEMBER:
		"You are not allowed to create a new member",
	YOU_ARE_NOT_ALLOWED_TO_REMOVE_A_TEAM_MEMBER:
		"You are not allowed to remove a team member",
	YOU_ARE_NOT_ALLOWED_TO_ACCESS_THIS_ORGANIZATION:
		"You are not allowed to access this organization as an owner",
	YOU_ARE_NOT_A_MEMBER_OF_THIS_ORGANIZATION:
		"You are not a member of this organization",
	MISSING_AC_INSTANCE:
		"Dynamic Access Control requires a pre-defined ac instance on the server auth plugin. Read server logs for more information",
	YOU_MUST_BE_IN_AN_ORGANIZATION_TO_CREATE_A_ROLE:
		"You must be in an organization to create a role",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_ROLE: "You are not allowed to create a role",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_A_ROLE: "You are not allowed to update a role",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_A_ROLE: "You are not allowed to delete a role",
	YOU_ARE_NOT_ALLOWED_TO_READ_A_ROLE: "You are not allowed to read a role",
	YOU_ARE_NOT_ALLOWED_TO_LIST_A_ROLE: "You are not allowed to list a role",
	YOU_ARE_NOT_ALLOWED_TO_GET_A_ROLE: "You are not allowed to get a role",
	TOO_MANY_ROLES: "This organization has too many roles",
	TOO_MANY_MEMBER_ROLES: "Member has too many roles assigned",
	PERMISSION_CHECK_LIMIT_EXCEEDED:
		"Too many permissions requested in a single check",
	INVALID_PERMISSION_REQUEST: "Invalid permission check request",
	INVALID_RESOURCE: "The provided permission includes an invalid resource",
	ROLE_NAME_IS_ALREADY_TAKEN: "That role name is already taken",
	INVALID_ROLE_NAME: "The role name is not valid",
	CANNOT_DELETE_A_PRE_DEFINED_ROLE: "Cannot delete a pre-defined role",
	ROLE_IS_ASSIGNED_TO_MEMBERS:
		"Cannot delete a role that is assigned to members. Please reassign the members to a different role first",
	INVALID_TEAM_ID: "Team id contains a reserved character",
	// Admin plugin
	YOU_CANNOT_BAN_YOURSELF: "You cannot ban yourself",
	YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE:
		"You are not allowed to change users role",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_USERS: "You are not allowed to create users",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS: "You are not allowed to list users",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS_SESSIONS:
		"You are not allowed to list users sessions",
	YOU_ARE_NOT_ALLOWED_TO_BAN_USERS: "You are not allowed to ban users",
	YOU_ARE_NOT_ALLOWED_TO_IMPERSONATE_USERS:
		"You are not allowed to impersonate users",
	YOU_ARE_NOT_ALLOWED_TO_REVOKE_USERS_SESSIONS:
		"You are not allowed to revoke users sessions",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_USERS: "You are not allowed to delete users",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PASSWORD:
		"You are not allowed to set users password",
	BANNED_USER: "You have been banned from this application",
	YOU_ARE_NOT_ALLOWED_TO_GET_USER: "You are not allowed to get user",
	NO_DATA_TO_UPDATE: "No data to update",
	TWO_FACTOR_CLAIM_CANNOT_BE_UPDATED:
		"The claim on an account's two-factor cannot be set",
	TWO_FACTOR_ENABLED_MUST_BE_A_BOOLEAN:
		"twoFactorEnabled must be true or false",
	TWO_FACTOR_NEEDS_A_SECOND_STEP:
		"This account has nothing to take a second step with. Two-factor is turned on by the account itself, or needs sent codes or a passkey.",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_USERS: "You are not allowed to update users",
	YOU_CANNOT_REMOVE_YOURSELF: "You cannot remove yourself",
	YOU_ARE_NOT_ALLOWED_TO_SET_NON_EXISTENT_VALUE:
		"You are not allowed to set a non-existent role value",
	YOU_CANNOT_IMPERSONATE_ADMINS: "You cannot impersonate admins",
	INVALID_ROLE_TYPE: "Invalid role type",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_EMAIL:
		"You are not allowed to update users email",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PHONE_NUMBER:
		"You are not allowed to update users phone number",
	PASSWORD_CANNOT_BE_UPDATED_VIA_UPDATE_USER:
		"Password cannot be updated through update-user. Use the set-user-password endpoint instead",
	USER_ID_CANNOT_BE_UPDATED: "User id cannot be updated",
	// Phone number plugin
	INVALID_PHONE_NUMBER: "Invalid phone number",
	PHONE_NUMBER_EXIST: "Phone number already exists",
	PHONE_NUMBER_NOT_EXIST: "phone number isn't registered",
	INVALID_PHONE_NUMBER_OR_PASSWORD: "Invalid phone number or password",
	UNEXPECTED_ERROR: "Unexpected error",
	OTP_NOT_FOUND: "OTP not found",
	PHONE_NUMBER_NOT_VERIFIED: "Phone number not verified",
	PHONE_NUMBER_PENDING_VERIFICATION:
		"Phone number requires account ownership proof",
	PHONE_NUMBER_CANNOT_BE_UPDATED: "Phone number cannot be updated",
	PHONE_NUMBER_CANNOT_BE_SET: "Phone number can only be set by verifying it",
	SEND_OTP_NOT_IMPLEMENTED: "sendOTP not implemented",
	// Username plugin
	INVALID_USERNAME_OR_PASSWORD: "Invalid username or password",
	USERNAME_IS_ALREADY_TAKEN: "Username is already taken. Please try another.",
	USERNAME_TOO_SHORT: "Username is too short",
	USERNAME_TOO_LONG: "Username is too long",
	INVALID_USERNAME: "Username is invalid",
	INVALID_DISPLAY_USERNAME: "Display username is invalid",
	USERNAME_IS_IMMUTABLE: "Username cannot be updated",
	// Waitlist plugin
	INVITATION_REQUIRED: "An invitation is required to sign up",
	INVALID_INVITATION: "The invitation is not valid or has expired",
	NOT_ALLOWED_TO_MANAGE_WAITLIST: "You are not allowed to manage the waitlist",
	// Audit log plugin
	NOT_ALLOWED_TO_READ_AUDIT_LOG:
		"You are not allowed to read these audit log entries",
	// Passkey plugin
	ORIGIN_NOT_CONFIGURED:
		"Passkey origin is not configured. Set the `origin` option of the passkey plugin or configure `baseURL`.",
	CHALLENGE_NOT_FOUND: "Challenge not found",
	SIGN_IN_DISABLED: "Signing in with a passkey alone is turned off",
	SETUP_NOT_STARTED:
		"No two-factor setup by passkey is waiting to be finished.",
	USER_VERIFICATION_REQUIRED:
		"This account has two-factor on. Sign in with your password, or with a passkey that checks your PIN, fingerprint or face.",
	PASSKEY_REMOVAL_PENDING:
		"A passkey of this account is being removed, and the database has not confirmed it. It no longer counts as a passkey of the account. Ask for that removal again; no other passkey can be removed until it is through.",
	PASSKEY_NOT_REMOVED: "The passkey could not be removed. Nothing was changed.",
	ONLY_SECOND_FACTOR:
		"This passkey is the account's only second factor. Add another, or turn two-factor off, before removing it.",
	YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY:
		"You are not allowed to register this passkey",
	FAILED_TO_VERIFY_REGISTRATION: "Failed to verify registration",
	PASSKEY_NOT_FOUND: "Passkey not found",
	AUTHENTICATION_FAILED: "Authentication failed",
	UNABLE_TO_CREATE_SESSION: "Unable to create session",
	FAILED_TO_UPDATE_PASSKEY: "Failed to update passkey",
	PREVIOUSLY_REGISTERED: "Previously registered",
	REGISTRATION_CANCELLED: "Registration cancelled",
	AUTH_CANCELLED: "Auth cancelled",
	UNKNOWN_ERROR: "Something went wrong",
	SESSION_REQUIRED: "Passkey registration requires an authenticated session",
	RESOLVE_USER_REQUIRED:
		"Passkey registration requires either an authenticated session or a resolveUser callback when requireSession is false",
	RESOLVED_USER_INVALID: "Resolved user is invalid",
	// Anonymous plugin
	INVALID_EMAIL_FORMAT: "Email was not generated in a valid format",
	COULD_NOT_CREATE_SESSION: "Could not create session",
	ANONYMOUS_USERS_CANNOT_SIGN_IN_AGAIN_ANONYMOUSLY:
		"Anonymous users cannot sign in again anonymously",
	FAILED_TO_DELETE_ANONYMOUS_USER: "Failed to delete anonymous user",
	FAILED_TO_DELETE_ANONYMOUS_USER_SESSIONS:
		"Failed to delete anonymous user sessions",
	USER_IS_NOT_ANONYMOUS: "User is not anonymous",
	DELETE_ANONYMOUS_USER_DISABLED: "Deleting anonymous users is disabled",
	// Multi-session plugin
	INVALID_SESSION_TOKEN: "Invalid session token",
	// Generic OAuth plugin
	INVALID_OAUTH_CONFIGURATION: "Invalid OAuth configuration",
	TOKEN_URL_NOT_FOUND: "Invalid OAuth configuration. Token URL not found.",
	PUSHED_AUTHORIZATION_REQUEST_FAILED:
		"The pushed authorization request failed",
	USER_INFO_SUBJECT_MISMATCH:
		"The UserInfo response and the ID token name different subjects",
	// Device authorization plugin
	INVALID_DEVICE_CODE: "Invalid device code",
	EXPIRED_DEVICE_CODE: "Device code has expired",
	EXPIRED_USER_CODE: "User code has expired",
	AUTHORIZATION_PENDING: "Authorization pending",
	ACCESS_DENIED: "Access denied",
	INVALID_USER_CODE: "Invalid user code",
	DEVICE_CODE_ALREADY_PROCESSED: "Device code already processed",
	DEVICE_CODE_NOT_CLAIMED:
		"Device code has not been claimed by a verifying session; call `GET /device` with the `user_code` while signed in before approving or denying",
	POLLING_TOO_FREQUENTLY: "Polling too frequently",
	INVALID_DEVICE_CODE_STATUS: "Invalid device code status",
	AUTHENTICATION_REQUIRED: "Authentication required",
	// Captcha plugin
	VERIFICATION_FAILED: "Captcha verification failed",
	MISSING_RESPONSE: "Missing CAPTCHA response",
	// OAuth popup plugin
	POPUP_SIGN_IN_FAILED: "Popup sign-in failed",
	POPUP_BLOCKED: "Sign-in popup was blocked by the browser",
	POPUP_CLOSED: "Sign-in popup was closed before completing",
	POPUP_TIMEOUT: "Sign-in popup timed out",
	// Have I Been Pwned plugin
	PASSWORD_COMPROMISED:
		"The password you entered has been compromised. Please choose a different password.",
	// API key plugin
	INVALID_METADATA_TYPE: "metadata must be an object or undefined",
	REFILL_AMOUNT_AND_INTERVAL_REQUIRED:
		"refillAmount is required when refillInterval is provided",
	REFILL_INTERVAL_AND_AMOUNT_REQUIRED:
		"refillInterval is required when refillAmount is provided",
	USER_BANNED: "User is banned",
	UNAUTHORIZED_SESSION: "Unauthorized or invalid session",
	KEY_NOT_FOUND: "API Key not found",
	KEY_DISABLED: "API Key is disabled",
	KEY_EXPIRED: "API Key has expired",
	USAGE_EXCEEDED: "API Key has reached its usage limit",
	KEY_NOT_RECOVERABLE: "API Key is not recoverable",
	EXPIRES_IN_IS_TOO_SMALL:
		"The expiresIn is smaller than the predefined minimum value.",
	EXPIRES_IN_IS_TOO_LARGE:
		"The expiresIn is larger than the predefined maximum value.",
	INVALID_REMAINING: "The remaining count is either too large or too small.",
	INVALID_PREFIX_LENGTH: "The prefix length is either too large or too small.",
	INVALID_NAME_LENGTH: "The name length is either too large or too small.",
	METADATA_DISABLED: "Metadata is disabled.",
	RATE_LIMIT_EXCEEDED: "Rate limit exceeded.",
	RATE_LIMITED: "Rate limit exceeded.",
	NO_VALUES_TO_UPDATE: "No values to update.",
	KEY_DISABLED_EXPIRATION: "Custom key expiration values are disabled.",
	INVALID_API_KEY: "Invalid API key.",
	INVALID_USER_ID_FROM_API_KEY: "The user id from the API key is invalid.",
	INVALID_REFERENCE_ID_FROM_API_KEY:
		"The reference id from the API key is invalid.",
	INVALID_API_KEY_GETTER_RETURN_TYPE:
		"API Key getter returned an invalid key type. Expected string.",
	SERVER_ONLY_PROPERTY:
		"The property you're trying to set can only be set from the server auth instance only.",
	FAILED_TO_UPDATE_API_KEY: "Failed to update API key",
	NAME_REQUIRED: "API Key name is required.",
	ORGANIZATION_ID_REQUIRED:
		"Organization ID is required for organization-owned API keys.",
	USER_NOT_MEMBER_OF_ORGANIZATION:
		"You are not a member of the organization that owns this API key.",
	INSUFFICIENT_API_KEY_PERMISSIONS:
		"You do not have permission to perform this action on organization API keys.",
	NO_DEFAULT_API_KEY_CONFIGURATION_FOUND:
		"No default api-key configuration found.",
	ORGANIZATION_PLUGIN_REQUIRED:
		"Organization plugin is required for organization-owned API keys. Please install and configure the organization plugin.",
	// CIBA plugin
	INVALID_SCOPE: "The requested scope must include 'openid'",
	RESOURCE_DROPS_OPENID:
		"The requested resources do not allow the 'openid' scope",
	UNAPPROVED_RESOURCE:
		"The requested resource was not approved for this request",
	INVALID_BINDING_MESSAGE: "The binding_message must be plain text",
	UNKNOWN_USER_ID: "The user identified by the hint could not be found",
	EXACTLY_ONE_HINT:
		"Exactly one of login_hint, id_token_hint, or login_hint_token is required",
	UNSUPPORTED_HINT: "Only login_hint is supported",
	UNSUPPORTED_DELIVERY_MODE:
		"The client is not registered for a delivery mode this server supports",
	NOTIFICATION_TOKEN_REQUIRED:
		"client_notification_token is required for ping delivery",
	INVALID_AUTH_REQ_ID: "The auth_req_id is invalid or has already been used",
	EXPIRED_AUTH_REQ_ID: "The auth_req_id has expired",
	UNKNOWN_REQUEST:
		"This sign-in request is invalid, has expired, or was sent to another account",
	SCOPE_NOT_REQUESTED: "The approved scopes must be among the requested scopes",
	INVALID_AUTHORIZATION_DETAILS:
		"The authorization_details are malformed, of an unsupported type, or invalid for their type",
	AUTHORIZATION_DETAILS_ON_POLL:
		"authorization_details is not accepted when polling the token endpoint",
	INVALID_ACTOR: "The actor for this request is not a valid RFC 8693 act claim",
	UNSUPPORTED_ACR:
		'The acr, or "0" when none is stated, is not in the provider\'s acrValuesSupported',
	// SSO plugin
	SINGLE_LOGOUT_NOT_ENABLED: "Single Logout is not enabled",
	INVALID_LOGOUT_RESPONSE: "Invalid LogoutResponse",
	INVALID_LOGOUT_REQUEST: "Invalid LogoutRequest",
	LOGOUT_FAILED_AT_IDP: "Logout failed at IdP",
	IDP_SLO_NOT_SUPPORTED: "IdP does not support Single Logout Service",
	SAML_PROVIDER_NOT_FOUND: "SAML provider not found",
	CERT_SOURCE_MISSING:
		"samlConfig requires either a signing certificate (cert or idpMetadata.cert) or an idpMetadata.metadata XML document.",
	// SSO: provider registration and domain verification
	DOMAIN_VERIFIED: "Domain has already been verified",
	IDENTIFIER_TOO_LONG:
		"Verification identifier exceeds the DNS label limit of 63 characters",
	NO_PENDING_VERIFICATION: "No pending domain verification exists",
	DOMAIN_VERIFICATION_FAILED:
		"Unable to verify domain ownership. Try again later",
	INVALID_DOMAIN: "Invalid domain",
	SSO_PROVIDER_CHANGED:
		"SSO provider changed while the request was in progress. Reload the provider and try again",
	SSO_PROVIDER_MUTATION_REJECTED: "SSO provider mutation is not allowed",
	SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH:
		"SAML service provider metadata must require signed assertions",
	SAML_INVALID_SP_METADATA: "Invalid SAML service provider metadata",
	// SSO: managing a provider, and what a callback sends on as `error=`
	SSO_PROVIDER_REGISTRATION_DISABLED: "SSO provider registration is disabled",
	SSO_PROVIDER_LIMIT_REACHED:
		"You have reached the maximum number of SSO providers",
	SSO_NOT_AN_ORGANIZATION_MEMBER: "You are not a member of the organization",
	SSO_ORGANIZATION_ADMIN_REQUIRED:
		"You must be an organization owner or admin to register SSO providers",
	SSO_PROVIDER_ID_RESERVED:
		"This providerId is reserved and cannot be used for an SSO provider",
	SSO_PROVIDER_ALREADY_EXISTS:
		"SSO provider with this providerId already exists",
	SSO_PROVIDER_NOT_FOUND: "SSO provider not found",
	SSO_DOMAIN_NOT_VERIFIED: "Provider domain has not been verified",
	SSO_INVALID_PROVIDER: "Invalid SSO provider",
	SSO_PROVIDER_PRIVATE_ADDRESS:
		"This SSO provider is on a private network and cannot be used",
	SSO_PROVIDER_ORIGIN_NOT_ALLOWED:
		"This SSO provider has an address that is not on the list of allowed addresses",
	SSO_PROVIDER_ACCESS_DENIED: "You don't have access to this provider",
	SSO_PROVIDER_HAS_LINKED_ACCOUNTS:
		"Cannot change SSO provider identity fields while linked accounts exist",
	MISSING_USER_INFO:
		"The identity provider did not send a user ID or an email address",
	SSO_PROFILE_MAPPING_FAILED: "Unable to map the SSO profile",
	SSO_USER_RESOLUTION_FAILED: "Unable to resolve the SSO user",
	// SIWE plugin
	SIWE_INVALID_NONCE:
		"SIWE getNonce must return an ERC-4361 nonce: 8-250 alphanumeric characters.",
	UNAUTHORIZED_SIWE_MESSAGE_MISMATCH:
		"Unauthorized: SIWE message does not match the expected nonce, domain, address, or chain ID",
	UNAUTHORIZED_INVALID_OR_EXPIRED_NONCE:
		"Unauthorized: Invalid or expired nonce",
	UNAUTHORIZED_SIWE_MESSAGE_EXPIRED: "Unauthorized: SIWE message has expired",
	UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID:
		"Unauthorized: SIWE message is not yet valid",
	// DBSC plugin
	INVALID_REGISTRATION: "Invalid device-bound session registration",
	SESSION_ALREADY_BOUND: "Session is already bound to a device",
	// OpsisID plugin
	OPSISID_UNAVAILABLE: "OpsisID could not be reached or refused the request",
	WEBHOOK_NOT_CONFIGURED: "No OpsisID webhook secret is configured",
	INVALID_WEBHOOK_SIGNATURE: "The OpsisID webhook signature is invalid",
	// Agent auth plugin
	INVALID_REQUEST:
		"Malformed request, missing required fields, or invalid parameter types",
	INVALID_JWT: "JWT is invalid, expired, or signature failed",
	AGENT_REVOKED: "Agent has been revoked",
	GRANT_REVOKED: "Capability grant has been revoked",
	AGENT_EXPIRED: "Agent session has expired",
	ABSOLUTE_LIFETIME_EXCEEDED: "Agent's absolute lifetime has elapsed",
	AGENT_PENDING: "Agent is still pending approval",
	AGENT_REJECTED: "Agent registration was denied",
	AGENT_CLAIMED: "Agent has been claimed and is no longer active",
	AGENT_NOT_EXPIRED: "Agent is not in an expired state",
	HOST_REVOKED: "Host has been revoked",
	HOST_PENDING: "Host is still pending approval",
	UNAUTHORIZED: "You are not authorized to do this",
	INTERNAL_ERROR: "The server could not complete the request",
	UNSUPPORTED_MODE: "Requested mode is not supported by this server",
	UNSUPPORTED_ALGORITHM: "Key algorithm is not in the server's supported set",
	INVALID_CAPABILITIES:
		"One or more requested capability names don't exist or are blocked",
	AGENT_EXISTS: "An agent with this public key is already registered",
	ALREADY_GRANTED: "All requested capabilities are already granted",
	CAPABILITY_NOT_GRANTED:
		"Agent does not have an active grant for this capability",
	LIMIT_EXCEEDED: "Request exceeds the agent's limits for this capability",
	CAPABILITY_BLOCKED:
		"One or more requested capabilities are blocked by server policy",
	AGENT_NOT_FOUND: "Agent not found",
	HOST_NOT_FOUND: "Host not found",
	INVALID_PUBLIC_KEY: "Public key is invalid or malformed",
	JWT_REPLAY: "JWT has already been used",
	REQUEST_BINDING_MISMATCH: "Request binding does not match the JWT",
	HOST_EXPIRED: "Host has expired",
	HOST_ALREADY_LINKED: "Host is already linked to a different user",
	HOST_KEY_PROOF_REQUIRED:
		"This endpoint needs a host key proof (a host-key-proof+jwt signed by the key) to register a host key. Upgrade @entro-auth/agent and @entro-auth/agent-cli, which send it.",
	HOST_KEY_PROOF_INVALID:
		"The host key proof is invalid, expired, replayed or not bound to this request",
	HOST_NOT_PENDING_ENROLLMENT: "Host is not in a pending enrollment state",
	DYNAMIC_HOST_REGISTRATION_DISABLED:
		"Dynamic host registration is disabled. Enable it by passing `allowDynamicHostRegistration: true` to `agentAuth({...})`, or pre-enroll your host via `POST /host/create` + `POST /host/enroll`. See https://entroauth.com/docs/plugins/agent-auth",
	ENROLLMENT_TOKEN_INVALID: "Enrollment token is invalid",
	ENROLLMENT_TOKEN_EXPIRED: "Enrollment token has expired",
	CAPABILITY_REQUEST_NOT_FOUND: "Capability request not found",
	CAPABILITY_REQUEST_ALREADY_RESOLVED:
		"Capability request has already been resolved",
	CAPABILITY_REQUEST_OWNER_MISMATCH:
		"Capability request does not belong to this user",
	FRESH_SESSION_REQUIRED:
		"A fresh authentication session is required for this operation. Please re-authenticate and try again.",
	CAPABILITY_DENIED: "Capability request was denied",
	AGENT_LIMIT_REACHED: "Maximum number of active agents per user reached",
	AUTONOMOUS_OWNER_REQUIRED:
		"Autonomous agents require an owner to be resolved",
	CIBA_NOT_FOUND: "CIBA authentication request not found",
	CIBA_EXPIRED: "CIBA authentication request has expired",
	CIBA_ALREADY_RESOLVED:
		"CIBA authentication request has already been resolved",
	CIBA_SLOW_DOWN: "Polling too frequently, slow down",
	UNKNOWN_CAPABILITIES: "One or more capability names are not recognized",
	CAPABILITY_NOT_FOUND: "Capability does not exist",
	AUTH_REQUIRED_FOR_CAPABILITIES:
		"This server requires authentication to list capabilities. Connect an agent first, then retry with the agent JWT.",
	CONSTRAINT_VIOLATED: "One or more capability constraints were violated",
	EXECUTE_NOT_CONFIGURED:
		"Server has not configured a capability execution handler",
	UNKNOWN_CONSTRAINT_OPERATOR: "Constraint contains an unrecognized operator",
	APPROVAL_EXPIRED: "The approval request has expired",
	WEBAUTHN_NOT_ENROLLED:
		"No passkeys registered. Register a passkey before approving capabilities that require proof of physical presence.",
	WEBAUTHN_REQUIRED:
		"This approval requires proof of physical presence. Complete the WebAuthn challenge.",
	WEBAUTHN_VERIFICATION_FAILED: "WebAuthn verification failed",

	// SAML identity provider plugin
	UNKNOWN_SERVICE_PROVIDER: "Unknown SAML service provider",
	ACS_URL_NOT_ALLOWED:
		"AssertionConsumerServiceURL is not registered for this service provider",
	IDP_INITIATED_NOT_ALLOWED:
		"This application does not accept sign-in started from the identity provider",
	INVALID_SAML_REQUEST: "Invalid SAML request",
	UNSIGNED_SAML_REQUEST: "This service provider requires signed AuthnRequests",
	DUPLICATE_REQUEST_ID: "This AuthnRequest has already been processed",
	RELAY_STATE_TOO_LONG: "RelayState exceeds the allowed length",
	PENDING_REQUEST_NOT_FOUND:
		"The SAML sign-in request has expired or was already used",
	ACCOUNT_INACTIVE: "Your account is not active",
	SESSION_NOT_ALLOWED:
		"This kind of session cannot be used to sign in to other applications",
	REAUTHENTICATION_REQUIRED: "This application requires you to sign in again",
	LOGOUT_NOT_SUPPORTED: "This application isn't set up for single logout",
	LOGOUT_STATE_NOT_FOUND: "The logout has expired or was already completed",
	INVALID_RETURN_TO: "The return address after logout is not allowed",
	REGISTRY_NOT_ALLOWED: "You are not allowed to manage SAML service providers",
	INVALID_SERVICE_PROVIDER: "Invalid service provider configuration",
	SERVICE_PROVIDER_EXISTS:
		"A service provider with this id or entity ID already exists",
	SERVICE_PROVIDER_NOT_FOUND: "Service provider not found",
	SERVICE_PROVIDER_IN_CODE:
		"This service provider is defined in code and can't be managed here",
	INVALID_TENANT: "Invalid tenant",
	TENANT_EXISTS:
		"This organization is already a tenant, or the tenant key is taken",
	TENANT_NOT_FOUND: "Tenant not found",
	TENANT_HAS_SERVICE_PROVIDERS:
		"This tenant still has service providers; remove them first",
	TENANT_KEY_RETIRED:
		"This tenant key belonged to a deleted tenant and can't be used again",
	INVALID_TENANT_SIGNING_KEY: "Invalid signing key",
	TENANT_SIGNING_KEY_EXISTS:
		"This tenant already has a next signing key; activate it first",
	TENANT_SIGNING_KEY_NOT_FOUND: "This tenant has no signing key in that state",
	TENANT_SIGNING_KEY_TOO_NEW:
		"The next signing key hasn't been published long enough to activate",
	INVALID_SIGNING_KEY: "Invalid signing key",
	SIGNING_KEY_EXISTS: "There is already a next signing key; activate it first",
	SIGNING_KEY_NOT_FOUND: "There is no signing key in that state",
	SIGNING_KEY_TOO_NEW:
		"The next signing key hasn't been published long enough to activate",
};

import type * as iris from "@/lib/auth-flow";
import type { AccountProfileProps } from "@/registry/blocks/account-profile/account-profile";
import type {
	AccountSecurityProps,
	TwoFactorMethod,
} from "@/registry/blocks/account-security/account-security";
import type { AuditLogProps } from "@/registry/blocks/audit-log/audit-log";
import type { LoginCenteredProps } from "@/registry/blocks/login-centered/login-centered";
import type { OrganizationMembersProps } from "@/registry/blocks/organization-members/organization-members";
import type { ResetPasswordProps } from "@/registry/blocks/reset-password/reset-password";
import type {
	ScimTokenField,
	ScimTokensProps,
} from "@/registry/blocks/scim-tokens/scim-tokens";
import type { SignInProps } from "@/registry/blocks/sign-in/sign-in";
import type { SignupFormProps } from "@/registry/blocks/signup-form/signup-form";
import type {
	SsoConnectionField,
	SsoConnectionsProps,
} from "@/registry/blocks/sso-connections/sso-connections";
import type { OrganizationSwitcherProps } from "@/registry/components/organization-switcher/organization-switcher";
import type {
	AccountProfileData,
	AccountProfileHandlers,
	AccountSecurityData,
	AccountSecurityHandlers,
	AuditLogHandlers,
	TwoFactorMethod as ForkTwoFactorMethod,
	OrganizationMembersData,
	OrganizationMembersHandlers,
	OrganizationSwitcherData,
	OrganizationSwitcherHandlers,
	ResetPasswordHandlers,
	ScimTokenField as ForkScimTokenField,
	ScimTokensData,
	ScimTokensHandlers,
	SignInHandlers,
	SignUpHandlers,
	SsoConnectionField as ForkSsoConnectionField,
	SsoConnectionsData,
	SsoConnectionsHandlers,
} from "../src";
import type * as fork from "../src/contract";

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
type Fits<Handlers, Props> =
	Handlers extends Pick<Props, keyof Handlers & keyof Props>
		? Exclude<keyof Handlers, keyof Props> extends never
			? true
			: false
		: false;
type Assert<Check extends true> = Check;

/** Fails to compile when this package and the Iris UI blocks drift apart. */
export type Seam = [
	Assert<Same<iris.AuthProvider, fork.AuthProvider>>,
	Assert<Same<iris.AuthAccount, fork.AuthAccount>>,
	Assert<Same<iris.SecondFactorMethod, fork.SecondFactorMethod>>,
	Assert<Same<iris.IdentityWay, fork.IdentityWay>>,
	Assert<Same<iris.AuthResult, fork.AuthResult>>,
	Assert<Same<iris.SignUpResult, fork.SignUpResult>>,
	Assert<Same<iris.DeleteAccountResult, fork.DeleteAccountResult>>,
	Assert<Same<TwoFactorMethod, ForkTwoFactorMethod>>,
	Assert<Same<iris.FieldError, fork.FieldError>>,
	Assert<Same<SsoConnectionField, ForkSsoConnectionField>>,
	Assert<Same<ScimTokenField, ForkScimTokenField>>,
	Assert<Fits<SignInHandlers, SignInProps>>,
	// LoginCentered has no password step: it takes these of SignIn's handlers.
	Assert<
		Fits<
			Pick<
				SignInHandlers,
				"onSendCode" | "onVerifyCode" | "onPasskey" | "onProvider" | "onSignOut"
			>,
			LoginCenteredProps
		>
	>,
	Assert<Fits<SignUpHandlers, SignupFormProps>>,
	Assert<Fits<ResetPasswordHandlers, ResetPasswordProps>>,
	Assert<
		Fits<
			OrganizationSwitcherData & OrganizationSwitcherHandlers,
			OrganizationSwitcherProps
		>
	>,
	Assert<
		Fits<AccountProfileData & AccountProfileHandlers, AccountProfileProps>
	>,
	Assert<
		Fits<AccountSecurityData & AccountSecurityHandlers, AccountSecurityProps>
	>,
	Assert<
		Fits<
			OrganizationMembersData & OrganizationMembersHandlers,
			OrganizationMembersProps
		>
	>,
	Assert<
		Fits<SsoConnectionsData & SsoConnectionsHandlers, SsoConnectionsProps>
	>,
	Assert<Fits<ScimTokensData & ScimTokensHandlers, ScimTokensProps>>,
	Assert<Fits<AuditLogHandlers, AuditLogProps>>,
];

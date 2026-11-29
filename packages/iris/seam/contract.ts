import type * as iris from "@/lib/auth-flow";
import type { AccountProfileProps } from "@/registry/blocks/account-profile/account-profile";
import type {
	AccountSecurityProps,
	TwoFactorMethod,
} from "@/registry/blocks/account-security/account-security";
import type { LoginCenteredProps } from "@/registry/blocks/login-centered/login-centered";
import type { OrganizationMembersProps } from "@/registry/blocks/organization-members/organization-members";
import type { ResetPasswordProps } from "@/registry/blocks/reset-password/reset-password";
import type { SignInProps } from "@/registry/blocks/sign-in/sign-in";
import type { SignupFormProps } from "@/registry/blocks/signup-form/signup-form";
import type { OrganizationSwitcherProps } from "@/registry/components/organization-switcher/organization-switcher";
import type {
	AccountProfileData,
	AccountProfileHandlers,
	AccountSecurityData,
	AccountSecurityHandlers,
	TwoFactorMethod as ForkTwoFactorMethod,
	OrganizationMembersData,
	OrganizationMembersHandlers,
	OrganizationSwitcherData,
	OrganizationSwitcherHandlers,
	ResetPasswordHandlers,
	SignInHandlers,
	SignUpHandlers,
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
];

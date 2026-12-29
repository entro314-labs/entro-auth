import type { TranslationDictionary } from "../types";

/**
 * Korean translations
 */
export const ko: TranslationDictionary = {
	USER_NOT_FOUND: "사용자를 찾을 수 없습니다",
	FAILED_TO_CREATE_USER: "사용자 생성에 실패했습니다",
	FAILED_TO_CREATE_SESSION: "세션 생성에 실패했습니다",
	FAILED_TO_UPDATE_USER: "사용자 업데이트에 실패했습니다",
	FAILED_TO_DELETE_USER: "사용자 삭제에 실패했습니다",
	FAILED_TO_GET_SESSION: "세션을 가져오는 데 실패했습니다",
	INVALID_PASSWORD: "유효하지 않은 비밀번호",
	INVALID_EMAIL: "유효하지 않은 이메일",
	INVALID_EMAIL_OR_PASSWORD: "유효하지 않은 이메일 또는 비밀번호",
	INVALID_USER: "유효하지 않은 사용자",
	SOCIAL_ACCOUNT_ALREADY_LINKED: "소셜 계정이 이미 연결되어 있습니다",
	PROVIDER_NOT_FOUND: "제공자를 찾을 수 없습니다",
	INVALID_TOKEN: "유효하지 않은 토큰",
	TOKEN_EXPIRED: "토큰이 만료되었습니다",
	FAILED_TO_GET_USER_INFO: "사용자 정보를 가져오는 데 실패했습니다",
	USER_EMAIL_NOT_FOUND: "사용자 이메일을 찾을 수 없습니다",
	EMAIL_NOT_VERIFIED: "이메일이 인증되지 않았습니다",
	PASSWORD_TOO_SHORT: "비밀번호가 너무 짧습니다",
	PASSWORD_TOO_LONG: "비밀번호가 너무 깁니다",
	USER_ALREADY_EXISTS: "사용자가 이미 존재합니다",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
		"사용자가 이미 존재합니다. 다른 이메일을 사용해 주세요.",
	EMAIL_CAN_NOT_BE_UPDATED: "이메일을 업데이트할 수 없습니다",
	CREDENTIAL_ACCOUNT_NOT_FOUND: "자격 증명 계정을 찾을 수 없습니다",
	SESSION_EXPIRED:
		"세션이 만료되었습니다. 이 작업을 수행하려면 다시 인증해 주세요.",
	FAILED_TO_UNLINK_LAST_ACCOUNT: "마지막 계정의 연결을 해제할 수 없습니다",
	ACCOUNT_NOT_FOUND: "계정을 찾을 수 없습니다",
	USER_ALREADY_HAS_PASSWORD:
		"사용자에게 이미 비밀번호가 있습니다. 계정을 삭제하려면 비밀번호를 제공해 주세요.",
	VERIFICATION_EMAIL_NOT_ENABLED: "인증 이메일이 활성화되지 않았습니다",
	EMAIL_ALREADY_VERIFIED: "이메일이 이미 인증되었습니다",
	EMAIL_MISMATCH: "이메일이 일치하지 않습니다",
	SESSION_NOT_FRESH: "세션이 최신 상태가 아닙니다",
	LINKED_ACCOUNT_ALREADY_EXISTS: "연결된 계정이 이미 존재합니다",
	VALIDATION_ERROR: "유효성 검사 오류",
	MISSING_FIELD: "이 필드는 필수입니다",
	PASSWORD_ALREADY_SET: "사용자에게 이미 비밀번호가 설정되어 있습니다",
	ID_TOKEN_NOT_SUPPORTED: "id_token은 지원되지 않습니다",
	INVALID_ID_TOKEN_NONCE:
		"id_token nonce가 없거나, 만료되었거나, 알 수 없습니다",
	ID_TOKEN_NONCE_NOT_ENABLED:
		"이 제공자에서는 id_token nonce 발급이 사용 설정되어 있지 않습니다",
	CHANGE_EMAIL_DISABLED: "이메일 변경이 사용 중지되어 있습니다",
	CROSS_SITE_NAVIGATION_LOGIN_BLOCKED:
		"교차 사이트 탐색을 통한 로그인이 차단되었습니다. 이 요청은 CSRF 공격으로 보입니다.",
	INVALID_ORIGIN: "유효하지 않은 출처",
	INVALID_CALLBACK_URL: "유효하지 않은 callbackURL",
	INVALID_REDIRECT_URL: "유효하지 않은 redirectURL",
	INVALID_ERROR_CALLBACK_URL: "유효하지 않은 errorCallbackURL",
	INVALID_NEW_USER_CALLBACK_URL: "유효하지 않은 newUserCallbackURL",
	MISSING_OR_NULL_ORIGIN: "Origin이 없거나 null입니다",
	CALLBACK_URL_REQUIRED: "callbackURL은 필수입니다",
	FAILED_TO_CREATE_VERIFICATION: "검증 정보를 생성할 수 없습니다",
	FIELD_NOT_ALLOWED: "설정할 수 없는 필드입니다",
	ASYNC_VALIDATION_NOT_SUPPORTED: "비동기 유효성 검사는 지원되지 않습니다",
	METHOD_NOT_ALLOWED_DEFER_SESSION_REQUIRED:
		"POST 메서드를 사용하려면 세션 설정에서 deferSessionRefresh를 사용 설정해야 합니다",
	BODY_MUST_BE_AN_OBJECT: "본문은 객체여야 합니다",
	TOO_MANY_REQUESTS: "요청이 너무 많습니다. 나중에 다시 시도해 주세요.",
	// Email OTP plugin
	OTP_EXPIRED: "코드가 만료되었습니다",
	INVALID_OTP: "코드가 올바르지 않습니다",
	TOO_MANY_ATTEMPTS: "시도 횟수가 너무 많습니다",
	SEND_VERIFICATION_NOT_IMPLEMENTED:
		"인증 이메일 발송이 설정되어 있지 않습니다",
	INVALID_OTP_TYPE: "코드 유형이 올바르지 않습니다",
	OTP_IS_HASHED: "코드는 해시로 저장되어 일반 텍스트로 반환할 수 없습니다",
	CHANGE_EMAIL_WITH_OTP_DISABLED:
		"코드를 이용한 이메일 변경이 사용 중지되어 있습니다",
	EMAIL_IS_THE_SAME: "이메일이 동일합니다",
	CURRENT_EMAIL_OTP_REQUIRED: "현재 이메일을 확인하려면 코드가 필요합니다",
	EMAIL_ALREADY_IN_USE: "이미 사용 중인 이메일입니다",
	OTP_VERIFICATION_FAILED: "코드를 확인할 수 없습니다",
	// Two-factor plugin
	OTP_NOT_ENABLED: "일회용 코드가 사용 설정되어 있지 않습니다",
	OTP_NOT_CONFIGURED: "일회용 코드를 사용할 수 없습니다",
	OTP_HAS_EXPIRED: "코드가 만료되었습니다",
	TOTP_NOT_ENABLED: "인증 앱이 사용 설정되어 있지 않습니다",
	TOTP_ALREADY_ENABLED: "인증 앱이 이미 사용 설정되어 있습니다",
	TOTP_NOT_CONFIGURED: "인증 앱을 사용할 수 없습니다",
	PASSKEY_NOT_CONFIGURED: "패스키를 두 번째 인증 수단으로 사용할 수 없습니다",
	PASSKEY_NOT_REGISTERED: "먼저 패스키를 등록해 주세요",
	SETUP_ALREADY_STARTED:
		"다른 2단계 인증 설정이 동시에 시작되었습니다. 다시 시작해 주세요.",
	SECOND_FACTOR_CHANGE_IN_PROGRESS:
		"이 계정의 패스키 또는 2단계 인증에 대한 다른 변경이 아직 끝나지 않았습니다. 다시 시도해 주세요.",
	SECOND_FACTOR_CHANGE_TIMED_OUT:
		"2단계 인증 변경이 너무 오래 걸려 중단되었습니다. 사용 설정 여부를 확인한 후 다시 시작해 주세요.",
	TWO_FACTOR_NOT_ENABLED: "2단계 인증이 사용 설정되어 있지 않습니다",
	BACKUP_CODES_NOT_ENABLED: "백업 코드가 사용 설정되어 있지 않습니다",
	INVALID_BACKUP_CODE: "백업 코드가 올바르지 않습니다",
	INVALID_CODE: "코드가 올바르지 않습니다",
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE:
		"시도 횟수가 너무 많습니다. 새 코드를 요청해 주세요.",
	ACCOUNT_TEMPORARILY_LOCKED:
		"인증 실패 횟수가 너무 많습니다. 계정이 일시적으로 잠겼습니다. 나중에 다시 시도해 주세요.",
	INVALID_TWO_FACTOR_COOKIE:
		"로그인 단계가 더 이상 유효하지 않습니다. 다시 로그인해 주세요.",
	FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE:
		"2단계 인증 요청을 무효화하지 못했습니다",
	SECOND_FACTOR_REQUIRED:
		"이 계정은 2단계 인증이 사용 설정되어 있습니다. 대신 두 번째 단계의 코드로 확인해 주세요.",
	PROVIDER_NOT_LINKED:
		"이 로그인 방법은 계정에 연결되어 있지 않습니다. 다른 방법으로 로그인한 다음 계정에서 연결해 주세요.",
	// Organization plugin
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION:
		"새 조직을 생성할 권한이 없습니다",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS:
		"최대 조직 수에 도달했습니다",
	ORGANIZATION_ALREADY_EXISTS: "조직이 이미 존재합니다",
	ORGANIZATION_SLUG_ALREADY_TAKEN: "조직 슬러그가 이미 사용 중입니다",
	ORGANIZATION_NOT_FOUND: "조직을 찾을 수 없습니다",
	ORGANIZATION_DELETION_DISABLED: "조직 삭제가 비활성화되어 있습니다",
	USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION: "사용자가 조직의 멤버가 아닙니다",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_ORGANIZATION:
		"이 조직을 업데이트할 권한이 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_ORGANIZATION:
		"이 조직을 삭제할 권한이 없습니다",
	NO_ACTIVE_ORGANIZATION: "활성 조직이 없습니다",
	USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION:
		"사용자가 이미 이 조직의 멤버입니다",
	MEMBER_NOT_FOUND: "멤버를 찾을 수 없습니다",
	ROLE_NOT_FOUND: "역할을 찾을 수 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM: "새 팀을 생성할 권한이 없습니다",
	TEAM_ALREADY_EXISTS: "팀이 이미 존재합니다",
	TEAM_NOT_FOUND: "팀을 찾을 수 없습니다",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
		"유일한 소유자는 조직을 떠날 수 없습니다",
	YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION:
		"조직의 유일한 소유자입니다. 계정을 삭제하기 전에 조직에 소유자가 없어져도 되는지 확인하세요",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER:
		"소유자를 남기지 않고는 조직을 떠날 수 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER: "이 멤버를 삭제할 권한이 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION:
		"이 조직에 사용자를 초대할 권한이 없습니다",
	USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
		"사용자가 이미 이 조직에 초대되었습니다",
	INVITATION_NOT_FOUND: "초대를 찾을 수 없습니다",
	YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION: "이 초대의 수신자가 아닙니다",
	EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
		"초대를 수락하거나 거절하려면 먼저 이메일 인증이 필요합니다",
	EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
		"세션 이메일에 대한 초대를 보거나 목록을 조회하려면 이메일 인증이 필요합니다",
	YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION:
		"이 초대를 취소할 권한이 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_LIST_INVITATIONS:
		"이 조직의 초대 목록을 조회할 권한이 없습니다",
	INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION:
		"초대한 사용자가 더 이상 조직의 멤버가 아닙니다",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE:
		"이 역할로 사용자를 초대할 권한이 없습니다",
	FAILED_TO_RETRIEVE_INVITATION: "초대를 가져오는 데 실패했습니다",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS: "최대 팀 수에 도달했습니다",
	UNABLE_TO_REMOVE_LAST_TEAM: "마지막 팀은 삭제할 수 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER:
		"이 멤버를 업데이트할 권한이 없습니다",
	ORGANIZATION_MEMBERSHIP_LIMIT_REACHED: "조직 멤버 수 한도에 도달했습니다",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION:
		"이 조직에서 팀을 생성할 권한이 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_TEAMS_IN_THIS_ORGANIZATION:
		"이 조직에서 팀을 삭제할 권한이 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_TEAM: "이 팀을 업데이트할 권한이 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_TEAM: "이 팀을 삭제할 권한이 없습니다",
	INVITATION_LIMIT_REACHED: "초대 한도에 도달했습니다",
	INVITATION_EMAIL_NOT_SENT:
		"초대 이메일을 보낼 수 없어 아무도 초대되지 않았습니다",
	TEAM_MEMBER_LIMIT_REACHED: "팀 멤버 수 한도에 도달했습니다",
	USER_IS_NOT_A_MEMBER_OF_THE_TEAM: "사용자가 팀의 멤버가 아닙니다",
	YOU_CAN_NOT_ACCESS_THE_MEMBERS_OF_THIS_TEAM:
		"이 팀의 멤버 목록을 조회할 권한이 없습니다",
	YOU_DO_NOT_HAVE_AN_ACTIVE_TEAM: "활성 팀이 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM_MEMBER:
		"새 멤버를 생성할 권한이 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_REMOVE_A_TEAM_MEMBER:
		"팀 멤버를 삭제할 권한이 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_ACCESS_THIS_ORGANIZATION:
		"소유자로서 이 조직에 접근할 권한이 없습니다",
	YOU_ARE_NOT_A_MEMBER_OF_THIS_ORGANIZATION: "이 조직의 멤버가 아닙니다",
	MISSING_AC_INSTANCE:
		"동적 접근 제어를 사용하려면 서버 인증 플러그인에 미리 정의된 ac 인스턴스가 필요합니다. 자세한 내용은 서버 로그를 확인해 주세요",
	YOU_MUST_BE_IN_AN_ORGANIZATION_TO_CREATE_A_ROLE:
		"역할을 생성하려면 조직에 속해 있어야 합니다",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_ROLE: "역할을 생성할 권한이 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_A_ROLE: "역할을 업데이트할 권한이 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_A_ROLE: "역할을 삭제할 권한이 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_READ_A_ROLE: "역할을 읽을 권한이 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_LIST_A_ROLE: "역할 목록을 조회할 권한이 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_GET_A_ROLE: "역할을 가져올 권한이 없습니다",
	TOO_MANY_ROLES: "이 조직에 역할이 너무 많습니다",
	TOO_MANY_MEMBER_ROLES: "이 멤버에게 할당된 역할이 너무 많습니다",
	PERMISSION_CHECK_LIMIT_EXCEEDED:
		"한 번의 확인에서 요청한 권한이 너무 많습니다",
	INVALID_PERMISSION_REQUEST: "권한 확인 요청이 올바르지 않습니다",
	INVALID_RESOURCE: "제공된 권한에 유효하지 않은 리소스가 포함되어 있습니다",
	ROLE_NAME_IS_ALREADY_TAKEN: "해당 역할 이름은 이미 사용 중입니다",
	INVALID_ROLE_NAME: "역할 이름이 유효하지 않습니다",
	CANNOT_DELETE_A_PRE_DEFINED_ROLE: "미리 정의된 역할은 삭제할 수 없습니다",
	ROLE_IS_ASSIGNED_TO_MEMBERS:
		"멤버에게 할당된 역할은 삭제할 수 없습니다. 먼저 멤버를 다른 역할로 다시 할당해 주세요",
	INVALID_TEAM_ID: "팀 ID에 예약된 문자가 포함되어 있습니다",
	// Admin plugin
	YOU_CANNOT_BAN_YOURSELF: "자기 자신을 차단할 수 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE:
		"사용자의 역할을 변경할 권한이 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_USERS: "사용자를 생성할 권한이 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS: "사용자 목록을 조회할 권한이 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS_SESSIONS:
		"사용자의 세션 목록을 조회할 권한이 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_BAN_USERS: "사용자를 차단할 권한이 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_IMPERSONATE_USERS: "사용자로 가장할 권한이 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_REVOKE_USERS_SESSIONS:
		"사용자의 세션을 취소할 권한이 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_USERS: "사용자를 삭제할 권한이 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PASSWORD:
		"사용자의 비밀번호를 설정할 권한이 없습니다",
	BANNED_USER: "이 애플리케이션에서 차단되었습니다",
	YOU_ARE_NOT_ALLOWED_TO_GET_USER: "사용자를 가져올 권한이 없습니다",
	NO_DATA_TO_UPDATE: "업데이트할 데이터가 없습니다",
	TWO_FACTOR_CLAIM_CANNOT_BE_UPDATED:
		"계정의 2단계 인증 잠금은 설정할 수 없습니다",
	TWO_FACTOR_ENABLED_MUST_BE_A_BOOLEAN:
		"twoFactorEnabled는 true 또는 false여야 합니다",
	TWO_FACTOR_NEEDS_A_SECOND_STEP:
		"이 계정에는 두 번째 단계에 사용할 수단이 없습니다. 2단계 인증은 계정에서 직접 사용 설정하거나, 전송되는 코드 또는 패스키가 필요합니다.",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_USERS: "사용자를 업데이트할 권한이 없습니다",
	YOU_CANNOT_REMOVE_YOURSELF: "자기 자신을 삭제할 수 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_SET_NON_EXISTENT_VALUE:
		"존재하지 않는 역할 값을 설정할 권한이 없습니다",
	YOU_CANNOT_IMPERSONATE_ADMINS: "관리자로 가장할 수 없습니다",
	INVALID_ROLE_TYPE: "유효하지 않은 역할 유형",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_EMAIL:
		"사용자의 이메일을 업데이트할 권한이 없습니다",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PHONE_NUMBER:
		"사용자의 전화번호를 업데이트할 권한이 없습니다",
	PASSWORD_CANNOT_BE_UPDATED_VIA_UPDATE_USER:
		"update-user로는 비밀번호를 업데이트할 수 없습니다. 대신 set-user-password 엔드포인트를 사용해 주세요",
	USER_ID_CANNOT_BE_UPDATED: "사용자 ID는 업데이트할 수 없습니다",
	// Phone number plugin
	INVALID_PHONE_NUMBER: "유효하지 않은 전화번호",
	PHONE_NUMBER_EXIST: "전화번호가 이미 존재합니다",
	PHONE_NUMBER_NOT_EXIST: "등록되지 않은 전화번호입니다",
	INVALID_PHONE_NUMBER_OR_PASSWORD: "유효하지 않은 전화번호 또는 비밀번호",
	UNEXPECTED_ERROR: "예기치 않은 오류",
	OTP_NOT_FOUND: "OTP를 찾을 수 없습니다",
	PHONE_NUMBER_NOT_VERIFIED: "전화번호가 인증되지 않았습니다",
	PHONE_NUMBER_PENDING_VERIFICATION: "전화번호에는 계정 소유 증명이 필요합니다",
	PHONE_NUMBER_CANNOT_BE_UPDATED: "전화번호를 업데이트할 수 없습니다",
	PHONE_NUMBER_CANNOT_BE_SET: "전화번호는 인증을 통해서만 설정할 수 있습니다",
	SEND_OTP_NOT_IMPLEMENTED: "sendOTP가 구현되지 않았습니다",
	// Username plugin
	INVALID_USERNAME_OR_PASSWORD: "유효하지 않은 사용자 이름 또는 비밀번호",
	USERNAME_IS_ALREADY_TAKEN:
		"이미 사용 중인 사용자 이름입니다. 다른 이름을 사용해 주세요.",
	USERNAME_TOO_SHORT: "사용자 이름이 너무 짧습니다",
	USERNAME_TOO_LONG: "사용자 이름이 너무 깁니다",
	INVALID_USERNAME: "사용자 이름이 유효하지 않습니다",
	INVALID_DISPLAY_USERNAME: "표시 사용자 이름이 유효하지 않습니다",
	USERNAME_IS_IMMUTABLE: "사용자 이름을 업데이트할 수 없습니다",
	// Waitlist plugin
	INVITATION_REQUIRED: "가입하려면 초대가 필요합니다",
	INVALID_INVITATION: "초대가 유효하지 않거나 만료되었습니다",
	NOT_ALLOWED_TO_MANAGE_WAITLIST: "대기자 명단을 관리할 권한이 없습니다",
	// Audit log plugin
	NOT_ALLOWED_TO_READ_AUDIT_LOG: "이 감사 로그 항목을 읽을 권한이 없습니다",
	// Passkey plugin
	ORIGIN_NOT_CONFIGURED:
		"패스키 출처가 설정되어 있지 않습니다. 패스키 플러그인의 `origin` 옵션을 설정하거나 `baseURL`을 구성해 주세요.",
	CHALLENGE_NOT_FOUND: "챌린지를 찾을 수 없습니다",
	SIGN_IN_DISABLED: "패스키만으로 로그인하는 기능은 사용 중지되어 있습니다",
	SETUP_NOT_STARTED: "완료를 기다리는 패스키 2단계 인증 설정이 없습니다.",
	USER_VERIFICATION_REQUIRED:
		"이 계정은 2단계 인증이 사용 설정되어 있습니다. 비밀번호로 로그인하거나, PIN, 지문 또는 얼굴을 확인하는 패스키로 로그인해 주세요.",
	PASSKEY_REMOVAL_PENDING:
		"이 계정의 패스키 하나가 삭제되는 중이며, 데이터베이스에서 아직 확인되지 않았습니다. 이 패스키는 더 이상 계정의 패스키로 인정되지 않습니다. 완료될 때까지 다른 패스키를 삭제할 수 없으므로 해당 삭제를 다시 요청해 주세요.",
	PASSKEY_NOT_REMOVED: "패스키를 삭제할 수 없습니다. 변경된 내용은 없습니다.",
	ONLY_SECOND_FACTOR:
		"이 패스키는 계정의 유일한 두 번째 인증 수단입니다. 삭제하기 전에 다른 인증 수단을 추가하거나 2단계 인증을 사용 중지해 주세요.",
	YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY:
		"이 패스키를 등록할 권한이 없습니다",
	FAILED_TO_VERIFY_REGISTRATION: "등록 검증에 실패했습니다",
	PASSKEY_NOT_FOUND: "패스키를 찾을 수 없습니다",
	AUTHENTICATION_FAILED: "인증에 실패했습니다",
	UNABLE_TO_CREATE_SESSION: "세션을 생성할 수 없습니다",
	FAILED_TO_UPDATE_PASSKEY: "패스키 업데이트에 실패했습니다",
	PREVIOUSLY_REGISTERED: "이미 등록되어 있습니다",
	REGISTRATION_CANCELLED: "등록이 취소되었습니다",
	AUTH_CANCELLED: "인증이 취소되었습니다",
	UNKNOWN_ERROR: "문제가 발생했습니다",
	SESSION_REQUIRED: "패스키를 등록하려면 인증된 세션이 필요합니다",
	RESOLVE_USER_REQUIRED:
		"requireSession이 false인 경우 패스키를 등록하려면 인증된 세션 또는 resolveUser 콜백이 필요합니다",
	RESOLVED_USER_INVALID: "조회된 사용자가 유효하지 않습니다",
	// Anonymous plugin
	INVALID_EMAIL_FORMAT: "이메일이 유효한 형식으로 생성되지 않았습니다",
	COULD_NOT_CREATE_SESSION: "세션을 생성하지 못했습니다",
	ANONYMOUS_USERS_CANNOT_SIGN_IN_AGAIN_ANONYMOUSLY:
		"익명 사용자는 다시 익명으로 로그인할 수 없습니다",
	FAILED_TO_DELETE_ANONYMOUS_USER: "익명 사용자 삭제에 실패했습니다",
	FAILED_TO_DELETE_ANONYMOUS_USER_SESSIONS:
		"익명 사용자 세션 삭제에 실패했습니다",
	USER_IS_NOT_ANONYMOUS: "사용자가 익명이 아닙니다",
	DELETE_ANONYMOUS_USER_DISABLED: "익명 사용자 삭제가 사용 중지되어 있습니다",
	// Multi-session plugin
	INVALID_SESSION_TOKEN: "유효하지 않은 세션 토큰",
	// Generic OAuth plugin
	INVALID_OAUTH_CONFIGURATION: "유효하지 않은 OAuth 설정",
	TOKEN_URL_NOT_FOUND:
		"유효하지 않은 OAuth 설정입니다. 토큰 URL을 찾을 수 없습니다.",
	PUSHED_AUTHORIZATION_REQUEST_FAILED: "푸시된 인가 요청이 실패했습니다",
	USER_INFO_SUBJECT_MISMATCH:
		"UserInfo 응답과 ID 토큰이 서로 다른 사용자를 가리킵니다",
	// Device authorization plugin
	INVALID_DEVICE_CODE: "유효하지 않은 기기 코드",
	EXPIRED_DEVICE_CODE: "기기 코드가 만료되었습니다",
	EXPIRED_USER_CODE: "사용자 코드가 만료되었습니다",
	AUTHORIZATION_PENDING: "인가 대기 중입니다",
	ACCESS_DENIED: "접근이 거부되었습니다",
	INVALID_USER_CODE: "유효하지 않은 사용자 코드",
	DEVICE_CODE_ALREADY_PROCESSED: "기기 코드가 이미 처리되었습니다",
	DEVICE_CODE_NOT_CLAIMED:
		"기기 코드가 아직 검증 세션에 연결되지 않았으므로, 승인하거나 거부하기 전에 로그인한 상태에서 `user_code`와 함께 `GET /device`를 호출해 주세요",
	POLLING_TOO_FREQUENTLY: "폴링이 너무 잦습니다",
	INVALID_DEVICE_CODE_STATUS: "유효하지 않은 기기 코드 상태",
	AUTHENTICATION_REQUIRED: "인증이 필요합니다",
	// Captcha plugin
	VERIFICATION_FAILED: "Captcha 검증에 실패했습니다",
	MISSING_RESPONSE: "CAPTCHA 응답이 없습니다",
	// OAuth popup plugin
	POPUP_SIGN_IN_FAILED: "팝업 로그인에 실패했습니다",
	POPUP_BLOCKED: "브라우저가 로그인 팝업을 차단했습니다",
	POPUP_CLOSED: "로그인 팝업이 완료되기 전에 닫혔습니다",
	POPUP_TIMEOUT: "로그인 팝업 시간이 초과되었습니다",
	// Have I Been Pwned plugin
	PASSWORD_COMPROMISED:
		"입력하신 비밀번호는 유출된 적이 있습니다. 다른 비밀번호를 선택해 주세요.",
	// API key plugin
	INVALID_METADATA_TYPE: "metadata는 객체 또는 undefined여야 합니다",
	REFILL_AMOUNT_AND_INTERVAL_REQUIRED:
		"refillInterval을 지정하는 경우 refillAmount는 필수입니다",
	REFILL_INTERVAL_AND_AMOUNT_REQUIRED:
		"refillAmount를 지정하는 경우 refillInterval은 필수입니다",
	USER_BANNED: "사용자가 차단되었습니다",
	UNAUTHORIZED_SESSION: "권한이 없거나 유효하지 않은 세션",
	KEY_NOT_FOUND: "API 키를 찾을 수 없습니다",
	KEY_DISABLED: "API 키가 사용 중지되어 있습니다",
	KEY_EXPIRED: "API 키가 만료되었습니다",
	USAGE_EXCEEDED: "API 키가 사용 한도에 도달했습니다",
	KEY_NOT_RECOVERABLE: "API 키는 복구할 수 없습니다",
	EXPIRES_IN_IS_TOO_SMALL: "expiresIn이 미리 정의된 최솟값보다 작습니다.",
	EXPIRES_IN_IS_TOO_LARGE: "expiresIn이 미리 정의된 최댓값보다 큽니다.",
	INVALID_REMAINING: "남은 횟수가 너무 크거나 너무 작습니다.",
	INVALID_PREFIX_LENGTH: "접두사 길이가 너무 길거나 너무 짧습니다.",
	INVALID_NAME_LENGTH: "이름 길이가 너무 길거나 너무 짧습니다.",
	METADATA_DISABLED: "metadata가 사용 중지되어 있습니다.",
	RATE_LIMIT_EXCEEDED: "속도 제한을 초과했습니다.",
	RATE_LIMITED: "속도 제한을 초과했습니다.",
	NO_VALUES_TO_UPDATE: "업데이트할 값이 없습니다.",
	KEY_DISABLED_EXPIRATION: "사용자 지정 키 만료 값이 사용 중지되어 있습니다.",
	INVALID_API_KEY: "유효하지 않은 API 키입니다.",
	INVALID_USER_ID_FROM_API_KEY: "API 키의 사용자 ID가 유효하지 않습니다.",
	INVALID_REFERENCE_ID_FROM_API_KEY: "API 키의 참조 ID가 유효하지 않습니다.",
	INVALID_API_KEY_GETTER_RETURN_TYPE:
		"API 키 게터가 유효하지 않은 키 유형을 반환했습니다. string이어야 합니다.",
	SERVER_ONLY_PROPERTY:
		"설정하려는 속성은 서버 인증 인스턴스에서만 설정할 수 있습니다.",
	FAILED_TO_UPDATE_API_KEY: "API 키 업데이트에 실패했습니다",
	NAME_REQUIRED: "API 키 이름은 필수입니다.",
	ORGANIZATION_ID_REQUIRED: "조직 소유 API 키에는 조직 ID가 필수입니다.",
	USER_NOT_MEMBER_OF_ORGANIZATION: "이 API 키를 소유한 조직의 멤버가 아닙니다.",
	INSUFFICIENT_API_KEY_PERMISSIONS:
		"조직 API 키에 대해 이 작업을 수행할 권한이 없습니다.",
	NO_DEFAULT_API_KEY_CONFIGURATION_FOUND:
		"기본 api-key 설정을 찾을 수 없습니다.",
	ORGANIZATION_PLUGIN_REQUIRED:
		"조직 소유 API 키에는 조직 플러그인이 필요합니다. 조직 플러그인을 설치하고 설정해 주세요.",
	// CIBA plugin
	INVALID_SCOPE: "요청한 스코프에 'openid'가 포함되어야 합니다",
	RESOURCE_DROPS_OPENID: "요청한 리소스는 'openid' 스코프를 허용하지 않습니다",
	UNAPPROVED_RESOURCE: "요청한 리소스가 이 요청에 대해 승인되지 않았습니다",
	INVALID_BINDING_MESSAGE: "binding_message는 일반 텍스트여야 합니다",
	UNKNOWN_USER_ID: "힌트로 식별된 사용자를 찾을 수 없습니다",
	EXACTLY_ONE_HINT:
		"login_hint, id_token_hint, login_hint_token 중 정확히 하나가 필요합니다",
	UNSUPPORTED_HINT: "login_hint만 지원됩니다",
	UNSUPPORTED_DELIVERY_MODE:
		"클라이언트가 이 서버에서 지원하는 전달 모드로 등록되어 있지 않습니다",
	NOTIFICATION_TOKEN_REQUIRED:
		"ping 전달에는 client_notification_token이 필수입니다",
	INVALID_AUTH_REQ_ID: "auth_req_id가 유효하지 않거나 이미 사용되었습니다",
	EXPIRED_AUTH_REQ_ID: "auth_req_id가 만료되었습니다",
	UNKNOWN_REQUEST:
		"이 로그인 요청은 유효하지 않거나, 만료되었거나, 다른 계정으로 전송되었습니다",
	SCOPE_NOT_REQUESTED: "승인된 스코프는 요청한 스코프에 포함되어야 합니다",
	INVALID_AUTHORIZATION_DETAILS:
		"authorization_details의 형식이 잘못되었거나, 지원되지 않는 유형이거나, 해당 유형에 유효하지 않습니다",
	AUTHORIZATION_DETAILS_ON_POLL:
		"토큰 엔드포인트를 폴링할 때는 authorization_details가 허용되지 않습니다",
	INVALID_ACTOR: "이 요청의 액터는 유효한 RFC 8693 act 클레임이 아닙니다",
	UNSUPPORTED_ACR:
		'acr 값(명시되지 않은 경우 "0")이 제공자의 acrValuesSupported에 없습니다',
	// SSO plugin
	SINGLE_LOGOUT_NOT_ENABLED: "싱글 로그아웃이 사용 설정되어 있지 않습니다",
	INVALID_LOGOUT_RESPONSE: "유효하지 않은 LogoutResponse",
	INVALID_LOGOUT_REQUEST: "유효하지 않은 LogoutRequest",
	LOGOUT_FAILED_AT_IDP: "IdP에서 로그아웃에 실패했습니다",
	IDP_SLO_NOT_SUPPORTED: "IdP가 싱글 로그아웃 서비스를 지원하지 않습니다",
	SAML_PROVIDER_NOT_FOUND: "SAML 제공자를 찾을 수 없습니다",
	CERT_SOURCE_MISSING:
		"samlConfig에는 서명 인증서(cert 또는 idpMetadata.cert) 또는 idpMetadata.metadata XML 문서가 필요합니다.",
	// SSO: provider registration and domain verification
	DOMAIN_VERIFIED: "도메인이 이미 확인되었습니다",
	IDENTIFIER_TOO_LONG: "확인 식별자가 DNS 레이블 한도인 63자를 초과합니다",
	NO_PENDING_VERIFICATION: "대기 중인 도메인 확인이 없습니다",
	DOMAIN_VERIFICATION_FAILED:
		"도메인 소유권을 확인할 수 없습니다. 나중에 다시 시도하세요",
	INVALID_DOMAIN: "도메인이 올바르지 않습니다",
	SSO_PROVIDER_CHANGED:
		"요청을 처리하는 동안 SSO 공급자가 변경되었습니다. 공급자를 다시 불러온 뒤 다시 시도하세요",
	SSO_PROVIDER_MUTATION_REJECTED: "SSO 공급자 변경은 허용되지 않습니다",
	SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH:
		"SAML 서비스 공급자 메타데이터는 서명된 어설션을 요구해야 합니다",
	SAML_INVALID_SP_METADATA: "SAML 서비스 공급자 메타데이터가 올바르지 않습니다",
	// SSO: managing a provider, and what a callback sends on as `error=`
	SSO_PROVIDER_REGISTRATION_DISABLED: "SSO 공급자 등록이 비활성화되어 있습니다",
	SSO_PROVIDER_LIMIT_REACHED: "SSO 공급자 최대 개수에 도달했습니다",
	SSO_NOT_AN_ORGANIZATION_MEMBER: "이 조직의 구성원이 아닙니다",
	SSO_ORGANIZATION_ADMIN_REQUIRED:
		"SSO 공급자를 등록하려면 조직의 소유자 또는 관리자여야 합니다",
	SSO_PROVIDER_ID_RESERVED:
		"이 공급자 ID는 예약되어 있어 SSO 공급자에 사용할 수 없습니다",
	SSO_PROVIDER_ALREADY_EXISTS: "이 공급자 ID를 가진 SSO 공급자가 이미 있습니다",
	SSO_PROVIDER_NOT_FOUND: "SSO 공급자를 찾을 수 없습니다",
	SSO_DOMAIN_NOT_VERIFIED: "공급자의 도메인이 확인되지 않았습니다",
	SSO_INVALID_PROVIDER: "SSO 공급자가 올바르지 않습니다",
	SSO_PROVIDER_PRIVATE_ADDRESS:
		"이 SSO 공급자는 사설 네트워크에 있어 사용할 수 없습니다",
	SSO_PROVIDER_ORIGIN_NOT_ALLOWED:
		"이 SSO 공급자에는 허용된 주소 목록에 없는 주소가 있습니다",
	SSO_PROVIDER_ACCESS_DENIED: "이 공급자에 접근할 권한이 없습니다",
	SSO_PROVIDER_HAS_LINKED_ACCOUNTS:
		"연결된 계정이 있는 동안에는 SSO 공급자의 식별 필드를 변경할 수 없습니다",
	MISSING_USER_INFO: "ID 공급자가 사용자 ID나 이메일 주소를 보내지 않았습니다",
	SSO_PROFILE_MAPPING_FAILED: "SSO 프로필을 매핑할 수 없습니다",
	SSO_USER_RESOLUTION_FAILED: "SSO 사용자를 확인할 수 없습니다",
	// SIWE plugin
	SIWE_INVALID_NONCE:
		"SIWE getNonce는 ERC-4361 nonce(영숫자 8~250자)를 반환해야 합니다.",
	UNAUTHORIZED_SIWE_MESSAGE_MISMATCH:
		"권한 없음: SIWE 메시지가 예상한 nonce, 도메인, 주소 또는 체인 ID와 일치하지 않습니다",
	UNAUTHORIZED_INVALID_OR_EXPIRED_NONCE:
		"권한 없음: nonce가 유효하지 않거나 만료되었습니다",
	UNAUTHORIZED_SIWE_MESSAGE_EXPIRED: "권한 없음: SIWE 메시지가 만료되었습니다",
	UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID:
		"권한 없음: SIWE 메시지가 아직 유효하지 않습니다",
	// DBSC plugin
	INVALID_REGISTRATION: "기기에 연결된 세션 등록이 유효하지 않습니다",
	SESSION_ALREADY_BOUND: "세션이 이미 기기에 연결되어 있습니다",
	// OpsisID plugin
	OPSISID_UNAVAILABLE: "OpsisID에 연결할 수 없거나 요청이 거부되었습니다",
	WEBHOOK_NOT_CONFIGURED: "OpsisID 웹훅 시크릿이 설정되지 않았습니다",
	INVALID_WEBHOOK_SIGNATURE: "OpsisID 웹훅 서명이 유효하지 않습니다",
	// Agent auth plugin
	INVALID_REQUEST:
		"요청 형식이 잘못되었거나, 필수 필드가 없거나, 매개변수 유형이 유효하지 않습니다",
	INVALID_JWT: "JWT가 유효하지 않거나, 만료되었거나, 서명 확인에 실패했습니다",
	AGENT_REVOKED: "에이전트가 해지되었습니다",
	GRANT_REVOKED: "기능 권한 부여가 취소되었습니다",
	AGENT_EXPIRED: "에이전트 세션이 만료되었습니다",
	ABSOLUTE_LIFETIME_EXCEEDED: "에이전트의 최대 수명이 지났습니다",
	AGENT_PENDING: "에이전트가 아직 승인 대기 중입니다",
	AGENT_REJECTED: "에이전트 등록이 거부되었습니다",
	AGENT_CLAIMED: "에이전트가 인계되어 더 이상 활성 상태가 아닙니다",
	AGENT_NOT_EXPIRED: "에이전트가 만료 상태가 아닙니다",
	HOST_REVOKED: "호스트가 해지되었습니다",
	HOST_PENDING: "호스트가 아직 승인 대기 중입니다",
	UNAUTHORIZED: "이 작업을 수행할 권한이 없습니다",
	INTERNAL_ERROR: "서버가 요청을 완료하지 못했습니다",
	UNSUPPORTED_MODE: "요청한 모드는 이 서버에서 지원되지 않습니다",
	UNSUPPORTED_ALGORITHM: "키 알고리즘이 서버에서 지원하는 목록에 없습니다",
	INVALID_CAPABILITIES:
		"요청한 기능 이름 중 존재하지 않거나 차단된 항목이 있습니다",
	AGENT_EXISTS: "이 공개 키를 사용하는 에이전트가 이미 등록되어 있습니다",
	ALREADY_GRANTED: "요청한 모든 기능이 이미 부여되었습니다",
	CAPABILITY_NOT_GRANTED:
		"에이전트에 이 기능에 대한 유효한 권한 부여가 없습니다",
	LIMIT_EXCEEDED: "요청이 이 기능에 대한 에이전트의 한도를 초과합니다",
	CAPABILITY_BLOCKED: "요청한 기능 중 서버 정책에 따라 차단된 항목이 있습니다",
	AGENT_NOT_FOUND: "에이전트를 찾을 수 없습니다",
	HOST_NOT_FOUND: "호스트를 찾을 수 없습니다",
	INVALID_PUBLIC_KEY: "공개 키가 유효하지 않거나 형식이 잘못되었습니다",
	JWT_REPLAY: "이미 사용된 JWT입니다",
	REQUEST_BINDING_MISMATCH: "요청 바인딩이 JWT와 일치하지 않습니다",
	HOST_EXPIRED: "호스트가 만료되었습니다",
	HOST_ALREADY_LINKED: "호스트가 이미 다른 사용자에게 연결되어 있습니다",
	HOST_KEY_PROOF_REQUIRED:
		"이 엔드포인트에서 호스트 키를 등록하려면 호스트 키 증명(해당 키로 서명한 host-key-proof+jwt)이 필요합니다. 이 증명을 전송하는 @entro-auth/agent 및 @entro-auth/agent-cli를 업그레이드하세요.",
	HOST_KEY_PROOF_INVALID:
		"호스트 키 증명이 유효하지 않거나, 만료되었거나, 재사용되었거나, 이 요청에 바인딩되어 있지 않습니다",
	HOST_NOT_PENDING_ENROLLMENT: "호스트가 등록 대기 상태가 아닙니다",
	DYNAMIC_HOST_REGISTRATION_DISABLED:
		"동적 호스트 등록이 사용 중지되어 있습니다. `agentAuth({...})`에 `allowDynamicHostRegistration: true`를 전달하여 사용 설정하거나, `POST /host/create` + `POST /host/enroll`을 통해 호스트를 미리 등록하세요. https://entroauth.com/docs/plugins/agent-auth 문서를 참조하세요",
	ENROLLMENT_TOKEN_INVALID: "등록 토큰이 유효하지 않습니다",
	ENROLLMENT_TOKEN_EXPIRED: "등록 토큰이 만료되었습니다",
	CAPABILITY_REQUEST_NOT_FOUND: "기능 요청을 찾을 수 없습니다",
	CAPABILITY_REQUEST_ALREADY_RESOLVED: "기능 요청이 이미 처리되었습니다",
	CAPABILITY_REQUEST_OWNER_MISMATCH: "기능 요청이 이 사용자의 것이 아닙니다",
	FRESH_SESSION_REQUIRED:
		"이 작업에는 새로 인증한 세션이 필요합니다. 다시 인증한 후 시도해 주세요.",
	CAPABILITY_DENIED: "기능 요청이 거부되었습니다",
	AGENT_LIMIT_REACHED: "사용자당 최대 활성 에이전트 수에 도달했습니다",
	AUTONOMOUS_OWNER_REQUIRED:
		"자율 에이전트에는 확인 가능한 소유자가 필요합니다",
	CIBA_NOT_FOUND: "CIBA 인증 요청을 찾을 수 없습니다",
	CIBA_EXPIRED: "CIBA 인증 요청이 만료되었습니다",
	CIBA_ALREADY_RESOLVED: "CIBA 인증 요청이 이미 처리되었습니다",
	CIBA_SLOW_DOWN: "폴링이 너무 잦습니다. 속도를 늦추세요",
	UNKNOWN_CAPABILITIES: "인식할 수 없는 기능 이름이 있습니다",
	CAPABILITY_NOT_FOUND: "기능이 존재하지 않습니다",
	AUTH_REQUIRED_FOR_CAPABILITIES:
		"이 서버에서 기능 목록을 조회하려면 인증이 필요합니다. 먼저 에이전트를 연결한 다음 에이전트 JWT로 다시 시도하세요.",
	CONSTRAINT_VIOLATED: "하나 이상의 기능 제약 조건을 위반했습니다",
	EXECUTE_NOT_CONFIGURED: "서버에 기능 실행 핸들러가 구성되어 있지 않습니다",
	UNKNOWN_CONSTRAINT_OPERATOR: "제약 조건에 인식할 수 없는 연산자가 있습니다",
	APPROVAL_EXPIRED: "승인 요청이 만료되었습니다",
	WEBAUTHN_NOT_ENROLLED:
		"등록된 패스키가 없습니다. 실제로 자리에 있음을 증명해야 하는 기능을 승인하기 전에 패스키를 등록하세요.",
	WEBAUTHN_REQUIRED:
		"이 승인에는 실제로 자리에 있다는 증명이 필요합니다. WebAuthn 챌린지를 완료하세요.",
	WEBAUTHN_VERIFICATION_FAILED: "WebAuthn 확인에 실패했습니다",

	// SAML identity provider plugin
	UNKNOWN_SERVICE_PROVIDER: "알 수 없는 SAML 서비스 제공자입니다",
	ACS_URL_NOT_ALLOWED:
		"AssertionConsumerServiceURL이 이 서비스 제공자에 등록되어 있지 않습니다",
	IDP_INITIATED_NOT_ALLOWED:
		"이 애플리케이션은 ID 공급자에서 시작한 로그인을 허용하지 않습니다",
	INVALID_SAML_REQUEST: "SAML 요청이 올바르지 않습니다",
	UNSIGNED_SAML_REQUEST: "이 서비스 제공자는 서명된 AuthnRequest를 요구합니다",
	DUPLICATE_REQUEST_ID: "이 AuthnRequest는 이미 처리되었습니다",
	RELAY_STATE_TOO_LONG: "RelayState가 허용된 길이를 초과합니다",
	PENDING_REQUEST_NOT_FOUND:
		"SAML 로그인 요청이 만료되었거나 이미 사용되었습니다",
	ACCOUNT_INACTIVE: "계정이 활성 상태가 아닙니다",
	SESSION_NOT_ALLOWED:
		"이 종류의 세션으로는 다른 애플리케이션에 로그인할 수 없습니다",
	REAUTHENTICATION_REQUIRED: "이 애플리케이션은 다시 로그인할 것을 요구합니다",
	LOGOUT_NOT_SUPPORTED:
		"이 애플리케이션은 단일 로그아웃이 설정되어 있지 않습니다",
	LOGOUT_STATE_NOT_FOUND: "로그아웃이 만료되었거나 이미 완료되었습니다",
	INVALID_RETURN_TO: "로그아웃 후 돌아갈 주소가 허용되지 않습니다",
	REGISTRY_NOT_ALLOWED: "SAML 서비스 제공자를 관리할 권한이 없습니다",
	INVALID_SERVICE_PROVIDER: "서비스 제공자 구성이 올바르지 않습니다",
	SERVICE_PROVIDER_EXISTS:
		"이 id 또는 entity ID를 가진 서비스 제공자가 이미 있습니다",
	SERVICE_PROVIDER_NOT_FOUND: "서비스 제공자를 찾을 수 없습니다",
	SERVICE_PROVIDER_IN_CODE:
		"이 서비스 제공자는 코드에 정의되어 있어 여기에서 관리할 수 없습니다",
	INVALID_TENANT: "테넌트가 올바르지 않습니다",
	TENANT_EXISTS: "이 조직은 이미 테넌트이거나 테넌트 키가 사용 중입니다",
	TENANT_NOT_FOUND: "테넌트를 찾을 수 없습니다",
	TENANT_HAS_SERVICE_PROVIDERS:
		"이 테넌트에는 아직 서비스 제공자가 있습니다. 먼저 제거하세요",
	TENANT_KEY_RETIRED:
		"이 테넌트 키는 삭제된 테넌트의 것이어서 다시 사용할 수 없습니다",
	INVALID_TENANT_SIGNING_KEY: "서명 키가 올바르지 않습니다",
	TENANT_SIGNING_KEY_EXISTS:
		"이 테넌트에는 이미 다음 서명 키가 있습니다. 먼저 활성화하세요",
	TENANT_SIGNING_KEY_NOT_FOUND: "이 테넌트에는 해당 상태의 서명 키가 없습니다",
	TENANT_SIGNING_KEY_TOO_NEW:
		"다음 서명 키가 활성화할 만큼 오래 게시되지 않았습니다",
	INVALID_SIGNING_KEY: "서명 키가 올바르지 않습니다",
	SIGNING_KEY_EXISTS: "다음 서명 키가 이미 있습니다. 먼저 활성화하세요",
	SIGNING_KEY_NOT_FOUND: "해당 상태의 서명 키가 없습니다",
	SIGNING_KEY_TOO_NEW: "다음 서명 키가 활성화할 만큼 오래 게시되지 않았습니다",
};

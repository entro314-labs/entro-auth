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
	SECOND_FACTOR_REQUIRED:
		"이 계정은 2단계 인증이 사용 설정되어 있습니다. 대신 두 번째 단계의 코드로 확인해 주세요.",
};

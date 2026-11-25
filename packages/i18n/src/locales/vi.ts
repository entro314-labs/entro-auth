import type { TranslationDictionary } from "../types";

/**
 * Vietnamese translations
 */
export const vi: TranslationDictionary = {
	USER_NOT_FOUND: "Không tìm thấy người dùng",
	FAILED_TO_CREATE_USER: "Tạo người dùng thất bại",
	FAILED_TO_CREATE_SESSION: "Tạo phiên thất bại",
	FAILED_TO_UPDATE_USER: "Cập nhật người dùng thất bại",
	FAILED_TO_DELETE_USER: "Xóa người dùng thất bại",
	FAILED_TO_GET_SESSION: "Lấy phiên thất bại",
	INVALID_PASSWORD: "Mật khẩu không hợp lệ",
	INVALID_EMAIL: "Email không hợp lệ",
	INVALID_EMAIL_OR_PASSWORD: "Email hoặc mật khẩu không hợp lệ",
	INVALID_USER: "Người dùng không hợp lệ",
	SOCIAL_ACCOUNT_ALREADY_LINKED: "Tài khoản mạng xã hội đã được liên kết",
	PROVIDER_NOT_FOUND: "Không tìm thấy nhà cung cấp",
	INVALID_TOKEN: "Token không hợp lệ",
	TOKEN_EXPIRED: "Token đã hết hạn",
	FAILED_TO_GET_USER_INFO: "Lấy thông tin người dùng thất bại",
	USER_EMAIL_NOT_FOUND: "Không tìm thấy email người dùng",
	EMAIL_NOT_VERIFIED: "Email chưa được xác minh",
	PASSWORD_TOO_SHORT: "Mật khẩu quá ngắn",
	PASSWORD_TOO_LONG: "Mật khẩu quá dài",
	USER_ALREADY_EXISTS: "Người dùng đã tồn tại",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
		"Người dùng đã tồn tại. Sử dụng email khác.",
	EMAIL_CAN_NOT_BE_UPDATED: "Email không thể được cập nhật",
	CREDENTIAL_ACCOUNT_NOT_FOUND: "Không tìm thấy tài khoản thông tin xác thực",
	SESSION_EXPIRED: "Phiên đã hết hạn. Xác thực lại để thực hiện hành động này.",
	FAILED_TO_UNLINK_LAST_ACCOUNT:
		"Bạn không thể hủy liên kết tài khoản cuối cùng của mình",
	ACCOUNT_NOT_FOUND: "Không tìm thấy tài khoản",
	USER_ALREADY_HAS_PASSWORD:
		"Người dùng đã có mật khẩu. Cung cấp mật khẩu để xóa tài khoản.",
	VERIFICATION_EMAIL_NOT_ENABLED: "Email xác minh chưa được bật",
	EMAIL_ALREADY_VERIFIED: "Email đã được xác minh",
	EMAIL_MISMATCH: "Email không khớp",
	SESSION_NOT_FRESH: "Phiên không còn mới",
	LINKED_ACCOUNT_ALREADY_EXISTS: "Tài khoản được liên kết đã tồn tại",
	VALIDATION_ERROR: "Lỗi xác thực",
	MISSING_FIELD: "Trường này là bắt buộc",
	PASSWORD_ALREADY_SET: "Người dùng đã có mật khẩu được đặt",
	// Email OTP plugin
	OTP_EXPIRED: "Mã đã hết hạn",
	INVALID_OTP: "Mã không hợp lệ",
	TOO_MANY_ATTEMPTS: "Quá nhiều lần thử",
	SEND_VERIFICATION_NOT_IMPLEMENTED: "Chưa thiết lập việc gửi email xác minh",
	INVALID_OTP_TYPE: "Loại mã không hợp lệ",
	OTP_IS_HASHED:
		"Mã được lưu dưới dạng băm và không thể trả về dạng văn bản thuần",
	CHANGE_EMAIL_WITH_OTP_DISABLED: "Tính năng đổi email bằng mã đã bị tắt",
	EMAIL_IS_THE_SAME: "Email giống với email hiện tại",
	CURRENT_EMAIL_OTP_REQUIRED: "Cần có mã để xác minh email hiện tại",
	EMAIL_ALREADY_IN_USE: "Email đã được sử dụng",
	OTP_VERIFICATION_FAILED: "Không thể xác minh mã",
	// Two-factor plugin
	OTP_NOT_ENABLED: "Mã dùng một lần chưa được bật",
	OTP_NOT_CONFIGURED: "Mã dùng một lần không khả dụng",
	OTP_HAS_EXPIRED: "Mã đã hết hạn",
	TOTP_NOT_ENABLED: "Ứng dụng xác thực chưa được bật",
	TOTP_ALREADY_ENABLED: "Ứng dụng xác thực đã được bật",
	TOTP_NOT_CONFIGURED: "Ứng dụng xác thực không khả dụng",
	PASSKEY_NOT_CONFIGURED: "Khóa truy cập không khả dụng làm yếu tố thứ hai",
	PASSKEY_NOT_REGISTERED: "Hãy đăng ký khóa truy cập trước",
	SETUP_ALREADY_STARTED:
		"Một lần thiết lập xác minh hai bước khác đã được bắt đầu cùng lúc. Hãy bắt đầu lại.",
	SECOND_FACTOR_CHANGE_IN_PROGRESS:
		"Một thay đổi khác đối với khóa truy cập hoặc xác minh hai bước của tài khoản này chưa hoàn tất. Hãy thử lại.",
	SECOND_FACTOR_CHANGE_TIMED_OUT:
		"Thay đổi xác minh hai bước này mất quá nhiều thời gian và đã bị dừng. Kiểm tra xem tính năng đã bật chưa rồi bắt đầu lại.",
	TWO_FACTOR_NOT_ENABLED: "Xác minh hai bước chưa được bật",
	BACKUP_CODES_NOT_ENABLED: "Mã dự phòng chưa được bật",
	INVALID_BACKUP_CODE: "Mã dự phòng không hợp lệ",
	INVALID_CODE: "Mã không hợp lệ",
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: "Quá nhiều lần thử. Hãy yêu cầu mã mới.",
	ACCOUNT_TEMPORARILY_LOCKED:
		"Quá nhiều lần thử không thành công. Tài khoản của bạn tạm thời bị khóa. Vui lòng thử lại sau.",
	INVALID_TWO_FACTOR_COOKIE:
		"Bước đăng nhập không còn hợp lệ. Hãy đăng nhập lại.",
	SECOND_FACTOR_REQUIRED:
		"Tài khoản này đã bật xác minh hai bước. Hãy xác nhận bằng mã của bước thứ hai.",
};

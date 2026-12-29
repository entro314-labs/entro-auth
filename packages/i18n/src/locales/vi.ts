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
	ID_TOKEN_NOT_SUPPORTED: "id_token không được hỗ trợ",
	INVALID_ID_TOKEN_NONCE:
		"Giá trị nonce của id_token bị thiếu, đã hết hạn hoặc không xác định",
	ID_TOKEN_NONCE_NOT_ENABLED:
		"Việc cấp nonce cho id_token chưa được bật cho nhà cung cấp này",
	CHANGE_EMAIL_DISABLED: "Tính năng đổi email đã bị tắt",
	CROSS_SITE_NAVIGATION_LOGIN_BLOCKED:
		"Đăng nhập qua điều hướng chéo trang đã bị chặn. Yêu cầu này có vẻ là một cuộc tấn công CSRF.",
	INVALID_ORIGIN: "Giá trị origin không hợp lệ",
	INVALID_CALLBACK_URL: "callbackURL không hợp lệ",
	INVALID_REDIRECT_URL: "redirectURL không hợp lệ",
	INVALID_ERROR_CALLBACK_URL: "errorCallbackURL không hợp lệ",
	INVALID_NEW_USER_CALLBACK_URL: "newUserCallbackURL không hợp lệ",
	MISSING_OR_NULL_ORIGIN: "Origin bị thiếu hoặc là null",
	CALLBACK_URL_REQUIRED: "callbackURL là bắt buộc",
	FAILED_TO_CREATE_VERIFICATION: "Không thể tạo xác minh",
	FIELD_NOT_ALLOWED: "Trường này không được phép đặt",
	ASYNC_VALIDATION_NOT_SUPPORTED: "Xác thực bất đồng bộ không được hỗ trợ",
	METHOD_NOT_ALLOWED_DEFER_SESSION_REQUIRED:
		"Phương thức POST yêu cầu bật deferSessionRefresh trong cấu hình phiên",
	BODY_MUST_BE_AN_OBJECT: "Nội dung yêu cầu phải là một đối tượng",
	TOO_MANY_REQUESTS: "Quá nhiều yêu cầu. Vui lòng thử lại sau.",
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
	FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE:
		"Không thể vô hiệu hóa yêu cầu xác thực hai yếu tố",
	SECOND_FACTOR_REQUIRED:
		"Tài khoản này đã bật xác minh hai bước. Hãy xác nhận bằng mã của bước thứ hai.",
	PROVIDER_NOT_LINKED:
		"Phương thức đăng nhập này chưa được liên kết với tài khoản. Hãy đăng nhập bằng cách khác, rồi liên kết từ tài khoản của bạn.",
	// Organization plugin
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION:
		"Bạn không được phép tạo tổ chức mới",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS:
		"Bạn đã đạt số lượng tổ chức tối đa",
	ORGANIZATION_ALREADY_EXISTS: "Tổ chức đã tồn tại",
	ORGANIZATION_SLUG_ALREADY_TAKEN: "Slug của tổ chức đã được sử dụng",
	ORGANIZATION_NOT_FOUND: "Không tìm thấy tổ chức",
	ORGANIZATION_DELETION_DISABLED: "Tính năng xóa tổ chức đã bị tắt",
	USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION:
		"Người dùng không phải là thành viên của tổ chức",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_ORGANIZATION:
		"Bạn không được phép cập nhật tổ chức này",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_ORGANIZATION:
		"Bạn không được phép xóa tổ chức này",
	NO_ACTIVE_ORGANIZATION: "Không có tổ chức nào đang hoạt động",
	USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION:
		"Người dùng đã là thành viên của tổ chức này",
	MEMBER_NOT_FOUND: "Không tìm thấy thành viên",
	ROLE_NOT_FOUND: "Không tìm thấy vai trò",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM: "Bạn không được phép tạo nhóm mới",
	TEAM_ALREADY_EXISTS: "Nhóm đã tồn tại",
	TEAM_NOT_FOUND: "Không tìm thấy nhóm",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
		"Bạn không thể rời tổ chức khi là chủ sở hữu duy nhất",
	YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION:
		"Bạn là chủ sở hữu duy nhất của một tổ chức. Hãy xác nhận rằng tổ chức có thể không còn chủ sở hữu trước khi xóa tài khoản của bạn",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER:
		"Bạn không thể rời tổ chức mà không có chủ sở hữu",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER:
		"Bạn không được phép xóa thành viên này",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION:
		"Bạn không được phép mời người dùng vào tổ chức này",
	USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
		"Người dùng đã được mời vào tổ chức này",
	INVITATION_NOT_FOUND: "Không tìm thấy lời mời",
	YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION:
		"Bạn không phải là người nhận lời mời này",
	EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
		"Cần xác minh email trước khi chấp nhận hoặc từ chối lời mời",
	EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
		"Cần xác minh email để xem hoặc liệt kê lời mời của email trong phiên",
	YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION:
		"Bạn không được phép hủy lời mời này",
	YOU_ARE_NOT_ALLOWED_TO_LIST_INVITATIONS:
		"Bạn không được phép liệt kê lời mời của tổ chức này",
	INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION:
		"Người mời không còn là thành viên của tổ chức",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE:
		"Bạn không được phép mời người dùng với vai trò này",
	FAILED_TO_RETRIEVE_INVITATION: "Lấy lời mời thất bại",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS:
		"Bạn đã đạt số lượng nhóm tối đa",
	UNABLE_TO_REMOVE_LAST_TEAM: "Không thể xóa nhóm cuối cùng",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER:
		"Bạn không được phép cập nhật thành viên này",
	ORGANIZATION_MEMBERSHIP_LIMIT_REACHED:
		"Đã đạt giới hạn thành viên của tổ chức",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION:
		"Bạn không được phép tạo nhóm trong tổ chức này",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_TEAMS_IN_THIS_ORGANIZATION:
		"Bạn không được phép xóa nhóm trong tổ chức này",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_TEAM:
		"Bạn không được phép cập nhật nhóm này",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_TEAM: "Bạn không được phép xóa nhóm này",
	INVITATION_LIMIT_REACHED: "Đã đạt giới hạn lời mời",
	INVITATION_EMAIL_NOT_SENT: "Không thể gửi email mời, vì vậy chưa ai được mời",
	TEAM_MEMBER_LIMIT_REACHED: "Đã đạt giới hạn thành viên của nhóm",
	USER_IS_NOT_A_MEMBER_OF_THE_TEAM:
		"Người dùng không phải là thành viên của nhóm",
	YOU_CAN_NOT_ACCESS_THE_MEMBERS_OF_THIS_TEAM:
		"Bạn không được phép liệt kê thành viên của nhóm này",
	YOU_DO_NOT_HAVE_AN_ACTIVE_TEAM: "Bạn không có nhóm nào đang hoạt động",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM_MEMBER:
		"Bạn không được phép tạo thành viên mới",
	YOU_ARE_NOT_ALLOWED_TO_REMOVE_A_TEAM_MEMBER:
		"Bạn không được phép xóa thành viên của nhóm",
	YOU_ARE_NOT_ALLOWED_TO_ACCESS_THIS_ORGANIZATION:
		"Bạn không được phép truy cập tổ chức này với tư cách chủ sở hữu",
	YOU_ARE_NOT_A_MEMBER_OF_THIS_ORGANIZATION:
		"Bạn không phải là thành viên của tổ chức này",
	MISSING_AC_INSTANCE:
		"Kiểm soát truy cập động yêu cầu một instance ac được định nghĩa sẵn trên plugin xác thực phía máy chủ. Xem nhật ký máy chủ để biết thêm thông tin",
	YOU_MUST_BE_IN_AN_ORGANIZATION_TO_CREATE_A_ROLE:
		"Bạn phải thuộc một tổ chức để tạo vai trò",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_ROLE: "Bạn không được phép tạo vai trò",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_A_ROLE: "Bạn không được phép cập nhật vai trò",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_A_ROLE: "Bạn không được phép xóa vai trò",
	YOU_ARE_NOT_ALLOWED_TO_READ_A_ROLE: "Bạn không được phép đọc vai trò",
	YOU_ARE_NOT_ALLOWED_TO_LIST_A_ROLE: "Bạn không được phép liệt kê vai trò",
	YOU_ARE_NOT_ALLOWED_TO_GET_A_ROLE: "Bạn không được phép lấy vai trò",
	TOO_MANY_ROLES: "Tổ chức này có quá nhiều vai trò",
	TOO_MANY_MEMBER_ROLES: "Thành viên được gán quá nhiều vai trò",
	PERMISSION_CHECK_LIMIT_EXCEEDED:
		"Yêu cầu quá nhiều quyền trong một lần kiểm tra",
	INVALID_PERMISSION_REQUEST: "Yêu cầu kiểm tra quyền không hợp lệ",
	INVALID_RESOURCE: "Quyền được cung cấp chứa tài nguyên không hợp lệ",
	ROLE_NAME_IS_ALREADY_TAKEN: "Tên vai trò đó đã được sử dụng",
	INVALID_ROLE_NAME: "Tên vai trò không hợp lệ",
	CANNOT_DELETE_A_PRE_DEFINED_ROLE: "Không thể xóa vai trò được định nghĩa sẵn",
	ROLE_IS_ASSIGNED_TO_MEMBERS:
		"Không thể xóa vai trò đang được gán cho thành viên. Vui lòng gán vai trò khác cho các thành viên đó trước",
	INVALID_TEAM_ID: "ID nhóm chứa ký tự dành riêng",
	// Admin plugin
	YOU_CANNOT_BAN_YOURSELF: "Bạn không thể tự cấm chính mình",
	YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE:
		"Bạn không được phép thay đổi vai trò của người dùng",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_USERS: "Bạn không được phép tạo người dùng",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS: "Bạn không được phép liệt kê người dùng",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS_SESSIONS:
		"Bạn không được phép liệt kê phiên của người dùng",
	YOU_ARE_NOT_ALLOWED_TO_BAN_USERS: "Bạn không được phép cấm người dùng",
	YOU_ARE_NOT_ALLOWED_TO_IMPERSONATE_USERS:
		"Bạn không được phép mạo danh người dùng",
	YOU_ARE_NOT_ALLOWED_TO_REVOKE_USERS_SESSIONS:
		"Bạn không được phép thu hồi phiên của người dùng",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_USERS: "Bạn không được phép xóa người dùng",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PASSWORD:
		"Bạn không được phép đặt mật khẩu của người dùng",
	BANNED_USER: "Bạn đã bị cấm khỏi ứng dụng này",
	YOU_ARE_NOT_ALLOWED_TO_GET_USER:
		"Bạn không được phép lấy thông tin người dùng",
	NO_DATA_TO_UPDATE: "Không có dữ liệu để cập nhật",
	TWO_FACTOR_CLAIM_CANNOT_BE_UPDATED:
		"Không thể đặt khóa xác minh hai bước của tài khoản",
	TWO_FACTOR_ENABLED_MUST_BE_A_BOOLEAN:
		"twoFactorEnabled phải là true hoặc false",
	TWO_FACTOR_NEEDS_A_SECOND_STEP:
		"Tài khoản này không có gì để thực hiện bước thứ hai. Xác minh hai bước do chính tài khoản bật, hoặc cần mã được gửi hay khóa truy cập.",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_USERS:
		"Bạn không được phép cập nhật người dùng",
	YOU_CANNOT_REMOVE_YOURSELF: "Bạn không thể tự xóa chính mình",
	YOU_ARE_NOT_ALLOWED_TO_SET_NON_EXISTENT_VALUE:
		"Bạn không được phép đặt giá trị vai trò không tồn tại",
	YOU_CANNOT_IMPERSONATE_ADMINS: "Bạn không thể mạo danh quản trị viên",
	INVALID_ROLE_TYPE: "Loại vai trò không hợp lệ",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_EMAIL:
		"Bạn không được phép cập nhật email của người dùng",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PHONE_NUMBER:
		"Bạn không được phép cập nhật số điện thoại của người dùng",
	PASSWORD_CANNOT_BE_UPDATED_VIA_UPDATE_USER:
		"Không thể cập nhật mật khẩu qua update-user. Hãy dùng endpoint set-user-password thay thế",
	USER_ID_CANNOT_BE_UPDATED: "Không thể cập nhật ID người dùng",
	// Phone number plugin
	INVALID_PHONE_NUMBER: "Số điện thoại không hợp lệ",
	PHONE_NUMBER_EXIST: "Số điện thoại đã tồn tại",
	PHONE_NUMBER_NOT_EXIST: "Số điện thoại chưa được đăng ký",
	INVALID_PHONE_NUMBER_OR_PASSWORD: "Số điện thoại hoặc mật khẩu không hợp lệ",
	UNEXPECTED_ERROR: "Lỗi không mong muốn",
	OTP_NOT_FOUND: "Không tìm thấy OTP",
	PHONE_NUMBER_NOT_VERIFIED: "Số điện thoại chưa được xác minh",
	PHONE_NUMBER_PENDING_VERIFICATION:
		"Số điện thoại cần bằng chứng về quyền sở hữu tài khoản",
	PHONE_NUMBER_CANNOT_BE_UPDATED: "Số điện thoại không thể được cập nhật",
	PHONE_NUMBER_CANNOT_BE_SET:
		"Chỉ có thể đặt số điện thoại bằng cách xác minh số đó",
	SEND_OTP_NOT_IMPLEMENTED: "sendOTP chưa được triển khai",
	// Username plugin
	INVALID_USERNAME_OR_PASSWORD: "Tên người dùng hoặc mật khẩu không hợp lệ",
	USERNAME_IS_ALREADY_TAKEN:
		"Tên người dùng đã được sử dụng. Vui lòng thử tên khác.",
	USERNAME_TOO_SHORT: "Tên người dùng quá ngắn",
	USERNAME_TOO_LONG: "Tên người dùng quá dài",
	INVALID_USERNAME: "Tên người dùng không hợp lệ",
	INVALID_DISPLAY_USERNAME: "Tên người dùng hiển thị không hợp lệ",
	USERNAME_IS_IMMUTABLE: "Tên người dùng không thể được cập nhật",
	// Waitlist plugin
	INVITATION_REQUIRED: "Cần có lời mời để đăng ký",
	INVALID_INVITATION: "Lời mời không hợp lệ hoặc đã hết hạn",
	NOT_ALLOWED_TO_MANAGE_WAITLIST: "Bạn không được phép quản lý danh sách chờ",
	// Audit log plugin
	NOT_ALLOWED_TO_READ_AUDIT_LOG:
		"Bạn không được phép đọc các mục nhật ký kiểm tra này",
	// Passkey plugin
	ORIGIN_NOT_CONFIGURED:
		"Origin của khóa truy cập chưa được cấu hình. Hãy đặt tùy chọn `origin` của plugin passkey hoặc cấu hình `baseURL`.",
	CHALLENGE_NOT_FOUND: "Không tìm thấy thử thách",
	SIGN_IN_DISABLED: "Tính năng đăng nhập chỉ bằng khóa truy cập đã bị tắt",
	SETUP_NOT_STARTED:
		"Không có thiết lập xác minh hai bước bằng khóa truy cập nào đang chờ hoàn tất.",
	USER_VERIFICATION_REQUIRED:
		"Tài khoản này đã bật xác minh hai bước. Hãy đăng nhập bằng mật khẩu, hoặc bằng khóa truy cập có kiểm tra mã PIN, vân tay hoặc khuôn mặt của bạn.",
	PASSKEY_REMOVAL_PENDING:
		"Một khóa truy cập của tài khoản này đang được xóa và cơ sở dữ liệu chưa xác nhận việc đó. Khóa này không còn được tính là khóa truy cập của tài khoản. Hãy yêu cầu xóa lại; không thể xóa khóa truy cập nào khác cho đến khi việc xóa này hoàn tất.",
	PASSKEY_NOT_REMOVED: "Không thể xóa khóa truy cập. Không có gì thay đổi.",
	ONLY_SECOND_FACTOR:
		"Khóa truy cập này là yếu tố thứ hai duy nhất của tài khoản. Hãy thêm yếu tố khác hoặc tắt xác minh hai bước trước khi xóa.",
	YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY:
		"Bạn không được phép đăng ký khóa truy cập này",
	FAILED_TO_VERIFY_REGISTRATION: "Xác minh đăng ký thất bại",
	PASSKEY_NOT_FOUND: "Không tìm thấy khóa truy cập",
	AUTHENTICATION_FAILED: "Xác thực thất bại",
	UNABLE_TO_CREATE_SESSION: "Không thể tạo phiên",
	FAILED_TO_UPDATE_PASSKEY: "Cập nhật khóa truy cập thất bại",
	PREVIOUSLY_REGISTERED: "Đã được đăng ký trước đó",
	REGISTRATION_CANCELLED: "Việc đăng ký đã bị hủy",
	AUTH_CANCELLED: "Việc xác thực đã bị hủy",
	UNKNOWN_ERROR: "Đã xảy ra lỗi",
	SESSION_REQUIRED: "Đăng ký khóa truy cập yêu cầu một phiên đã xác thực",
	RESOLVE_USER_REQUIRED:
		"Đăng ký khóa truy cập yêu cầu một phiên đã xác thực hoặc callback resolveUser khi requireSession là false",
	RESOLVED_USER_INVALID: "Người dùng được xác định không hợp lệ",
	// Anonymous plugin
	INVALID_EMAIL_FORMAT: "Email không được tạo theo định dạng hợp lệ",
	COULD_NOT_CREATE_SESSION: "Không thể tạo phiên",
	ANONYMOUS_USERS_CANNOT_SIGN_IN_AGAIN_ANONYMOUSLY:
		"Người dùng ẩn danh không thể đăng nhập ẩn danh lần nữa",
	FAILED_TO_DELETE_ANONYMOUS_USER: "Xóa người dùng ẩn danh thất bại",
	FAILED_TO_DELETE_ANONYMOUS_USER_SESSIONS:
		"Xóa các phiên của người dùng ẩn danh thất bại",
	USER_IS_NOT_ANONYMOUS: "Người dùng không phải là người dùng ẩn danh",
	DELETE_ANONYMOUS_USER_DISABLED: "Tính năng xóa người dùng ẩn danh đã bị tắt",
	// Multi-session plugin
	INVALID_SESSION_TOKEN: "Token phiên không hợp lệ",
	// Generic OAuth plugin
	INVALID_OAUTH_CONFIGURATION: "Cấu hình OAuth không hợp lệ",
	TOKEN_URL_NOT_FOUND: "Cấu hình OAuth không hợp lệ. Không tìm thấy URL token.",
	PUSHED_AUTHORIZATION_REQUEST_FAILED:
		"Yêu cầu ủy quyền (pushed authorization request) thất bại",
	USER_INFO_SUBJECT_MISMATCH:
		"Phản hồi UserInfo và token ID chỉ đến những người dùng khác nhau",
	// Device authorization plugin
	INVALID_DEVICE_CODE: "Mã thiết bị không hợp lệ",
	EXPIRED_DEVICE_CODE: "Mã thiết bị đã hết hạn",
	EXPIRED_USER_CODE: "Mã người dùng đã hết hạn",
	AUTHORIZATION_PENDING: "Đang chờ ủy quyền",
	ACCESS_DENIED: "Truy cập bị từ chối",
	INVALID_USER_CODE: "Mã người dùng không hợp lệ",
	DEVICE_CODE_ALREADY_PROCESSED: "Mã thiết bị đã được xử lý",
	DEVICE_CODE_NOT_CLAIMED:
		"Mã thiết bị chưa được một phiên xác minh nhận; hãy gọi `GET /device` với `user_code` khi đã đăng nhập trước khi phê duyệt hoặc từ chối",
	POLLING_TOO_FREQUENTLY: "Thăm dò quá thường xuyên",
	INVALID_DEVICE_CODE_STATUS: "Trạng thái mã thiết bị không hợp lệ",
	AUTHENTICATION_REQUIRED: "Yêu cầu xác thực",
	// Captcha plugin
	VERIFICATION_FAILED: "Xác minh CAPTCHA thất bại",
	MISSING_RESPONSE: "Thiếu phản hồi CAPTCHA",
	// OAuth popup plugin
	POPUP_SIGN_IN_FAILED: "Đăng nhập qua cửa sổ bật lên thất bại",
	POPUP_BLOCKED: "Cửa sổ đăng nhập bật lên đã bị trình duyệt chặn",
	POPUP_CLOSED: "Cửa sổ đăng nhập bật lên đã bị đóng trước khi hoàn tất",
	POPUP_TIMEOUT: "Cửa sổ đăng nhập bật lên đã hết thời gian chờ",
	// Have I Been Pwned plugin
	PASSWORD_COMPROMISED:
		"Mật khẩu bạn nhập đã bị lộ. Vui lòng chọn mật khẩu khác.",
	// API key plugin
	INVALID_METADATA_TYPE: "metadata phải là một đối tượng hoặc undefined",
	REFILL_AMOUNT_AND_INTERVAL_REQUIRED:
		"refillAmount là bắt buộc khi refillInterval được cung cấp",
	REFILL_INTERVAL_AND_AMOUNT_REQUIRED:
		"refillInterval là bắt buộc khi refillAmount được cung cấp",
	USER_BANNED: "Người dùng đã bị cấm",
	UNAUTHORIZED_SESSION: "Phiên không được ủy quyền hoặc không hợp lệ",
	KEY_NOT_FOUND: "Không tìm thấy khóa API",
	KEY_DISABLED: "Khóa API đã bị vô hiệu hóa",
	KEY_EXPIRED: "Khóa API đã hết hạn",
	USAGE_EXCEEDED: "Khóa API đã đạt giới hạn sử dụng",
	KEY_NOT_RECOVERABLE: "Không thể khôi phục khóa API",
	EXPIRES_IN_IS_TOO_SMALL: "expiresIn nhỏ hơn giá trị tối thiểu được định sẵn.",
	EXPIRES_IN_IS_TOO_LARGE: "expiresIn lớn hơn giá trị tối đa được định sẵn.",
	INVALID_REMAINING: "Giá trị remaining quá lớn hoặc quá nhỏ.",
	INVALID_PREFIX_LENGTH: "Độ dài tiền tố quá lớn hoặc quá nhỏ.",
	INVALID_NAME_LENGTH: "Độ dài tên quá lớn hoặc quá nhỏ.",
	METADATA_DISABLED: "metadata đã bị tắt.",
	RATE_LIMIT_EXCEEDED: "Đã vượt quá giới hạn tần suất.",
	RATE_LIMITED: "Đã vượt quá giới hạn tần suất.",
	NO_VALUES_TO_UPDATE: "Không có giá trị nào để cập nhật.",
	KEY_DISABLED_EXPIRATION: "Giá trị hết hạn tùy chỉnh cho khóa đã bị tắt.",
	INVALID_API_KEY: "Khóa API không hợp lệ.",
	INVALID_USER_ID_FROM_API_KEY: "ID người dùng từ khóa API không hợp lệ.",
	INVALID_REFERENCE_ID_FROM_API_KEY: "ID tham chiếu từ khóa API không hợp lệ.",
	INVALID_API_KEY_GETTER_RETURN_TYPE:
		"Getter của khóa API trả về loại khóa không hợp lệ. Phải là string.",
	SERVER_ONLY_PROPERTY:
		"Thuộc tính bạn đang cố đặt chỉ có thể được đặt từ instance xác thực phía máy chủ.",
	FAILED_TO_UPDATE_API_KEY: "Cập nhật khóa API thất bại",
	NAME_REQUIRED: "Tên khóa API là bắt buộc.",
	ORGANIZATION_ID_REQUIRED:
		"ID tổ chức là bắt buộc đối với khóa API thuộc sở hữu của tổ chức.",
	USER_NOT_MEMBER_OF_ORGANIZATION:
		"Bạn không phải là thành viên của tổ chức sở hữu khóa API này.",
	INSUFFICIENT_API_KEY_PERMISSIONS:
		"Bạn không được phép thực hiện hành động này trên khóa API của tổ chức.",
	NO_DEFAULT_API_KEY_CONFIGURATION_FOUND:
		"Không tìm thấy cấu hình api-key mặc định.",
	ORGANIZATION_PLUGIN_REQUIRED:
		"Cần có plugin tổ chức cho khóa API thuộc sở hữu của tổ chức. Hãy cài đặt và cấu hình plugin tổ chức.",
	// CIBA plugin
	INVALID_SCOPE: "Scope được yêu cầu phải bao gồm 'openid'",
	RESOURCE_DROPS_OPENID:
		"Các tài nguyên được yêu cầu không cho phép scope 'openid'",
	UNAPPROVED_RESOURCE:
		"Tài nguyên được yêu cầu chưa được phê duyệt cho yêu cầu này",
	INVALID_BINDING_MESSAGE: "binding_message phải là văn bản thuần",
	UNKNOWN_USER_ID: "Không tìm thấy người dùng được xác định bởi hint",
	EXACTLY_ONE_HINT:
		"Bắt buộc phải có đúng một trong login_hint, id_token_hint hoặc login_hint_token",
	UNSUPPORTED_HINT: "Chỉ hỗ trợ login_hint",
	UNSUPPORTED_DELIVERY_MODE:
		"Client chưa được đăng ký cho chế độ phân phối nào mà máy chủ này hỗ trợ",
	NOTIFICATION_TOKEN_REQUIRED:
		"client_notification_token là bắt buộc đối với chế độ phân phối ping",
	INVALID_AUTH_REQ_ID: "auth_req_id không hợp lệ hoặc đã được sử dụng",
	EXPIRED_AUTH_REQ_ID: "auth_req_id đã hết hạn",
	UNKNOWN_REQUEST:
		"Yêu cầu đăng nhập này không hợp lệ, đã hết hạn hoặc đã được gửi đến tài khoản khác",
	SCOPE_NOT_REQUESTED:
		"Các scope được phê duyệt phải nằm trong các scope được yêu cầu",
	INVALID_AUTHORIZATION_DETAILS:
		"authorization_details sai định dạng, thuộc loại không được hỗ trợ hoặc không hợp lệ đối với loại của nó",
	AUTHORIZATION_DETAILS_ON_POLL:
		"authorization_details không được chấp nhận khi thăm dò endpoint token",
	INVALID_ACTOR:
		"Actor của yêu cầu này không phải là claim act RFC 8693 hợp lệ",
	UNSUPPORTED_ACR:
		'acr, hoặc "0" khi không được chỉ định, không nằm trong acrValuesSupported của nhà cung cấp',
	// SSO plugin
	SINGLE_LOGOUT_NOT_ENABLED: "Single Logout chưa được bật",
	INVALID_LOGOUT_RESPONSE: "LogoutResponse không hợp lệ",
	INVALID_LOGOUT_REQUEST: "LogoutRequest không hợp lệ",
	LOGOUT_FAILED_AT_IDP: "Đăng xuất thất bại tại IdP",
	IDP_SLO_NOT_SUPPORTED: "IdP không hỗ trợ Single Logout Service",
	SAML_PROVIDER_NOT_FOUND: "Không tìm thấy nhà cung cấp SAML",
	CERT_SOURCE_MISSING:
		"samlConfig yêu cầu chứng chỉ ký (cert hoặc idpMetadata.cert) hoặc tài liệu XML idpMetadata.metadata.",
	// SSO: provider registration and domain verification
	DOMAIN_VERIFIED: "Tên miền đã được xác minh",
	IDENTIFIER_TOO_LONG:
		"Mã định danh xác minh vượt quá giới hạn 63 ký tự của nhãn DNS",
	NO_PENDING_VERIFICATION: "Không có yêu cầu xác minh tên miền nào đang chờ",
	DOMAIN_VERIFICATION_FAILED:
		"Không thể xác minh quyền sở hữu tên miền. Hãy thử lại sau",
	INVALID_DOMAIN: "Tên miền không hợp lệ",
	SSO_PROVIDER_CHANGED:
		"Nhà cung cấp SSO đã thay đổi trong khi yêu cầu đang được xử lý. Hãy tải lại nhà cung cấp rồi thử lại",
	SSO_PROVIDER_MUTATION_REJECTED: "Không được phép thay đổi nhà cung cấp SSO",
	SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH:
		"Siêu dữ liệu của nhà cung cấp dịch vụ SAML phải yêu cầu các xác nhận được ký",
	SAML_INVALID_SP_METADATA:
		"Siêu dữ liệu của nhà cung cấp dịch vụ SAML không hợp lệ",
	// SSO: managing a provider, and what a callback sends on as `error=`
	SSO_PROVIDER_REGISTRATION_DISABLED: "Việc đăng ký nhà cung cấp SSO đã bị tắt",
	SSO_PROVIDER_LIMIT_REACHED: "Bạn đã đạt số lượng nhà cung cấp SSO tối đa",
	SSO_NOT_AN_ORGANIZATION_MEMBER: "Bạn không phải là thành viên của tổ chức",
	SSO_ORGANIZATION_ADMIN_REQUIRED:
		"Bạn phải là chủ sở hữu hoặc quản trị viên của tổ chức để đăng ký nhà cung cấp SSO",
	SSO_PROVIDER_ID_RESERVED:
		"ID nhà cung cấp này đã được dành riêng và không thể dùng cho nhà cung cấp SSO",
	SSO_PROVIDER_ALREADY_EXISTS: "Đã có nhà cung cấp SSO với ID nhà cung cấp này",
	SSO_PROVIDER_NOT_FOUND: "Không tìm thấy nhà cung cấp SSO",
	SSO_DOMAIN_NOT_VERIFIED: "Tên miền của nhà cung cấp chưa được xác minh",
	SSO_INVALID_PROVIDER: "Nhà cung cấp SSO không hợp lệ",
	SSO_PROVIDER_PRIVATE_ADDRESS:
		"Nhà cung cấp SSO này nằm trong mạng riêng và không thể sử dụng",
	SSO_PROVIDER_ORIGIN_NOT_ALLOWED:
		"Nhà cung cấp SSO này có một địa chỉ không nằm trong danh sách địa chỉ được phép",
	SSO_PROVIDER_ACCESS_DENIED: "Bạn không có quyền truy cập nhà cung cấp này",
	SSO_PROVIDER_HAS_LINKED_ACCOUNTS:
		"Không thể thay đổi các trường định danh của nhà cung cấp SSO khi vẫn còn tài khoản được liên kết",
	MISSING_USER_INFO:
		"Nhà cung cấp danh tính không gửi ID người dùng hoặc địa chỉ email",
	SSO_PROFILE_MAPPING_FAILED: "Không thể ánh xạ hồ sơ SSO",
	SSO_USER_RESOLUTION_FAILED: "Không thể xác định người dùng SSO",
	// SIWE plugin
	SIWE_INVALID_NONCE:
		"SIWE getNonce phải trả về một nonce ERC-4361: 8–250 ký tự chữ và số.",
	UNAUTHORIZED_SIWE_MESSAGE_MISMATCH:
		"Không được phép: Thông điệp SIWE không khớp với nonce, tên miền, địa chỉ hoặc chain ID mong đợi",
	UNAUTHORIZED_INVALID_OR_EXPIRED_NONCE:
		"Không được phép: Nonce không hợp lệ hoặc đã hết hạn",
	UNAUTHORIZED_SIWE_MESSAGE_EXPIRED:
		"Không được phép: Thông điệp SIWE đã hết hạn",
	UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID:
		"Không được phép: Thông điệp SIWE chưa có hiệu lực",
	// DBSC plugin
	INVALID_REGISTRATION: "Đăng ký phiên gắn với thiết bị không hợp lệ",
	SESSION_ALREADY_BOUND: "Phiên đã được gắn với một thiết bị",
	// OpsisID plugin
	OPSISID_UNAVAILABLE:
		"Không thể kết nối tới OpsisID hoặc OpsisID đã từ chối yêu cầu",
	WEBHOOK_NOT_CONFIGURED: "Chưa cấu hình khóa bí mật webhook của OpsisID",
	INVALID_WEBHOOK_SIGNATURE: "Chữ ký webhook của OpsisID không hợp lệ",
	// Agent auth plugin
	INVALID_REQUEST:
		"Yêu cầu sai định dạng, thiếu trường bắt buộc hoặc có kiểu tham số không hợp lệ",
	INVALID_JWT: "JWT không hợp lệ, đã hết hạn hoặc xác minh chữ ký thất bại",
	AGENT_REVOKED: "Tác nhân đã bị thu hồi",
	GRANT_REVOKED: "Quyền được cấp cho khả năng đã bị thu hồi",
	AGENT_EXPIRED: "Phiên của tác nhân đã hết hạn",
	ABSOLUTE_LIFETIME_EXCEEDED: "Tác nhân đã vượt quá thời gian tồn tại tối đa",
	AGENT_PENDING: "Tác nhân vẫn đang chờ phê duyệt",
	AGENT_REJECTED: "Yêu cầu đăng ký tác nhân đã bị từ chối",
	AGENT_CLAIMED: "Tác nhân đã được nhận quyền sở hữu và không còn hoạt động",
	AGENT_NOT_EXPIRED: "Tác nhân không ở trạng thái hết hạn",
	HOST_REVOKED: "Host đã bị thu hồi",
	HOST_PENDING: "Host vẫn đang chờ phê duyệt",
	UNAUTHORIZED: "Bạn không có quyền thực hiện thao tác này",
	INTERNAL_ERROR: "Máy chủ không thể hoàn tất yêu cầu",
	UNSUPPORTED_MODE: "Máy chủ này không hỗ trợ chế độ được yêu cầu",
	UNSUPPORTED_ALGORITHM:
		"Thuật toán khóa không nằm trong danh sách được máy chủ hỗ trợ",
	INVALID_CAPABILITIES:
		"Một hoặc nhiều tên khả năng được yêu cầu không tồn tại hoặc đã bị chặn",
	AGENT_EXISTS: "Đã có tác nhân được đăng ký với khóa công khai này",
	ALREADY_GRANTED: "Tất cả khả năng được yêu cầu đã được cấp",
	CAPABILITY_NOT_GRANTED:
		"Tác nhân không có quyền đang hiệu lực cho khả năng này",
	LIMIT_EXCEEDED: "Yêu cầu vượt quá giới hạn của tác nhân đối với khả năng này",
	CAPABILITY_BLOCKED:
		"Một hoặc nhiều khả năng được yêu cầu bị chính sách máy chủ chặn",
	AGENT_NOT_FOUND: "Không tìm thấy tác nhân",
	HOST_NOT_FOUND: "Không tìm thấy host",
	INVALID_PUBLIC_KEY: "Khóa công khai không hợp lệ hoặc sai định dạng",
	JWT_REPLAY: "JWT đã được sử dụng",
	REQUEST_BINDING_MISMATCH: "Ràng buộc yêu cầu không khớp với JWT",
	HOST_EXPIRED: "Host đã hết hạn",
	HOST_ALREADY_LINKED: "Host đã được liên kết với một người dùng khác",
	HOST_KEY_PROOF_REQUIRED:
		"Điểm cuối này cần bằng chứng khóa host (một host-key-proof+jwt được ký bằng khóa đó) để đăng ký khóa host. Hãy nâng cấp @entro-auth/agent và @entro-auth/agent-cli, là các gói gửi bằng chứng này.",
	HOST_KEY_PROOF_INVALID:
		"Bằng chứng khóa host không hợp lệ, đã hết hạn, bị phát lại hoặc không gắn với yêu cầu này",
	HOST_NOT_PENDING_ENROLLMENT: "Host không ở trạng thái chờ ghi danh",
	DYNAMIC_HOST_REGISTRATION_DISABLED:
		"Đăng ký host động đã bị tắt. Hãy bật bằng cách truyền `allowDynamicHostRegistration: true` vào `agentAuth({...})`, hoặc ghi danh trước host của bạn qua `POST /host/create` + `POST /host/enroll`. Xem https://entroauth.com/docs/plugins/agent-auth",
	ENROLLMENT_TOKEN_INVALID: "Token ghi danh không hợp lệ",
	ENROLLMENT_TOKEN_EXPIRED: "Token ghi danh đã hết hạn",
	CAPABILITY_REQUEST_NOT_FOUND: "Không tìm thấy yêu cầu cấp khả năng",
	CAPABILITY_REQUEST_ALREADY_RESOLVED: "Yêu cầu cấp khả năng đã được xử lý",
	CAPABILITY_REQUEST_OWNER_MISMATCH:
		"Yêu cầu cấp khả năng không thuộc về người dùng này",
	FRESH_SESSION_REQUIRED:
		"Thao tác này cần một phiên mới được xác thực. Hãy xác thực lại rồi thử lại.",
	CAPABILITY_DENIED: "Yêu cầu cấp khả năng đã bị từ chối",
	AGENT_LIMIT_REACHED: "Đã đạt số tác nhân hoạt động tối đa cho mỗi người dùng",
	AUTONOMOUS_OWNER_REQUIRED: "Tác nhân tự chủ cần xác định được chủ sở hữu",
	CIBA_NOT_FOUND: "Không tìm thấy yêu cầu xác thực CIBA",
	CIBA_EXPIRED: "Yêu cầu xác thực CIBA đã hết hạn",
	CIBA_ALREADY_RESOLVED: "Yêu cầu xác thực CIBA đã được xử lý",
	CIBA_SLOW_DOWN: "Truy vấn quá thường xuyên, hãy chậm lại",
	UNKNOWN_CAPABILITIES: "Không nhận dạng được một hoặc nhiều tên khả năng",
	CAPABILITY_NOT_FOUND: "Khả năng không tồn tại",
	AUTH_REQUIRED_FOR_CAPABILITIES:
		"Máy chủ này yêu cầu xác thực để liệt kê các khả năng. Hãy kết nối một tác nhân trước, rồi thử lại bằng JWT của tác nhân.",
	CONSTRAINT_VIOLATED: "Một hoặc nhiều ràng buộc của khả năng đã bị vi phạm",
	EXECUTE_NOT_CONFIGURED: "Máy chủ chưa cấu hình trình xử lý thực thi khả năng",
	UNKNOWN_CONSTRAINT_OPERATOR: "Ràng buộc chứa toán tử không được nhận dạng",
	APPROVAL_EXPIRED: "Yêu cầu phê duyệt đã hết hạn",
	WEBAUTHN_NOT_ENROLLED:
		"Chưa đăng ký khóa truy cập nào. Hãy đăng ký khóa truy cập trước khi phê duyệt các khả năng yêu cầu bằng chứng về sự hiện diện trực tiếp.",
	WEBAUTHN_REQUIRED:
		"Việc phê duyệt này yêu cầu bằng chứng về sự hiện diện trực tiếp. Hãy hoàn thành thử thách WebAuthn.",
	WEBAUTHN_VERIFICATION_FAILED: "Xác minh WebAuthn thất bại",

	// SAML identity provider plugin
	UNKNOWN_SERVICE_PROVIDER: "Nhà cung cấp dịch vụ SAML không xác định",
	ACS_URL_NOT_ALLOWED:
		"AssertionConsumerServiceURL chưa được đăng ký cho nhà cung cấp dịch vụ này",
	IDP_INITIATED_NOT_ALLOWED:
		"Ứng dụng này không chấp nhận đăng nhập bắt đầu từ nhà cung cấp danh tính",
	INVALID_SAML_REQUEST: "Yêu cầu SAML không hợp lệ",
	UNSIGNED_SAML_REQUEST: "Nhà cung cấp dịch vụ này yêu cầu AuthnRequest đã ký",
	DUPLICATE_REQUEST_ID: "AuthnRequest này đã được xử lý",
	RELAY_STATE_TOO_LONG: "RelayState vượt quá độ dài cho phép",
	PENDING_REQUEST_NOT_FOUND:
		"Yêu cầu đăng nhập SAML đã hết hạn hoặc đã được sử dụng",
	ACCOUNT_INACTIVE: "Tài khoản của bạn không hoạt động",
	SESSION_NOT_ALLOWED:
		"Không thể dùng loại phiên này để đăng nhập vào ứng dụng khác",
	REAUTHENTICATION_REQUIRED: "Ứng dụng này yêu cầu bạn đăng nhập lại",
	LOGOUT_NOT_SUPPORTED:
		"Ứng dụng này chưa được thiết lập cho đăng xuất một lần",
	LOGOUT_STATE_NOT_FOUND: "Phiên đăng xuất đã hết hạn hoặc đã hoàn tất",
	INVALID_RETURN_TO: "Địa chỉ quay lại sau khi đăng xuất không được phép",
	REGISTRY_NOT_ALLOWED:
		"Bạn không được phép quản lý các nhà cung cấp dịch vụ SAML",
	INVALID_SERVICE_PROVIDER: "Cấu hình nhà cung cấp dịch vụ không hợp lệ",
	SERVICE_PROVIDER_EXISTS:
		"Đã có nhà cung cấp dịch vụ với id hoặc entity ID này",
	SERVICE_PROVIDER_NOT_FOUND: "Không tìm thấy nhà cung cấp dịch vụ",
	SERVICE_PROVIDER_IN_CODE:
		"Nhà cung cấp dịch vụ này được định nghĩa trong mã và không thể quản lý tại đây",
	INVALID_TENANT: "Đối tượng thuê không hợp lệ",
	TENANT_EXISTS:
		"Tổ chức này đã là đối tượng thuê, hoặc khóa đối tượng thuê đã được dùng",
	TENANT_NOT_FOUND: "Không tìm thấy đối tượng thuê",
	TENANT_HAS_SERVICE_PROVIDERS:
		"Đối tượng thuê này vẫn còn nhà cung cấp dịch vụ; hãy xóa chúng trước",
	TENANT_KEY_RETIRED:
		"Khóa đối tượng thuê này thuộc về một đối tượng thuê đã xóa và không thể dùng lại",
	INVALID_TENANT_SIGNING_KEY: "Khóa ký không hợp lệ",
	TENANT_SIGNING_KEY_EXISTS:
		"Đối tượng thuê này đã có khóa ký kế tiếp; hãy kích hoạt nó trước",
	TENANT_SIGNING_KEY_NOT_FOUND:
		"Đối tượng thuê này không có khóa ký ở trạng thái đó",
	TENANT_SIGNING_KEY_TOO_NEW:
		"Khóa ký kế tiếp chưa được công bố đủ lâu để kích hoạt",
	INVALID_SIGNING_KEY: "Khóa ký không hợp lệ",
	SIGNING_KEY_EXISTS: "Đã có khóa ký kế tiếp; hãy kích hoạt nó trước",
	SIGNING_KEY_NOT_FOUND: "Không có khóa ký ở trạng thái đó",
	SIGNING_KEY_TOO_NEW: "Khóa ký kế tiếp chưa được công bố đủ lâu để kích hoạt",
};

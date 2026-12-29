import type { TranslationDictionary } from "../types";

/**
 * Persian (Farsi) translations
 */
export const fa: TranslationDictionary = {
	USER_NOT_FOUND: "کاربر یافت نشد",
	FAILED_TO_CREATE_USER: "ایجاد کاربر ناموفق بود",
	FAILED_TO_CREATE_SESSION: "ایجاد نشست ناموفق بود",
	FAILED_TO_UPDATE_USER: "به‌روزرسانی کاربر ناموفق بود",
	FAILED_TO_DELETE_USER: "حذف کاربر ناموفق بود",
	FAILED_TO_GET_SESSION: "دریافت نشست ناموفق بود",
	INVALID_PASSWORD: "رمز عبور نامعتبر است",
	INVALID_EMAIL: "ایمیل نامعتبر است",
	INVALID_EMAIL_OR_PASSWORD: "ایمیل یا رمز عبور نامعتبر است",
	INVALID_USER: "کاربر نامعتبر است",
	SOCIAL_ACCOUNT_ALREADY_LINKED: "حساب اجتماعی قبلاً لینک شده است",
	PROVIDER_NOT_FOUND: "ارائه‌دهنده یافت نشد",
	INVALID_TOKEN: "توکن نامعتبر است",
	TOKEN_EXPIRED: "توکن منقضی شده است",
	FAILED_TO_GET_USER_INFO: "دریافت اطلاعات کاربر ناموفق بود",
	USER_EMAIL_NOT_FOUND: "ایمیل کاربر یافت نشد",
	EMAIL_NOT_VERIFIED: "ایمیل تأیید نشده است",
	PASSWORD_TOO_SHORT: "رمز عبور خیلی کوتاه است",
	PASSWORD_TOO_LONG: "رمز عبور خیلی طولانی است",
	USER_ALREADY_EXISTS: "کاربر از قبل وجود دارد",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
		"کاربر از قبل وجود دارد. از ایمیل دیگری استفاده کنید.",
	EMAIL_CAN_NOT_BE_UPDATED: "ایمیل قابل به‌روزرسانی نیست",
	CREDENTIAL_ACCOUNT_NOT_FOUND: "حساب اعتبارنامه یافت نشد",
	SESSION_EXPIRED:
		"نشست منقضی شده است. برای انجام این عملیات مجدداً احراز هویت کنید.",
	FAILED_TO_UNLINK_LAST_ACCOUNT: "نمی‌توانید آخرین حساب خود را جدا کنید",
	ACCOUNT_NOT_FOUND: "حساب یافت نشد",
	USER_ALREADY_HAS_PASSWORD:
		"کاربر از قبل رمز عبور دارد. برای حذف حساب آن را وارد کنید.",
	VERIFICATION_EMAIL_NOT_ENABLED: "ایمیل تأییدیه فعال نیست",
	EMAIL_ALREADY_VERIFIED: "ایمیل قبلاً تأیید شده است",
	EMAIL_MISMATCH: "ایمیل‌ها مطابقت ندارند",
	SESSION_NOT_FRESH: "نشست تازه نیست",
	LINKED_ACCOUNT_ALREADY_EXISTS: "حساب لینک شده از قبل وجود دارد",
	VALIDATION_ERROR: "خطای اعتبارسنجی",
	MISSING_FIELD: "این فیلد الزامی است",
	PASSWORD_ALREADY_SET: "کاربر از قبل رمز عبور دارد",
	ID_TOKEN_NOT_SUPPORTED: "id_token پشتیبانی نمی‌شود",
	INVALID_ID_TOKEN_NONCE:
		"nonce مربوط به id_token وجود ندارد، منقضی شده یا ناشناخته است",
	ID_TOKEN_NONCE_NOT_ENABLED:
		"مقادیر nonce صادرشده برای id_token برای این ارائه‌دهنده فعال نیست",
	CHANGE_EMAIL_DISABLED: "تغییر ایمیل غیرفعال است",
	CROSS_SITE_NAVIGATION_LOGIN_BLOCKED:
		"ورود از طریق پیمایش بین‌سایتی مسدود شد. به نظر می‌رسد این درخواست یک حمله CSRF باشد.",
	INVALID_ORIGIN: "مبدأ نامعتبر است",
	INVALID_CALLBACK_URL: "callbackURL نامعتبر است",
	INVALID_REDIRECT_URL: "redirectURL نامعتبر است",
	INVALID_ERROR_CALLBACK_URL: "errorCallbackURL نامعتبر است",
	INVALID_NEW_USER_CALLBACK_URL: "newUserCallbackURL نامعتبر است",
	MISSING_OR_NULL_ORIGIN: "Origin وجود ندارد یا null است",
	CALLBACK_URL_REQUIRED: "callbackURL الزامی است",
	FAILED_TO_CREATE_VERIFICATION: "ایجاد تأیید ممکن نشد",
	FIELD_NOT_ALLOWED: "تنظیم فیلد مجاز نیست",
	ASYNC_VALIDATION_NOT_SUPPORTED: "اعتبارسنجی ناهمگام پشتیبانی نمی‌شود",
	METHOD_NOT_ALLOWED_DEFER_SESSION_REQUIRED:
		"متد POST نیاز دارد که deferSessionRefresh در پیکربندی نشست فعال باشد",
	BODY_MUST_BE_AN_OBJECT: "بدنه درخواست باید یک شیء باشد",
	TOO_MANY_REQUESTS: "تعداد درخواست‌ها بیش از حد است. بعداً دوباره تلاش کنید.",
	// Email OTP plugin
	OTP_EXPIRED: "کد منقضی شده است",
	INVALID_OTP: "کد معتبر نیست",
	TOO_MANY_ATTEMPTS: "تعداد تلاش‌ها بیش از حد است",
	SEND_VERIFICATION_NOT_IMPLEMENTED: "ارسال ایمیل تأیید تنظیم نشده است",
	INVALID_OTP_TYPE: "نوع کد نامعتبر است",
	OTP_IS_HASHED:
		"کد به‌صورت هش ذخیره شده و نمی‌توان آن را به‌صورت متن ساده برگرداند",
	CHANGE_EMAIL_WITH_OTP_DISABLED: "تغییر ایمیل با کد غیرفعال است",
	EMAIL_IS_THE_SAME: "ایمیل همان ایمیل فعلی است",
	CURRENT_EMAIL_OTP_REQUIRED: "برای تأیید ایمیل فعلی به کد نیاز است",
	EMAIL_ALREADY_IN_USE: "این ایمیل قبلاً استفاده شده است",
	OTP_VERIFICATION_FAILED: "تأیید کد ممکن نشد",
	// Two-factor plugin
	OTP_NOT_ENABLED: "کدهای یک‌بارمصرف فعال نیستند",
	OTP_NOT_CONFIGURED: "کدهای یک‌بارمصرف در دسترس نیستند",
	OTP_HAS_EXPIRED: "کد منقضی شده است",
	TOTP_NOT_ENABLED: "برنامه احراز هویت فعال نیست",
	TOTP_ALREADY_ENABLED: "برنامه احراز هویت از قبل فعال است",
	TOTP_NOT_CONFIGURED: "برنامه احراز هویت در دسترس نیست",
	PASSKEY_NOT_CONFIGURED: "کلیدهای عبور به‌عنوان عامل دوم در دسترس نیستند",
	PASSKEY_NOT_REGISTERED: "ابتدا یک کلید عبور ثبت کنید",
	SETUP_ALREADY_STARTED:
		"هم‌زمان راه‌اندازی دیگری برای تأیید دومرحله‌ای آغاز شده است. دوباره شروع کنید.",
	SECOND_FACTOR_CHANGE_IN_PROGRESS:
		"تغییر دیگری در کلیدهای عبور یا تأیید دومرحله‌ای این حساب هنوز تمام نشده است. دوباره تلاش کنید.",
	SECOND_FACTOR_CHANGE_TIMED_OUT:
		"این تغییر در تأیید دومرحله‌ای بیش از حد طول کشید و متوقف شد. بررسی کنید که فعال است یا نه، سپس دوباره شروع کنید.",
	TWO_FACTOR_NOT_ENABLED: "تأیید دومرحله‌ای فعال نیست",
	BACKUP_CODES_NOT_ENABLED: "کدهای پشتیبان فعال نیستند",
	INVALID_BACKUP_CODE: "کد پشتیبان معتبر نیست",
	INVALID_CODE: "کد معتبر نیست",
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE:
		"تعداد تلاش‌ها بیش از حد است. کد جدیدی درخواست کنید.",
	ACCOUNT_TEMPORARILY_LOCKED:
		"تعداد تلاش‌های ناموفق بیش از حد است. حساب شما موقتاً قفل شده است. بعداً دوباره تلاش کنید.",
	INVALID_TWO_FACTOR_COOKIE: "مرحله ورود دیگر معتبر نیست. دوباره وارد شوید.",
	FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE:
		"باطل کردن چالش احراز هویت دومرحله‌ای ممکن نشد",
	SECOND_FACTOR_REQUIRED:
		"تأیید دومرحله‌ای برای این حساب فعال است. به‌جای آن با کدی از مرحله دوم تأیید کنید.",
	PROVIDER_NOT_LINKED:
		"این روش ورود به حساب متصل نیست. به روش دیگری وارد شوید و سپس آن را از حساب خود متصل کنید.",
	// Organization plugin
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION:
		"شما مجاز به ایجاد سازمان جدید نیستید",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS:
		"به حداکثر تعداد سازمان‌ها رسیده‌اید",
	ORGANIZATION_ALREADY_EXISTS: "سازمان از قبل وجود دارد",
	ORGANIZATION_SLUG_ALREADY_TAKEN: "اسلاگ سازمان قبلاً گرفته شده است",
	ORGANIZATION_NOT_FOUND: "سازمان یافت نشد",
	ORGANIZATION_DELETION_DISABLED: "حذف سازمان غیرفعال است",
	USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION: "کاربر عضو سازمان نیست",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_ORGANIZATION:
		"شما مجاز به به‌روزرسانی این سازمان نیستید",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_ORGANIZATION:
		"شما مجاز به حذف این سازمان نیستید",
	NO_ACTIVE_ORGANIZATION: "سازمان فعالی وجود ندارد",
	USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION:
		"کاربر از قبل عضو این سازمان است",
	MEMBER_NOT_FOUND: "عضو یافت نشد",
	ROLE_NOT_FOUND: "نقش یافت نشد",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM: "شما مجاز به ایجاد تیم جدید نیستید",
	TEAM_ALREADY_EXISTS: "تیم از قبل وجود دارد",
	TEAM_NOT_FOUND: "تیم یافت نشد",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
		"به‌عنوان تنها مالک نمی‌توانید سازمان را ترک کنید",
	YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION:
		"شما تنها مالک یک سازمان هستید. پیش از حذف حساب خود تأیید کنید که سازمان می‌تواند بدون مالک بماند",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER:
		"نمی‌توانید سازمان را بدون مالک ترک کنید",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER: "شما مجاز به حذف این عضو نیستید",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION:
		"شما مجاز به دعوت کاربران به این سازمان نیستید",
	USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
		"کاربر قبلاً به این سازمان دعوت شده است",
	INVITATION_NOT_FOUND: "دعوت‌نامه یافت نشد",
	YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION: "شما گیرنده دعوت‌نامه نیستید",
	EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
		"پیش از پذیرفتن یا رد دعوت‌نامه، تأیید ایمیل لازم است",
	EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
		"برای مشاهده یا فهرست‌کردن دعوت‌نامه‌های ایمیل نشست، تأیید ایمیل لازم است",
	YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION:
		"شما مجاز به لغو این دعوت‌نامه نیستید",
	YOU_ARE_NOT_ALLOWED_TO_LIST_INVITATIONS:
		"شما مجاز به مشاهده فهرست دعوت‌نامه‌های این سازمان نیستید",
	INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION:
		"دعوت‌کننده دیگر عضو سازمان نیست",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE:
		"شما مجاز به دعوت کاربر با این نقش نیستید",
	FAILED_TO_RETRIEVE_INVITATION: "دریافت دعوت‌نامه ناموفق بود",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS:
		"به حداکثر تعداد تیم‌ها رسیده‌اید",
	UNABLE_TO_REMOVE_LAST_TEAM: "حذف آخرین تیم ممکن نیست",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER:
		"شما مجاز به به‌روزرسانی این عضو نیستید",
	ORGANIZATION_MEMBERSHIP_LIMIT_REACHED: "سقف عضویت سازمان پر شده است",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION:
		"شما مجاز به ایجاد تیم در این سازمان نیستید",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_TEAMS_IN_THIS_ORGANIZATION:
		"شما مجاز به حذف تیم در این سازمان نیستید",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_TEAM:
		"شما مجاز به به‌روزرسانی این تیم نیستید",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_TEAM: "شما مجاز به حذف این تیم نیستید",
	INVITATION_LIMIT_REACHED: "سقف دعوت‌نامه‌ها پر شده است",
	INVITATION_EMAIL_NOT_SENT: "ایمیل دعوت ارسال نشد، بنابراین کسی دعوت نشد",
	TEAM_MEMBER_LIMIT_REACHED: "سقف اعضای تیم پر شده است",
	USER_IS_NOT_A_MEMBER_OF_THE_TEAM: "کاربر عضو تیم نیست",
	YOU_CAN_NOT_ACCESS_THE_MEMBERS_OF_THIS_TEAM:
		"شما مجاز به مشاهده فهرست اعضای این تیم نیستید",
	YOU_DO_NOT_HAVE_AN_ACTIVE_TEAM: "شما تیم فعالی ندارید",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM_MEMBER:
		"شما مجاز به ایجاد عضو جدید نیستید",
	YOU_ARE_NOT_ALLOWED_TO_REMOVE_A_TEAM_MEMBER: "شما مجاز به حذف عضو تیم نیستید",
	YOU_ARE_NOT_ALLOWED_TO_ACCESS_THIS_ORGANIZATION:
		"شما مجاز به دسترسی به این سازمان به‌عنوان مالک نیستید",
	YOU_ARE_NOT_A_MEMBER_OF_THIS_ORGANIZATION: "شما عضو این سازمان نیستید",
	MISSING_AC_INSTANCE:
		"کنترل دسترسی پویا به یک نمونه ac از پیش تعریف‌شده در افزونه auth سرور نیاز دارد. برای اطلاعات بیشتر لاگ‌های سرور را بخوانید",
	YOU_MUST_BE_IN_AN_ORGANIZATION_TO_CREATE_A_ROLE:
		"برای ایجاد نقش باید در یک سازمان باشید",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_ROLE: "شما مجاز به ایجاد نقش نیستید",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_A_ROLE: "شما مجاز به به‌روزرسانی نقش نیستید",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_A_ROLE: "شما مجاز به حذف نقش نیستید",
	YOU_ARE_NOT_ALLOWED_TO_READ_A_ROLE: "شما مجاز به خواندن نقش نیستید",
	YOU_ARE_NOT_ALLOWED_TO_LIST_A_ROLE: "شما مجاز به مشاهده فهرست نقش‌ها نیستید",
	YOU_ARE_NOT_ALLOWED_TO_GET_A_ROLE: "شما مجاز به دریافت نقش نیستید",
	TOO_MANY_ROLES: "تعداد نقش‌های این سازمان بیش از حد است",
	TOO_MANY_MEMBER_ROLES: "نقش‌های بسیار زیادی به این عضو اختصاص داده شده است",
	PERMISSION_CHECK_LIMIT_EXCEEDED:
		"در یک بررسی مجوزهای بسیار زیادی درخواست شده است",
	INVALID_PERMISSION_REQUEST: "درخواست بررسی مجوز نامعتبر است",
	INVALID_RESOURCE: "مجوز ارائه‌شده شامل یک منبع نامعتبر است",
	ROLE_NAME_IS_ALREADY_TAKEN: "این نام نقش قبلاً گرفته شده است",
	INVALID_ROLE_NAME: "نام نقش نامعتبر است",
	CANNOT_DELETE_A_PRE_DEFINED_ROLE: "نقش از پیش تعریف‌شده قابل حذف نیست",
	ROLE_IS_ASSIGNED_TO_MEMBERS:
		"نقشی که به اعضا اختصاص یافته قابل حذف نیست. لطفاً ابتدا نقش دیگری به اعضا اختصاص دهید",
	INVALID_TEAM_ID: "شناسه تیم شامل یک نویسه رزروشده است",
	// Admin plugin
	YOU_CANNOT_BAN_YOURSELF: "نمی‌توانید خودتان را مسدود کنید",
	YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE:
		"شما مجاز به تغییر نقش کاربران نیستید",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_USERS: "شما مجاز به ایجاد کاربر نیستید",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS: "شما مجاز به مشاهده فهرست کاربران نیستید",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS_SESSIONS:
		"شما مجاز به مشاهده فهرست نشست‌های کاربران نیستید",
	YOU_ARE_NOT_ALLOWED_TO_BAN_USERS: "شما مجاز به مسدودکردن کاربران نیستید",
	YOU_ARE_NOT_ALLOWED_TO_IMPERSONATE_USERS:
		"شما مجاز به ورود به‌جای کاربران نیستید",
	YOU_ARE_NOT_ALLOWED_TO_REVOKE_USERS_SESSIONS:
		"شما مجاز به لغو نشست‌های کاربران نیستید",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_USERS: "شما مجاز به حذف کاربران نیستید",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PASSWORD:
		"شما مجاز به تنظیم رمز عبور کاربران نیستید",
	BANNED_USER: "شما از این برنامه مسدود شده‌اید",
	YOU_ARE_NOT_ALLOWED_TO_GET_USER: "شما مجاز به دریافت کاربر نیستید",
	NO_DATA_TO_UPDATE: "داده‌ای برای به‌روزرسانی وجود ندارد",
	TWO_FACTOR_CLAIM_CANNOT_BE_UPDATED:
		"قفل تأیید دومرحله‌ای حساب را نمی‌توان تنظیم کرد",
	TWO_FACTOR_ENABLED_MUST_BE_A_BOOLEAN:
		"twoFactorEnabled باید true یا false باشد",
	TWO_FACTOR_NEEDS_A_SECOND_STEP:
		"این حساب وسیله‌ای برای انجام مرحله دوم ندارد. تأیید دومرحله‌ای را خود حساب فعال می‌کند، یا به کدهای ارسالی یا یک کلید عبور نیاز دارد.",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_USERS: "شما مجاز به به‌روزرسانی کاربران نیستید",
	YOU_CANNOT_REMOVE_YOURSELF: "نمی‌توانید خودتان را حذف کنید",
	YOU_ARE_NOT_ALLOWED_TO_SET_NON_EXISTENT_VALUE:
		"شما مجاز به تنظیم مقدار نقشی که وجود ندارد نیستید",
	YOU_CANNOT_IMPERSONATE_ADMINS: "نمی‌توانید به‌جای مدیران وارد شوید",
	INVALID_ROLE_TYPE: "نوع نقش نامعتبر است",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_EMAIL:
		"شما مجاز به به‌روزرسانی ایمیل کاربران نیستید",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PHONE_NUMBER:
		"شما مجاز به به‌روزرسانی شماره تلفن کاربران نیستید",
	PASSWORD_CANNOT_BE_UPDATED_VIA_UPDATE_USER:
		"رمز عبور از طریق update-user قابل به‌روزرسانی نیست. به‌جای آن از نقطه پایانی set-user-password استفاده کنید",
	USER_ID_CANNOT_BE_UPDATED: "شناسه کاربر قابل به‌روزرسانی نیست",
	// Phone number plugin
	INVALID_PHONE_NUMBER: "شماره تلفن نامعتبر است",
	PHONE_NUMBER_EXIST: "شماره تلفن از قبل وجود دارد",
	PHONE_NUMBER_NOT_EXIST: "شماره تلفن ثبت نشده است",
	INVALID_PHONE_NUMBER_OR_PASSWORD: "شماره تلفن یا رمز عبور نامعتبر است",
	UNEXPECTED_ERROR: "خطای غیرمنتظره",
	OTP_NOT_FOUND: "OTP یافت نشد",
	PHONE_NUMBER_NOT_VERIFIED: "شماره تلفن تأیید نشده است",
	PHONE_NUMBER_PENDING_VERIFICATION:
		"شماره تلفن به اثبات مالکیت حساب نیاز دارد",
	PHONE_NUMBER_CANNOT_BE_UPDATED: "شماره تلفن قابل به‌روزرسانی نیست",
	PHONE_NUMBER_CANNOT_BE_SET: "شماره تلفن فقط با تأیید آن قابل تنظیم است",
	SEND_OTP_NOT_IMPLEMENTED: "sendOTP پیاده‌سازی نشده است",
	// Username plugin
	INVALID_USERNAME_OR_PASSWORD: "نام کاربری یا رمز عبور نامعتبر است",
	USERNAME_IS_ALREADY_TAKEN:
		"نام کاربری قبلاً گرفته شده است. لطفاً نام دیگری را امتحان کنید.",
	USERNAME_TOO_SHORT: "نام کاربری خیلی کوتاه است",
	USERNAME_TOO_LONG: "نام کاربری خیلی طولانی است",
	INVALID_USERNAME: "نام کاربری نامعتبر است",
	INVALID_DISPLAY_USERNAME: "نام کاربری نمایشی نامعتبر است",
	USERNAME_IS_IMMUTABLE: "نام کاربری قابل به‌روزرسانی نیست",
	// Waitlist plugin
	INVITATION_REQUIRED: "برای ثبت‌نام دعوت‌نامه لازم است",
	INVALID_INVITATION: "دعوت‌نامه معتبر نیست یا منقضی شده است",
	NOT_ALLOWED_TO_MANAGE_WAITLIST: "شما اجازه مدیریت فهرست انتظار را ندارید",
	// Audit log plugin
	NOT_ALLOWED_TO_READ_AUDIT_LOG:
		"شما اجازه خواندن این ورودی‌های گزارش ممیزی را ندارید",
	// Passkey plugin
	ORIGIN_NOT_CONFIGURED:
		"مبدأ کلید عبور پیکربندی نشده است. گزینه `origin` افزونه کلید عبور را تنظیم کنید یا `baseURL` را پیکربندی کنید.",
	CHALLENGE_NOT_FOUND: "چالش یافت نشد",
	SIGN_IN_DISABLED: "ورود فقط با کلید عبور غیرفعال است",
	SETUP_NOT_STARTED:
		"هیچ راه‌اندازی تأیید دومرحله‌ای با کلید عبور در انتظار تکمیل نیست.",
	USER_VERIFICATION_REQUIRED:
		"تأیید دومرحله‌ای برای این حساب فعال است. با رمز عبور خود وارد شوید، یا با کلید عبوری که PIN، اثر انگشت یا چهره شما را بررسی می‌کند.",
	PASSKEY_REMOVAL_PENDING:
		"یکی از کلیدهای عبور این حساب در حال حذف است و پایگاه داده آن را تأیید نکرده است. این کلید دیگر کلید عبور حساب به شمار نمی‌آید. دوباره همان حذف را درخواست کنید؛ تا پایان آن هیچ کلید عبور دیگری قابل حذف نیست.",
	PASSKEY_NOT_REMOVED: "کلید عبور حذف نشد. چیزی تغییر نکرد.",
	ONLY_SECOND_FACTOR:
		"این کلید عبور تنها عامل دوم حساب است. پیش از حذف آن، عامل دیگری اضافه کنید یا تأیید دومرحله‌ای را غیرفعال کنید.",
	YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY:
		"شما مجاز به ثبت این کلید عبور نیستید",
	FAILED_TO_VERIFY_REGISTRATION: "تأیید ثبت ناموفق بود",
	PASSKEY_NOT_FOUND: "کلید عبور یافت نشد",
	AUTHENTICATION_FAILED: "احراز هویت ناموفق بود",
	UNABLE_TO_CREATE_SESSION: "ایجاد نشست ممکن نشد",
	FAILED_TO_UPDATE_PASSKEY: "به‌روزرسانی کلید عبور ناموفق بود",
	PREVIOUSLY_REGISTERED: "قبلاً ثبت شده است",
	REGISTRATION_CANCELLED: "ثبت لغو شد",
	AUTH_CANCELLED: "احراز هویت لغو شد",
	UNKNOWN_ERROR: "مشکلی پیش آمد",
	SESSION_REQUIRED: "ثبت کلید عبور به یک نشست احراز هویت‌شده نیاز دارد",
	RESOLVE_USER_REQUIRED:
		"وقتی requireSession برابر false است، ثبت کلید عبور به یک نشست احراز هویت‌شده یا تابع بازفراخوانی resolveUser نیاز دارد",
	RESOLVED_USER_INVALID: "کاربر تعیین‌شده نامعتبر است",
	// Anonymous plugin
	INVALID_EMAIL_FORMAT: "ایمیل با قالب معتبر تولید نشده است",
	COULD_NOT_CREATE_SESSION: "ایجاد نشست ممکن نشد",
	ANONYMOUS_USERS_CANNOT_SIGN_IN_AGAIN_ANONYMOUSLY:
		"کاربران ناشناس نمی‌توانند دوباره به‌صورت ناشناس وارد شوند",
	FAILED_TO_DELETE_ANONYMOUS_USER: "حذف کاربر ناشناس ناموفق بود",
	FAILED_TO_DELETE_ANONYMOUS_USER_SESSIONS:
		"حذف نشست‌های کاربر ناشناس ناموفق بود",
	USER_IS_NOT_ANONYMOUS: "کاربر ناشناس نیست",
	DELETE_ANONYMOUS_USER_DISABLED: "حذف کاربران ناشناس غیرفعال است",
	// Multi-session plugin
	INVALID_SESSION_TOKEN: "توکن نشست نامعتبر است",
	// Generic OAuth plugin
	INVALID_OAUTH_CONFIGURATION: "پیکربندی OAuth نامعتبر است",
	TOKEN_URL_NOT_FOUND: "پیکربندی OAuth نامعتبر است. URL توکن یافت نشد.",
	PUSHED_AUTHORIZATION_REQUEST_FAILED: "درخواست مجوزدهی ارسال‌شده ناموفق بود",
	USER_INFO_SUBJECT_MISMATCH:
		"پاسخ UserInfo و توکن ID به کاربران متفاوتی اشاره می‌کنند",
	// Device authorization plugin
	INVALID_DEVICE_CODE: "کد دستگاه نامعتبر است",
	EXPIRED_DEVICE_CODE: "کد دستگاه منقضی شده است",
	EXPIRED_USER_CODE: "کد کاربر منقضی شده است",
	AUTHORIZATION_PENDING: "مجوزدهی در انتظار است",
	ACCESS_DENIED: "دسترسی رد شد",
	INVALID_USER_CODE: "کد کاربر نامعتبر است",
	DEVICE_CODE_ALREADY_PROCESSED: "کد دستگاه قبلاً پردازش شده است",
	DEVICE_CODE_NOT_CLAIMED:
		"هیچ نشست تأییدکننده‌ای کد دستگاه را در اختیار نگرفته است؛ پیش از تأیید یا رد، در حالی که وارد شده‌اید `GET /device` را با `user_code` فراخوانی کنید",
	POLLING_TOO_FREQUENTLY: "پرس‌وجوی وضعیت بیش از حد مکرر است",
	INVALID_DEVICE_CODE_STATUS: "وضعیت کد دستگاه نامعتبر است",
	AUTHENTICATION_REQUIRED: "احراز هویت لازم است",
	// Captcha plugin
	VERIFICATION_FAILED: "تأیید Captcha ناموفق بود",
	MISSING_RESPONSE: "پاسخ CAPTCHA وجود ندارد",
	// OAuth popup plugin
	POPUP_SIGN_IN_FAILED: "ورود از طریق پنجره بازشو ناموفق بود",
	POPUP_BLOCKED: "مرورگر پنجره بازشوی ورود را مسدود کرد",
	POPUP_CLOSED: "پنجره بازشوی ورود پیش از تکمیل بسته شد",
	POPUP_TIMEOUT: "مهلت پنجره بازشوی ورود به پایان رسید",
	// Have I Been Pwned plugin
	PASSWORD_COMPROMISED:
		"رمز عبوری که وارد کرده‌اید افشا شده است. لطفاً رمز عبور دیگری انتخاب کنید.",
	// API key plugin
	INVALID_METADATA_TYPE: "metadata باید یک شیء یا undefined باشد",
	REFILL_AMOUNT_AND_INTERVAL_REQUIRED:
		"refillAmount هنگام ارائه refillInterval الزامی است",
	REFILL_INTERVAL_AND_AMOUNT_REQUIRED:
		"refillInterval هنگام ارائه refillAmount الزامی است",
	USER_BANNED: "کاربر مسدود شده است",
	UNAUTHORIZED_SESSION: "نشست غیرمجاز یا نامعتبر است",
	KEY_NOT_FOUND: "کلید API یافت نشد",
	KEY_DISABLED: "کلید API غیرفعال است",
	KEY_EXPIRED: "کلید API منقضی شده است",
	USAGE_EXCEEDED: "کلید API به سقف استفاده خود رسیده است",
	KEY_NOT_RECOVERABLE: "کلید API قابل بازیابی نیست",
	EXPIRES_IN_IS_TOO_SMALL:
		"expiresIn از حداقل مقدار از پیش تعریف‌شده کوچک‌تر است.",
	EXPIRES_IN_IS_TOO_LARGE:
		"expiresIn از حداکثر مقدار از پیش تعریف‌شده بزرگ‌تر است.",
	INVALID_REMAINING: "تعداد باقی‌مانده خیلی بزرگ یا خیلی کوچک است.",
	INVALID_PREFIX_LENGTH: "طول پیشوند خیلی بزرگ یا خیلی کوچک است.",
	INVALID_NAME_LENGTH: "طول نام خیلی بزرگ یا خیلی کوچک است.",
	METADATA_DISABLED: "metadata غیرفعال است.",
	RATE_LIMIT_EXCEEDED: "تعداد درخواست‌ها از سقف مجاز فراتر رفته است.",
	RATE_LIMITED: "تعداد درخواست‌ها از سقف مجاز فراتر رفته است.",
	NO_VALUES_TO_UPDATE: "مقداری برای به‌روزرسانی وجود ندارد.",
	KEY_DISABLED_EXPIRATION: "مقادیر سفارشی انقضای کلید غیرفعال است.",
	INVALID_API_KEY: "کلید API نامعتبر است.",
	INVALID_USER_ID_FROM_API_KEY: "ID کاربر به‌دست‌آمده از کلید API نامعتبر است.",
	INVALID_REFERENCE_ID_FROM_API_KEY:
		"ID مرجع به‌دست‌آمده از کلید API نامعتبر است.",
	INVALID_API_KEY_GETTER_RETURN_TYPE:
		"تابع دریافت‌کننده کلید API نوع کلید نامعتبری برگرداند. string مورد انتظار بود.",
	SERVER_ONLY_PROPERTY:
		"ویژگی‌ای که می‌خواهید تنظیم کنید فقط از نمونه auth سرور قابل تنظیم است.",
	FAILED_TO_UPDATE_API_KEY: "به‌روزرسانی کلید API ناموفق بود",
	NAME_REQUIRED: "نام کلید API الزامی است.",
	ORGANIZATION_ID_REQUIRED:
		"برای کلیدهای API متعلق به سازمان، ID سازمان الزامی است.",
	USER_NOT_MEMBER_OF_ORGANIZATION:
		"شما عضو سازمانی که مالک این کلید API است نیستید.",
	INSUFFICIENT_API_KEY_PERMISSIONS:
		"شما مجوز انجام این عملیات را روی کلیدهای API سازمان ندارید.",
	NO_DEFAULT_API_KEY_CONFIGURATION_FOUND: "پیکربندی پیش‌فرض api-key یافت نشد.",
	ORGANIZATION_PLUGIN_REQUIRED:
		"برای کلیدهای API متعلق به سازمان، افزونه سازمان لازم است. لطفاً افزونه سازمان را نصب و پیکربندی کنید.",
	// CIBA plugin
	INVALID_SCOPE: "محدوده درخواستی باید شامل 'openid' باشد",
	RESOURCE_DROPS_OPENID: "منابع درخواستی محدوده 'openid' را مجاز نمی‌دانند",
	UNAPPROVED_RESOURCE: "منبع درخواستی برای این درخواست تأیید نشده است",
	INVALID_BINDING_MESSAGE: "binding_message باید متن ساده باشد",
	UNKNOWN_USER_ID: "کاربر مشخص‌شده با hint یافت نشد",
	EXACTLY_ONE_HINT:
		"دقیقاً یکی از login_hint، id_token_hint یا login_hint_token الزامی است",
	UNSUPPORTED_HINT: "فقط login_hint پشتیبانی می‌شود",
	UNSUPPORTED_DELIVERY_MODE:
		"کلاینت برای هیچ‌یک از حالت‌های تحویلی که این سرور پشتیبانی می‌کند ثبت نشده است",
	NOTIFICATION_TOKEN_REQUIRED:
		"client_notification_token برای تحویل در حالت ping الزامی است",
	INVALID_AUTH_REQ_ID: "auth_req_id نامعتبر است یا قبلاً استفاده شده است",
	EXPIRED_AUTH_REQ_ID: "auth_req_id منقضی شده است",
	UNKNOWN_REQUEST:
		"این درخواست ورود نامعتبر است، منقضی شده یا به حساب دیگری ارسال شده است",
	SCOPE_NOT_REQUESTED:
		"محدوده‌های تأییدشده باید از میان محدوده‌های درخواستی باشند",
	INVALID_AUTHORIZATION_DETAILS:
		"قالب authorization_details نادرست است، نوع آن پشتیبانی نمی‌شود یا برای نوع خود نامعتبر است",
	AUTHORIZATION_DETAILS_ON_POLL:
		"authorization_details هنگام پرس‌وجوی نقطه پایانی توکن پذیرفته نمی‌شود",
	INVALID_ACTOR: "کنشگر این درخواست یک ادعای act معتبر مطابق RFC 8693 نیست",
	UNSUPPORTED_ACR:
		'مقدار acr، یا "0" در صورت مشخص‌نشدن آن، در acrValuesSupported ارائه‌دهنده وجود ندارد',
	// SSO plugin
	SINGLE_LOGOUT_NOT_ENABLED: "Single Logout فعال نیست",
	INVALID_LOGOUT_RESPONSE: "LogoutResponse نامعتبر است",
	INVALID_LOGOUT_REQUEST: "LogoutRequest نامعتبر است",
	LOGOUT_FAILED_AT_IDP: "خروج در IdP ناموفق بود",
	IDP_SLO_NOT_SUPPORTED: "IdP از Single Logout Service پشتیبانی نمی‌کند",
	SAML_PROVIDER_NOT_FOUND: "ارائه‌دهنده SAML یافت نشد",
	CERT_SOURCE_MISSING:
		"samlConfig به یک گواهی امضا (cert یا idpMetadata.cert) یا یک سند XML در idpMetadata.metadata نیاز دارد.",
	// SSO: provider registration and domain verification
	DOMAIN_VERIFIED: "دامنه قبلاً تأیید شده است",
	IDENTIFIER_TOO_LONG: "شناسهٔ تأیید از حد ۶۳ نویسه‌ای برچسب DNS بیشتر است",
	NO_PENDING_VERIFICATION: "هیچ تأیید دامنهٔ در انتظاری وجود ندارد",
	DOMAIN_VERIFICATION_FAILED:
		"تأیید مالکیت دامنه ممکن نشد. بعداً دوباره تلاش کنید",
	INVALID_DOMAIN: "دامنه نامعتبر است",
	SSO_PROVIDER_CHANGED:
		"ارائه‌دهندهٔ SSO هنگام انجام درخواست تغییر کرد. ارائه‌دهنده را دوباره بارگیری کنید و دوباره تلاش کنید",
	SSO_PROVIDER_MUTATION_REJECTED: "تغییر ارائه‌دهندهٔ SSO مجاز نیست",
	SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH:
		"فرادادهٔ ارائه‌دهندهٔ خدمت SAML باید امضای assertionها را الزامی کند",
	SAML_INVALID_SP_METADATA: "فرادادهٔ ارائه‌دهندهٔ خدمت SAML نامعتبر است",
	// SSO: managing a provider, and what a callback sends on as `error=`
	SSO_PROVIDER_REGISTRATION_DISABLED: "ثبت ارائه‌دهندهٔ SSO غیرفعال است",
	SSO_PROVIDER_LIMIT_REACHED: "به بیشترین تعداد ارائه‌دهندهٔ SSO رسیده‌اید",
	SSO_NOT_AN_ORGANIZATION_MEMBER: "شما عضو این سازمان نیستید",
	SSO_ORGANIZATION_ADMIN_REQUIRED:
		"برای ثبت ارائه‌دهندهٔ SSO باید مالک یا مدیر سازمان باشید",
	SSO_PROVIDER_ID_RESERVED:
		"این شناسهٔ ارائه‌دهنده رزرو شده است و نمی‌توان آن را برای ارائه‌دهندهٔ SSO به کار برد",
	SSO_PROVIDER_ALREADY_EXISTS: "ارائه‌دهندهٔ SSO با این شناسه از قبل وجود دارد",
	SSO_PROVIDER_NOT_FOUND: "ارائه‌دهندهٔ SSO پیدا نشد",
	SSO_DOMAIN_NOT_VERIFIED: "دامنهٔ ارائه‌دهنده تأیید نشده است",
	SSO_INVALID_PROVIDER: "ارائه‌دهندهٔ SSO نامعتبر است",
	SSO_PROVIDER_PRIVATE_ADDRESS:
		"این ارائه‌دهندهٔ SSO در یک شبکهٔ خصوصی قرار دارد و قابل استفاده نیست",
	SSO_PROVIDER_ORIGIN_NOT_ALLOWED:
		"این ارائه‌دهندهٔ SSO نشانی‌ای دارد که در فهرست نشانی‌های مجاز نیست",
	SSO_PROVIDER_ACCESS_DENIED: "شما به این ارائه‌دهنده دسترسی ندارید",
	SSO_PROVIDER_HAS_LINKED_ACCOUNTS:
		"تا زمانی که حساب‌های پیوندشده وجود دارند، نمی‌توان فیلدهای هویت ارائه‌دهندهٔ SSO را تغییر داد",
	MISSING_USER_INFO: "ارائه‌دهندهٔ هویت شناسهٔ کاربر یا نشانی ایمیل نفرستاد",
	SSO_PROFILE_MAPPING_FAILED: "نگاشت نمایهٔ SSO ممکن نشد",
	SSO_USER_RESOLUTION_FAILED: "تعیین کاربر SSO ممکن نشد",
	// SIWE plugin
	SIWE_INVALID_NONCE:
		"SIWE getNonce باید یک nonce مطابق ERC-4361 برگرداند: ۸ تا ۲۵۰ نویسهٔ حرفی‌عددی.",
	UNAUTHORIZED_SIWE_MESSAGE_MISMATCH:
		"غیرمجاز: پیام SIWE با nonce، دامنه، نشانی یا شناسهٔ زنجیرهٔ مورد انتظار مطابقت ندارد",
	UNAUTHORIZED_INVALID_OR_EXPIRED_NONCE: "غیرمجاز: nonce نامعتبر یا منقضی‌شده",
	UNAUTHORIZED_SIWE_MESSAGE_EXPIRED: "غیرمجاز: پیام SIWE منقضی شده است",
	UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID: "غیرمجاز: پیام SIWE هنوز معتبر نیست",
	// DBSC plugin
	INVALID_REGISTRATION: "ثبت نشست وابسته به دستگاه نامعتبر است",
	SESSION_ALREADY_BOUND: "نشست از قبل به یک دستگاه وابسته است",
	// OpsisID plugin
	OPSISID_UNAVAILABLE: "دسترسی به OpsisID ممکن نشد یا درخواست را رد کرد",
	WEBHOOK_NOT_CONFIGURED: "هیچ رمز webhook برای OpsisID پیکربندی نشده است",
	INVALID_WEBHOOK_SIGNATURE: "امضای webhook مربوط به OpsisID نامعتبر است",
	// Agent auth plugin
	INVALID_REQUEST:
		"درخواست بدشکل است، فیلدهای الزامی را ندارد یا نوع پارامترهای آن نامعتبر است",
	INVALID_JWT: "JWT نامعتبر یا منقضی شده است، یا امضای آن تأیید نشد",
	AGENT_REVOKED: "عامل لغو شده است",
	GRANT_REVOKED: "مجوز قابلیت لغو شده است",
	AGENT_EXPIRED: "نشست عامل منقضی شده است",
	ABSOLUTE_LIFETIME_EXCEEDED: "طول عمر مطلق عامل به پایان رسیده است",
	AGENT_PENDING: "عامل هنوز در انتظار تأیید است",
	AGENT_REJECTED: "ثبت عامل رد شد",
	AGENT_CLAIMED: "عامل تصاحب شده و دیگر فعال نیست",
	AGENT_NOT_EXPIRED: "عامل در وضعیت منقضی‌شده نیست",
	HOST_REVOKED: "میزبان لغو شده است",
	HOST_PENDING: "میزبان هنوز در انتظار تأیید است",
	UNAUTHORIZED: "شما مجاز به انجام این کار نیستید",
	INTERNAL_ERROR: "سرور نتوانست درخواست را تکمیل کند",
	UNSUPPORTED_MODE: "حالت درخواستی در این سرور پشتیبانی نمی‌شود",
	UNSUPPORTED_ALGORITHM: "الگوریتم کلید در مجموعه پشتیبانی‌شده سرور نیست",
	INVALID_CAPABILITIES:
		"یک یا چند نام قابلیت درخواستی وجود ندارد یا مسدود شده است",
	AGENT_EXISTS: "عاملی با این کلید عمومی قبلاً ثبت شده است",
	ALREADY_GRANTED: "همه قابلیت‌های درخواستی قبلاً اعطا شده‌اند",
	CAPABILITY_NOT_GRANTED: "عامل مجوز فعالی برای این قابلیت ندارد",
	LIMIT_EXCEEDED: "درخواست از محدودیت‌های عامل برای این قابلیت فراتر می‌رود",
	CAPABILITY_BLOCKED: "یک یا چند قابلیت درخواستی توسط سیاست سرور مسدود شده است",
	AGENT_NOT_FOUND: "عامل یافت نشد",
	HOST_NOT_FOUND: "میزبان یافت نشد",
	INVALID_PUBLIC_KEY: "کلید عمومی نامعتبر یا بدشکل است",
	JWT_REPLAY: "JWT قبلاً استفاده شده است",
	REQUEST_BINDING_MISMATCH: "پیوند درخواست با JWT مطابقت ندارد",
	HOST_EXPIRED: "میزبان منقضی شده است",
	HOST_ALREADY_LINKED: "میزبان قبلاً به کاربر دیگری متصل شده است",
	HOST_KEY_PROOF_REQUIRED:
		"این نقطه پایانی برای ثبت کلید میزبان به اثبات کلید میزبان (یک host-key-proof+jwt امضاشده با همان کلید) نیاز دارد. @entro-auth/agent و @entro-auth/agent-cli را که آن را ارسال می‌کنند ارتقا دهید.",
	HOST_KEY_PROOF_INVALID:
		"اثبات کلید میزبان نامعتبر، منقضی‌شده، تکراری یا بدون پیوند با این درخواست است",
	HOST_NOT_PENDING_ENROLLMENT: "میزبان در وضعیت ثبت‌نام معلق نیست",
	DYNAMIC_HOST_REGISTRATION_DISABLED:
		"ثبت پویای میزبان غیرفعال است. آن را با ارسال `allowDynamicHostRegistration: true` به `agentAuth({...})` فعال کنید، یا میزبان خود را از پیش از طریق `POST /host/create` + `POST /host/enroll` ثبت‌نام کنید. https://entroauth.com/docs/plugins/agent-auth را ببینید",
	ENROLLMENT_TOKEN_INVALID: "توکن ثبت‌نام نامعتبر است",
	ENROLLMENT_TOKEN_EXPIRED: "توکن ثبت‌نام منقضی شده است",
	CAPABILITY_REQUEST_NOT_FOUND: "درخواست قابلیت یافت نشد",
	CAPABILITY_REQUEST_ALREADY_RESOLVED: "درخواست قابلیت قبلاً تعیین تکلیف شده است",
	CAPABILITY_REQUEST_OWNER_MISMATCH: "درخواست قابلیت متعلق به این کاربر نیست",
	FRESH_SESSION_REQUIRED:
		"این عملیات به یک نشست احراز هویت تازه نیاز دارد. لطفاً دوباره احراز هویت کنید و مجدداً تلاش کنید.",
	CAPABILITY_DENIED: "درخواست قابلیت رد شد",
	AGENT_LIMIT_REACHED: "به حداکثر تعداد عامل‌های فعال برای هر کاربر رسیده‌اید",
	AUTONOMOUS_OWNER_REQUIRED: "برای عامل‌های خودمختار باید یک مالک مشخص شود",
	CIBA_NOT_FOUND: "درخواست احراز هویت CIBA یافت نشد",
	CIBA_EXPIRED: "درخواست احراز هویت CIBA منقضی شده است",
	CIBA_ALREADY_RESOLVED: "درخواست احراز هویت CIBA قبلاً تعیین تکلیف شده است",
	CIBA_SLOW_DOWN: "درخواست‌های وضعیت بیش از حد پیاپی است، سرعت را کم کنید",
	UNKNOWN_CAPABILITIES: "یک یا چند نام قابلیت شناخته‌شده نیست",
	CAPABILITY_NOT_FOUND: "قابلیت وجود ندارد",
	AUTH_REQUIRED_FOR_CAPABILITIES:
		"این سرور برای فهرست کردن قابلیت‌ها به احراز هویت نیاز دارد. ابتدا یک عامل را متصل کنید، سپس با JWT عامل دوباره تلاش کنید.",
	CONSTRAINT_VIOLATED: "یک یا چند محدودیت قابلیت نقض شده است",
	EXECUTE_NOT_CONFIGURED:
		"سرور هیچ پردازشگری برای اجرای قابلیت‌ها پیکربندی نکرده است",
	UNKNOWN_CONSTRAINT_OPERATOR: "محدودیت شامل یک عملگر ناشناخته است",
	APPROVAL_EXPIRED: "درخواست تأیید منقضی شده است",
	WEBAUTHN_NOT_ENROLLED:
		"هیچ کلید عبوری ثبت نشده است. پیش از تأیید قابلیت‌هایی که به اثبات حضور فیزیکی نیاز دارند، یک کلید عبور ثبت کنید.",
	WEBAUTHN_REQUIRED:
		"این تأیید به اثبات حضور فیزیکی نیاز دارد. چالش WebAuthn را تکمیل کنید.",
	WEBAUTHN_VERIFICATION_FAILED: "تأیید WebAuthn ناموفق بود",

	// SAML identity provider plugin
	UNKNOWN_SERVICE_PROVIDER: "ارائه‌دهنده خدمت SAML ناشناخته است",
	ACS_URL_NOT_ALLOWED:
		"AssertionConsumerServiceURL برای این ارائه‌دهنده خدمت ثبت نشده است",
	IDP_INITIATED_NOT_ALLOWED:
		"این برنامه ورودی را که از ارائه‌دهنده هویت آغاز شده باشد نمی‌پذیرد",
	INVALID_SAML_REQUEST: "درخواست SAML نامعتبر است",
	UNSIGNED_SAML_REQUEST: "این ارائه‌دهنده خدمت AuthnRequest امضاشده لازم دارد",
	DUPLICATE_REQUEST_ID: "این AuthnRequest قبلاً پردازش شده است",
	RELAY_STATE_TOO_LONG: "RelayState از طول مجاز بیشتر است",
	PENDING_REQUEST_NOT_FOUND:
		"درخواست ورود SAML منقضی شده یا قبلاً استفاده شده است",
	ACCOUNT_INACTIVE: "حساب شما فعال نیست",
	SESSION_NOT_ALLOWED:
		"از این نوع نشست نمی‌توان برای ورود به برنامه‌های دیگر استفاده کرد",
	REAUTHENTICATION_REQUIRED: "این برنامه لازم دارد دوباره وارد شوید",
	LOGOUT_NOT_SUPPORTED: "این برنامه برای خروج یکپارچه تنظیم نشده است",
	LOGOUT_STATE_NOT_FOUND: "خروج منقضی شده یا قبلاً کامل شده است",
	INVALID_RETURN_TO: "نشانی بازگشت پس از خروج مجاز نیست",
	REGISTRY_NOT_ALLOWED: "شما اجازه مدیریت ارائه‌دهندگان خدمت SAML را ندارید",
	INVALID_SERVICE_PROVIDER: "پیکربندی ارائه‌دهنده خدمت نامعتبر است",
	SERVICE_PROVIDER_EXISTS:
		"ارائه‌دهنده خدمتی با این شناسه یا entity ID از قبل وجود دارد",
	SERVICE_PROVIDER_NOT_FOUND: "ارائه‌دهنده خدمت پیدا نشد",
	SERVICE_PROVIDER_IN_CODE:
		"این ارائه‌دهنده خدمت در کد تعریف شده است و اینجا قابل مدیریت نیست",
	INVALID_TENANT: "مستأجر نامعتبر است",
	TENANT_EXISTS: "این سازمان از قبل مستأجر است، یا کلید مستأجر گرفته شده است",
	TENANT_NOT_FOUND: "مستأجر پیدا نشد",
	TENANT_HAS_SERVICE_PROVIDERS:
		"این مستأجر هنوز ارائه‌دهنده خدمت دارد؛ ابتدا آن‌ها را حذف کنید",
	TENANT_KEY_RETIRED:
		"این کلید مستأجر متعلق به مستأجری حذف‌شده بوده و دوباره قابل استفاده نیست",
	INVALID_TENANT_SIGNING_KEY: "کلید امضا نامعتبر است",
	TENANT_SIGNING_KEY_EXISTS:
		"این مستأجر از قبل کلید امضای بعدی دارد؛ ابتدا آن را فعال کنید",
	TENANT_SIGNING_KEY_NOT_FOUND: "این مستأجر کلید امضایی در آن وضعیت ندارد",
	TENANT_SIGNING_KEY_TOO_NEW:
		"کلید امضای بعدی به اندازه کافی منتشر نشده است تا فعال شود",
	INVALID_SIGNING_KEY: "کلید امضا نامعتبر است",
	SIGNING_KEY_EXISTS: "کلید امضای بعدی از قبل وجود دارد؛ ابتدا آن را فعال کنید",
	SIGNING_KEY_NOT_FOUND: "کلید امضایی در آن وضعیت وجود ندارد",
	SIGNING_KEY_TOO_NEW:
		"کلید امضای بعدی به اندازه کافی منتشر نشده است تا فعال شود",
};

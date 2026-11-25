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
	SECOND_FACTOR_REQUIRED:
		"تأیید دومرحله‌ای برای این حساب فعال است. به‌جای آن با کدی از مرحله دوم تأیید کنید.",
};

import type { TranslationDictionary } from "../types";

/**
 * Arabic translations
 */
export const ar: TranslationDictionary = {
	USER_NOT_FOUND: "المستخدم غير موجود",
	FAILED_TO_CREATE_USER: "فشل في إنشاء المستخدم",
	FAILED_TO_CREATE_SESSION: "فشل في إنشاء الجلسة",
	FAILED_TO_UPDATE_USER: "فشل في تحديث المستخدم",
	FAILED_TO_DELETE_USER: "فشل في حذف المستخدم",
	FAILED_TO_GET_SESSION: "فشل في الحصول على الجلسة",
	INVALID_PASSWORD: "كلمة المرور غير صالحة",
	INVALID_EMAIL: "البريد الإلكتروني غير صالح",
	INVALID_EMAIL_OR_PASSWORD: "البريد الإلكتروني أو كلمة المرور غير صالحة",
	INVALID_USER: "مستخدم غير صالح",
	SOCIAL_ACCOUNT_ALREADY_LINKED: "الحساب الاجتماعي مرتبط بالفعل",
	PROVIDER_NOT_FOUND: "مزود الخدمة غير موجود",
	INVALID_TOKEN: "الرمز المميز غير صالح",
	TOKEN_EXPIRED: "انتهت صلاحية الرمز المميز",
	FAILED_TO_GET_USER_INFO: "فشل في الحصول على معلومات المستخدم",
	USER_EMAIL_NOT_FOUND: "بريد المستخدم الإلكتروني غير موجود",
	EMAIL_NOT_VERIFIED: "البريد الإلكتروني غير مُحقق",
	PASSWORD_TOO_SHORT: "كلمة المرور قصيرة جداً",
	PASSWORD_TOO_LONG: "كلمة المرور طويلة جداً",
	USER_ALREADY_EXISTS: "المستخدم موجود بالفعل",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
		"المستخدم موجود بالفعل. استخدم بريداً إلكترونياً آخر.",
	EMAIL_CAN_NOT_BE_UPDATED: "لا يمكن تحديث البريد الإلكتروني",
	CREDENTIAL_ACCOUNT_NOT_FOUND: "حساب بيانات الاعتماد غير موجود",
	SESSION_EXPIRED: "انتهت الجلسة. أعد المصادقة لتنفيذ هذا الإجراء.",
	FAILED_TO_UNLINK_LAST_ACCOUNT: "لا يمكنك إلغاء ربط حسابك الأخير",
	ACCOUNT_NOT_FOUND: "الحساب غير موجود",
	USER_ALREADY_HAS_PASSWORD:
		"المستخدم لديه كلمة مرور بالفعل. قدمها لحذف الحساب.",
	VERIFICATION_EMAIL_NOT_ENABLED: "بريد التحقق غير مفعّل",
	EMAIL_ALREADY_VERIFIED: "البريد الإلكتروني مُحقق بالفعل",
	EMAIL_MISMATCH: "البريد الإلكتروني غير متطابق",
	SESSION_NOT_FRESH: "الجلسة ليست حديثة",
	LINKED_ACCOUNT_ALREADY_EXISTS: "الحساب المرتبط موجود بالفعل",
	VALIDATION_ERROR: "خطأ في التحقق",
	MISSING_FIELD: "هذا الحقل مطلوب",
	PASSWORD_ALREADY_SET: "المستخدم لديه كلمة مرور محددة بالفعل",
	// Email OTP plugin
	OTP_EXPIRED: "انتهت صلاحية الرمز",
	INVALID_OTP: "الرمز غير صالح",
	TOO_MANY_ATTEMPTS: "محاولات كثيرة جداً",
	SEND_VERIFICATION_NOT_IMPLEMENTED:
		"إرسال رسائل التحقق عبر البريد الإلكتروني غير مُعدّ",
	INVALID_OTP_TYPE: "نوع الرمز غير صالح",
	OTP_IS_HASHED: "الرمز مخزَّن بصيغة مجزّأة ولا يمكن إرجاعه كنص صريح",
	CHANGE_EMAIL_WITH_OTP_DISABLED: "تغيير البريد الإلكتروني بالرمز معطّل",
	EMAIL_IS_THE_SAME: "البريد الإلكتروني هو نفسه",
	CURRENT_EMAIL_OTP_REQUIRED: "مطلوب رمز للتحقق من البريد الإلكتروني الحالي",
	EMAIL_ALREADY_IN_USE: "البريد الإلكتروني مستخدم بالفعل",
	OTP_VERIFICATION_FAILED: "تعذّر التحقق من الرمز",
	// Two-factor plugin
	OTP_NOT_ENABLED: "الرموز لمرة واحدة غير مفعّلة",
	OTP_NOT_CONFIGURED: "الرموز لمرة واحدة غير متاحة",
	OTP_HAS_EXPIRED: "انتهت صلاحية الرمز",
	TOTP_NOT_ENABLED: "تطبيق المصادقة غير مفعّل",
	TOTP_ALREADY_ENABLED: "تطبيق المصادقة مفعّل بالفعل",
	TOTP_NOT_CONFIGURED: "تطبيق المصادقة غير متاح",
	PASSKEY_NOT_CONFIGURED: "مفاتيح المرور غير متاحة كعامل ثانٍ",
	PASSKEY_NOT_REGISTERED: "سجّل مفتاح مرور أولاً",
	SETUP_ALREADY_STARTED:
		"بدأ إعداد آخر للتحقق بخطوتين في الوقت نفسه. ابدأ من جديد.",
	SECOND_FACTOR_CHANGE_IN_PROGRESS:
		"لم يكتمل بعد تغيير آخر على مفاتيح المرور أو التحقق بخطوتين لهذا الحساب. حاول مرة أخرى.",
	SECOND_FACTOR_CHANGE_TIMED_OUT:
		"استغرق هذا التغيير على التحقق بخطوتين وقتاً طويلاً وتم إيقافه. تحقق مما إذا كان مفعّلاً ثم ابدأ من جديد.",
	TWO_FACTOR_NOT_ENABLED: "التحقق بخطوتين غير مفعّل",
	BACKUP_CODES_NOT_ENABLED: "الرموز الاحتياطية غير مفعّلة",
	INVALID_BACKUP_CODE: "الرمز الاحتياطي غير صالح",
	INVALID_CODE: "الرمز غير صالح",
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: "محاولات كثيرة جداً. اطلب رمزاً جديداً.",
	ACCOUNT_TEMPORARILY_LOCKED:
		"محاولات تحقق فاشلة كثيرة جداً. تم قفل حسابك مؤقتاً. حاول مرة أخرى لاحقاً.",
	INVALID_TWO_FACTOR_COOKIE:
		"خطوة تسجيل الدخول لم تعد صالحة. سجّل الدخول مرة أخرى.",
	SECOND_FACTOR_REQUIRED:
		"هذا الحساب مفعّل عليه التحقق بخطوتين. أكّد برمز من الخطوة الثانية بدلاً من ذلك.",
};

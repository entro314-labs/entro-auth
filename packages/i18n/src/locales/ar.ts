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
	ID_TOKEN_NOT_SUPPORTED: "id_token غير مدعوم",
	INVALID_ID_TOKEN_NONCE:
		"nonce الخاص بـ id_token مفقود أو منتهي الصلاحية أو غير معروف",
	ID_TOKEN_NONCE_NOT_ENABLED:
		"قيم nonce الصادرة لـ id_token غير مفعّلة لمزود الخدمة هذا",
	CHANGE_EMAIL_DISABLED: "تغيير البريد الإلكتروني معطّل",
	CROSS_SITE_NAVIGATION_LOGIN_BLOCKED:
		"تم حظر تسجيل الدخول عبر التنقل بين المواقع. يبدو أن هذا الطلب هجوم CSRF.",
	INVALID_ORIGIN: "المصدر غير صالح",
	INVALID_CALLBACK_URL: "callbackURL غير صالح",
	INVALID_REDIRECT_URL: "redirectURL غير صالح",
	INVALID_ERROR_CALLBACK_URL: "errorCallbackURL غير صالح",
	INVALID_NEW_USER_CALLBACK_URL: "newUserCallbackURL غير صالح",
	MISSING_OR_NULL_ORIGIN: "Origin مفقود أو null",
	CALLBACK_URL_REQUIRED: "callbackURL مطلوب",
	FAILED_TO_CREATE_VERIFICATION: "تعذّر إنشاء التحقق",
	FIELD_NOT_ALLOWED: "غير مسموح بتعيين الحقل",
	ASYNC_VALIDATION_NOT_SUPPORTED: "التحقق غير المتزامن غير مدعوم",
	METHOD_NOT_ALLOWED_DEFER_SESSION_REQUIRED:
		"طريقة POST تتطلب تفعيل deferSessionRefresh في إعدادات الجلسة",
	BODY_MUST_BE_AN_OBJECT: "يجب أن يكون جسم الطلب كائناً",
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
	PROVIDER_NOT_LINKED:
		"طريقة تسجيل الدخول هذه غير مرتبطة بالحساب. سجّل الدخول بطريقة أخرى ثم اربطها من حسابك.",
	// Organization plugin
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION:
		"غير مسموح لك بإنشاء مؤسسة جديدة",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS:
		"لقد بلغت الحد الأقصى لعدد المؤسسات",
	ORGANIZATION_ALREADY_EXISTS: "المؤسسة موجودة بالفعل",
	ORGANIZATION_SLUG_ALREADY_TAKEN: "slug المؤسسة محجوز بالفعل",
	ORGANIZATION_NOT_FOUND: "المؤسسة غير موجودة",
	USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION: "المستخدم ليس عضواً في المؤسسة",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_ORGANIZATION:
		"غير مسموح لك بتحديث هذه المؤسسة",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_ORGANIZATION:
		"غير مسموح لك بحذف هذه المؤسسة",
	NO_ACTIVE_ORGANIZATION: "لا توجد مؤسسة نشطة",
	USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION:
		"المستخدم عضو في هذه المؤسسة بالفعل",
	MEMBER_NOT_FOUND: "العضو غير موجود",
	ROLE_NOT_FOUND: "الدور غير موجود",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM: "غير مسموح لك بإنشاء فريق جديد",
	TEAM_ALREADY_EXISTS: "الفريق موجود بالفعل",
	TEAM_NOT_FOUND: "الفريق غير موجود",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
		"لا يمكنك مغادرة المؤسسة وأنت مالكها الوحيد",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER:
		"لا يمكنك مغادرة المؤسسة وتركها بلا مالك",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER: "غير مسموح لك بحذف هذا العضو",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION:
		"غير مسموح لك بدعوة مستخدمين إلى هذه المؤسسة",
	USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
		"المستخدم مدعو إلى هذه المؤسسة بالفعل",
	INVITATION_NOT_FOUND: "الدعوة غير موجودة",
	YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION: "لست مستلم الدعوة",
	EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
		"يجب التحقق من البريد الإلكتروني قبل قبول الدعوة أو رفضها",
	EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
		"يجب التحقق من البريد الإلكتروني لعرض دعوات بريد الجلسة الإلكتروني أو عرض قائمتها",
	YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION:
		"غير مسموح لك بإلغاء هذه الدعوة",
	YOU_ARE_NOT_ALLOWED_TO_LIST_INVITATIONS:
		"غير مسموح لك بعرض قائمة دعوات هذه المؤسسة",
	INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION:
		"الداعي لم يعد عضواً في المؤسسة",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE:
		"غير مسموح لك بدعوة مستخدم بهذا الدور",
	FAILED_TO_RETRIEVE_INVITATION: "فشل في الحصول على الدعوة",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS:
		"لقد بلغت الحد الأقصى لعدد الفرق",
	UNABLE_TO_REMOVE_LAST_TEAM: "تعذّرت إزالة الفريق الأخير",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER: "غير مسموح لك بتحديث هذا العضو",
	ORGANIZATION_MEMBERSHIP_LIMIT_REACHED: "تم بلوغ الحد الأقصى لعضوية المؤسسة",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION:
		"غير مسموح لك بإنشاء فرق في هذه المؤسسة",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_TEAMS_IN_THIS_ORGANIZATION:
		"غير مسموح لك بحذف فرق في هذه المؤسسة",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_TEAM: "غير مسموح لك بتحديث هذا الفريق",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_TEAM: "غير مسموح لك بحذف هذا الفريق",
	INVITATION_LIMIT_REACHED: "تم بلوغ الحد الأقصى للدعوات",
	TEAM_MEMBER_LIMIT_REACHED: "تم بلوغ الحد الأقصى لأعضاء الفريق",
	USER_IS_NOT_A_MEMBER_OF_THE_TEAM: "المستخدم ليس عضواً في الفريق",
	YOU_CAN_NOT_ACCESS_THE_MEMBERS_OF_THIS_TEAM:
		"غير مسموح لك بعرض قائمة أعضاء هذا الفريق",
	YOU_DO_NOT_HAVE_AN_ACTIVE_TEAM: "ليس لديك فريق نشط",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM_MEMBER:
		"غير مسموح لك بإنشاء عضو جديد",
	YOU_ARE_NOT_ALLOWED_TO_REMOVE_A_TEAM_MEMBER:
		"غير مسموح لك بإزالة عضو من الفريق",
	YOU_ARE_NOT_ALLOWED_TO_ACCESS_THIS_ORGANIZATION:
		"غير مسموح لك بالوصول إلى هذه المؤسسة بصفة مالك",
	YOU_ARE_NOT_A_MEMBER_OF_THIS_ORGANIZATION: "لست عضواً في هذه المؤسسة",
	MISSING_AC_INSTANCE:
		"يتطلب التحكم الديناميكي في الوصول نسخة ac معرّفة مسبقاً في إضافة auth على الخادم. راجع سجلات الخادم لمزيد من المعلومات",
	YOU_MUST_BE_IN_AN_ORGANIZATION_TO_CREATE_A_ROLE:
		"يجب أن تكون ضمن مؤسسة لإنشاء دور",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_ROLE: "غير مسموح لك بإنشاء دور",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_A_ROLE: "غير مسموح لك بتحديث دور",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_A_ROLE: "غير مسموح لك بحذف دور",
	YOU_ARE_NOT_ALLOWED_TO_READ_A_ROLE: "غير مسموح لك بقراءة دور",
	YOU_ARE_NOT_ALLOWED_TO_LIST_A_ROLE: "غير مسموح لك بعرض قائمة الأدوار",
	YOU_ARE_NOT_ALLOWED_TO_GET_A_ROLE: "غير مسموح لك بجلب دور",
	TOO_MANY_ROLES: "لدى هذه المؤسسة عدد كبير جداً من الأدوار",
	INVALID_RESOURCE: "الصلاحية المقدَّمة تتضمن مورداً غير صالح",
	ROLE_NAME_IS_ALREADY_TAKEN: "اسم الدور هذا محجوز بالفعل",
	CANNOT_DELETE_A_PRE_DEFINED_ROLE: "لا يمكن حذف دور معرّف مسبقاً",
	ROLE_IS_ASSIGNED_TO_MEMBERS:
		"لا يمكن حذف دور مُسند إلى أعضاء. يُرجى إسناد دور آخر إلى الأعضاء أولاً",
	INVALID_TEAM_ID: "معرّف الفريق يحتوي على حرف محجوز",
	// Admin plugin
	YOU_CANNOT_BAN_YOURSELF: "لا يمكنك حظر نفسك",
	YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE:
		"غير مسموح لك بتغيير دور المستخدمين",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_USERS: "غير مسموح لك بإنشاء مستخدمين",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS: "غير مسموح لك بعرض قائمة المستخدمين",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS_SESSIONS:
		"غير مسموح لك بعرض قائمة جلسات المستخدمين",
	YOU_ARE_NOT_ALLOWED_TO_BAN_USERS: "غير مسموح لك بحظر المستخدمين",
	YOU_ARE_NOT_ALLOWED_TO_IMPERSONATE_USERS:
		"غير مسموح لك بانتحال هوية المستخدمين",
	YOU_ARE_NOT_ALLOWED_TO_REVOKE_USERS_SESSIONS:
		"غير مسموح لك بإبطال جلسات المستخدمين",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_USERS: "غير مسموح لك بحذف المستخدمين",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PASSWORD:
		"غير مسموح لك بتعيين كلمة مرور المستخدمين",
	BANNED_USER: "تم حظرك من هذا التطبيق",
	YOU_ARE_NOT_ALLOWED_TO_GET_USER: "غير مسموح لك بجلب المستخدم",
	NO_DATA_TO_UPDATE: "لا توجد بيانات للتحديث",
	TWO_FACTOR_CLAIM_CANNOT_BE_UPDATED:
		"لا يمكن تعيين قفل التحقق بخطوتين الخاص بالحساب",
	TWO_FACTOR_ENABLED_MUST_BE_A_BOOLEAN:
		"يجب أن تكون قيمة twoFactorEnabled إما true أو false",
	TWO_FACTOR_NEEDS_A_SECOND_STEP:
		"ليس لدى هذا الحساب ما يُجري به خطوة ثانية. يُفعَّل التحقق بخطوتين من الحساب نفسه، أو يتطلب رموزاً مُرسلة أو مفتاح مرور.",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_USERS: "غير مسموح لك بتحديث المستخدمين",
	YOU_CANNOT_REMOVE_YOURSELF: "لا يمكنك إزالة نفسك",
	YOU_ARE_NOT_ALLOWED_TO_SET_NON_EXISTENT_VALUE:
		"غير مسموح لك بتعيين قيمة دور غير موجودة",
	YOU_CANNOT_IMPERSONATE_ADMINS: "لا يمكنك انتحال هوية المسؤولين",
	INVALID_ROLE_TYPE: "نوع الدور غير صالح",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_EMAIL:
		"غير مسموح لك بتحديث البريد الإلكتروني للمستخدمين",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PHONE_NUMBER:
		"غير مسموح لك بتحديث رقم هاتف المستخدمين",
	PASSWORD_CANNOT_BE_UPDATED_VIA_UPDATE_USER:
		"لا يمكن تحديث كلمة المرور عبر update-user. استخدم نقطة النهاية set-user-password بدلاً من ذلك",
	USER_ID_CANNOT_BE_UPDATED: "لا يمكن تحديث معرّف المستخدم",
	// Phone number plugin
	INVALID_PHONE_NUMBER: "رقم الهاتف غير صالح",
	PHONE_NUMBER_EXIST: "رقم الهاتف موجود بالفعل",
	PHONE_NUMBER_NOT_EXIST: "رقم الهاتف غير مسجّل",
	INVALID_PHONE_NUMBER_OR_PASSWORD: "رقم الهاتف أو كلمة المرور غير صالحة",
	UNEXPECTED_ERROR: "خطأ غير متوقع",
	OTP_NOT_FOUND: "OTP غير موجود",
	PHONE_NUMBER_NOT_VERIFIED: "رقم الهاتف غير مُحقق",
	PHONE_NUMBER_PENDING_VERIFICATION: "رقم الهاتف يتطلب إثبات ملكية الحساب",
	PHONE_NUMBER_CANNOT_BE_UPDATED: "لا يمكن تحديث رقم الهاتف",
	PHONE_NUMBER_CANNOT_BE_SET: "لا يمكن تعيين رقم الهاتف إلا بالتحقق منه",
	SEND_OTP_NOT_IMPLEMENTED: "sendOTP غير منفَّذ",
	// Username plugin
	INVALID_USERNAME_OR_PASSWORD: "اسم المستخدم أو كلمة المرور غير صالحة",
	USERNAME_IS_ALREADY_TAKEN: "اسم المستخدم محجوز بالفعل. يُرجى تجربة اسم آخر.",
	USERNAME_TOO_SHORT: "اسم المستخدم قصير جداً",
	USERNAME_TOO_LONG: "اسم المستخدم طويل جداً",
	INVALID_USERNAME: "اسم المستخدم غير صالح",
	INVALID_DISPLAY_USERNAME: "اسم المستخدم المعروض غير صالح",
	USERNAME_IS_IMMUTABLE: "لا يمكن تحديث اسم المستخدم",
	// Waitlist plugin
	INVITATION_REQUIRED: "التسجيل يتطلب دعوة",
	INVALID_INVITATION: "الدعوة غير صالحة أو انتهت صلاحيتها",
	// Passkey plugin
	ORIGIN_NOT_CONFIGURED:
		"مصدر مفتاح المرور غير مُعدّ. عيّن خيار `origin` في إضافة مفاتيح المرور أو اضبط `baseURL`.",
	CHALLENGE_NOT_FOUND: "التحدي غير موجود",
	SIGN_IN_DISABLED: "تسجيل الدخول بمفتاح المرور وحده معطّل",
	SETUP_NOT_STARTED: "لا يوجد إعداد للتحقق بخطوتين بمفتاح مرور بانتظار الإكمال.",
	USER_VERIFICATION_REQUIRED:
		"هذا الحساب مفعّل عليه التحقق بخطوتين. سجّل الدخول بكلمة مرورك، أو بمفتاح مرور يتحقق من رمز PIN أو بصمة إصبعك أو وجهك.",
	PASSKEY_REMOVAL_PENDING:
		"تجري إزالة أحد مفاتيح المرور لهذا الحساب، ولم تؤكد قاعدة البيانات ذلك. لم يعد يُحتسب ضمن مفاتيح مرور الحساب. اطلب تلك الإزالة مرة أخرى؛ لا يمكن إزالة أي مفتاح مرور آخر حتى تكتمل.",
	ONLY_SECOND_FACTOR:
		"مفتاح المرور هذا هو العامل الثاني الوحيد للحساب. أضف عاملاً آخر، أو أوقف التحقق بخطوتين، قبل إزالته.",
	YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY:
		"غير مسموح لك بتسجيل مفتاح المرور هذا",
	FAILED_TO_VERIFY_REGISTRATION: "فشل في التحقق من التسجيل",
	PASSKEY_NOT_FOUND: "مفتاح المرور غير موجود",
	AUTHENTICATION_FAILED: "فشلت المصادقة",
	UNABLE_TO_CREATE_SESSION: "تعذّر إنشاء الجلسة",
	FAILED_TO_UPDATE_PASSKEY: "فشل في تحديث مفتاح المرور",
	PREVIOUSLY_REGISTERED: "مسجّل مسبقاً",
	REGISTRATION_CANCELLED: "تم إلغاء التسجيل",
	AUTH_CANCELLED: "تم إلغاء المصادقة",
	UNKNOWN_ERROR: "حدث خطأ ما",
	SESSION_REQUIRED: "تسجيل مفتاح المرور يتطلب جلسة مُصادقاً عليها",
	RESOLVE_USER_REQUIRED:
		"تسجيل مفتاح المرور يتطلب جلسة مُصادقاً عليها أو دالة رد النداء resolveUser عندما تكون قيمة requireSession هي false",
	RESOLVED_USER_INVALID: "المستخدم الذي تم تحديده غير صالح",
	// Anonymous plugin
	INVALID_EMAIL_FORMAT: "لم يُنشأ البريد الإلكتروني بصيغة صالحة",
	COULD_NOT_CREATE_SESSION: "تعذّر إنشاء الجلسة",
	ANONYMOUS_USERS_CANNOT_SIGN_IN_AGAIN_ANONYMOUSLY:
		"لا يمكن للمستخدمين المجهولين تسجيل الدخول مرة أخرى كمجهولين",
	FAILED_TO_DELETE_ANONYMOUS_USER: "فشل في حذف المستخدم المجهول",
	FAILED_TO_DELETE_ANONYMOUS_USER_SESSIONS: "فشل في حذف جلسات المستخدم المجهول",
	USER_IS_NOT_ANONYMOUS: "المستخدم ليس مجهولاً",
	DELETE_ANONYMOUS_USER_DISABLED: "حذف المستخدمين المجهولين معطّل",
	// Multi-session plugin
	INVALID_SESSION_TOKEN: "رمز الجلسة المميز غير صالح",
	// Generic OAuth plugin
	INVALID_OAUTH_CONFIGURATION: "إعدادات OAuth غير صالحة",
	TOKEN_URL_NOT_FOUND:
		"إعدادات OAuth غير صالحة. عنوان URL للرمز المميز غير موجود.",
	PUSHED_AUTHORIZATION_REQUEST_FAILED: "فشل طلب التفويض المُرسَل مسبقاً",
	// Device authorization plugin
	INVALID_DEVICE_CODE: "رمز الجهاز غير صالح",
	EXPIRED_DEVICE_CODE: "انتهت صلاحية رمز الجهاز",
	EXPIRED_USER_CODE: "انتهت صلاحية رمز المستخدم",
	AUTHORIZATION_PENDING: "التفويض قيد الانتظار",
	ACCESS_DENIED: "تم رفض الوصول",
	INVALID_USER_CODE: "رمز المستخدم غير صالح",
	DEVICE_CODE_ALREADY_PROCESSED: "تمت معالجة رمز الجهاز بالفعل",
	DEVICE_CODE_NOT_CLAIMED:
		"لم تطالب أي جلسة تحقق برمز الجهاز؛ استدعِ `GET /device` مع `user_code` وأنت مسجّل الدخول قبل الموافقة أو الرفض",
	POLLING_TOO_FREQUENTLY: "الاستعلام متكرر أكثر من اللازم",
	INVALID_DEVICE_CODE_STATUS: "حالة رمز الجهاز غير صالحة",
	AUTHENTICATION_REQUIRED: "المصادقة مطلوبة",
	// Captcha plugin
	VERIFICATION_FAILED: "فشل التحقق من Captcha",
	MISSING_RESPONSE: "استجابة CAPTCHA مفقودة",
	// OAuth popup plugin
	POPUP_SIGN_IN_FAILED: "فشل تسجيل الدخول عبر النافذة المنبثقة",
	POPUP_BLOCKED: "حظر المتصفح نافذة تسجيل الدخول المنبثقة",
	POPUP_CLOSED: "أُغلقت نافذة تسجيل الدخول المنبثقة قبل الإكمال",
	POPUP_TIMEOUT: "انتهت مهلة نافذة تسجيل الدخول المنبثقة",
	// Have I Been Pwned plugin
	PASSWORD_COMPROMISED:
		"كلمة المرور التي أدخلتها تعرّضت للاختراق. يُرجى اختيار كلمة مرور مختلفة.",
};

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
	TOO_MANY_REQUESTS: "طلبات كثيرة جدًا. حاول مرة أخرى لاحقًا.",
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
	FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE:
		"تعذّر إبطال تحدي المصادقة الثنائية",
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
	ORGANIZATION_DELETION_DISABLED: "حذف المؤسسات معطّل",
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
	YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION:
		"أنت المالك الوحيد لمؤسسة. أكّد أنه يمكن تركها بلا مالك قبل حذف حسابك",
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
	INVITATION_EMAIL_NOT_SENT: "تعذّر إرسال رسالة الدعوة، لذلك لم تتم دعوة أحد",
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
	TOO_MANY_MEMBER_ROLES: "تم تعيين عدد كبير جدًا من الأدوار لهذا العضو",
	PERMISSION_CHECK_LIMIT_EXCEEDED:
		"تم طلب عدد كبير جدًا من الصلاحيات في فحص واحد",
	INVALID_PERMISSION_REQUEST: "طلب فحص الصلاحيات غير صالح",
	INVALID_RESOURCE: "الصلاحية المقدَّمة تتضمن مورداً غير صالح",
	ROLE_NAME_IS_ALREADY_TAKEN: "اسم الدور هذا محجوز بالفعل",
	INVALID_ROLE_NAME: "اسم الدور غير صالح",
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
	NOT_ALLOWED_TO_MANAGE_WAITLIST: "غير مسموح لك بإدارة قائمة الانتظار",
	// Audit log plugin
	NOT_ALLOWED_TO_READ_AUDIT_LOG: "غير مسموح لك بقراءة إدخالات سجل التدقيق هذه",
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
	PASSKEY_NOT_REMOVED: "تعذّرت إزالة مفتاح المرور. لم يتغيّر شيء.",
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
	USER_INFO_SUBJECT_MISMATCH:
		"تشير استجابة UserInfo ورمز ID المميز إلى مستخدمَين مختلفين",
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
	// API key plugin
	INVALID_METADATA_TYPE: "يجب أن تكون قيمة metadata كائناً أو undefined",
	REFILL_AMOUNT_AND_INTERVAL_REQUIRED:
		"refillAmount مطلوب عند تحديد refillInterval",
	REFILL_INTERVAL_AND_AMOUNT_REQUIRED:
		"refillInterval مطلوب عند تحديد refillAmount",
	USER_BANNED: "المستخدم محظور",
	UNAUTHORIZED_SESSION: "جلسة غير مصرّح بها أو غير صالحة",
	KEY_NOT_FOUND: "مفتاح API غير موجود",
	KEY_DISABLED: "مفتاح API معطّل",
	KEY_EXPIRED: "انتهت صلاحية مفتاح API",
	USAGE_EXCEEDED: "بلغ مفتاح API الحد الأقصى للاستخدام",
	KEY_NOT_RECOVERABLE: "لا يمكن استرداد مفتاح API",
	EXPIRES_IN_IS_TOO_SMALL: "قيمة expiresIn أصغر من الحد الأدنى المحدد مسبقاً.",
	EXPIRES_IN_IS_TOO_LARGE: "قيمة expiresIn أكبر من الحد الأقصى المحدد مسبقاً.",
	INVALID_REMAINING: "العدد المتبقي كبير جداً أو صغير جداً.",
	INVALID_PREFIX_LENGTH: "طول البادئة كبير جداً أو صغير جداً.",
	INVALID_NAME_LENGTH: "طول الاسم كبير جداً أو صغير جداً.",
	METADATA_DISABLED: "metadata معطّل.",
	RATE_LIMIT_EXCEEDED: "تم تجاوز حد معدّل الطلبات.",
	RATE_LIMITED: "تم تجاوز حد معدّل الطلبات.",
	NO_VALUES_TO_UPDATE: "لا توجد قيم للتحديث.",
	KEY_DISABLED_EXPIRATION: "القيم المخصصة لانتهاء صلاحية المفتاح معطّلة.",
	INVALID_API_KEY: "مفتاح API غير صالح.",
	INVALID_USER_ID_FROM_API_KEY: "ID المستخدم المأخوذ من مفتاح API غير صالح.",
	INVALID_REFERENCE_ID_FROM_API_KEY: "ID المرجع المأخوذ من مفتاح API غير صالح.",
	INVALID_API_KEY_GETTER_RETURN_TYPE:
		"أعادت دالة جلب مفتاح API نوع مفتاح غير صالح. المتوقع string.",
	SERVER_ONLY_PROPERTY:
		"الخاصية التي تحاول تعيينها لا يمكن تعيينها إلا من نسخة auth على الخادم.",
	FAILED_TO_UPDATE_API_KEY: "فشل في تحديث مفتاح API",
	NAME_REQUIRED: "اسم مفتاح API مطلوب.",
	ORGANIZATION_ID_REQUIRED: "ID المؤسسة مطلوب لمفاتيح API المملوكة للمؤسسات.",
	USER_NOT_MEMBER_OF_ORGANIZATION:
		"لست عضواً في المؤسسة المالكة لمفتاح API هذا.",
	INSUFFICIENT_API_KEY_PERMISSIONS:
		"ليست لديك صلاحية لتنفيذ هذا الإجراء على مفاتيح API التابعة للمؤسسة.",
	NO_DEFAULT_API_KEY_CONFIGURATION_FOUND:
		"لم يُعثر على إعدادات api-key افتراضية.",
	ORGANIZATION_PLUGIN_REQUIRED:
		"إضافة organization مطلوبة لمفاتيح API المملوكة للمؤسسات. يُرجى تثبيت إضافة organization وإعدادها.",
	// CIBA plugin
	INVALID_SCOPE: "يجب أن يتضمن النطاق المطلوب 'openid'",
	RESOURCE_DROPS_OPENID: "الموارد المطلوبة لا تسمح بالنطاق 'openid'",
	UNAPPROVED_RESOURCE: "المورد المطلوب لم تتم الموافقة عليه لهذا الطلب",
	INVALID_BINDING_MESSAGE: "يجب أن يكون binding_message نصاً عادياً",
	UNKNOWN_USER_ID: "تعذّر العثور على المستخدم الذي يحدده التلميح",
	EXACTLY_ONE_HINT:
		"مطلوب واحد فقط من login_hint أو id_token_hint أو login_hint_token",
	UNSUPPORTED_HINT: "المدعوم هو login_hint فقط",
	UNSUPPORTED_DELIVERY_MODE: "العميل غير مسجّل لوضع تسليم يدعمه هذا الخادم",
	NOTIFICATION_TOKEN_REQUIRED:
		"client_notification_token مطلوب للتسليم بوضع ping",
	INVALID_AUTH_REQ_ID: "auth_req_id غير صالح أو سبق استخدامه",
	EXPIRED_AUTH_REQ_ID: "انتهت صلاحية auth_req_id",
	UNKNOWN_REQUEST:
		"طلب تسجيل الدخول هذا غير صالح أو انتهت صلاحيته أو أُرسل إلى حساب آخر",
	SCOPE_NOT_REQUESTED:
		"يجب أن تكون النطاقات الموافق عليها ضمن النطاقات المطلوبة",
	INVALID_AUTHORIZATION_DETAILS:
		"قيمة authorization_details سيئة التنسيق أو من نوع غير مدعوم أو غير صالحة لنوعها",
	AUTHORIZATION_DETAILS_ON_POLL:
		"authorization_details غير مقبول عند الاستعلام من نقطة نهاية الرمز المميز",
	INVALID_ACTOR: "الجهة الفاعلة لهذا الطلب ليست مطالبة act صالحة وفق RFC 8693",
	UNSUPPORTED_ACR:
		'قيمة acr، أو "0" عند عدم تحديدها، غير موجودة ضمن acrValuesSupported لدى مزود الخدمة',
	// SSO plugin
	SINGLE_LOGOUT_NOT_ENABLED: "Single Logout غير مفعّل",
	INVALID_LOGOUT_RESPONSE: "LogoutResponse غير صالح",
	INVALID_LOGOUT_REQUEST: "LogoutRequest غير صالح",
	LOGOUT_FAILED_AT_IDP: "فشل تسجيل الخروج لدى IdP",
	IDP_SLO_NOT_SUPPORTED: "IdP لا يدعم Single Logout Service",
	SAML_PROVIDER_NOT_FOUND: "مزود خدمة SAML غير موجود",
	CERT_SOURCE_MISSING:
		"يتطلب samlConfig شهادة توقيع (cert أو idpMetadata.cert) أو مستند XML في idpMetadata.metadata.",
	// SSO: provider registration and domain verification
	DOMAIN_VERIFIED: "تم التحقق من النطاق مسبقًا",
	IDENTIFIER_TOO_LONG: "معرّف التحقق يتجاوز حد تسمية DNS البالغ 63 حرفًا",
	NO_PENDING_VERIFICATION: "لا يوجد تحقق من النطاق قيد الانتظار",
	DOMAIN_VERIFICATION_FAILED: "تعذّر التحقق من ملكية النطاق. حاول مرة أخرى لاحقًا",
	INVALID_DOMAIN: "النطاق غير صالح",
	SSO_PROVIDER_CHANGED:
		"تغيّر مزود SSO أثناء تنفيذ الطلب. أعد تحميل المزود وحاول مرة أخرى",
	SSO_PROVIDER_MUTATION_REJECTED: "تعديل مزود SSO غير مسموح به",
	SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH:
		"يجب أن تفرض بيانات التعريف لمزود خدمة SAML توقيع التأكيدات",
	SAML_INVALID_SP_METADATA: "بيانات التعريف لمزود خدمة SAML غير صالحة",
	// SSO: managing a provider, and what a callback sends on as `error=`
	SSO_PROVIDER_REGISTRATION_DISABLED: "تسجيل مزودي SSO معطّل",
	SSO_PROVIDER_LIMIT_REACHED: "لقد بلغت الحد الأقصى لعدد مزودي SSO",
	SSO_NOT_AN_ORGANIZATION_MEMBER: "لست عضوًا في المؤسسة",
	SSO_ORGANIZATION_ADMIN_REQUIRED:
		"يجب أن تكون مالك المؤسسة أو أحد مسؤوليها لتسجيل مزودي SSO",
	SSO_PROVIDER_ID_RESERVED: "معرّف المزود هذا محجوز ولا يمكن استخدامه لمزود SSO",
	SSO_PROVIDER_ALREADY_EXISTS: "يوجد مزود SSO بهذا المعرّف مسبقًا",
	SSO_PROVIDER_NOT_FOUND: "مزود SSO غير موجود",
	SSO_DOMAIN_NOT_VERIFIED: "لم يتم التحقق من نطاق المزود",
	SSO_INVALID_PROVIDER: "مزود SSO غير صالح",
	SSO_PROVIDER_PRIVATE_ADDRESS:
		"مزود SSO هذا موجود على شبكة خاصة ولا يمكن استخدامه",
	SSO_PROVIDER_ORIGIN_NOT_ALLOWED:
		"لدى مزود SSO هذا عنوان غير مدرج في قائمة العناوين المسموح بها",
	SSO_PROVIDER_ACCESS_DENIED: "ليس لديك صلاحية الوصول إلى هذا المزود",
	SSO_PROVIDER_HAS_LINKED_ACCOUNTS:
		"لا يمكن تغيير حقول هوية مزود SSO ما دامت هناك حسابات مرتبطة به",
	MISSING_USER_INFO: "لم يرسل مزود الهوية معرّف مستخدم أو عنوان بريد إلكتروني",
	SSO_PROFILE_MAPPING_FAILED: "تعذّر ربط بيانات ملف SSO",
	SSO_USER_RESOLUTION_FAILED: "تعذّر تحديد مستخدم SSO",
	// SIWE plugin
	SIWE_INVALID_NONCE:
		"يجب أن تُرجع SIWE getNonce قيمة nonce وفق ERC-4361: من 8 إلى 250 حرفًا أبجديًا رقميًا.",
	UNAUTHORIZED_SIWE_MESSAGE_MISMATCH:
		"غير مصرّح: رسالة SIWE لا تطابق قيمة nonce أو النطاق أو العنوان أو معرّف السلسلة المتوقع",
	UNAUTHORIZED_INVALID_OR_EXPIRED_NONCE:
		"غير مصرّح: قيمة nonce غير صالحة أو منتهية الصلاحية",
	UNAUTHORIZED_SIWE_MESSAGE_EXPIRED: "غير مصرّح: انتهت صلاحية رسالة SIWE",
	UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID: "غير مصرّح: رسالة SIWE غير صالحة بعد",
	// DBSC plugin
	INVALID_REGISTRATION: "تسجيل جلسة مرتبطة بالجهاز غير صالح",
	SESSION_ALREADY_BOUND: "الجلسة مرتبطة بجهاز بالفعل",
	// OpsisID plugin
	OPSISID_UNAVAILABLE: "تعذّر الوصول إلى OpsisID أو رفض الطلب",
	WEBHOOK_NOT_CONFIGURED: "لم يتم تكوين سرّ webhook لـ OpsisID",
	INVALID_WEBHOOK_SIGNATURE: "توقيع webhook الخاص بـ OpsisID غير صالح",
	// Agent auth plugin
	INVALID_REQUEST:
		"طلب غير سليم الصياغة أو تنقصه حقول مطلوبة أو أنواع معاملاته غير صالحة",
	INVALID_JWT: "JWT غير صالح أو منتهي الصلاحية أو فشل التحقق من توقيعه",
	AGENT_REVOKED: "تم إلغاء الوكيل",
	GRANT_REVOKED: "تم إلغاء منح القدرة",
	AGENT_EXPIRED: "انتهت جلسة الوكيل",
	ABSOLUTE_LIFETIME_EXCEEDED: "انقضى العمر الأقصى المطلق للوكيل",
	AGENT_PENDING: "لا يزال الوكيل في انتظار الموافقة",
	AGENT_REJECTED: "تم رفض تسجيل الوكيل",
	AGENT_CLAIMED: "تمت المطالبة بالوكيل ولم يعد نشطاً",
	AGENT_NOT_EXPIRED: "الوكيل ليس في حالة انتهاء صلاحية",
	HOST_REVOKED: "تم إلغاء المضيف",
	HOST_PENDING: "لا يزال المضيف في انتظار الموافقة",
	UNAUTHORIZED: "غير مصرح لك بتنفيذ هذا الإجراء",
	INTERNAL_ERROR: "تعذّر على الخادم إكمال الطلب",
	UNSUPPORTED_MODE: "الوضع المطلوب غير مدعوم من هذا الخادم",
	UNSUPPORTED_ALGORITHM:
		"خوارزمية المفتاح ليست ضمن المجموعة التي يدعمها الخادم",
	INVALID_CAPABILITIES:
		"اسم قدرة واحد أو أكثر من الأسماء المطلوبة غير موجود أو محظور",
	AGENT_EXISTS: "يوجد وكيل مسجّل بالفعل بهذا المفتاح العام",
	ALREADY_GRANTED: "جميع القدرات المطلوبة ممنوحة بالفعل",
	CAPABILITY_NOT_GRANTED: "ليس لدى الوكيل منح نشط لهذه القدرة",
	LIMIT_EXCEEDED: "يتجاوز الطلب حدود الوكيل لهذه القدرة",
	CAPABILITY_BLOCKED:
		"قدرة واحدة أو أكثر من القدرات المطلوبة محظورة بموجب سياسة الخادم",
	AGENT_NOT_FOUND: "الوكيل غير موجود",
	HOST_NOT_FOUND: "المضيف غير موجود",
	INVALID_PUBLIC_KEY: "المفتاح العام غير صالح أو غير سليم الصياغة",
	JWT_REPLAY: "تم استخدام JWT هذا من قبل",
	REQUEST_BINDING_MISMATCH: "ربط الطلب لا يطابق JWT",
	HOST_EXPIRED: "انتهت صلاحية المضيف",
	HOST_ALREADY_LINKED: "المضيف مرتبط بالفعل بمستخدم آخر",
	HOST_KEY_PROOF_REQUIRED:
		"تتطلب نقطة النهاية هذه إثبات مفتاح المضيف (host-key-proof+jwt موقّع بالمفتاح) لتسجيل مفتاح المضيف. قم بترقية @entro-auth/agent و@entro-auth/agent-cli اللذين يرسلانه.",
	HOST_KEY_PROOF_INVALID:
		"إثبات مفتاح المضيف غير صالح أو منتهي الصلاحية أو أُعيد استخدامه أو غير مرتبط بهذا الطلب",
	HOST_NOT_PENDING_ENROLLMENT: "المضيف ليس في حالة تسجيل معلّق",
	DYNAMIC_HOST_REGISTRATION_DISABLED:
		"التسجيل الديناميكي للمضيفين معطّل. فعّله بتمرير `allowDynamicHostRegistration: true` إلى `agentAuth({...})`، أو سجّل مضيفك مسبقاً عبر `POST /host/create` + `POST /host/enroll`. راجع https://entroauth.com/docs/plugins/agent-auth",
	ENROLLMENT_TOKEN_INVALID: "رمز التسجيل المميز غير صالح",
	ENROLLMENT_TOKEN_EXPIRED: "انتهت صلاحية رمز التسجيل المميز",
	CAPABILITY_REQUEST_NOT_FOUND: "طلب القدرة غير موجود",
	CAPABILITY_REQUEST_ALREADY_RESOLVED: "تم البتّ في طلب القدرة بالفعل",
	CAPABILITY_REQUEST_OWNER_MISMATCH: "طلب القدرة لا يخص هذا المستخدم",
	FRESH_SESSION_REQUIRED:
		"تتطلب هذه العملية جلسة مصادقة حديثة. يرجى إعادة المصادقة والمحاولة مرة أخرى.",
	CAPABILITY_DENIED: "تم رفض طلب القدرة",
	AGENT_LIMIT_REACHED: "تم بلوغ الحد الأقصى لعدد الوكلاء النشطين لكل مستخدم",
	AUTONOMOUS_OWNER_REQUIRED: "يتطلب الوكلاء المستقلون تحديد مالك لهم",
	CIBA_NOT_FOUND: "طلب مصادقة CIBA غير موجود",
	CIBA_EXPIRED: "انتهت صلاحية طلب مصادقة CIBA",
	CIBA_ALREADY_RESOLVED: "تم البتّ في طلب مصادقة CIBA بالفعل",
	CIBA_SLOW_DOWN: "الاستعلام متكرر أكثر من اللازم، يرجى الإبطاء",
	UNKNOWN_CAPABILITIES: "اسم قدرة واحد أو أكثر غير معروف",
	CAPABILITY_NOT_FOUND: "القدرة غير موجودة",
	AUTH_REQUIRED_FOR_CAPABILITIES:
		"يتطلب هذا الخادم المصادقة لعرض قائمة القدرات. اربط وكيلاً أولاً، ثم أعد المحاولة باستخدام JWT الخاص بالوكيل.",
	CONSTRAINT_VIOLATED: "تم انتهاك قيد واحد أو أكثر من قيود القدرة",
	EXECUTE_NOT_CONFIGURED: "لم يقم الخادم بإعداد معالج لتنفيذ القدرات",
	UNKNOWN_CONSTRAINT_OPERATOR: "يحتوي القيد على عامل تشغيل غير معروف",
	APPROVAL_EXPIRED: "انتهت صلاحية طلب الموافقة",
	WEBAUTHN_NOT_ENROLLED:
		"لا توجد مفاتيح مرور مسجّلة. سجّل مفتاح مرور قبل الموافقة على القدرات التي تتطلب إثبات الحضور الفعلي.",
	WEBAUTHN_REQUIRED:
		"تتطلب هذه الموافقة إثبات الحضور الفعلي. أكمل تحدي WebAuthn.",
	WEBAUTHN_VERIFICATION_FAILED: "فشل التحقق عبر WebAuthn",

	// SAML identity provider plugin
	UNKNOWN_SERVICE_PROVIDER: "مزود خدمة SAML غير معروف",
	ACS_URL_NOT_ALLOWED: "AssertionConsumerServiceURL غير مسجل لمزود الخدمة هذا",
	IDP_INITIATED_NOT_ALLOWED:
		"هذا التطبيق لا يقبل تسجيل الدخول الذي يبدأ من مزود الهوية",
	INVALID_SAML_REQUEST: "طلب SAML غير صالح",
	UNSIGNED_SAML_REQUEST: "مزود الخدمة هذا يتطلب طلبات AuthnRequest موقعة",
	DUPLICATE_REQUEST_ID: "تمت معالجة طلب AuthnRequest هذا من قبل",
	RELAY_STATE_TOO_LONG: "RelayState يتجاوز الطول المسموح به",
	PENDING_REQUEST_NOT_FOUND:
		"انتهت صلاحية طلب تسجيل الدخول عبر SAML أو تم استخدامه من قبل",
	ACCOUNT_INACTIVE: "حسابك غير نشط",
	SESSION_NOT_ALLOWED:
		"لا يمكن استخدام هذا النوع من الجلسات لتسجيل الدخول إلى تطبيقات أخرى",
	REAUTHENTICATION_REQUIRED: "هذا التطبيق يتطلب منك تسجيل الدخول مرة أخرى",
	LOGOUT_NOT_SUPPORTED: "هذا التطبيق غير مهيأ لتسجيل الخروج الموحد",
	LOGOUT_STATE_NOT_FOUND: "انتهت صلاحية تسجيل الخروج أو اكتمل من قبل",
	INVALID_RETURN_TO: "عنوان العودة بعد تسجيل الخروج غير مسموح به",
	REGISTRY_NOT_ALLOWED: "غير مسموح لك بإدارة مزودي خدمة SAML",
	INVALID_SERVICE_PROVIDER: "إعدادات مزود الخدمة غير صالحة",
	SERVICE_PROVIDER_EXISTS: "يوجد بالفعل مزود خدمة بهذا المعرف أو entity ID",
	SERVICE_PROVIDER_NOT_FOUND: "لم يتم العثور على مزود الخدمة",
	SERVICE_PROVIDER_IN_CODE: "مزود الخدمة هذا معرف في الكود ولا يمكن إدارته هنا",
	INVALID_TENANT: "مستأجر غير صالح",
	TENANT_EXISTS: "هذه المؤسسة مستأجر بالفعل، أو مفتاح المستأجر مستخدم",
	TENANT_NOT_FOUND: "لم يتم العثور على المستأجر",
	TENANT_HAS_SERVICE_PROVIDERS: "ما زال لدى هذا المستأجر مزودو خدمة؛ أزلهم أولاً",
	TENANT_KEY_RETIRED:
		"مفتاح المستأجر هذا كان لمستأجر محذوف ولا يمكن استخدامه مرة أخرى",
	INVALID_TENANT_SIGNING_KEY: "مفتاح التوقيع غير صالح",
	TENANT_SIGNING_KEY_EXISTS:
		"لدى هذا المستأجر مفتاح توقيع تالٍ بالفعل؛ فعّله أولاً",
	TENANT_SIGNING_KEY_NOT_FOUND:
		"ليس لدى هذا المستأجر مفتاح توقيع في هذه الحالة",
	TENANT_SIGNING_KEY_TOO_NEW:
		"لم يمضِ على نشر مفتاح التوقيع التالي وقت كافٍ لتفعيله",
	INVALID_SIGNING_KEY: "مفتاح التوقيع غير صالح",
	SIGNING_KEY_EXISTS: "يوجد مفتاح توقيع تالٍ بالفعل؛ فعّله أولاً",
	SIGNING_KEY_NOT_FOUND: "لا يوجد مفتاح توقيع في هذه الحالة",
	SIGNING_KEY_TOO_NEW: "لم يمضِ على نشر مفتاح التوقيع التالي وقت كافٍ لتفعيله",
};

import type { TranslationDictionary } from "../types";

/**
 * Turkish translations
 */
export const tr: TranslationDictionary = {
	USER_NOT_FOUND: "Kullanıcı bulunamadı",
	FAILED_TO_CREATE_USER: "Kullanıcı oluşturulamadı",
	FAILED_TO_CREATE_SESSION: "Oturum oluşturulamadı",
	FAILED_TO_UPDATE_USER: "Kullanıcı güncellenemedi",
	FAILED_TO_DELETE_USER: "Kullanıcı silinemedi",
	FAILED_TO_GET_SESSION: "Oturum alınamadı",
	INVALID_PASSWORD: "Geçersiz şifre",
	INVALID_EMAIL: "Geçersiz e-posta adresi",
	INVALID_EMAIL_OR_PASSWORD: "Geçersiz e-posta adresi veya şifre",
	INVALID_USER: "Geçersiz kullanıcı",
	SOCIAL_ACCOUNT_ALREADY_LINKED: "Sosyal hesap zaten bağlı",
	PROVIDER_NOT_FOUND: "Sağlayıcı bulunamadı",
	INVALID_TOKEN: "Geçersiz token",
	TOKEN_EXPIRED: "Token süresi doldu",
	FAILED_TO_GET_USER_INFO: "Kullanıcı bilgileri alınamadı",
	USER_EMAIL_NOT_FOUND: "Kullanıcı e-posta adresi bulunamadı",
	EMAIL_NOT_VERIFIED: "E-posta adresi doğrulanmadı",
	PASSWORD_TOO_SHORT: "Şifre çok kısa",
	PASSWORD_TOO_LONG: "Şifre çok uzun",
	USER_ALREADY_EXISTS: "Kullanıcı zaten mevcut",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
		"Kullanıcı zaten mevcut. Başka bir e-posta adresi kullanın.",
	EMAIL_CAN_NOT_BE_UPDATED: "E-posta adresi güncellenemiyor",
	CREDENTIAL_ACCOUNT_NOT_FOUND: "Kimlik bilgisi hesabı bulunamadı",
	SESSION_EXPIRED:
		"Oturum süresi doldu. Bu işlemi gerçekleştirmek için yeniden kimlik doğrulayın.",
	FAILED_TO_UNLINK_LAST_ACCOUNT: "Son hesabınızın bağlantısını kaldıramazsınız",
	ACCOUNT_NOT_FOUND: "Hesap bulunamadı",
	USER_ALREADY_HAS_PASSWORD:
		"Kullanıcının zaten bir şifresi var. Hesabı silmek için şifreyi girin.",
	VERIFICATION_EMAIL_NOT_ENABLED: "Doğrulama e-postası etkin değil",
	EMAIL_ALREADY_VERIFIED: "E-posta adresi zaten doğrulandı",
	EMAIL_MISMATCH: "E-posta adresleri uyuşmuyor",
	SESSION_NOT_FRESH: "Oturum güncel değil",
	LINKED_ACCOUNT_ALREADY_EXISTS: "Bağlı hesap zaten mevcut",
	VALIDATION_ERROR: "Doğrulama hatası",
	MISSING_FIELD: "Bu alan gerekli",
	PASSWORD_ALREADY_SET: "Kullanıcının şifresi zaten ayarlanmış",
	ID_TOKEN_NOT_SUPPORTED: "id_token desteklenmiyor",
	INVALID_ID_TOKEN_NONCE:
		"id_token nonce değeri eksik, süresi dolmuş veya bilinmiyor",
	ID_TOKEN_NONCE_NOT_ENABLED:
		"Bu sağlayıcı için verilen id_token nonce değerleri etkin değil",
	CHANGE_EMAIL_DISABLED: "E-posta adresi değiştirme devre dışı",
	CROSS_SITE_NAVIGATION_LOGIN_BLOCKED:
		"Siteler arası gezinmeyle oturum açma engellendi. Bu istek bir CSRF saldırısı gibi görünüyor.",
	INVALID_ORIGIN: "Geçersiz köken",
	INVALID_CALLBACK_URL: "Geçersiz callbackURL",
	INVALID_REDIRECT_URL: "Geçersiz redirectURL",
	INVALID_ERROR_CALLBACK_URL: "Geçersiz errorCallbackURL",
	INVALID_NEW_USER_CALLBACK_URL: "Geçersiz newUserCallbackURL",
	MISSING_OR_NULL_ORIGIN: "Origin eksik veya null",
	CALLBACK_URL_REQUIRED: "callbackURL gerekli",
	FAILED_TO_CREATE_VERIFICATION: "Doğrulama oluşturulamadı",
	FIELD_NOT_ALLOWED: "Alanın ayarlanmasına izin verilmiyor",
	ASYNC_VALIDATION_NOT_SUPPORTED: "Eşzamansız doğrulama desteklenmiyor",
	METHOD_NOT_ALLOWED_DEFER_SESSION_REQUIRED:
		"POST yöntemi, oturum yapılandırmasında deferSessionRefresh seçeneğinin etkinleştirilmesini gerektirir",
	BODY_MUST_BE_AN_OBJECT: "İstek gövdesi bir nesne olmalıdır",
	TOO_MANY_REQUESTS: "Çok fazla istek. Lütfen daha sonra tekrar deneyin.",
	// Email OTP plugin
	OTP_EXPIRED: "Kodun süresi doldu",
	INVALID_OTP: "Kod geçersiz",
	TOO_MANY_ATTEMPTS: "Çok fazla deneme",
	SEND_VERIFICATION_NOT_IMPLEMENTED:
		"Doğrulama e-postası gönderimi yapılandırılmamış",
	INVALID_OTP_TYPE: "Geçersiz kod türü",
	OTP_IS_HASHED:
		"Kod karma (hash) olarak saklanıyor ve düz metin olarak döndürülemez",
	CHANGE_EMAIL_WITH_OTP_DISABLED: "Kodla e-posta değiştirme devre dışı",
	EMAIL_IS_THE_SAME: "E-posta adresi aynı",
	CURRENT_EMAIL_OTP_REQUIRED:
		"Mevcut e-posta adresini doğrulamak için kod gerekli",
	EMAIL_ALREADY_IN_USE: "E-posta adresi zaten kullanılıyor",
	OTP_VERIFICATION_FAILED: "Kod doğrulanamadı",
	// Two-factor plugin
	OTP_NOT_ENABLED: "Tek kullanımlık kodlar etkin değil",
	OTP_NOT_CONFIGURED: "Tek kullanımlık kodlar kullanılamıyor",
	OTP_HAS_EXPIRED: "Kodun süresi doldu",
	TOTP_NOT_ENABLED: "Kimlik doğrulama uygulaması etkin değil",
	TOTP_ALREADY_ENABLED: "Kimlik doğrulama uygulaması zaten etkin",
	TOTP_NOT_CONFIGURED: "Kimlik doğrulama uygulaması kullanılamıyor",
	PASSKEY_NOT_CONFIGURED: "Geçiş anahtarları ikinci adım olarak kullanılamıyor",
	PASSKEY_NOT_REGISTERED: "Önce bir geçiş anahtarı kaydedin",
	SETUP_ALREADY_STARTED:
		"Aynı anda başka bir iki adımlı doğrulama kurulumu başlatıldı. Yeniden başlayın.",
	SECOND_FACTOR_CHANGE_IN_PROGRESS:
		"Bu hesabın geçiş anahtarlarında veya iki adımlı doğrulamasında yapılan başka bir değişiklik henüz tamamlanmadı. Tekrar deneyin.",
	SECOND_FACTOR_CHANGE_TIMED_OUT:
		"İki adımlı doğrulamadaki bu değişiklik çok uzun sürdü ve durduruldu. Etkin olup olmadığını kontrol edin ve yeniden başlayın.",
	TWO_FACTOR_NOT_ENABLED: "İki adımlı doğrulama etkin değil",
	BACKUP_CODES_NOT_ENABLED: "Yedek kodlar etkin değil",
	INVALID_BACKUP_CODE: "Yedek kod geçersiz",
	INVALID_CODE: "Kod geçersiz",
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: "Çok fazla deneme. Yeni bir kod isteyin.",
	ACCOUNT_TEMPORARILY_LOCKED:
		"Çok fazla başarısız deneme. Hesabınız geçici olarak kilitlendi. Daha sonra tekrar deneyin.",
	INVALID_TWO_FACTOR_COOKIE:
		"Oturum açma adımı artık geçerli değil. Yeniden oturum açın.",
	FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE:
		"İki faktörlü doğrulama isteği geçersiz kılınamadı",
	SECOND_FACTOR_REQUIRED:
		"Bu hesapta iki adımlı doğrulama etkin. Bunun yerine ikinci adımın koduyla onaylayın.",
	PROVIDER_NOT_LINKED:
		"Bu oturum açma yöntemi hesaba bağlı değil. Başka bir yolla oturum açın, ardından hesabınızdan bağlayın.",
	// Organization plugin
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION:
		"Yeni bir kuruluş oluşturma izniniz yok",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS:
		"Azami kuruluş sayısına ulaştınız",
	ORGANIZATION_ALREADY_EXISTS: "Kuruluş zaten mevcut",
	ORGANIZATION_SLUG_ALREADY_TAKEN: "Kuruluş slug'ı zaten kullanılıyor",
	ORGANIZATION_NOT_FOUND: "Kuruluş bulunamadı",
	ORGANIZATION_DELETION_DISABLED: "Organizasyon silme devre dışı",
	USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION: "Kullanıcı kuruluşun üyesi değil",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_ORGANIZATION:
		"Bu kuruluşu güncelleme izniniz yok",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_ORGANIZATION:
		"Bu kuruluşu silme izniniz yok",
	NO_ACTIVE_ORGANIZATION: "Etkin kuruluş yok",
	USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION:
		"Kullanıcı zaten bu kuruluşun üyesi",
	MEMBER_NOT_FOUND: "Üye bulunamadı",
	ROLE_NOT_FOUND: "Rol bulunamadı",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM:
		"Yeni bir ekip oluşturma izniniz yok",
	TEAM_ALREADY_EXISTS: "Ekip zaten mevcut",
	TEAM_NOT_FOUND: "Ekip bulunamadı",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
		"Tek sahibi olarak kuruluştan ayrılamazsınız",
	YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION:
		"Bir kuruluşun tek sahibisiniz. Hesabınızı silmeden önce kuruluşun sahipsiz kalabileceğini onaylayın",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER:
		"Kuruluşu sahipsiz bırakamazsınız",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER: "Bu üyeyi silme izniniz yok",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION:
		"Bu kuruluşa kullanıcı davet etme izniniz yok",
	USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
		"Kullanıcı bu kuruluşa zaten davet edilmiş",
	INVITATION_NOT_FOUND: "Davet bulunamadı",
	YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION: "Davetin alıcısı siz değilsiniz",
	EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
		"Daveti kabul veya reddetmeden önce e-posta adresinin doğrulanması gerekir",
	EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
		"Oturumun e-posta adresine ait davetleri görüntülemek veya listelemek için e-posta adresinin doğrulanması gerekir",
	YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION:
		"Bu daveti iptal etme izniniz yok",
	YOU_ARE_NOT_ALLOWED_TO_LIST_INVITATIONS:
		"Bu kuruluşun davetlerini listeleme izniniz yok",
	INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION:
		"Davet eden kişi artık kuruluşun üyesi değil",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE:
		"Bu rolle kullanıcı davet etme izniniz yok",
	FAILED_TO_RETRIEVE_INVITATION: "Davet alınamadı",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS: "Azami ekip sayısına ulaştınız",
	UNABLE_TO_REMOVE_LAST_TEAM: "Son ekip kaldırılamaz",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER: "Bu üyeyi güncelleme izniniz yok",
	ORGANIZATION_MEMBERSHIP_LIMIT_REACHED: "Kuruluş üyelik sınırına ulaşıldı",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION:
		"Bu kuruluşta ekip oluşturma izniniz yok",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_TEAMS_IN_THIS_ORGANIZATION:
		"Bu kuruluşta ekip silme izniniz yok",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_TEAM: "Bu ekibi güncelleme izniniz yok",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_TEAM: "Bu ekibi silme izniniz yok",
	INVITATION_LIMIT_REACHED: "Davet sınırına ulaşıldı",
	INVITATION_EMAIL_NOT_SENT:
		"Davet e-postası gönderilemedi, bu yüzden kimse davet edilmedi",
	TEAM_MEMBER_LIMIT_REACHED: "Ekip üyesi sınırına ulaşıldı",
	USER_IS_NOT_A_MEMBER_OF_THE_TEAM: "Kullanıcı ekibin üyesi değil",
	YOU_CAN_NOT_ACCESS_THE_MEMBERS_OF_THIS_TEAM:
		"Bu ekibin üyelerini listeleme izniniz yok",
	YOU_DO_NOT_HAVE_AN_ACTIVE_TEAM: "Etkin bir ekibiniz yok",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM_MEMBER:
		"Yeni bir üye oluşturma izniniz yok",
	YOU_ARE_NOT_ALLOWED_TO_REMOVE_A_TEAM_MEMBER: "Ekip üyesi çıkarma izniniz yok",
	YOU_ARE_NOT_ALLOWED_TO_ACCESS_THIS_ORGANIZATION:
		"Bu kuruluşa sahibi olarak erişme izniniz yok",
	YOU_ARE_NOT_A_MEMBER_OF_THIS_ORGANIZATION: "Bu kuruluşun üyesi değilsiniz",
	MISSING_AC_INSTANCE:
		"Dinamik Erişim Denetimi, sunucudaki auth eklentisinde önceden tanımlanmış bir ac örneği gerektirir. Daha fazla bilgi için sunucu günlüklerine bakın",
	YOU_MUST_BE_IN_AN_ORGANIZATION_TO_CREATE_A_ROLE:
		"Rol oluşturmak için bir kuruluşta olmalısınız",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_ROLE: "Rol oluşturma izniniz yok",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_A_ROLE: "Rol güncelleme izniniz yok",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_A_ROLE: "Rol silme izniniz yok",
	YOU_ARE_NOT_ALLOWED_TO_READ_A_ROLE: "Rol okuma izniniz yok",
	YOU_ARE_NOT_ALLOWED_TO_LIST_A_ROLE: "Rol listeleme izniniz yok",
	YOU_ARE_NOT_ALLOWED_TO_GET_A_ROLE: "Rol getirme izniniz yok",
	TOO_MANY_ROLES: "Bu kuruluşta çok fazla rol var",
	TOO_MANY_MEMBER_ROLES: "Üyeye çok fazla rol atanmış",
	PERMISSION_CHECK_LIMIT_EXCEEDED: "Tek bir denetimde çok fazla izin istendi",
	INVALID_PERMISSION_REQUEST: "Geçersiz izin denetimi isteği",
	INVALID_RESOURCE: "Sağlanan izin geçersiz bir kaynak içeriyor",
	ROLE_NAME_IS_ALREADY_TAKEN: "Bu rol adı zaten kullanılıyor",
	INVALID_ROLE_NAME: "Rol adı geçersiz",
	CANNOT_DELETE_A_PRE_DEFINED_ROLE: "Önceden tanımlanmış bir rol silinemez",
	ROLE_IS_ASSIGNED_TO_MEMBERS:
		"Üyelere atanmış bir rol silinemez. Önce üyelere farklı bir rol atayın",
	INVALID_TEAM_ID: "Ekip kimliği ayrılmış bir karakter içeriyor",
	// Admin plugin
	YOU_CANNOT_BAN_YOURSELF: "Kendinizi yasaklayamazsınız",
	YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE:
		"Kullanıcıların rolünü değiştirme izniniz yok",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_USERS: "Kullanıcı oluşturma izniniz yok",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS: "Kullanıcıları listeleme izniniz yok",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS_SESSIONS:
		"Kullanıcıların oturumlarını listeleme izniniz yok",
	YOU_ARE_NOT_ALLOWED_TO_BAN_USERS: "Kullanıcıları yasaklama izniniz yok",
	YOU_ARE_NOT_ALLOWED_TO_IMPERSONATE_USERS:
		"Kullanıcıların kimliğine bürünme izniniz yok",
	YOU_ARE_NOT_ALLOWED_TO_REVOKE_USERS_SESSIONS:
		"Kullanıcıların oturumlarını iptal etme izniniz yok",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_USERS: "Kullanıcıları silme izniniz yok",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PASSWORD:
		"Kullanıcıların şifresini ayarlama izniniz yok",
	BANNED_USER: "Bu uygulamadan yasaklandınız",
	YOU_ARE_NOT_ALLOWED_TO_GET_USER: "Kullanıcıyı getirme izniniz yok",
	NO_DATA_TO_UPDATE: "Güncellenecek veri yok",
	TWO_FACTOR_CLAIM_CANNOT_BE_UPDATED:
		"Bir hesabın iki adımlı doğrulama kilidi ayarlanamaz",
	TWO_FACTOR_ENABLED_MUST_BE_A_BOOLEAN:
		"twoFactorEnabled true veya false olmalıdır",
	TWO_FACTOR_NEEDS_A_SECOND_STEP:
		"Bu hesabın ikinci adımı gerçekleştirebileceği bir yöntemi yok. İki adımlı doğrulamayı hesabın kendisi açar ya da gönderilen kodlar veya bir geçiş anahtarı gerekir.",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_USERS: "Kullanıcıları güncelleme izniniz yok",
	YOU_CANNOT_REMOVE_YOURSELF: "Kendinizi kaldıramazsınız",
	YOU_ARE_NOT_ALLOWED_TO_SET_NON_EXISTENT_VALUE:
		"Var olmayan bir rol değeri ayarlama izniniz yok",
	YOU_CANNOT_IMPERSONATE_ADMINS: "Yöneticilerin kimliğine bürünemezsiniz",
	INVALID_ROLE_TYPE: "Geçersiz rol türü",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_EMAIL:
		"Kullanıcıların e-posta adresini güncelleme izniniz yok",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PHONE_NUMBER:
		"Kullanıcıların telefon numarasını güncelleme izniniz yok",
	PASSWORD_CANNOT_BE_UPDATED_VIA_UPDATE_USER:
		"Şifre update-user üzerinden güncellenemiyor. Bunun yerine set-user-password uç noktasını kullanın",
	USER_ID_CANNOT_BE_UPDATED: "Kullanıcı kimliği güncellenemiyor",
	// Phone number plugin
	INVALID_PHONE_NUMBER: "Geçersiz telefon numarası",
	PHONE_NUMBER_EXIST: "Telefon numarası zaten mevcut",
	PHONE_NUMBER_NOT_EXIST: "Telefon numarası kayıtlı değil",
	INVALID_PHONE_NUMBER_OR_PASSWORD: "Geçersiz telefon numarası veya şifre",
	UNEXPECTED_ERROR: "Beklenmeyen hata",
	OTP_NOT_FOUND: "OTP kodu bulunamadı",
	PHONE_NUMBER_NOT_VERIFIED: "Telefon numarası doğrulanmadı",
	PHONE_NUMBER_PENDING_VERIFICATION:
		"Telefon numarası için hesap sahipliği kanıtı gerekiyor",
	PHONE_NUMBER_CANNOT_BE_UPDATED: "Telefon numarası güncellenemiyor",
	PHONE_NUMBER_CANNOT_BE_SET:
		"Telefon numarası yalnızca doğrulanarak ayarlanabilir",
	SEND_OTP_NOT_IMPLEMENTED: "sendOTP uygulanmamış",
	// Username plugin
	INVALID_USERNAME_OR_PASSWORD: "Geçersiz kullanıcı adı veya şifre",
	USERNAME_IS_ALREADY_TAKEN:
		"Kullanıcı adı zaten kullanılıyor. Başka bir tane deneyin.",
	USERNAME_TOO_SHORT: "Kullanıcı adı çok kısa",
	USERNAME_TOO_LONG: "Kullanıcı adı çok uzun",
	INVALID_USERNAME: "Kullanıcı adı geçersiz",
	INVALID_DISPLAY_USERNAME: "Görünen kullanıcı adı geçersiz",
	USERNAME_IS_IMMUTABLE: "Kullanıcı adı güncellenemiyor",
	// Waitlist plugin
	INVITATION_REQUIRED: "Kaydolmak için davet gerekli",
	INVALID_INVITATION: "Davet geçerli değil veya süresi dolmuş",
	NOT_ALLOWED_TO_MANAGE_WAITLIST: "Bekleme listesini yönetme izniniz yok",
	// Audit log plugin
	NOT_ALLOWED_TO_READ_AUDIT_LOG:
		"Bu denetim günlüğü kayıtlarını okuma izniniz yok",
	// Passkey plugin
	ORIGIN_NOT_CONFIGURED:
		"Geçiş anahtarı kökeni yapılandırılmamış. passkey eklentisinin `origin` seçeneğini ayarlayın veya `baseURL` değerini yapılandırın.",
	CHALLENGE_NOT_FOUND: "Sınama bulunamadı",
	SIGN_IN_DISABLED: "Yalnızca geçiş anahtarıyla oturum açma kapalı",
	SETUP_NOT_STARTED:
		"Tamamlanmayı bekleyen, geçiş anahtarıyla bir iki adımlı doğrulama kurulumu yok.",
	USER_VERIFICATION_REQUIRED:
		"Bu hesapta iki adımlı doğrulama etkin. Şifrenizle veya PIN'inizi, parmak izinizi ya da yüzünüzü kontrol eden bir geçiş anahtarıyla oturum açın.",
	PASSKEY_REMOVAL_PENDING:
		"Bu hesabın bir geçiş anahtarı kaldırılıyor ve veritabanı bunu henüz onaylamadı. Artık hesabın geçiş anahtarı sayılmıyor. Bu kaldırma işlemini yeniden isteyin; tamamlanana kadar başka bir geçiş anahtarı kaldırılamaz.",
	PASSKEY_NOT_REMOVED:
		"Geçiş anahtarı kaldırılamadı. Hiçbir şey değiştirilmedi.",
	ONLY_SECOND_FACTOR:
		"Bu geçiş anahtarı hesabın tek ikinci adımı. Kaldırmadan önce başka bir tane ekleyin veya iki adımlı doğrulamayı kapatın.",
	YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY:
		"Bu geçiş anahtarını kaydetme izniniz yok",
	FAILED_TO_VERIFY_REGISTRATION: "Kayıt doğrulanamadı",
	PASSKEY_NOT_FOUND: "Geçiş anahtarı bulunamadı",
	AUTHENTICATION_FAILED: "Kimlik doğrulama başarısız oldu",
	UNABLE_TO_CREATE_SESSION: "Oturum oluşturulamadı",
	FAILED_TO_UPDATE_PASSKEY: "Geçiş anahtarı güncellenemedi",
	PREVIOUSLY_REGISTERED: "Daha önce kaydedilmiş",
	REGISTRATION_CANCELLED: "Kayıt iptal edildi",
	AUTH_CANCELLED: "Kimlik doğrulama iptal edildi",
	UNKNOWN_ERROR: "Bir şeyler ters gitti",
	SESSION_REQUIRED:
		"Geçiş anahtarı kaydı, kimliği doğrulanmış bir oturum gerektirir",
	RESOLVE_USER_REQUIRED:
		"Geçiş anahtarı kaydı, requireSession false olduğunda kimliği doğrulanmış bir oturum veya bir resolveUser geri çağırması gerektirir",
	RESOLVED_USER_INVALID: "Çözümlenen kullanıcı geçersiz",
	// Anonymous plugin
	INVALID_EMAIL_FORMAT: "E-posta adresi geçerli bir biçimde oluşturulmadı",
	COULD_NOT_CREATE_SESSION: "Oturum oluşturulamadı",
	ANONYMOUS_USERS_CANNOT_SIGN_IN_AGAIN_ANONYMOUSLY:
		"Anonim kullanıcılar yeniden anonim olarak oturum açamaz",
	FAILED_TO_DELETE_ANONYMOUS_USER: "Anonim kullanıcı silinemedi",
	FAILED_TO_DELETE_ANONYMOUS_USER_SESSIONS:
		"Anonim kullanıcının oturumları silinemedi",
	USER_IS_NOT_ANONYMOUS: "Kullanıcı anonim değil",
	DELETE_ANONYMOUS_USER_DISABLED: "Anonim kullanıcıları silme devre dışı",
	// Multi-session plugin
	INVALID_SESSION_TOKEN: "Geçersiz oturum token'ı",
	// Generic OAuth plugin
	INVALID_OAUTH_CONFIGURATION: "Geçersiz OAuth yapılandırması",
	TOKEN_URL_NOT_FOUND:
		"Geçersiz OAuth yapılandırması. Token URL'si bulunamadı.",
	PUSHED_AUTHORIZATION_REQUEST_FAILED:
		"Gönderilmiş yetkilendirme isteği başarısız oldu",
	USER_INFO_SUBJECT_MISMATCH:
		"UserInfo yanıtı ile kimlik (ID) token'ı farklı kullanıcıları gösteriyor",
	// Device authorization plugin
	INVALID_DEVICE_CODE: "Geçersiz cihaz kodu",
	EXPIRED_DEVICE_CODE: "Cihaz kodunun süresi doldu",
	EXPIRED_USER_CODE: "Kullanıcı kodunun süresi doldu",
	AUTHORIZATION_PENDING: "Yetkilendirme bekleniyor",
	ACCESS_DENIED: "Erişim reddedildi",
	INVALID_USER_CODE: "Geçersiz kullanıcı kodu",
	DEVICE_CODE_ALREADY_PROCESSED: "Cihaz kodu zaten işlendi",
	DEVICE_CODE_NOT_CLAIMED:
		"Cihaz kodu, doğrulama yapan bir oturum tarafından sahiplenilmedi; onaylamadan veya reddetmeden önce oturum açmışken `user_code` ile `GET /device` çağrısı yapın",
	POLLING_TOO_FREQUENTLY: "Çok sık sorgulama yapılıyor",
	INVALID_DEVICE_CODE_STATUS: "Geçersiz cihaz kodu durumu",
	AUTHENTICATION_REQUIRED: "Kimlik doğrulama gerekli",
	// Captcha plugin
	VERIFICATION_FAILED: "Captcha doğrulaması başarısız oldu",
	MISSING_RESPONSE: "CAPTCHA yanıtı eksik",
	// OAuth popup plugin
	POPUP_SIGN_IN_FAILED: "Açılır pencereyle oturum açma başarısız oldu",
	POPUP_BLOCKED: "Oturum açma açılır penceresi tarayıcı tarafından engellendi",
	POPUP_CLOSED: "Oturum açma açılır penceresi işlem tamamlanmadan kapatıldı",
	POPUP_TIMEOUT: "Oturum açma açılır penceresi zaman aşımına uğradı",
	// Have I Been Pwned plugin
	PASSWORD_COMPROMISED:
		"Girdiğiniz şifre ele geçirilmiş. Farklı bir şifre seçin.",
	// API key plugin
	INVALID_METADATA_TYPE: "metadata bir nesne veya undefined olmalıdır",
	REFILL_AMOUNT_AND_INTERVAL_REQUIRED:
		"refillInterval sağlandığında refillAmount gerekli",
	REFILL_INTERVAL_AND_AMOUNT_REQUIRED:
		"refillAmount sağlandığında refillInterval gerekli",
	USER_BANNED: "Kullanıcı yasaklandı",
	UNAUTHORIZED_SESSION: "Yetkisiz veya geçersiz oturum",
	KEY_NOT_FOUND: "API anahtarı bulunamadı",
	KEY_DISABLED: "API anahtarı devre dışı",
	KEY_EXPIRED: "API anahtarının süresi doldu",
	USAGE_EXCEEDED: "API anahtarı kullanım sınırına ulaştı",
	KEY_NOT_RECOVERABLE: "API anahtarı kurtarılamaz",
	EXPIRES_IN_IS_TOO_SMALL:
		"expiresIn, önceden tanımlanmış asgari değerden küçük.",
	EXPIRES_IN_IS_TOO_LARGE:
		"expiresIn, önceden tanımlanmış azami değerden büyük.",
	INVALID_REMAINING: "Kalan kullanım sayısı çok büyük veya çok küçük.",
	INVALID_PREFIX_LENGTH: "Önek uzunluğu çok büyük veya çok küçük.",
	INVALID_NAME_LENGTH: "Ad uzunluğu çok büyük veya çok küçük.",
	METADATA_DISABLED: "Meta veriler devre dışı.",
	RATE_LIMIT_EXCEEDED: "İstek sınırı aşıldı.",
	RATE_LIMITED: "İstek sınırı aşıldı.",
	NO_VALUES_TO_UPDATE: "Güncellenecek değer yok.",
	KEY_DISABLED_EXPIRATION:
		"Anahtarlar için özel süre sonu değerleri devre dışı.",
	INVALID_API_KEY: "Geçersiz API anahtarı.",
	INVALID_USER_ID_FROM_API_KEY: "API anahtarındaki kullanıcı kimliği geçersiz.",
	INVALID_REFERENCE_ID_FROM_API_KEY:
		"API anahtarındaki referans kimliği geçersiz.",
	INVALID_API_KEY_GETTER_RETURN_TYPE:
		"API anahtarı getter'ı geçersiz bir anahtar türü döndürdü. string bekleniyordu.",
	SERVER_ONLY_PROPERTY:
		"Ayarlamaya çalıştığınız özellik yalnızca sunucudaki auth örneğinden ayarlanabilir.",
	FAILED_TO_UPDATE_API_KEY: "API anahtarı güncellenemedi",
	NAME_REQUIRED: "API anahtarı adı gerekli.",
	ORGANIZATION_ID_REQUIRED:
		"Kuruluşa ait API anahtarları için kuruluş ID'si gerekli.",
	USER_NOT_MEMBER_OF_ORGANIZATION:
		"Bu API anahtarının sahibi olan kuruluşun üyesi değilsiniz.",
	INSUFFICIENT_API_KEY_PERMISSIONS:
		"Kuruluş API anahtarlarında bu işlemi gerçekleştirme izniniz yok.",
	NO_DEFAULT_API_KEY_CONFIGURATION_FOUND:
		"Varsayılan api-key yapılandırması bulunamadı.",
	ORGANIZATION_PLUGIN_REQUIRED:
		"Kuruluşa ait API anahtarları için organization eklentisi gerekli. Organization eklentisini kurun ve yapılandırın.",
	// CIBA plugin
	INVALID_SCOPE: "İstenen kapsam 'openid' içermelidir",
	RESOURCE_DROPS_OPENID: "İstenen kaynaklar 'openid' kapsamına izin vermiyor",
	UNAPPROVED_RESOURCE: "İstenen kaynak bu istek için onaylanmadı",
	INVALID_BINDING_MESSAGE: "binding_message düz metin olmalıdır",
	UNKNOWN_USER_ID: "İpucuyla belirtilen kullanıcı bulunamadı",
	EXACTLY_ONE_HINT:
		"login_hint, id_token_hint veya login_hint_token değerlerinden tam olarak biri gerekli",
	UNSUPPORTED_HINT: "Yalnızca login_hint destekleniyor",
	UNSUPPORTED_DELIVERY_MODE:
		"İstemci, bu sunucunun desteklediği bir teslim modu için kayıtlı değil",
	NOTIFICATION_TOKEN_REQUIRED:
		"ping teslimi için client_notification_token gerekli",
	INVALID_AUTH_REQ_ID: "auth_req_id geçersiz veya daha önce kullanılmış",
	EXPIRED_AUTH_REQ_ID: "auth_req_id süresi doldu",
	UNKNOWN_REQUEST:
		"Bu oturum açma isteği geçersiz, süresi dolmuş veya başka bir hesaba gönderilmiş",
	SCOPE_NOT_REQUESTED:
		"Onaylanan kapsamlar istenen kapsamlar arasında olmalıdır",
	INVALID_AUTHORIZATION_DETAILS:
		"authorization_details hatalı biçimlendirilmiş, desteklenmeyen bir türde veya türü için geçersiz",
	AUTHORIZATION_DETAILS_ON_POLL:
		"Token uç noktası sorgulanırken authorization_details kabul edilmez",
	INVALID_ACTOR: "Bu isteğin aktörü geçerli bir RFC 8693 act talebi değil",
	UNSUPPORTED_ACR:
		'acr değeri veya belirtilmediğinde "0", sağlayıcının acrValuesSupported değerleri arasında yok',
	// SSO plugin
	SINGLE_LOGOUT_NOT_ENABLED: "Tekli oturum kapatma etkin değil",
	INVALID_LOGOUT_RESPONSE: "Geçersiz LogoutResponse",
	INVALID_LOGOUT_REQUEST: "Geçersiz LogoutRequest",
	LOGOUT_FAILED_AT_IDP: "IdP tarafında oturum kapatma başarısız oldu",
	IDP_SLO_NOT_SUPPORTED: "IdP, tekli oturum kapatma hizmetini desteklemiyor",
	SAML_PROVIDER_NOT_FOUND: "SAML sağlayıcısı bulunamadı",
	CERT_SOURCE_MISSING:
		"samlConfig için bir imzalama sertifikası (cert veya idpMetadata.cert) ya da idpMetadata.metadata XML belgesi gerekir.",
	// SSO: provider registration and domain verification
	DOMAIN_VERIFIED: "Alan adı zaten doğrulanmış",
	IDENTIFIER_TOO_LONG:
		"Doğrulama tanımlayıcısı 63 karakterlik DNS etiketi sınırını aşıyor",
	NO_PENDING_VERIFICATION: "Bekleyen bir alan adı doğrulaması yok",
	DOMAIN_VERIFICATION_FAILED:
		"Alan adının sahipliği doğrulanamadı. Daha sonra tekrar deneyin",
	INVALID_DOMAIN: "Geçersiz alan adı",
	SSO_PROVIDER_CHANGED:
		"İstek işlenirken SSO sağlayıcısı değişti. Sağlayıcıyı yeniden yükleyip tekrar deneyin",
	SSO_PROVIDER_MUTATION_REJECTED:
		"SSO sağlayıcısının değiştirilmesine izin verilmiyor",
	SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH:
		"SAML hizmet sağlayıcısının meta verileri imzalı onaylamaları zorunlu kılmalıdır",
	SAML_INVALID_SP_METADATA: "SAML hizmet sağlayıcısının meta verileri geçersiz",
	// SSO: managing a provider, and what a callback sends on as `error=`
	SSO_PROVIDER_REGISTRATION_DISABLED: "SSO sağlayıcı kaydı devre dışı",
	SSO_PROVIDER_LIMIT_REACHED: "En fazla SSO sağlayıcı sayısına ulaştınız",
	SSO_NOT_AN_ORGANIZATION_MEMBER: "Bu kuruluşun üyesi değilsiniz",
	SSO_ORGANIZATION_ADMIN_REQUIRED:
		"SSO sağlayıcısı kaydetmek için kuruluşun sahibi veya yöneticisi olmalısınız",
	SSO_PROVIDER_ID_RESERVED:
		"Bu sağlayıcı kimliği ayrılmıştır ve bir SSO sağlayıcısı için kullanılamaz",
	SSO_PROVIDER_ALREADY_EXISTS:
		"Bu sağlayıcı kimliğine sahip bir SSO sağlayıcısı zaten var",
	SSO_PROVIDER_NOT_FOUND: "SSO sağlayıcısı bulunamadı",
	SSO_DOMAIN_NOT_VERIFIED: "Sağlayıcının alan adı doğrulanmamış",
	SSO_INVALID_PROVIDER: "Geçersiz SSO sağlayıcısı",
	SSO_PROVIDER_PRIVATE_ADDRESS:
		"Bu SSO sağlayıcısı özel bir ağda bulunuyor ve kullanılamaz",
	SSO_PROVIDER_ORIGIN_NOT_ALLOWED:
		"Bu SSO sağlayıcısının izin verilen adresler listesinde olmayan bir adresi var",
	SSO_PROVIDER_ACCESS_DENIED: "Bu sağlayıcıya erişiminiz yok",
	SSO_PROVIDER_HAS_LINKED_ACCOUNTS:
		"Bağlı hesaplar varken SSO sağlayıcısının kimlik alanları değiştirilemez",
	MISSING_USER_INFO:
		"Kimlik sağlayıcı bir kullanıcı kimliği veya e-posta adresi göndermedi",
	SSO_PROFILE_MAPPING_FAILED: "SSO profili eşlenemedi",
	SSO_USER_RESOLUTION_FAILED: "SSO kullanıcısı belirlenemedi",
	// SIWE plugin
	SIWE_INVALID_NONCE:
		"SIWE getNonce bir ERC-4361 nonce döndürmelidir: 8–250 alfanümerik karakter.",
	UNAUTHORIZED_SIWE_MESSAGE_MISMATCH:
		"Yetkisiz: SIWE mesajı beklenen nonce, alan adı, adres veya zincir kimliğiyle eşleşmiyor",
	UNAUTHORIZED_INVALID_OR_EXPIRED_NONCE:
		"Yetkisiz: Geçersiz veya süresi dolmuş nonce",
	UNAUTHORIZED_SIWE_MESSAGE_EXPIRED: "Yetkisiz: SIWE mesajının süresi doldu",
	UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID:
		"Yetkisiz: SIWE mesajı henüz geçerli değil",
	// DBSC plugin
	INVALID_REGISTRATION: "Geçersiz cihaza bağlı oturum kaydı",
	SESSION_ALREADY_BOUND: "Oturum zaten bir cihaza bağlı",
	// OpsisID plugin
	OPSISID_UNAVAILABLE: "OpsisID'ye ulaşılamadı veya istek reddedildi",
	WEBHOOK_NOT_CONFIGURED:
		"Yapılandırılmış bir OpsisID webhook gizli anahtarı yok",
	INVALID_WEBHOOK_SIGNATURE: "OpsisID webhook imzası geçersiz",
	// Agent auth plugin
	INVALID_REQUEST:
		"Hatalı biçimlendirilmiş istek, eksik zorunlu alanlar veya geçersiz parametre türleri",
	INVALID_JWT: "JWT geçersiz, süresi dolmuş veya imza doğrulaması başarısız",
	AGENT_REVOKED: "Ajan iptal edildi",
	GRANT_REVOKED: "Yetenek izni iptal edildi",
	AGENT_EXPIRED: "Ajan oturumunun süresi doldu",
	ABSOLUTE_LIFETIME_EXCEEDED: "Ajanın mutlak yaşam süresi doldu",
	AGENT_PENDING: "Ajan hâlâ onay bekliyor",
	AGENT_REJECTED: "Ajan kaydı reddedildi",
	AGENT_CLAIMED: "Ajan sahiplenildi ve artık etkin değil",
	AGENT_NOT_EXPIRED: "Ajan süresi dolmuş durumda değil",
	HOST_REVOKED: "Ana makine iptal edildi",
	HOST_PENDING: "Ana makine hâlâ onay bekliyor",
	UNAUTHORIZED: "Bunu yapma yetkiniz yok",
	INTERNAL_ERROR: "Sunucu isteği tamamlayamadı",
	UNSUPPORTED_MODE: "İstenen mod bu sunucu tarafından desteklenmiyor",
	UNSUPPORTED_ALGORITHM:
		"Anahtar algoritması sunucunun desteklediği algoritmalar arasında değil",
	INVALID_CAPABILITIES:
		"İstenen yetenek adlarından biri veya birkaçı mevcut değil ya da engellenmiş",
	AGENT_EXISTS: "Bu açık anahtara sahip bir ajan zaten kayıtlı",
	ALREADY_GRANTED: "İstenen tüm yetenekler zaten verilmiş",
	CAPABILITY_NOT_GRANTED: "Ajanın bu yetenek için etkin bir izni yok",
	LIMIT_EXCEEDED: "İstek, ajanın bu yetenek için sınırlarını aşıyor",
	CAPABILITY_BLOCKED:
		"İstenen yeteneklerden biri veya birkaçı sunucu politikası tarafından engellenmiş",
	AGENT_NOT_FOUND: "Ajan bulunamadı",
	HOST_NOT_FOUND: "Ana makine bulunamadı",
	INVALID_PUBLIC_KEY: "Açık anahtar geçersiz veya hatalı biçimlendirilmiş",
	JWT_REPLAY: "JWT daha önce kullanılmış",
	REQUEST_BINDING_MISMATCH: "İstek bağlaması JWT ile eşleşmiyor",
	HOST_EXPIRED: "Ana makinenin süresi doldu",
	HOST_ALREADY_LINKED: "Ana makine zaten farklı bir kullanıcıya bağlı",
	HOST_KEY_PROOF_REQUIRED:
		"Bu uç noktanın bir ana makine anahtarı kaydetmesi için ana makine anahtarı kanıtı (anahtarla imzalanmış bir host-key-proof+jwt) gerekir. Bunu gönderen @entro-auth/agent ve @entro-auth/agent-cli paketlerini yükseltin.",
	HOST_KEY_PROOF_INVALID:
		"Ana makine anahtarı kanıtı geçersiz, süresi dolmuş, yeniden kullanılmış veya bu isteğe bağlı değil",
	HOST_NOT_PENDING_ENROLLMENT: "Ana makine bekleyen kayıt durumunda değil",
	DYNAMIC_HOST_REGISTRATION_DISABLED:
		"Dinamik ana makine kaydı devre dışı. `agentAuth({...})` için `allowDynamicHostRegistration: true` geçirerek etkinleştirin veya ana makinenizi `POST /host/create` + `POST /host/enroll` ile önceden kaydedin. Bkz. https://entroauth.com/docs/plugins/agent-auth",
	ENROLLMENT_TOKEN_INVALID: "Kayıt token'ı geçersiz",
	ENROLLMENT_TOKEN_EXPIRED: "Kayıt token'ının süresi doldu",
	CAPABILITY_REQUEST_NOT_FOUND: "Yetenek isteği bulunamadı",
	CAPABILITY_REQUEST_ALREADY_RESOLVED: "Yetenek isteği zaten sonuçlandırılmış",
	CAPABILITY_REQUEST_OWNER_MISMATCH: "Yetenek isteği bu kullanıcıya ait değil",
	FRESH_SESSION_REQUIRED:
		"Bu işlem için yeni bir kimlik doğrulama oturumu gerekiyor. Lütfen yeniden kimlik doğrulayıp tekrar deneyin.",
	CAPABILITY_DENIED: "Yetenek isteği reddedildi",
	AGENT_LIMIT_REACHED: "Kullanıcı başına en fazla etkin ajan sayısına ulaşıldı",
	AUTONOMOUS_OWNER_REQUIRED:
		"Otonom ajanlar için bir sahibin belirlenmesi gerekir",
	CIBA_NOT_FOUND: "CIBA kimlik doğrulama isteği bulunamadı",
	CIBA_EXPIRED: "CIBA kimlik doğrulama isteğinin süresi doldu",
	CIBA_ALREADY_RESOLVED: "CIBA kimlik doğrulama isteği zaten sonuçlandırılmış",
	CIBA_SLOW_DOWN: "Çok sık sorgulanıyor, yavaşlayın",
	UNKNOWN_CAPABILITIES: "Yetenek adlarından biri veya birkaçı tanınmıyor",
	CAPABILITY_NOT_FOUND: "Yetenek mevcut değil",
	AUTH_REQUIRED_FOR_CAPABILITIES:
		"Bu sunucu, yetenekleri listelemek için kimlik doğrulaması gerektiriyor. Önce bir ajan bağlayın, ardından ajan JWT'siyle tekrar deneyin.",
	CONSTRAINT_VIOLATED:
		"Yetenek kısıtlamalarından biri veya birkaçı ihlal edildi",
	EXECUTE_NOT_CONFIGURED:
		"Sunucuda bir yetenek yürütme işleyicisi yapılandırılmamış",
	UNKNOWN_CONSTRAINT_OPERATOR: "Kısıtlama tanınmayan bir operatör içeriyor",
	APPROVAL_EXPIRED: "Onay isteğinin süresi doldu",
	WEBAUTHN_NOT_ENROLLED:
		"Kayıtlı geçiş anahtarı yok. Fiziksel varlık kanıtı gerektiren yetenekleri onaylamadan önce bir geçiş anahtarı kaydedin.",
	WEBAUTHN_REQUIRED:
		"Bu onay fiziksel varlık kanıtı gerektiriyor. WebAuthn sınamasını tamamlayın.",
	WEBAUTHN_VERIFICATION_FAILED: "WebAuthn doğrulaması başarısız oldu",

	// SAML identity provider plugin
	UNKNOWN_SERVICE_PROVIDER: "Bilinmeyen SAML hizmet sağlayıcısı",
	ACS_URL_NOT_ALLOWED:
		"AssertionConsumerServiceURL bu hizmet sağlayıcısı için kayıtlı değil",
	IDP_INITIATED_NOT_ALLOWED:
		"Bu uygulama, kimlik sağlayıcısından başlatılan oturum açmayı kabul etmiyor",
	INVALID_SAML_REQUEST: "Geçersiz SAML isteği",
	UNSIGNED_SAML_REQUEST:
		"Bu hizmet sağlayıcısı imzalı AuthnRequest'ler gerektiriyor",
	DUPLICATE_REQUEST_ID: "Bu AuthnRequest zaten işlendi",
	RELAY_STATE_TOO_LONG: "RelayState izin verilen uzunluğu aşıyor",
	PENDING_REQUEST_NOT_FOUND:
		"SAML oturum açma isteğinin süresi doldu veya istek zaten kullanıldı",
	ACCOUNT_INACTIVE: "Hesabınız etkin değil",
	SESSION_NOT_ALLOWED:
		"Bu tür bir oturum, başka uygulamalarda oturum açmak için kullanılamaz",
	REAUTHENTICATION_REQUIRED: "Bu uygulama yeniden oturum açmanızı gerektiriyor",
	LOGOUT_NOT_SUPPORTED: "Bu uygulama tek oturum kapatma için ayarlanmamış",
	LOGOUT_STATE_NOT_FOUND:
		"Oturum kapatma işleminin süresi doldu veya işlem zaten tamamlandı",
	INVALID_RETURN_TO:
		"Oturum kapatıldıktan sonraki dönüş adresine izin verilmiyor",
	REGISTRY_NOT_ALLOWED: "SAML hizmet sağlayıcılarını yönetme izniniz yok",
	INVALID_SERVICE_PROVIDER: "Geçersiz hizmet sağlayıcısı yapılandırması",
	SERVICE_PROVIDER_EXISTS:
		"Bu id veya entity ID ile bir hizmet sağlayıcısı zaten var",
	SERVICE_PROVIDER_NOT_FOUND: "Hizmet sağlayıcısı bulunamadı",
	SERVICE_PROVIDER_IN_CODE:
		"Bu hizmet sağlayıcısı kodda tanımlı ve burada yönetilemez",
	INVALID_TENANT: "Geçersiz kiracı",
	TENANT_EXISTS: "Bu kuruluş zaten bir kiracı veya kiracı anahtarı kullanımda",
	TENANT_NOT_FOUND: "Kiracı bulunamadı",
	TENANT_HAS_SERVICE_PROVIDERS:
		"Bu kiracının hâlâ hizmet sağlayıcıları var; önce onları kaldırın",
	TENANT_KEY_RETIRED:
		"Bu kiracı anahtarı silinmiş bir kiracıya aitti ve yeniden kullanılamaz",
	INVALID_TENANT_SIGNING_KEY: "Geçersiz imzalama anahtarı",
	TENANT_SIGNING_KEY_EXISTS:
		"Bu kiracının zaten bir sonraki imzalama anahtarı var; önce onu etkinleştirin",
	TENANT_SIGNING_KEY_NOT_FOUND:
		"Bu kiracının bu durumda bir imzalama anahtarı yok",
	TENANT_SIGNING_KEY_TOO_NEW:
		"Sonraki imzalama anahtarı, etkinleştirilecek kadar uzun süredir yayında değil",
	INVALID_SIGNING_KEY: "Geçersiz imzalama anahtarı",
	SIGNING_KEY_EXISTS:
		"Zaten bir sonraki imzalama anahtarı var; önce onu etkinleştirin",
	SIGNING_KEY_NOT_FOUND: "Bu durumda bir imzalama anahtarı yok",
	SIGNING_KEY_TOO_NEW:
		"Sonraki imzalama anahtarı, etkinleştirilecek kadar uzun süredir yayında değil",
};

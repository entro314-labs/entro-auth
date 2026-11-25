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
	SECOND_FACTOR_REQUIRED:
		"Bu hesapta iki adımlı doğrulama etkin. Bunun yerine ikinci adımın koduyla onaylayın.",
};

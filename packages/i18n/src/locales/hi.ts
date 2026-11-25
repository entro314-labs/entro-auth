import type { TranslationDictionary } from "../types";

/**
 * Hindi translations
 */
export const hi: TranslationDictionary = {
	USER_NOT_FOUND: "उपयोगकर्ता नहीं मिला",
	FAILED_TO_CREATE_USER: "उपयोगकर्ता बनाने में विफल",
	FAILED_TO_CREATE_SESSION: "सत्र बनाने में विफल",
	FAILED_TO_UPDATE_USER: "उपयोगकर्ता अपडेट करने में विफल",
	FAILED_TO_DELETE_USER: "उपयोगकर्ता हटाने में विफल",
	FAILED_TO_GET_SESSION: "सत्र प्राप्त करने में विफल",
	INVALID_PASSWORD: "अमान्य पासवर्ड",
	INVALID_EMAIL: "अमान्य ईमेल",
	INVALID_EMAIL_OR_PASSWORD: "अमान्य ईमेल या पासवर्ड",
	INVALID_USER: "अमान्य उपयोगकर्ता",
	SOCIAL_ACCOUNT_ALREADY_LINKED: "सोशल अकाउंट पहले से लिंक है",
	PROVIDER_NOT_FOUND: "प्रदाता नहीं मिला",
	INVALID_TOKEN: "अमान्य टोकन",
	TOKEN_EXPIRED: "टोकन समाप्त हो गया",
	FAILED_TO_GET_USER_INFO: "उपयोगकर्ता जानकारी प्राप्त करने में विफल",
	USER_EMAIL_NOT_FOUND: "उपयोगकर्ता का ईमेल नहीं मिला",
	EMAIL_NOT_VERIFIED: "ईमेल सत्यापित नहीं है",
	PASSWORD_TOO_SHORT: "पासवर्ड बहुत छोटा है",
	PASSWORD_TOO_LONG: "पासवर्ड बहुत लंबा है",
	USER_ALREADY_EXISTS: "उपयोगकर्ता पहले से मौजूद है",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
		"उपयोगकर्ता पहले से मौजूद है। कोई अन्य ईमेल उपयोग करें।",
	EMAIL_CAN_NOT_BE_UPDATED: "ईमेल अपडेट नहीं किया जा सकता",
	CREDENTIAL_ACCOUNT_NOT_FOUND: "क्रेडेंशियल अकाउंट नहीं मिला",
	SESSION_EXPIRED: "सत्र समाप्त हो गया। इस क्रिया को करने के लिए पुनः प्रमाणित करें।",
	FAILED_TO_UNLINK_LAST_ACCOUNT: "आप अपने अंतिम अकाउंट को अनलिंक नहीं कर सकते",
	ACCOUNT_NOT_FOUND: "अकाउंट नहीं मिला",
	USER_ALREADY_HAS_PASSWORD:
		"उपयोगकर्ता के पास पहले से पासवर्ड है। अकाउंट हटाने के लिए वह दर्ज करें।",
	VERIFICATION_EMAIL_NOT_ENABLED: "सत्यापन ईमेल सक्षम नहीं है",
	EMAIL_ALREADY_VERIFIED: "ईमेल पहले से सत्यापित है",
	EMAIL_MISMATCH: "ईमेल मेल नहीं खाता",
	SESSION_NOT_FRESH: "सत्र ताजा नहीं है",
	LINKED_ACCOUNT_ALREADY_EXISTS: "लिंक किया गया अकाउंट पहले से मौजूद है",
	VALIDATION_ERROR: "सत्यापन त्रुटि",
	MISSING_FIELD: "यह फ़ील्ड आवश्यक है",
	PASSWORD_ALREADY_SET: "उपयोगकर्ता का पासवर्ड पहले से सेट है",
	// Email OTP plugin
	OTP_EXPIRED: "कोड की समय-सीमा समाप्त हो गई है",
	INVALID_OTP: "कोड मान्य नहीं है",
	TOO_MANY_ATTEMPTS: "बहुत अधिक प्रयास",
	SEND_VERIFICATION_NOT_IMPLEMENTED: "सत्यापन ईमेल भेजना सेट नहीं किया गया है",
	INVALID_OTP_TYPE: "कोड का प्रकार अमान्य है",
	OTP_IS_HASHED: "कोड हैश के रूप में संग्रहीत है और सादे पाठ में नहीं लौटाया जा सकता",
	CHANGE_EMAIL_WITH_OTP_DISABLED: "कोड से ईमेल बदलना अक्षम है",
	EMAIL_IS_THE_SAME: "ईमेल वही है",
	CURRENT_EMAIL_OTP_REQUIRED: "वर्तमान ईमेल सत्यापित करने के लिए कोड आवश्यक है",
	EMAIL_ALREADY_IN_USE: "ईमेल पहले से उपयोग में है",
	OTP_VERIFICATION_FAILED: "कोड सत्यापित नहीं किया जा सका",
	// Two-factor plugin
	OTP_NOT_ENABLED: "एक बार के कोड चालू नहीं हैं",
	OTP_NOT_CONFIGURED: "एक बार के कोड उपलब्ध नहीं हैं",
	OTP_HAS_EXPIRED: "कोड की समय-सीमा समाप्त हो गई है",
	TOTP_NOT_ENABLED: "ऑथेंटिकेटर ऐप चालू नहीं है",
	TOTP_ALREADY_ENABLED: "ऑथेंटिकेटर ऐप पहले से चालू है",
	TOTP_NOT_CONFIGURED: "ऑथेंटिकेटर ऐप उपलब्ध नहीं है",
	PASSKEY_NOT_CONFIGURED: "पासकी दूसरे चरण के रूप में उपलब्ध नहीं हैं",
	PASSKEY_NOT_REGISTERED: "पहले एक पासकी पंजीकृत करें",
	SETUP_ALREADY_STARTED:
		"उसी समय दो-चरणीय सत्यापन का एक और सेटअप शुरू किया गया था। फिर से शुरू करें।",
	SECOND_FACTOR_CHANGE_IN_PROGRESS:
		"इस खाते की पासकी या दो-चरणीय सत्यापन में एक और बदलाव अभी पूरा नहीं हुआ है। पुनः प्रयास करें।",
	SECOND_FACTOR_CHANGE_TIMED_OUT:
		"दो-चरणीय सत्यापन में इस बदलाव में बहुत समय लगा और इसे रोक दिया गया। जाँचें कि यह चालू है या नहीं, फिर दोबारा शुरू करें।",
	TWO_FACTOR_NOT_ENABLED: "दो-चरणीय सत्यापन चालू नहीं है",
	BACKUP_CODES_NOT_ENABLED: "बैकअप कोड चालू नहीं हैं",
	INVALID_BACKUP_CODE: "बैकअप कोड मान्य नहीं है",
	INVALID_CODE: "कोड मान्य नहीं है",
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: "बहुत अधिक प्रयास। नया कोड माँगें।",
	ACCOUNT_TEMPORARILY_LOCKED:
		"सत्यापन के बहुत अधिक असफल प्रयास। आपका खाता अस्थायी रूप से लॉक है। बाद में पुनः प्रयास करें।",
	INVALID_TWO_FACTOR_COOKIE: "साइन-इन का चरण अब मान्य नहीं है। फिर से साइन इन करें।",
	SECOND_FACTOR_REQUIRED:
		"इस खाते में दो-चरणीय सत्यापन चालू है। इसके बजाय दूसरे चरण के कोड से पुष्टि करें।",
};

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
	ID_TOKEN_NOT_SUPPORTED: "id_token समर्थित नहीं है",
	INVALID_ID_TOKEN_NONCE: "id_token nonce अनुपलब्ध, समाप्त या अज्ञात है",
	ID_TOKEN_NONCE_NOT_ENABLED:
		"इस प्रदाता के लिए जारी किए गए id_token nonce सक्षम नहीं हैं",
	CHANGE_EMAIL_DISABLED: "ईमेल बदलना अक्षम है",
	CROSS_SITE_NAVIGATION_LOGIN_BLOCKED:
		"क्रॉस-साइट नेविगेशन से साइन-इन रोक दिया गया। यह अनुरोध CSRF हमला प्रतीत होता है।",
	INVALID_ORIGIN: "अमान्य ऑरिजिन",
	INVALID_CALLBACK_URL: "अमान्य callbackURL",
	INVALID_REDIRECT_URL: "अमान्य redirectURL",
	INVALID_ERROR_CALLBACK_URL: "अमान्य errorCallbackURL",
	INVALID_NEW_USER_CALLBACK_URL: "अमान्य newUserCallbackURL",
	MISSING_OR_NULL_ORIGIN: "Origin अनुपलब्ध या null है",
	CALLBACK_URL_REQUIRED: "callbackURL आवश्यक है",
	FAILED_TO_CREATE_VERIFICATION: "सत्यापन नहीं बनाया जा सका",
	FIELD_NOT_ALLOWED: "फ़ील्ड सेट करने की अनुमति नहीं है",
	ASYNC_VALIDATION_NOT_SUPPORTED: "असिंक्रोनस सत्यापन समर्थित नहीं है",
	METHOD_NOT_ALLOWED_DEFER_SESSION_REQUIRED:
		"POST मेथड के लिए सत्र कॉन्फ़िगरेशन में deferSessionRefresh सक्षम होना आवश्यक है",
	BODY_MUST_BE_AN_OBJECT: "बॉडी एक ऑब्जेक्ट होनी चाहिए",
	TOO_MANY_REQUESTS: "बहुत अधिक अनुरोध। कृपया बाद में पुनः प्रयास करें।",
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
	FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE:
		"दो-कारक चुनौती को अमान्य नहीं किया जा सका",
	SECOND_FACTOR_REQUIRED:
		"इस खाते में दो-चरणीय सत्यापन चालू है। इसके बजाय दूसरे चरण के कोड से पुष्टि करें।",
	PROVIDER_NOT_LINKED:
		"यह साइन-इन तरीका खाते से लिंक नहीं है। किसी और तरीके से साइन इन करें, फिर इसे अपने खाते से लिंक करें।",
	// Organization plugin
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION:
		"आपको नया संगठन बनाने की अनुमति नहीं है",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS:
		"आप संगठनों की अधिकतम संख्या तक पहुँच चुके हैं",
	ORGANIZATION_ALREADY_EXISTS: "संगठन पहले से मौजूद है",
	ORGANIZATION_SLUG_ALREADY_TAKEN: "संगठन का स्लग पहले से लिया जा चुका है",
	ORGANIZATION_NOT_FOUND: "संगठन नहीं मिला",
	ORGANIZATION_DELETION_DISABLED: "संगठन हटाना अक्षम है",
	USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION: "उपयोगकर्ता संगठन का सदस्य नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_ORGANIZATION:
		"आपको इस संगठन को अपडेट करने की अनुमति नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_ORGANIZATION:
		"आपको इस संगठन को हटाने की अनुमति नहीं है",
	NO_ACTIVE_ORGANIZATION: "कोई सक्रिय संगठन नहीं है",
	USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION:
		"उपयोगकर्ता पहले से इस संगठन का सदस्य है",
	MEMBER_NOT_FOUND: "सदस्य नहीं मिला",
	ROLE_NOT_FOUND: "भूमिका नहीं मिली",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM: "आपको नई टीम बनाने की अनुमति नहीं है",
	TEAM_ALREADY_EXISTS: "टीम पहले से मौजूद है",
	TEAM_NOT_FOUND: "टीम नहीं मिली",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
		"एकमात्र मालिक होने के नाते आप संगठन नहीं छोड़ सकते",
	YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION:
		"आप एक संगठन के एकमात्र मालिक हैं। अपना खाता हटाने से पहले पुष्टि करें कि इसे बिना मालिक के छोड़ा जा सकता है",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER:
		"आप संगठन को बिना मालिक के नहीं छोड़ सकते",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER:
		"आपको इस सदस्य को हटाने की अनुमति नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION:
		"आपको इस संगठन में उपयोगकर्ताओं को आमंत्रित करने की अनुमति नहीं है",
	USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
		"उपयोगकर्ता को इस संगठन में पहले से आमंत्रित किया जा चुका है",
	INVITATION_NOT_FOUND: "आमंत्रण नहीं मिला",
	YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION: "आप आमंत्रण के प्राप्तकर्ता नहीं हैं",
	EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
		"आमंत्रण स्वीकार या अस्वीकार करने से पहले ईमेल सत्यापन आवश्यक है",
	EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
		"सत्र के ईमेल के आमंत्रण देखने या उनकी सूची देखने के लिए ईमेल सत्यापन आवश्यक है",
	YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION:
		"आपको इस आमंत्रण को रद्द करने की अनुमति नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_LIST_INVITATIONS:
		"आपको इस संगठन के आमंत्रणों की सूची देखने की अनुमति नहीं है",
	INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION:
		"आमंत्रित करने वाला अब संगठन का सदस्य नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE:
		"आपको इस भूमिका के साथ उपयोगकर्ता को आमंत्रित करने की अनुमति नहीं है",
	FAILED_TO_RETRIEVE_INVITATION: "आमंत्रण प्राप्त करने में विफल",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS:
		"आप टीमों की अधिकतम संख्या तक पहुँच चुके हैं",
	UNABLE_TO_REMOVE_LAST_TEAM: "अंतिम टीम को हटाया नहीं जा सकता",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER:
		"आपको इस सदस्य को अपडेट करने की अनुमति नहीं है",
	ORGANIZATION_MEMBERSHIP_LIMIT_REACHED: "संगठन की सदस्यता सीमा पूरी हो चुकी है",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION:
		"आपको इस संगठन में टीम बनाने की अनुमति नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_TEAMS_IN_THIS_ORGANIZATION:
		"आपको इस संगठन में टीम हटाने की अनुमति नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_TEAM:
		"आपको इस टीम को अपडेट करने की अनुमति नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_TEAM: "आपको इस टीम को हटाने की अनुमति नहीं है",
	INVITATION_LIMIT_REACHED: "आमंत्रण सीमा पूरी हो चुकी है",
	INVITATION_EMAIL_NOT_SENT:
		"आमंत्रण ईमेल नहीं भेजा जा सका, इसलिए किसी को आमंत्रित नहीं किया गया",
	TEAM_MEMBER_LIMIT_REACHED: "टीम के सदस्यों की सीमा पूरी हो चुकी है",
	USER_IS_NOT_A_MEMBER_OF_THE_TEAM: "उपयोगकर्ता टीम का सदस्य नहीं है",
	YOU_CAN_NOT_ACCESS_THE_MEMBERS_OF_THIS_TEAM:
		"आपको इस टीम के सदस्यों की सूची देखने की अनुमति नहीं है",
	YOU_DO_NOT_HAVE_AN_ACTIVE_TEAM: "आपकी कोई सक्रिय टीम नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM_MEMBER:
		"आपको नया सदस्य बनाने की अनुमति नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_REMOVE_A_TEAM_MEMBER:
		"आपको टीम के सदस्य को हटाने की अनुमति नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_ACCESS_THIS_ORGANIZATION:
		"आपको मालिक के रूप में इस संगठन तक पहुँचने की अनुमति नहीं है",
	YOU_ARE_NOT_A_MEMBER_OF_THIS_ORGANIZATION: "आप इस संगठन के सदस्य नहीं हैं",
	MISSING_AC_INSTANCE:
		"डायनामिक एक्सेस कंट्रोल के लिए सर्वर के auth प्लगइन पर पहले से परिभाषित ac इंस्टेंस आवश्यक है। अधिक जानकारी के लिए सर्वर लॉग पढ़ें",
	YOU_MUST_BE_IN_AN_ORGANIZATION_TO_CREATE_A_ROLE:
		"भूमिका बनाने के लिए आपका किसी संगठन में होना आवश्यक है",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_ROLE: "आपको भूमिका बनाने की अनुमति नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_A_ROLE: "आपको भूमिका अपडेट करने की अनुमति नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_A_ROLE: "आपको भूमिका हटाने की अनुमति नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_READ_A_ROLE: "आपको भूमिका पढ़ने की अनुमति नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_LIST_A_ROLE: "आपको भूमिकाओं की सूची देखने की अनुमति नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_GET_A_ROLE: "आपको भूमिका प्राप्त करने की अनुमति नहीं है",
	TOO_MANY_ROLES: "इस संगठन में बहुत अधिक भूमिकाएँ हैं",
	TOO_MANY_MEMBER_ROLES: "इस सदस्य को बहुत अधिक भूमिकाएँ दी गई हैं",
	PERMISSION_CHECK_LIMIT_EXCEEDED: "एक ही जाँच में बहुत अधिक अनुमतियाँ माँगी गई हैं",
	INVALID_PERMISSION_REQUEST: "अनुमति जाँच का अनुरोध अमान्य है",
	INVALID_RESOURCE: "दी गई अनुमति में एक अमान्य संसाधन शामिल है",
	ROLE_NAME_IS_ALREADY_TAKEN: "यह भूमिका नाम पहले से लिया जा चुका है",
	INVALID_ROLE_NAME: "भूमिका का नाम मान्य नहीं है",
	CANNOT_DELETE_A_PRE_DEFINED_ROLE: "पहले से परिभाषित भूमिका को हटाया नहीं जा सकता",
	ROLE_IS_ASSIGNED_TO_MEMBERS:
		"सदस्यों को सौंपी गई भूमिका को हटाया नहीं जा सकता। कृपया पहले सदस्यों को कोई दूसरी भूमिका सौंपें",
	INVALID_TEAM_ID: "टीम आईडी में एक आरक्षित वर्ण है",
	// Admin plugin
	YOU_CANNOT_BAN_YOURSELF: "आप स्वयं को प्रतिबंधित नहीं कर सकते",
	YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE:
		"आपको उपयोगकर्ताओं की भूमिका बदलने की अनुमति नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_USERS: "आपको उपयोगकर्ता बनाने की अनुमति नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS:
		"आपको उपयोगकर्ताओं की सूची देखने की अनुमति नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS_SESSIONS:
		"आपको उपयोगकर्ताओं के सत्रों की सूची देखने की अनुमति नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_BAN_USERS:
		"आपको उपयोगकर्ताओं को प्रतिबंधित करने की अनुमति नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_IMPERSONATE_USERS:
		"आपको उपयोगकर्ताओं का प्रतिरूपण करने की अनुमति नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_REVOKE_USERS_SESSIONS:
		"आपको उपयोगकर्ताओं के सत्र निरस्त करने की अनुमति नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_USERS: "आपको उपयोगकर्ताओं को हटाने की अनुमति नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PASSWORD:
		"आपको उपयोगकर्ताओं का पासवर्ड सेट करने की अनुमति नहीं है",
	BANNED_USER: "आपको इस एप्लिकेशन से प्रतिबंधित कर दिया गया है",
	YOU_ARE_NOT_ALLOWED_TO_GET_USER: "आपको उपयोगकर्ता प्राप्त करने की अनुमति नहीं है",
	NO_DATA_TO_UPDATE: "अपडेट करने के लिए कोई डेटा नहीं है",
	TWO_FACTOR_CLAIM_CANNOT_BE_UPDATED:
		"खाते के दो-चरणीय सत्यापन का लॉक सेट नहीं किया जा सकता",
	TWO_FACTOR_ENABLED_MUST_BE_A_BOOLEAN:
		"twoFactorEnabled का मान true या false होना चाहिए",
	TWO_FACTOR_NEEDS_A_SECOND_STEP:
		"इस खाते के पास दूसरा चरण पूरा करने का कोई साधन नहीं है। दो-चरणीय सत्यापन खाते द्वारा स्वयं चालू किया जाता है, या इसके लिए भेजे गए कोड या पासकी आवश्यक है।",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_USERS:
		"आपको उपयोगकर्ताओं को अपडेट करने की अनुमति नहीं है",
	YOU_CANNOT_REMOVE_YOURSELF: "आप स्वयं को नहीं हटा सकते",
	YOU_ARE_NOT_ALLOWED_TO_SET_NON_EXISTENT_VALUE:
		"आपको ऐसी भूमिका का मान सेट करने की अनुमति नहीं है जो मौजूद नहीं है",
	YOU_CANNOT_IMPERSONATE_ADMINS: "आप एडमिन का प्रतिरूपण नहीं कर सकते",
	INVALID_ROLE_TYPE: "अमान्य भूमिका प्रकार",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_EMAIL:
		"आपको उपयोगकर्ताओं का ईमेल अपडेट करने की अनुमति नहीं है",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PHONE_NUMBER:
		"आपको उपयोगकर्ताओं का फ़ोन नंबर अपडेट करने की अनुमति नहीं है",
	PASSWORD_CANNOT_BE_UPDATED_VIA_UPDATE_USER:
		"पासवर्ड update-user के माध्यम से अपडेट नहीं किया जा सकता। इसके बजाय set-user-password एंडपॉइंट का उपयोग करें",
	USER_ID_CANNOT_BE_UPDATED: "उपयोगकर्ता आईडी अपडेट नहीं की जा सकती",
	// Phone number plugin
	INVALID_PHONE_NUMBER: "अमान्य फ़ोन नंबर",
	PHONE_NUMBER_EXIST: "फ़ोन नंबर पहले से मौजूद है",
	PHONE_NUMBER_NOT_EXIST: "फ़ोन नंबर पंजीकृत नहीं है",
	INVALID_PHONE_NUMBER_OR_PASSWORD: "अमान्य फ़ोन नंबर या पासवर्ड",
	UNEXPECTED_ERROR: "अनपेक्षित त्रुटि",
	OTP_NOT_FOUND: "OTP नहीं मिला",
	PHONE_NUMBER_NOT_VERIFIED: "फ़ोन नंबर सत्यापित नहीं है",
	PHONE_NUMBER_PENDING_VERIFICATION:
		"फ़ोन नंबर के लिए खाते के स्वामित्व का प्रमाण आवश्यक है",
	PHONE_NUMBER_CANNOT_BE_UPDATED: "फ़ोन नंबर अपडेट नहीं किया जा सकता",
	PHONE_NUMBER_CANNOT_BE_SET: "फ़ोन नंबर केवल उसे सत्यापित करके ही सेट किया जा सकता है",
	SEND_OTP_NOT_IMPLEMENTED: "sendOTP लागू नहीं किया गया है",
	// Username plugin
	INVALID_USERNAME_OR_PASSWORD: "अमान्य उपयोगकर्ता नाम या पासवर्ड",
	USERNAME_IS_ALREADY_TAKEN:
		"उपयोगकर्ता नाम पहले से लिया जा चुका है। कृपया कोई दूसरा आज़माएँ।",
	USERNAME_TOO_SHORT: "उपयोगकर्ता नाम बहुत छोटा है",
	USERNAME_TOO_LONG: "उपयोगकर्ता नाम बहुत लंबा है",
	INVALID_USERNAME: "उपयोगकर्ता नाम अमान्य है",
	INVALID_DISPLAY_USERNAME: "प्रदर्शित उपयोगकर्ता नाम अमान्य है",
	USERNAME_IS_IMMUTABLE: "उपयोगकर्ता नाम अपडेट नहीं किया जा सकता",
	// Waitlist plugin
	INVITATION_REQUIRED: "साइन अप करने के लिए आमंत्रण आवश्यक है",
	INVALID_INVITATION: "आमंत्रण मान्य नहीं है या उसकी समय-सीमा समाप्त हो गई है",
	NOT_ALLOWED_TO_MANAGE_WAITLIST: "आपको प्रतीक्षा सूची प्रबंधित करने की अनुमति नहीं है",
	// Audit log plugin
	NOT_ALLOWED_TO_READ_AUDIT_LOG:
		"आपको इन ऑडिट लॉग प्रविष्टियों को पढ़ने की अनुमति नहीं है",
	// Passkey plugin
	ORIGIN_NOT_CONFIGURED:
		"पासकी का ऑरिजिन कॉन्फ़िगर नहीं है। पासकी प्लगइन का `origin` विकल्प सेट करें या `baseURL` कॉन्फ़िगर करें।",
	CHALLENGE_NOT_FOUND: "चैलेंज नहीं मिला",
	SIGN_IN_DISABLED: "केवल पासकी से साइन इन करना बंद है",
	SETUP_NOT_STARTED:
		"पासकी से दो-चरणीय सत्यापन का कोई सेटअप पूरा होने की प्रतीक्षा में नहीं है।",
	USER_VERIFICATION_REQUIRED:
		"इस खाते में दो-चरणीय सत्यापन चालू है। अपने पासवर्ड से साइन इन करें, या ऐसी पासकी से जो आपके PIN, फ़िंगरप्रिंट या चेहरे की जाँच करती हो।",
	PASSKEY_REMOVAL_PENDING:
		"इस खाते की एक पासकी हटाई जा रही है, और डेटाबेस ने इसकी पुष्टि नहीं की है। अब यह खाते की पासकी नहीं मानी जाती। उसे हटाने का अनुरोध फिर से करें; जब तक वह पूरा नहीं होता, कोई दूसरी पासकी नहीं हटाई जा सकती।",
	PASSKEY_NOT_REMOVED: "पासकी हटाई नहीं जा सकी। कुछ भी नहीं बदला गया।",
	ONLY_SECOND_FACTOR:
		"यह पासकी खाते का एकमात्र दूसरा चरण है। इसे हटाने से पहले कोई और जोड़ें, या दो-चरणीय सत्यापन बंद करें।",
	YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY:
		"आपको यह पासकी पंजीकृत करने की अनुमति नहीं है",
	FAILED_TO_VERIFY_REGISTRATION: "पंजीकरण सत्यापित करने में विफल",
	PASSKEY_NOT_FOUND: "पासकी नहीं मिली",
	AUTHENTICATION_FAILED: "प्रमाणीकरण विफल",
	UNABLE_TO_CREATE_SESSION: "सत्र नहीं बनाया जा सका",
	FAILED_TO_UPDATE_PASSKEY: "पासकी अपडेट करने में विफल",
	PREVIOUSLY_REGISTERED: "पहले से पंजीकृत है",
	REGISTRATION_CANCELLED: "पंजीकरण रद्द किया गया",
	AUTH_CANCELLED: "प्रमाणीकरण रद्द किया गया",
	UNKNOWN_ERROR: "कुछ गलत हो गया",
	SESSION_REQUIRED: "पासकी पंजीकरण के लिए प्रमाणित सत्र आवश्यक है",
	RESOLVE_USER_REQUIRED:
		"जब requireSession का मान false हो, तो पासकी पंजीकरण के लिए प्रमाणित सत्र या resolveUser कॉलबैक आवश्यक है",
	RESOLVED_USER_INVALID: "रिज़ॉल्व किया गया उपयोगकर्ता अमान्य है",
	// Anonymous plugin
	INVALID_EMAIL_FORMAT: "ईमेल मान्य प्रारूप में जनरेट नहीं हुआ",
	COULD_NOT_CREATE_SESSION: "सत्र नहीं बनाया जा सका",
	ANONYMOUS_USERS_CANNOT_SIGN_IN_AGAIN_ANONYMOUSLY:
		"अनाम उपयोगकर्ता दोबारा अनाम रूप से साइन इन नहीं कर सकते",
	FAILED_TO_DELETE_ANONYMOUS_USER: "अनाम उपयोगकर्ता हटाने में विफल",
	FAILED_TO_DELETE_ANONYMOUS_USER_SESSIONS: "अनाम उपयोगकर्ता के सत्र हटाने में विफल",
	USER_IS_NOT_ANONYMOUS: "उपयोगकर्ता अनाम नहीं है",
	DELETE_ANONYMOUS_USER_DISABLED: "अनाम उपयोगकर्ताओं को हटाना अक्षम है",
	// Multi-session plugin
	INVALID_SESSION_TOKEN: "अमान्य सत्र टोकन",
	// Generic OAuth plugin
	INVALID_OAUTH_CONFIGURATION: "अमान्य OAuth कॉन्फ़िगरेशन",
	TOKEN_URL_NOT_FOUND: "अमान्य OAuth कॉन्फ़िगरेशन। टोकन URL नहीं मिला।",
	PUSHED_AUTHORIZATION_REQUEST_FAILED: "पुश किया गया प्राधिकरण अनुरोध विफल रहा",
	USER_INFO_SUBJECT_MISMATCH:
		"UserInfo प्रतिक्रिया और ID टोकन अलग-अलग उपयोगकर्ताओं को दर्शाते हैं",
	// Device authorization plugin
	INVALID_DEVICE_CODE: "अमान्य डिवाइस कोड",
	EXPIRED_DEVICE_CODE: "डिवाइस कोड की समय-सीमा समाप्त हो गई है",
	EXPIRED_USER_CODE: "उपयोगकर्ता कोड की समय-सीमा समाप्त हो गई है",
	AUTHORIZATION_PENDING: "प्राधिकरण लंबित है",
	ACCESS_DENIED: "पहुँच अस्वीकृत",
	INVALID_USER_CODE: "अमान्य उपयोगकर्ता कोड",
	DEVICE_CODE_ALREADY_PROCESSED: "डिवाइस कोड पहले ही प्रोसेस किया जा चुका है",
	DEVICE_CODE_NOT_CLAIMED:
		"किसी सत्यापन करने वाले सत्र ने डिवाइस कोड पर दावा नहीं किया है; स्वीकृत या अस्वीकृत करने से पहले साइन इन रहते हुए `user_code` के साथ `GET /device` कॉल करें",
	POLLING_TOO_FREQUENTLY: "पोलिंग बहुत बार की जा रही है",
	INVALID_DEVICE_CODE_STATUS: "अमान्य डिवाइस कोड स्थिति",
	AUTHENTICATION_REQUIRED: "प्रमाणीकरण आवश्यक है",
	// Captcha plugin
	VERIFICATION_FAILED: "Captcha सत्यापन विफल",
	MISSING_RESPONSE: "CAPTCHA प्रतिक्रिया अनुपलब्ध है",
	// OAuth popup plugin
	POPUP_SIGN_IN_FAILED: "पॉपअप साइन-इन विफल",
	POPUP_BLOCKED: "ब्राउज़र ने साइन-इन पॉपअप को ब्लॉक कर दिया",
	POPUP_CLOSED: "साइन-इन पॉपअप पूरा होने से पहले बंद कर दिया गया",
	POPUP_TIMEOUT: "साइन-इन पॉपअप का समय समाप्त हो गया",
	// Have I Been Pwned plugin
	PASSWORD_COMPROMISED:
		"आपके द्वारा दर्ज किया गया पासवर्ड लीक हो चुका है। कृपया कोई दूसरा पासवर्ड चुनें।",
	// API key plugin
	INVALID_METADATA_TYPE: "metadata एक ऑब्जेक्ट या undefined होना चाहिए",
	REFILL_AMOUNT_AND_INTERVAL_REQUIRED:
		"refillInterval दिए जाने पर refillAmount आवश्यक है",
	REFILL_INTERVAL_AND_AMOUNT_REQUIRED:
		"refillAmount दिए जाने पर refillInterval आवश्यक है",
	USER_BANNED: "उपयोगकर्ता प्रतिबंधित है",
	UNAUTHORIZED_SESSION: "अनधिकृत या अमान्य सत्र",
	KEY_NOT_FOUND: "API कुंजी नहीं मिली",
	KEY_DISABLED: "API कुंजी अक्षम है",
	KEY_EXPIRED: "API कुंजी की समय-सीमा समाप्त हो गई है",
	USAGE_EXCEEDED: "API कुंजी अपनी उपयोग सीमा तक पहुँच चुकी है",
	KEY_NOT_RECOVERABLE: "API कुंजी पुनर्प्राप्त नहीं की जा सकती",
	EXPIRES_IN_IS_TOO_SMALL: "expiresIn पहले से परिभाषित न्यूनतम मान से छोटा है।",
	EXPIRES_IN_IS_TOO_LARGE: "expiresIn पहले से परिभाषित अधिकतम मान से बड़ा है।",
	INVALID_REMAINING: "शेष संख्या या तो बहुत बड़ी है या बहुत छोटी।",
	INVALID_PREFIX_LENGTH: "प्रीफ़िक्स की लंबाई या तो बहुत बड़ी है या बहुत छोटी।",
	INVALID_NAME_LENGTH: "नाम की लंबाई या तो बहुत बड़ी है या बहुत छोटी।",
	METADATA_DISABLED: "metadata अक्षम है।",
	RATE_LIMIT_EXCEEDED: "दर सीमा पार हो गई है।",
	RATE_LIMITED: "दर सीमा पार हो गई है।",
	NO_VALUES_TO_UPDATE: "अपडेट करने के लिए कोई मान नहीं है।",
	KEY_DISABLED_EXPIRATION: "कुंजी की समय-सीमा के कस्टम मान अक्षम हैं।",
	INVALID_API_KEY: "अमान्य API कुंजी।",
	INVALID_USER_ID_FROM_API_KEY: "API कुंजी से मिली उपयोगकर्ता ID अमान्य है।",
	INVALID_REFERENCE_ID_FROM_API_KEY: "API कुंजी से मिली संदर्भ ID अमान्य है।",
	INVALID_API_KEY_GETTER_RETURN_TYPE:
		"API कुंजी गेटर ने अमान्य कुंजी प्रकार लौटाया। string अपेक्षित था।",
	SERVER_ONLY_PROPERTY:
		"जिस प्रॉपर्टी को आप सेट करने का प्रयास कर रहे हैं, उसे केवल सर्वर के auth इंस्टेंस से ही सेट किया जा सकता है।",
	FAILED_TO_UPDATE_API_KEY: "API कुंजी अपडेट करने में विफल",
	NAME_REQUIRED: "API कुंजी का नाम आवश्यक है।",
	ORGANIZATION_ID_REQUIRED:
		"संगठन के स्वामित्व वाली API कुंजियों के लिए संगठन ID आवश्यक है।",
	USER_NOT_MEMBER_OF_ORGANIZATION:
		"आप उस संगठन के सदस्य नहीं हैं जिसके पास इस API कुंजी का स्वामित्व है।",
	INSUFFICIENT_API_KEY_PERMISSIONS:
		"आपको संगठन की API कुंजियों पर यह क्रिया करने की अनुमति नहीं है।",
	NO_DEFAULT_API_KEY_CONFIGURATION_FOUND:
		"कोई डिफ़ॉल्ट api-key कॉन्फ़िगरेशन नहीं मिला।",
	ORGANIZATION_PLUGIN_REQUIRED:
		"संगठन के स्वामित्व वाली API कुंजियों के लिए संगठन प्लगइन आवश्यक है। कृपया संगठन प्लगइन इंस्टॉल और कॉन्फ़िगर करें।",
	// CIBA plugin
	INVALID_SCOPE: "अनुरोधित स्कोप में 'openid' शामिल होना चाहिए",
	RESOURCE_DROPS_OPENID: "अनुरोधित संसाधन 'openid' स्कोप की अनुमति नहीं देते",
	UNAPPROVED_RESOURCE: "अनुरोधित संसाधन इस अनुरोध के लिए स्वीकृत नहीं किया गया",
	INVALID_BINDING_MESSAGE: "binding_message सादा पाठ होना चाहिए",
	UNKNOWN_USER_ID: "हिंट से पहचाना गया उपयोगकर्ता नहीं मिला",
	EXACTLY_ONE_HINT:
		"login_hint, id_token_hint या login_hint_token में से ठीक एक आवश्यक है",
	UNSUPPORTED_HINT: "केवल login_hint समर्थित है",
	UNSUPPORTED_DELIVERY_MODE:
		"क्लाइंट ऐसे किसी डिलीवरी मोड के लिए पंजीकृत नहीं है जो इस सर्वर पर समर्थित हो",
	NOTIFICATION_TOKEN_REQUIRED:
		"ping डिलीवरी के लिए client_notification_token आवश्यक है",
	INVALID_AUTH_REQ_ID: "auth_req_id अमान्य है या पहले ही उपयोग किया जा चुका है",
	EXPIRED_AUTH_REQ_ID: "auth_req_id की समय-सीमा समाप्त हो गई है",
	UNKNOWN_REQUEST:
		"यह साइन-इन अनुरोध अमान्य है, इसकी समय-सीमा समाप्त हो गई है, या इसे किसी दूसरे खाते को भेजा गया था",
	SCOPE_NOT_REQUESTED: "स्वीकृत स्कोप अनुरोधित स्कोप में से ही होने चाहिए",
	INVALID_AUTHORIZATION_DETAILS:
		"authorization_details का प्रारूप गलत है, उसका प्रकार समर्थित नहीं है, या वह अपने प्रकार के लिए अमान्य है",
	AUTHORIZATION_DETAILS_ON_POLL:
		"टोकन एंडपॉइंट की पोलिंग करते समय authorization_details स्वीकार नहीं किया जाता",
	INVALID_ACTOR: "इस अनुरोध का एक्टर मान्य RFC 8693 act क्लेम नहीं है",
	UNSUPPORTED_ACR:
		'acr, या कोई न बताए जाने पर "0", प्रदाता के acrValuesSupported में नहीं है',
	// SSO plugin
	SINGLE_LOGOUT_NOT_ENABLED: "Single Logout सक्षम नहीं है",
	INVALID_LOGOUT_RESPONSE: "अमान्य LogoutResponse",
	INVALID_LOGOUT_REQUEST: "अमान्य LogoutRequest",
	LOGOUT_FAILED_AT_IDP: "IdP पर लॉगआउट विफल",
	IDP_SLO_NOT_SUPPORTED: "IdP Single Logout Service का समर्थन नहीं करता",
	SAML_PROVIDER_NOT_FOUND: "SAML प्रदाता नहीं मिला",
	CERT_SOURCE_MISSING:
		"samlConfig के लिए या तो साइनिंग सर्टिफ़िकेट (cert या idpMetadata.cert) या idpMetadata.metadata XML दस्तावेज़ आवश्यक है।",
	// SSO: provider registration and domain verification
	DOMAIN_VERIFIED: "डोमेन पहले ही सत्यापित हो चुका है",
	IDENTIFIER_TOO_LONG: "सत्यापन पहचानकर्ता DNS लेबल की 63 वर्णों की सीमा से अधिक है",
	NO_PENDING_VERIFICATION: "कोई लंबित डोमेन सत्यापन नहीं है",
	DOMAIN_VERIFICATION_FAILED:
		"डोमेन के स्वामित्व की पुष्टि नहीं हो सकी। बाद में फिर प्रयास करें",
	INVALID_DOMAIN: "अमान्य डोमेन",
	SSO_PROVIDER_CHANGED:
		"अनुरोध के दौरान SSO प्रदाता बदल गया। प्रदाता को फिर से लोड करें और दोबारा प्रयास करें",
	SSO_PROVIDER_MUTATION_REJECTED: "SSO प्रदाता में बदलाव की अनुमति नहीं है",
	SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH:
		"SAML सेवा प्रदाता के मेटाडेटा में हस्ताक्षरित असर्शन आवश्यक होने चाहिए",
	SAML_INVALID_SP_METADATA: "SAML सेवा प्रदाता का मेटाडेटा अमान्य है",
	// SSO: managing a provider, and what a callback sends on as `error=`
	SSO_PROVIDER_REGISTRATION_DISABLED: "SSO प्रदाता का पंजीकरण बंद है",
	SSO_PROVIDER_LIMIT_REACHED: "आप SSO प्रदाताओं की अधिकतम संख्या तक पहुँच चुके हैं",
	SSO_NOT_AN_ORGANIZATION_MEMBER: "आप इस संगठन के सदस्य नहीं हैं",
	SSO_ORGANIZATION_ADMIN_REQUIRED:
		"SSO प्रदाता पंजीकृत करने के लिए आपको संगठन का स्वामी या एडमिन होना चाहिए",
	SSO_PROVIDER_ID_RESERVED:
		"यह प्रदाता आईडी आरक्षित है और SSO प्रदाता के लिए उपयोग नहीं की जा सकती",
	SSO_PROVIDER_ALREADY_EXISTS: "इस प्रदाता आईडी वाला SSO प्रदाता पहले से मौजूद है",
	SSO_PROVIDER_NOT_FOUND: "SSO प्रदाता नहीं मिला",
	SSO_DOMAIN_NOT_VERIFIED: "प्रदाता का डोमेन सत्यापित नहीं है",
	SSO_INVALID_PROVIDER: "अमान्य SSO प्रदाता",
	SSO_PROVIDER_PRIVATE_ADDRESS:
		"यह SSO प्रदाता एक निजी नेटवर्क पर है और इसका उपयोग नहीं किया जा सकता",
	SSO_PROVIDER_ORIGIN_NOT_ALLOWED:
		"इस SSO प्रदाता का एक पता अनुमत पतों की सूची में नहीं है",
	SSO_PROVIDER_ACCESS_DENIED: "आपके पास इस प्रदाता तक पहुँच नहीं है",
	SSO_PROVIDER_HAS_LINKED_ACCOUNTS:
		"जुड़े हुए खाते मौजूद रहते हुए SSO प्रदाता के पहचान फ़ील्ड नहीं बदले जा सकते",
	MISSING_USER_INFO: "पहचान प्रदाता ने उपयोगकर्ता आईडी या ईमेल पता नहीं भेजा",
	SSO_PROFILE_MAPPING_FAILED: "SSO प्रोफ़ाइल मैप नहीं हो सकी",
	SSO_USER_RESOLUTION_FAILED: "SSO उपयोगकर्ता निर्धारित नहीं हो सका",
	// SIWE plugin
	SIWE_INVALID_NONCE:
		"SIWE getNonce को ERC-4361 nonce लौटाना होगा: 8–250 अक्षरांकीय वर्ण।",
	UNAUTHORIZED_SIWE_MESSAGE_MISMATCH:
		"अनधिकृत: SIWE संदेश अपेक्षित nonce, डोमेन, पते या चेन ID से मेल नहीं खाता",
	UNAUTHORIZED_INVALID_OR_EXPIRED_NONCE: "अनधिकृत: अमान्य या समाप्त nonce",
	UNAUTHORIZED_SIWE_MESSAGE_EXPIRED: "अनधिकृत: SIWE संदेश की अवधि समाप्त हो गई है",
	UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID: "अनधिकृत: SIWE संदेश अभी मान्य नहीं है",
	// DBSC plugin
	INVALID_REGISTRATION: "डिवाइस से बंधे सत्र का अमान्य पंजीकरण",
	SESSION_ALREADY_BOUND: "सत्र पहले से किसी डिवाइस से बंधा है",
	// OpsisID plugin
	OPSISID_UNAVAILABLE:
		"OpsisID तक पहुँचा नहीं जा सका या उसने अनुरोध अस्वीकार कर दिया",
	WEBHOOK_NOT_CONFIGURED: "कोई OpsisID webhook सीक्रेट कॉन्फ़िगर नहीं है",
	INVALID_WEBHOOK_SIGNATURE: "OpsisID webhook हस्ताक्षर अमान्य है",
	// Agent auth plugin
	INVALID_REQUEST:
		"अनुरोध का प्रारूप गलत है, आवश्यक फ़ील्ड अनुपलब्ध हैं, या पैरामीटर के प्रकार अमान्य हैं",
	INVALID_JWT:
		"JWT अमान्य है, उसकी समय-सीमा समाप्त हो गई है, या हस्ताक्षर सत्यापन विफल रहा",
	AGENT_REVOKED: "एजेंट निरस्त कर दिया गया है",
	GRANT_REVOKED: "क्षमता की अनुमति निरस्त कर दी गई है",
	AGENT_EXPIRED: "एजेंट का सत्र समाप्त हो गया है",
	ABSOLUTE_LIFETIME_EXCEEDED: "एजेंट का अधिकतम जीवनकाल समाप्त हो गया है",
	AGENT_PENDING: "एजेंट की स्वीकृति अभी लंबित है",
	AGENT_REJECTED: "एजेंट का पंजीकरण अस्वीकार कर दिया गया",
	AGENT_CLAIMED: "एजेंट पर दावा किया जा चुका है और वह अब सक्रिय नहीं है",
	AGENT_NOT_EXPIRED: "एजेंट समाप्त अवस्था में नहीं है",
	HOST_REVOKED: "होस्ट निरस्त कर दिया गया है",
	HOST_PENDING: "होस्ट की स्वीकृति अभी लंबित है",
	UNAUTHORIZED: "आपको यह करने की अनुमति नहीं है",
	INTERNAL_ERROR: "सर्वर अनुरोध पूरा नहीं कर सका",
	UNSUPPORTED_MODE: "अनुरोधित मोड इस सर्वर पर समर्थित नहीं है",
	UNSUPPORTED_ALGORITHM: "कुंजी का एल्गोरिदम सर्वर के समर्थित एल्गोरिदम में नहीं है",
	INVALID_CAPABILITIES: "एक या अधिक अनुरोधित क्षमता नाम मौजूद नहीं हैं या अवरुद्ध हैं",
	AGENT_EXISTS: "इस सार्वजनिक कुंजी वाला एजेंट पहले से पंजीकृत है",
	ALREADY_GRANTED: "सभी अनुरोधित क्षमताओं की अनुमति पहले ही दी जा चुकी है",
	CAPABILITY_NOT_GRANTED: "एजेंट के पास इस क्षमता के लिए कोई सक्रिय अनुमति नहीं है",
	LIMIT_EXCEEDED: "अनुरोध इस क्षमता के लिए एजेंट की सीमाओं से अधिक है",
	CAPABILITY_BLOCKED: "एक या अधिक अनुरोधित क्षमताएँ सर्वर नीति द्वारा अवरुद्ध हैं",
	AGENT_NOT_FOUND: "एजेंट नहीं मिला",
	HOST_NOT_FOUND: "होस्ट नहीं मिला",
	INVALID_PUBLIC_KEY: "सार्वजनिक कुंजी अमान्य है या उसका प्रारूप गलत है",
	JWT_REPLAY: "यह JWT पहले ही उपयोग किया जा चुका है",
	REQUEST_BINDING_MISMATCH: "अनुरोध बाइंडिंग JWT से मेल नहीं खाती",
	HOST_EXPIRED: "होस्ट की समय-सीमा समाप्त हो गई है",
	HOST_ALREADY_LINKED: "होस्ट पहले से किसी अन्य उपयोगकर्ता से लिंक है",
	HOST_KEY_PROOF_REQUIRED:
		"होस्ट कुंजी पंजीकृत करने के लिए इस एंडपॉइंट को होस्ट कुंजी प्रमाण (उसी कुंजी से हस्ताक्षरित host-key-proof+jwt) चाहिए। @entro-auth/agent और @entro-auth/agent-cli को अपग्रेड करें, जो इसे भेजते हैं।",
	HOST_KEY_PROOF_INVALID:
		"होस्ट कुंजी प्रमाण अमान्य है, समाप्त हो चुका है, दोबारा भेजा गया है या इस अनुरोध से बंधा नहीं है",
	HOST_NOT_PENDING_ENROLLMENT: "होस्ट लंबित नामांकन की अवस्था में नहीं है",
	DYNAMIC_HOST_REGISTRATION_DISABLED:
		"डायनामिक होस्ट पंजीकरण अक्षम है। इसे सक्षम करने के लिए `agentAuth({...})` को `allowDynamicHostRegistration: true` पास करें, या `POST /host/create` + `POST /host/enroll` के माध्यम से अपने होस्ट को पहले से नामांकित करें। https://entroauth.com/docs/plugins/agent-auth देखें",
	ENROLLMENT_TOKEN_INVALID: "नामांकन टोकन अमान्य है",
	ENROLLMENT_TOKEN_EXPIRED: "नामांकन टोकन समाप्त हो गया है",
	CAPABILITY_REQUEST_NOT_FOUND: "क्षमता अनुरोध नहीं मिला",
	CAPABILITY_REQUEST_ALREADY_RESOLVED:
		"क्षमता अनुरोध पर पहले ही निर्णय लिया जा चुका है",
	CAPABILITY_REQUEST_OWNER_MISMATCH: "क्षमता अनुरोध इस उपयोगकर्ता का नहीं है",
	FRESH_SESSION_REQUIRED:
		"इस कार्रवाई के लिए नया प्रमाणित सत्र आवश्यक है। कृपया पुनः प्रमाणित करें और फिर से प्रयास करें।",
	CAPABILITY_DENIED: "क्षमता अनुरोध अस्वीकार कर दिया गया",
	AGENT_LIMIT_REACHED: "प्रति उपयोगकर्ता सक्रिय एजेंटों की अधिकतम संख्या पूरी हो गई है",
	AUTONOMOUS_OWNER_REQUIRED: "स्वायत्त एजेंटों के लिए एक स्वामी निर्धारित होना आवश्यक है",
	CIBA_NOT_FOUND: "CIBA प्रमाणीकरण अनुरोध नहीं मिला",
	CIBA_EXPIRED: "CIBA प्रमाणीकरण अनुरोध की समय-सीमा समाप्त हो गई है",
	CIBA_ALREADY_RESOLVED: "CIBA प्रमाणीकरण अनुरोध पर पहले ही निर्णय लिया जा चुका है",
	CIBA_SLOW_DOWN: "पोलिंग बहुत बार हो रही है, गति धीमी करें",
	UNKNOWN_CAPABILITIES: "एक या अधिक क्षमता नाम पहचाने नहीं गए",
	CAPABILITY_NOT_FOUND: "क्षमता मौजूद नहीं है",
	AUTH_REQUIRED_FOR_CAPABILITIES:
		"क्षमताओं की सूची देखने के लिए इस सर्वर पर प्रमाणीकरण आवश्यक है। पहले एक एजेंट कनेक्ट करें, फिर एजेंट JWT के साथ पुनः प्रयास करें।",
	CONSTRAINT_VIOLATED: "एक या अधिक क्षमता प्रतिबंधों का उल्लंघन हुआ",
	EXECUTE_NOT_CONFIGURED: "सर्वर ने क्षमता निष्पादन हैंडलर कॉन्फ़िगर नहीं किया है",
	UNKNOWN_CONSTRAINT_OPERATOR: "प्रतिबंध में एक अज्ञात ऑपरेटर है",
	APPROVAL_EXPIRED: "स्वीकृति अनुरोध की समय-सीमा समाप्त हो गई है",
	WEBAUTHN_NOT_ENROLLED:
		"कोई पासकी पंजीकृत नहीं है। भौतिक उपस्थिति के प्रमाण की आवश्यकता वाली क्षमताओं को स्वीकृत करने से पहले एक पासकी पंजीकृत करें।",
	WEBAUTHN_REQUIRED:
		"इस स्वीकृति के लिए भौतिक उपस्थिति का प्रमाण आवश्यक है। WebAuthn चैलेंज पूरा करें।",
	WEBAUTHN_VERIFICATION_FAILED: "WebAuthn सत्यापन विफल रहा",

	// SAML identity provider plugin
	UNKNOWN_SERVICE_PROVIDER: "अज्ञात SAML सेवा प्रदाता",
	ACS_URL_NOT_ALLOWED:
		"AssertionConsumerServiceURL इस सेवा प्रदाता के लिए पंजीकृत नहीं है",
	IDP_INITIATED_NOT_ALLOWED:
		"यह एप्लिकेशन पहचान प्रदाता से शुरू किया गया साइन-इन स्वीकार नहीं करता",
	INVALID_SAML_REQUEST: "SAML अनुरोध अमान्य है",
	UNSIGNED_SAML_REQUEST: "इस सेवा प्रदाता को हस्ताक्षरित AuthnRequest चाहिए",
	DUPLICATE_REQUEST_ID: "यह AuthnRequest पहले ही संसाधित किया जा चुका है",
	RELAY_STATE_TOO_LONG: "RelayState अनुमत लंबाई से अधिक है",
	PENDING_REQUEST_NOT_FOUND:
		"SAML साइन-इन अनुरोध की अवधि समाप्त हो गई है या इसका उपयोग हो चुका है",
	ACCOUNT_INACTIVE: "आपका खाता सक्रिय नहीं है",
	SESSION_NOT_ALLOWED:
		"इस प्रकार के सत्र का उपयोग अन्य एप्लिकेशन में साइन इन करने के लिए नहीं किया जा सकता",
	REAUTHENTICATION_REQUIRED: "इस एप्लिकेशन के लिए आपको फिर से साइन इन करना होगा",
	LOGOUT_NOT_SUPPORTED: "यह एप्लिकेशन सिंगल लॉगआउट के लिए सेट नहीं है",
	LOGOUT_STATE_NOT_FOUND:
		"लॉगआउट की अवधि समाप्त हो गई है या यह पहले ही पूरा हो चुका है",
	INVALID_RETURN_TO: "लॉगआउट के बाद वापसी का पता अनुमत नहीं है",
	REGISTRY_NOT_ALLOWED: "आपको SAML सेवा प्रदाताओं को प्रबंधित करने की अनुमति नहीं है",
	INVALID_SERVICE_PROVIDER: "सेवा प्रदाता कॉन्फ़िगरेशन अमान्य है",
	SERVICE_PROVIDER_EXISTS: "इस id या entity ID वाला सेवा प्रदाता पहले से मौजूद है",
	SERVICE_PROVIDER_NOT_FOUND: "सेवा प्रदाता नहीं मिला",
	SERVICE_PROVIDER_IN_CODE:
		"यह सेवा प्रदाता कोड में परिभाषित है और इसे यहाँ प्रबंधित नहीं किया जा सकता",
	INVALID_TENANT: "टेनेंट अमान्य है",
	TENANT_EXISTS: "यह संगठन पहले से टेनेंट है, या टेनेंट कुंजी ली जा चुकी है",
	TENANT_NOT_FOUND: "टेनेंट नहीं मिला",
	TENANT_HAS_SERVICE_PROVIDERS:
		"इस टेनेंट के पास अभी भी सेवा प्रदाता हैं; पहले उन्हें हटाएँ",
	TENANT_KEY_RETIRED:
		"यह टेनेंट कुंजी एक हटाए गए टेनेंट की थी और दोबारा उपयोग नहीं की जा सकती",
	INVALID_TENANT_SIGNING_KEY: "हस्ताक्षर कुंजी अमान्य है",
	TENANT_SIGNING_KEY_EXISTS:
		"इस टेनेंट के पास पहले से अगली हस्ताक्षर कुंजी है; पहले उसे सक्रिय करें",
	TENANT_SIGNING_KEY_NOT_FOUND: "इस टेनेंट के पास उस स्थिति में कोई हस्ताक्षर कुंजी नहीं है",
	TENANT_SIGNING_KEY_TOO_NEW:
		"अगली हस्ताक्षर कुंजी को सक्रिय करने लायक पर्याप्त समय से प्रकाशित नहीं किया गया है",
	INVALID_SIGNING_KEY: "हस्ताक्षर कुंजी अमान्य है",
	SIGNING_KEY_EXISTS: "अगली हस्ताक्षर कुंजी पहले से मौजूद है; पहले उसे सक्रिय करें",
	SIGNING_KEY_NOT_FOUND: "उस स्थिति में कोई हस्ताक्षर कुंजी नहीं है",
	SIGNING_KEY_TOO_NEW:
		"अगली हस्ताक्षर कुंजी को सक्रिय करने लायक पर्याप्त समय से प्रकाशित नहीं किया गया है",
};

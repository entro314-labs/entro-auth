import type { TranslationDictionary } from "../types";

/**
 * Bengali translations
 */
export const bn: TranslationDictionary = {
	USER_NOT_FOUND: "ব্যবহারকারী পাওয়া যায়নি",
	FAILED_TO_CREATE_USER: "ব্যবহারকারী তৈরি করতে ব্যর্থ",
	FAILED_TO_CREATE_SESSION: "সেশন তৈরি করতে ব্যর্থ",
	FAILED_TO_UPDATE_USER: "ব্যবহারকারী আপডেট করতে ব্যর্থ",
	FAILED_TO_DELETE_USER: "ব্যবহারকারী মুছতে ব্যর্থ",
	FAILED_TO_GET_SESSION: "সেশন পেতে ব্যর্থ",
	INVALID_PASSWORD: "অবৈধ পাসওয়ার্ড",
	INVALID_EMAIL: "অবৈধ ইমেইল ঠিকানা",
	INVALID_EMAIL_OR_PASSWORD: "অবৈধ ইমেইল বা পাসওয়ার্ড",
	INVALID_USER: "অবৈধ ব্যবহারকারী",
	SOCIAL_ACCOUNT_ALREADY_LINKED: "সোশ্যাল অ্যাকাউন্ট ইতিমধ্যে লিঙ্ক করা আছে",
	PROVIDER_NOT_FOUND: "প্রদানকারী পাওয়া যায়নি",
	INVALID_TOKEN: "অবৈধ টোকেন",
	TOKEN_EXPIRED: "টোকেনের মেয়াদ শেষ",
	FAILED_TO_GET_USER_INFO: "ব্যবহারকারীর তথ্য পেতে ব্যর্থ",
	USER_EMAIL_NOT_FOUND: "ব্যবহারকারীর ইমেইল পাওয়া যায়নি",
	EMAIL_NOT_VERIFIED: "ইমেইল যাচাই করা হয়নি",
	PASSWORD_TOO_SHORT: "পাসওয়ার্ড অনেক ছোট",
	PASSWORD_TOO_LONG: "পাসওয়ার্ড অনেক বড়",
	USER_ALREADY_EXISTS: "ব্যবহারকারী ইতিমধ্যে বিদ্যমান",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
		"ব্যবহারকারী ইতিমধ্যে বিদ্যমান। অন্য ইমেইল ব্যবহার করুন।",
	EMAIL_CAN_NOT_BE_UPDATED: "ইমেইল আপডেট করা যাবে না",
	CREDENTIAL_ACCOUNT_NOT_FOUND: "শংসাপত্র অ্যাকাউন্ট পাওয়া যায়নি",
	SESSION_EXPIRED: "সেশন শেষ হয়ে গেছে। এই কাজটি সম্পাদন করতে পুনরায় প্রমাণীকরণ করুন।",
	FAILED_TO_UNLINK_LAST_ACCOUNT: "আপনি আপনার শেষ অ্যাকাউন্টের লিঙ্ক সরাতে পারবেন না",
	ACCOUNT_NOT_FOUND: "অ্যাকাউন্ট পাওয়া যায়নি",
	USER_ALREADY_HAS_PASSWORD:
		"ব্যবহারকারীর ইতিমধ্যে একটি পাসওয়ার্ড আছে। অ্যাকাউন্ট মুছতে সেটি দিন।",
	VERIFICATION_EMAIL_NOT_ENABLED: "যাচাইকরণ ইমেইল সক্রিয় নেই",
	EMAIL_ALREADY_VERIFIED: "ইমেইল ইতিমধ্যে যাচাই করা হয়েছে",
	EMAIL_MISMATCH: "ইমেইল মেলে না",
	SESSION_NOT_FRESH: "সেশন সতেজ নয়",
	LINKED_ACCOUNT_ALREADY_EXISTS: "লিঙ্ক করা অ্যাকাউন্ট ইতিমধ্যে বিদ্যমান",
	VALIDATION_ERROR: "যাচাইকরণ ত্রুটি",
	MISSING_FIELD: "এই ক্ষেত্রটি আবশ্যক",
	PASSWORD_ALREADY_SET: "ব্যবহারকারীর পাসওয়ার্ড ইতিমধ্যে সেট করা আছে",
	PASSWORD_CHANGED_BUT_NOT_FINISHED:
		"পাসওয়ার্ড পরিবর্তন হয়েছে, কিন্তু অনুরোধটি সম্পূর্ণ করা যায়নি",
	ID_TOKEN_NOT_SUPPORTED: "id_token সমর্থিত নয়",
	INVALID_ID_TOKEN_NONCE: "id_token nonce অনুপস্থিত, মেয়াদোত্তীর্ণ বা অজানা",
	ID_TOKEN_NONCE_NOT_ENABLED: "এই প্রদানকারীর জন্য ইস্যু করা id_token nonce সক্রিয় নেই",
	CHANGE_EMAIL_DISABLED: "ইমেইল পরিবর্তন বন্ধ আছে",
	CROSS_SITE_NAVIGATION_LOGIN_BLOCKED:
		"ক্রস-সাইট নেভিগেশনের মাধ্যমে সাইন-ইন ব্লক করা হয়েছে। এই অনুরোধটি একটি CSRF আক্রমণ বলে মনে হচ্ছে।",
	INVALID_ORIGIN: "অবৈধ অরিজিন",
	INVALID_CALLBACK_URL: "অবৈধ callbackURL",
	INVALID_REDIRECT_URL: "অবৈধ redirectURL",
	INVALID_ERROR_CALLBACK_URL: "অবৈধ errorCallbackURL",
	INVALID_NEW_USER_CALLBACK_URL: "অবৈধ newUserCallbackURL",
	MISSING_OR_NULL_ORIGIN: "Origin অনুপস্থিত বা null",
	CALLBACK_URL_REQUIRED: "callbackURL আবশ্যক",
	FAILED_TO_CREATE_VERIFICATION: "যাচাইকরণ তৈরি করা যায়নি",
	FIELD_NOT_ALLOWED: "ক্ষেত্রটি সেট করার অনুমতি নেই",
	ASYNC_VALIDATION_NOT_SUPPORTED: "অ্যাসিঙ্ক্রোনাস যাচাইকরণ সমর্থিত নয়",
	METHOD_NOT_ALLOWED_DEFER_SESSION_REQUIRED:
		"POST মেথডের জন্য সেশন কনফিগারেশনে deferSessionRefresh সক্রিয় থাকা প্রয়োজন",
	BODY_MUST_BE_AN_OBJECT: "বডি অবশ্যই একটি অবজেক্ট হতে হবে",
	TOO_MANY_REQUESTS: "অনেক বেশি অনুরোধ। পরে আবার চেষ্টা করুন।",
	// Email OTP plugin
	OTP_EXPIRED: "কোডের মেয়াদ শেষ হয়ে গেছে",
	INVALID_OTP: "কোডটি সঠিক নয়",
	TOO_MANY_ATTEMPTS: "অনেক বেশি চেষ্টা করা হয়েছে",
	SEND_VERIFICATION_NOT_IMPLEMENTED: "যাচাইকরণ ইমেইল পাঠানো সেট করা নেই",
	INVALID_OTP_TYPE: "কোডের ধরন সঠিক নয়",
	OTP_IS_HASHED: "কোডটি হ্যাশ করে সংরক্ষিত, তাই সাধারণ লেখায় ফেরত দেওয়া যায় না",
	CHANGE_EMAIL_WITH_OTP_DISABLED: "কোড দিয়ে ইমেইল পরিবর্তন বন্ধ আছে",
	EMAIL_IS_THE_SAME: "ইমেইল একই",
	CURRENT_EMAIL_OTP_REQUIRED: "বর্তমান ইমেইল যাচাই করতে কোড প্রয়োজন",
	EMAIL_ALREADY_IN_USE: "ইমেইলটি ইতিমধ্যে ব্যবহৃত হচ্ছে",
	OTP_VERIFICATION_FAILED: "কোডটি যাচাই করা যায়নি",
	// Two-factor plugin
	OTP_NOT_ENABLED: "একবার ব্যবহারের কোড চালু নেই",
	OTP_NOT_CONFIGURED: "একবার ব্যবহারের কোড উপলব্ধ নয়",
	OTP_HAS_EXPIRED: "কোডের মেয়াদ শেষ হয়ে গেছে",
	TOTP_NOT_ENABLED: "অথেনটিকেটর অ্যাপ চালু নেই",
	TOTP_ALREADY_ENABLED: "অথেনটিকেটর অ্যাপ ইতিমধ্যে চালু আছে",
	TOTP_NOT_CONFIGURED: "অথেনটিকেটর অ্যাপ উপলব্ধ নয়",
	PASSKEY_NOT_CONFIGURED: "পাসকি দ্বিতীয় ধাপ হিসেবে উপলব্ধ নয়",
	PASSKEY_NOT_REGISTERED: "প্রথমে একটি পাসকি নিবন্ধন করুন",
	SETUP_ALREADY_STARTED:
		"একই সময়ে দুই-ধাপ যাচাইকরণের আরেকটি সেটআপ শুরু হয়েছিল। আবার শুরু করুন।",
	SECOND_FACTOR_CHANGE_IN_PROGRESS:
		"এই অ্যাকাউন্টের পাসকি বা দুই-ধাপ যাচাইকরণে আরেকটি পরিবর্তন এখনও শেষ হয়নি। আবার চেষ্টা করুন।",
	SECOND_FACTOR_CHANGE_TIMED_OUT:
		"দুই-ধাপ যাচাইকরণের এই পরিবর্তনে অনেক বেশি সময় লেগেছে এবং এটি বন্ধ করা হয়েছে। এটি চালু আছে কি না দেখে আবার শুরু করুন।",
	TWO_FACTOR_NOT_ENABLED: "দুই-ধাপ যাচাইকরণ চালু নেই",
	BACKUP_CODES_NOT_ENABLED: "ব্যাকআপ কোড চালু নেই",
	INVALID_BACKUP_CODE: "ব্যাকআপ কোডটি সঠিক নয়",
	INVALID_CODE: "কোডটি সঠিক নয়",
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE:
		"অনেক বেশি চেষ্টা করা হয়েছে। নতুন কোডের অনুরোধ করুন।",
	ACCOUNT_TEMPORARILY_LOCKED:
		"যাচাইকরণের অনেক বেশি ব্যর্থ চেষ্টা। আপনার অ্যাকাউন্ট সাময়িকভাবে লক করা হয়েছে। পরে আবার চেষ্টা করুন।",
	INVALID_TWO_FACTOR_COOKIE: "সাইন-ইন ধাপটি আর বৈধ নয়। আবার সাইন ইন করুন।",
	FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE:
		"দ্বি-স্তরীয় যাচাইয়ের চ্যালেঞ্জ অকার্যকর করা যায়নি",
	SECOND_FACTOR_REQUIRED:
		"এই অ্যাকাউন্টে দুই-ধাপ যাচাইকরণ চালু আছে। এর বদলে দ্বিতীয় ধাপের কোড দিয়ে নিশ্চিত করুন।",
	PROVIDER_NOT_LINKED:
		"এই সাইন-ইন পদ্ধতিটি অ্যাকাউন্টের সঙ্গে যুক্ত নয়। অন্যভাবে সাইন ইন করুন, তারপর আপনার অ্যাকাউন্ট থেকে এটি যুক্ত করুন।",
	// Organization plugin
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION:
		"আপনার নতুন সংস্থা তৈরি করার অনুমতি নেই",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS:
		"আপনি সংস্থার সর্বোচ্চ সংখ্যায় পৌঁছে গেছেন",
	ORGANIZATION_ALREADY_EXISTS: "সংস্থা ইতিমধ্যে বিদ্যমান",
	ORGANIZATION_SLUG_ALREADY_TAKEN: "সংস্থার স্লাগ ইতিমধ্যে ব্যবহৃত হচ্ছে",
	ORGANIZATION_NOT_FOUND: "সংস্থা পাওয়া যায়নি",
	ORGANIZATION_DELETION_DISABLED: "সংস্থা মুছে ফেলা নিষ্ক্রিয় করা আছে",
	USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION: "ব্যবহারকারী সংস্থার সদস্য নন",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_ORGANIZATION:
		"আপনার এই সংস্থা আপডেট করার অনুমতি নেই",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_ORGANIZATION:
		"আপনার এই সংস্থা মোছার অনুমতি নেই",
	NO_ACTIVE_ORGANIZATION: "কোনো সক্রিয় সংস্থা নেই",
	USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION:
		"ব্যবহারকারী ইতিমধ্যে এই সংস্থার সদস্য",
	MEMBER_NOT_FOUND: "সদস্য পাওয়া যায়নি",
	ROLE_NOT_FOUND: "ভূমিকা পাওয়া যায়নি",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM: "আপনার নতুন টিম তৈরি করার অনুমতি নেই",
	TEAM_ALREADY_EXISTS: "টিম ইতিমধ্যে বিদ্যমান",
	TEAM_NOT_FOUND: "টিম পাওয়া যায়নি",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
		"একমাত্র মালিক হিসেবে আপনি সংস্থা ছেড়ে যেতে পারবেন না",
	YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION:
		"আপনি একটি সংস্থার একমাত্র মালিক। আপনার অ্যাকাউন্ট মুছে ফেলার আগে নিশ্চিত করুন যে এটি মালিক ছাড়া রেখে দেওয়া যাবে",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER:
		"আপনি সংস্থাকে মালিকবিহীন রেখে ছেড়ে যেতে পারবেন না",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER: "আপনার এই সদস্যকে মোছার অনুমতি নেই",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION:
		"আপনার এই সংস্থায় ব্যবহারকারীদের আমন্ত্রণ জানানোর অনুমতি নেই",
	USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
		"ব্যবহারকারীকে ইতিমধ্যে এই সংস্থায় আমন্ত্রণ জানানো হয়েছে",
	INVITATION_NOT_FOUND: "আমন্ত্রণ পাওয়া যায়নি",
	YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION: "আপনি আমন্ত্রণটির প্রাপক নন",
	EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
		"আমন্ত্রণ গ্রহণ বা প্রত্যাখ্যান করার আগে ইমেইল যাচাই করা প্রয়োজন",
	EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
		"সেশনের ইমেইলের আমন্ত্রণ দেখতে বা সেগুলোর তালিকা দেখতে ইমেইল যাচাই করা প্রয়োজন",
	YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION:
		"আপনার এই আমন্ত্রণ বাতিল করার অনুমতি নেই",
	YOU_ARE_NOT_ALLOWED_TO_LIST_INVITATIONS:
		"আপনার এই সংস্থার আমন্ত্রণের তালিকা দেখার অনুমতি নেই",
	INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION:
		"আমন্ত্রণকারী আর সংস্থার সদস্য নন",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE:
		"আপনার এই ভূমিকায় কোনো ব্যবহারকারীকে আমন্ত্রণ জানানোর অনুমতি নেই",
	FAILED_TO_RETRIEVE_INVITATION: "আমন্ত্রণ পেতে ব্যর্থ",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS:
		"আপনি টিমের সর্বোচ্চ সংখ্যায় পৌঁছে গেছেন",
	UNABLE_TO_REMOVE_LAST_TEAM: "শেষ টিমটি সরানো যাবে না",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER:
		"আপনার এই সদস্যকে আপডেট করার অনুমতি নেই",
	ORGANIZATION_MEMBERSHIP_LIMIT_REACHED: "সংস্থার সদস্যপদের সীমা পূর্ণ হয়েছে",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION:
		"আপনার এই সংস্থায় টিম তৈরি করার অনুমতি নেই",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_TEAMS_IN_THIS_ORGANIZATION:
		"আপনার এই সংস্থায় টিম মোছার অনুমতি নেই",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_TEAM: "আপনার এই টিম আপডেট করার অনুমতি নেই",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_TEAM: "আপনার এই টিম মোছার অনুমতি নেই",
	INVITATION_LIMIT_REACHED: "আমন্ত্রণের সীমা পূর্ণ হয়েছে",
	INVITATION_EMAIL_NOT_SENT:
		"আমন্ত্রণের ইমেল পাঠানো যায়নি, তাই কাউকে আমন্ত্রণ জানানো হয়নি",
	TEAM_MEMBER_LIMIT_REACHED: "টিমের সদস্য সীমা পূর্ণ হয়েছে",
	USER_IS_NOT_A_MEMBER_OF_THE_TEAM: "ব্যবহারকারী টিমের সদস্য নন",
	YOU_CAN_NOT_ACCESS_THE_MEMBERS_OF_THIS_TEAM:
		"আপনার এই টিমের সদস্যদের তালিকা দেখার অনুমতি নেই",
	YOU_DO_NOT_HAVE_AN_ACTIVE_TEAM: "আপনার কোনো সক্রিয় টিম নেই",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM_MEMBER:
		"আপনার নতুন সদস্য তৈরি করার অনুমতি নেই",
	YOU_ARE_NOT_ALLOWED_TO_REMOVE_A_TEAM_MEMBER:
		"আপনার টিমের কোনো সদস্যকে সরানোর অনুমতি নেই",
	YOU_ARE_NOT_ALLOWED_TO_ACCESS_THIS_ORGANIZATION:
		"আপনার মালিক হিসেবে এই সংস্থায় প্রবেশের অনুমতি নেই",
	YOU_ARE_NOT_A_MEMBER_OF_THIS_ORGANIZATION: "আপনি এই সংস্থার সদস্য নন",
	MISSING_AC_INSTANCE:
		"ডায়নামিক অ্যাক্সেস কন্ট্রোলের জন্য সার্ভারের auth প্লাগইনে একটি পূর্বনির্ধারিত ac ইনস্ট্যান্স প্রয়োজন। আরও তথ্যের জন্য সার্ভার লগ পড়ুন",
	YOU_MUST_BE_IN_AN_ORGANIZATION_TO_CREATE_A_ROLE:
		"ভূমিকা তৈরি করতে আপনাকে অবশ্যই কোনো সংস্থায় থাকতে হবে",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_ROLE: "আপনার ভূমিকা তৈরি করার অনুমতি নেই",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_A_ROLE: "আপনার ভূমিকা আপডেট করার অনুমতি নেই",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_A_ROLE: "আপনার ভূমিকা মোছার অনুমতি নেই",
	YOU_ARE_NOT_ALLOWED_TO_READ_A_ROLE: "আপনার ভূমিকা পড়ার অনুমতি নেই",
	YOU_ARE_NOT_ALLOWED_TO_LIST_A_ROLE: "আপনার ভূমিকার তালিকা দেখার অনুমতি নেই",
	YOU_ARE_NOT_ALLOWED_TO_GET_A_ROLE: "আপনার ভূমিকা আনার অনুমতি নেই",
	TOO_MANY_ROLES: "এই সংস্থায় অনেক বেশি ভূমিকা রয়েছে",
	TOO_MANY_MEMBER_ROLES: "এই সদস্যকে অনেক বেশি ভূমিকা দেওয়া হয়েছে",
	PERMISSION_CHECK_LIMIT_EXCEEDED: "একটি যাচাইয়ে অনেক বেশি অনুমতি চাওয়া হয়েছে",
	INVALID_PERMISSION_REQUEST: "অনুমতি যাচাইয়ের অনুরোধটি অবৈধ",
	INVALID_RESOURCE: "প্রদত্ত অনুমতিতে একটি অবৈধ রিসোর্স রয়েছে",
	ROLE_NAME_IS_ALREADY_TAKEN: "এই ভূমিকার নামটি ইতিমধ্যে ব্যবহৃত হচ্ছে",
	INVALID_ROLE_NAME: "ভূমিকার নামটি বৈধ নয়",
	CANNOT_DELETE_A_PRE_DEFINED_ROLE: "পূর্বনির্ধারিত ভূমিকা মোছা যাবে না",
	ROLE_IS_ASSIGNED_TO_MEMBERS:
		"সদস্যদের দেওয়া ভূমিকা মোছা যাবে না। অনুগ্রহ করে আগে সদস্যদের অন্য ভূমিকা দিন",
	INVALID_TEAM_ID: "টিম আইডিতে একটি সংরক্ষিত অক্ষর রয়েছে",
	// Admin plugin
	YOU_CANNOT_BAN_YOURSELF: "আপনি নিজেকে নিষিদ্ধ করতে পারবেন না",
	YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE:
		"আপনার ব্যবহারকারীদের ভূমিকা পরিবর্তন করার অনুমতি নেই",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_USERS: "আপনার ব্যবহারকারী তৈরি করার অনুমতি নেই",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS: "আপনার ব্যবহারকারীদের তালিকা দেখার অনুমতি নেই",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS_SESSIONS:
		"আপনার ব্যবহারকারীদের সেশনের তালিকা দেখার অনুমতি নেই",
	YOU_ARE_NOT_ALLOWED_TO_BAN_USERS: "আপনার ব্যবহারকারীদের নিষিদ্ধ করার অনুমতি নেই",
	YOU_ARE_NOT_ALLOWED_TO_IMPERSONATE_USERS:
		"আপনার ব্যবহারকারীদের ছদ্মবেশ ধারণ করার অনুমতি নেই",
	YOU_ARE_NOT_ALLOWED_TO_REVOKE_USERS_SESSIONS:
		"আপনার ব্যবহারকারীদের সেশন প্রত্যাহার করার অনুমতি নেই",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_USERS: "আপনার ব্যবহারকারীদের মোছার অনুমতি নেই",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PASSWORD:
		"আপনার ব্যবহারকারীদের পাসওয়ার্ড সেট করার অনুমতি নেই",
	BANNED_USER: "আপনাকে এই অ্যাপ্লিকেশন থেকে নিষিদ্ধ করা হয়েছে",
	YOU_ARE_NOT_ALLOWED_TO_GET_USER: "আপনার ব্যবহারকারী আনার অনুমতি নেই",
	NO_DATA_TO_UPDATE: "আপডেট করার মতো কোনো ডেটা নেই",
	TWO_FACTOR_CLAIM_CANNOT_BE_UPDATED: "অ্যাকাউন্টের দুই-ধাপ যাচাইকরণের লক সেট করা যায় না",
	TWO_FACTOR_ENABLED_MUST_BE_A_BOOLEAN:
		"twoFactorEnabled অবশ্যই true বা false হতে হবে",
	TWO_FACTOR_NEEDS_A_SECOND_STEP:
		"এই অ্যাকাউন্টে দ্বিতীয় ধাপ সম্পন্ন করার মতো কিছু নেই। দুই-ধাপ যাচাইকরণ অ্যাকাউন্ট নিজেই চালু করে, অথবা এর জন্য পাঠানো কোড বা একটি পাসকি প্রয়োজন।",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_USERS: "আপনার ব্যবহারকারীদের আপডেট করার অনুমতি নেই",
	YOU_CANNOT_REMOVE_YOURSELF: "আপনি নিজেকে সরাতে পারবেন না",
	YOU_ARE_NOT_ALLOWED_TO_SET_NON_EXISTENT_VALUE:
		"আপনার অস্তিত্বহীন ভূমিকার মান সেট করার অনুমতি নেই",
	YOU_CANNOT_IMPERSONATE_ADMINS: "আপনি অ্যাডমিনদের ছদ্মবেশ ধারণ করতে পারবেন না",
	INVALID_ROLE_TYPE: "অবৈধ ভূমিকার ধরন",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_EMAIL:
		"আপনার ব্যবহারকারীদের ইমেইল আপডেট করার অনুমতি নেই",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PHONE_NUMBER:
		"আপনার ব্যবহারকারীদের ফোন নম্বর আপডেট করার অনুমতি নেই",
	PASSWORD_CANNOT_BE_UPDATED_VIA_UPDATE_USER:
		"update-user-এর মাধ্যমে পাসওয়ার্ড আপডেট করা যাবে না। এর বদলে set-user-password এন্ডপয়েন্ট ব্যবহার করুন",
	USER_ID_CANNOT_BE_UPDATED: "ব্যবহারকারীর আইডি আপডেট করা যাবে না",
	// Phone number plugin
	INVALID_PHONE_NUMBER: "অবৈধ ফোন নম্বর",
	PHONE_NUMBER_EXIST: "ফোন নম্বর ইতিমধ্যে বিদ্যমান",
	PHONE_NUMBER_NOT_EXIST: "ফোন নম্বর নিবন্ধিত নয়",
	INVALID_PHONE_NUMBER_OR_PASSWORD: "অবৈধ ফোন নম্বর বা পাসওয়ার্ড",
	UNEXPECTED_ERROR: "অপ্রত্যাশিত ত্রুটি",
	OTP_NOT_FOUND: "OTP পাওয়া যায়নি",
	PHONE_NUMBER_NOT_VERIFIED: "ফোন নম্বর যাচাই করা হয়নি",
	PHONE_NUMBER_PENDING_VERIFICATION:
		"ফোন নম্বরের জন্য অ্যাকাউন্টের মালিকানার প্রমাণ প্রয়োজন",
	PHONE_NUMBER_CANNOT_BE_UPDATED: "ফোন নম্বর আপডেট করা যাবে না",
	PHONE_NUMBER_CANNOT_BE_SET: "ফোন নম্বর শুধু যাচাই করার মাধ্যমেই সেট করা যায়",
	SEND_OTP_NOT_IMPLEMENTED: "sendOTP বাস্তবায়িত হয়নি",
	// Username plugin
	INVALID_USERNAME_OR_PASSWORD: "অবৈধ ব্যবহারকারীর নাম বা পাসওয়ার্ড",
	USERNAME_IS_ALREADY_TAKEN:
		"ব্যবহারকারীর নামটি ইতিমধ্যে ব্যবহৃত হচ্ছে। অনুগ্রহ করে অন্য একটি চেষ্টা করুন।",
	USERNAME_TOO_SHORT: "ব্যবহারকারীর নাম অনেক ছোট",
	USERNAME_TOO_LONG: "ব্যবহারকারীর নাম অনেক বড়",
	INVALID_USERNAME: "ব্যবহারকারীর নাম অবৈধ",
	INVALID_DISPLAY_USERNAME: "প্রদর্শিত ব্যবহারকারীর নাম অবৈধ",
	USERNAME_IS_IMMUTABLE: "ব্যবহারকারীর নাম আপডেট করা যাবে না",
	// Waitlist plugin
	INVITATION_REQUIRED: "সাইন আপ করতে আমন্ত্রণ প্রয়োজন",
	INVALID_INVITATION: "আমন্ত্রণটি বৈধ নয় বা এর মেয়াদ শেষ হয়ে গেছে",
	NOT_ALLOWED_TO_MANAGE_WAITLIST: "আপনার অপেক্ষমাণ তালিকা পরিচালনা করার অনুমতি নেই",
	// Audit log plugin
	NOT_ALLOWED_TO_READ_AUDIT_LOG: "আপনার এই অডিট লগ এন্ট্রিগুলি পড়ার অনুমতি নেই",
	// Passkey plugin
	ORIGIN_NOT_CONFIGURED:
		"পাসকির অরিজিন কনফিগার করা নেই। পাসকি প্লাগইনের `origin` অপশন সেট করুন অথবা `baseURL` কনফিগার করুন।",
	CHALLENGE_NOT_FOUND: "চ্যালেঞ্জ পাওয়া যায়নি",
	SIGN_IN_DISABLED: "শুধু পাসকি দিয়ে সাইন ইন করা বন্ধ আছে",
	SETUP_NOT_STARTED: "পাসকি দিয়ে দুই-ধাপ যাচাইকরণের কোনো সেটআপ শেষ হওয়ার অপেক্ষায় নেই।",
	USER_VERIFICATION_REQUIRED:
		"এই অ্যাকাউন্টে দুই-ধাপ যাচাইকরণ চালু আছে। আপনার পাসওয়ার্ড দিয়ে সাইন ইন করুন, অথবা এমন পাসকি দিয়ে যা আপনার PIN, আঙুলের ছাপ বা মুখ যাচাই করে।",
	PASSKEY_REMOVAL_PENDING:
		"এই অ্যাকাউন্টের একটি পাসকি সরানো হচ্ছে, এবং ডেটাবেস তা নিশ্চিত করেনি। এটি আর অ্যাকাউন্টের পাসকি হিসেবে গণ্য হয় না। সেই অপসারণের অনুরোধ আবার করুন; এটি শেষ না হওয়া পর্যন্ত অন্য কোনো পাসকি সরানো যাবে না।",
	PASSKEY_NOT_REMOVED: "পাসকিটি সরানো যায়নি। কিছুই পরিবর্তন করা হয়নি।",
	ONLY_SECOND_FACTOR:
		"এই পাসকিটি অ্যাকাউন্টের একমাত্র দ্বিতীয় ধাপ। এটি সরানোর আগে আরেকটি যোগ করুন, অথবা দুই-ধাপ যাচাইকরণ বন্ধ করুন।",
	YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY:
		"আপনার এই পাসকি নিবন্ধন করার অনুমতি নেই",
	FAILED_TO_VERIFY_REGISTRATION: "নিবন্ধন যাচাই করতে ব্যর্থ",
	PASSKEY_NOT_FOUND: "পাসকি পাওয়া যায়নি",
	AUTHENTICATION_FAILED: "প্রমাণীকরণ ব্যর্থ হয়েছে",
	UNABLE_TO_CREATE_SESSION: "সেশন তৈরি করা যায়নি",
	FAILED_TO_UPDATE_PASSKEY: "পাসকি আপডেট করতে ব্যর্থ",
	PREVIOUSLY_REGISTERED: "আগেই নিবন্ধিত",
	REGISTRATION_CANCELLED: "নিবন্ধন বাতিল করা হয়েছে",
	AUTH_CANCELLED: "প্রমাণীকরণ বাতিল করা হয়েছে",
	UNKNOWN_ERROR: "কিছু একটা সমস্যা হয়েছে",
	SESSION_REQUIRED: "পাসকি নিবন্ধনের জন্য একটি প্রমাণীকৃত সেশন প্রয়োজন",
	RESOLVE_USER_REQUIRED:
		"requireSession false হলে পাসকি নিবন্ধনের জন্য একটি প্রমাণীকৃত সেশন অথবা একটি resolveUser কলব্যাক প্রয়োজন",
	RESOLVED_USER_INVALID: "রিজলভ করা ব্যবহারকারী অবৈধ",
	// Anonymous plugin
	INVALID_EMAIL_FORMAT: "ইমেইল বৈধ ফরম্যাটে তৈরি হয়নি",
	COULD_NOT_CREATE_SESSION: "সেশন তৈরি করা যায়নি",
	ANONYMOUS_USERS_CANNOT_SIGN_IN_AGAIN_ANONYMOUSLY:
		"বেনামী ব্যবহারকারীরা আবার বেনামে সাইন ইন করতে পারবেন না",
	FAILED_TO_DELETE_ANONYMOUS_USER: "বেনামী ব্যবহারকারী মুছতে ব্যর্থ",
	FAILED_TO_DELETE_ANONYMOUS_USER_SESSIONS: "বেনামী ব্যবহারকারীর সেশন মুছতে ব্যর্থ",
	USER_IS_NOT_ANONYMOUS: "ব্যবহারকারী বেনামী নন",
	DELETE_ANONYMOUS_USER_DISABLED: "বেনামী ব্যবহারকারী মোছা বন্ধ আছে",
	// Multi-session plugin
	INVALID_SESSION_TOKEN: "অবৈধ সেশন টোকেন",
	// Generic OAuth plugin
	INVALID_OAUTH_CONFIGURATION: "অবৈধ OAuth কনফিগারেশন",
	TOKEN_URL_NOT_FOUND: "অবৈধ OAuth কনফিগারেশন। টোকেন URL পাওয়া যায়নি।",
	PUSHED_AUTHORIZATION_REQUEST_FAILED: "পুশ করা অনুমোদন অনুরোধ ব্যর্থ হয়েছে",
	USER_INFO_SUBJECT_MISMATCH:
		"UserInfo প্রতিক্রিয়া এবং ID টোকেন ভিন্ন ভিন্ন ব্যবহারকারীকে নির্দেশ করে",
	// Device authorization plugin
	INVALID_DEVICE_CODE: "অবৈধ ডিভাইস কোড",
	EXPIRED_DEVICE_CODE: "ডিভাইস কোডের মেয়াদ শেষ হয়ে গেছে",
	EXPIRED_USER_CODE: "ব্যবহারকারী কোডের মেয়াদ শেষ হয়ে গেছে",
	AUTHORIZATION_PENDING: "অনুমোদন অপেক্ষমাণ",
	ACCESS_DENIED: "প্রবেশাধিকার প্রত্যাখ্যাত",
	INVALID_USER_CODE: "অবৈধ ব্যবহারকারী কোড",
	DEVICE_CODE_ALREADY_PROCESSED: "ডিভাইস কোড ইতিমধ্যে প্রক্রিয়া করা হয়েছে",
	DEVICE_CODE_NOT_CLAIMED:
		"কোনো যাচাইকারী সেশন ডিভাইস কোডটি দাবি করেনি; অনুমোদন বা প্রত্যাখ্যান করার আগে সাইন ইন থাকা অবস্থায় `user_code` সহ `GET /device` কল করুন",
	POLLING_TOO_FREQUENTLY: "খুব ঘন ঘন পোলিং করা হচ্ছে",
	INVALID_DEVICE_CODE_STATUS: "অবৈধ ডিভাইস কোড স্ট্যাটাস",
	AUTHENTICATION_REQUIRED: "প্রমাণীকরণ প্রয়োজন",
	// Captcha plugin
	VERIFICATION_FAILED: "Captcha যাচাইকরণ ব্যর্থ হয়েছে",
	MISSING_RESPONSE: "CAPTCHA প্রতিক্রিয়া অনুপস্থিত",
	// OAuth popup plugin
	POPUP_SIGN_IN_FAILED: "পপআপ সাইন-ইন ব্যর্থ হয়েছে",
	POPUP_BLOCKED: "ব্রাউজার সাইন-ইন পপআপ ব্লক করেছে",
	POPUP_CLOSED: "সম্পন্ন হওয়ার আগেই সাইন-ইন পপআপ বন্ধ করা হয়েছে",
	POPUP_TIMEOUT: "সাইন-ইন পপআপের সময় শেষ হয়ে গেছে",
	// Have I Been Pwned plugin
	PASSWORD_COMPROMISED:
		"আপনার দেওয়া পাসওয়ার্ডটি ফাঁস হয়ে গেছে। অনুগ্রহ করে অন্য একটি পাসওয়ার্ড বেছে নিন।",
	// API key plugin
	INVALID_METADATA_TYPE: "metadata অবশ্যই একটি অবজেক্ট বা undefined হতে হবে",
	REFILL_AMOUNT_AND_INTERVAL_REQUIRED:
		"refillInterval দেওয়া হলে refillAmount আবশ্যক",
	REFILL_INTERVAL_AND_AMOUNT_REQUIRED:
		"refillAmount দেওয়া হলে refillInterval আবশ্যক",
	USER_BANNED: "ব্যবহারকারীকে নিষিদ্ধ করা হয়েছে",
	UNAUTHORIZED_SESSION: "অননুমোদিত বা অবৈধ সেশন",
	KEY_NOT_FOUND: "API কী পাওয়া যায়নি",
	KEY_DISABLED: "API কী বন্ধ আছে",
	KEY_EXPIRED: "API কী-এর মেয়াদ শেষ হয়ে গেছে",
	USAGE_EXCEEDED: "API কী-এর ব্যবহারের সীমা পূর্ণ হয়েছে",
	KEY_NOT_RECOVERABLE: "API কী পুনরুদ্ধার করা যাবে না",
	EXPIRES_IN_IS_TOO_SMALL: "expiresIn পূর্বনির্ধারিত সর্বনিম্ন মানের চেয়ে ছোট।",
	EXPIRES_IN_IS_TOO_LARGE: "expiresIn পূর্বনির্ধারিত সর্বোচ্চ মানের চেয়ে বড়।",
	INVALID_REMAINING: "অবশিষ্ট সংখ্যা হয় অনেক বড়, নয়তো অনেক ছোট।",
	INVALID_PREFIX_LENGTH: "প্রিফিক্সের দৈর্ঘ্য হয় অনেক বড়, নয়তো অনেক ছোট।",
	INVALID_NAME_LENGTH: "নামের দৈর্ঘ্য হয় অনেক বড়, নয়তো অনেক ছোট।",
	METADATA_DISABLED: "metadata বন্ধ আছে।",
	RATE_LIMIT_EXCEEDED: "রেট লিমিট ছাড়িয়ে গেছে।",
	RATE_LIMITED: "রেট লিমিট ছাড়িয়ে গেছে।",
	NO_VALUES_TO_UPDATE: "আপডেট করার মতো কোনো মান নেই।",
	KEY_DISABLED_EXPIRATION: "কী-এর মেয়াদের কাস্টম মান বন্ধ আছে।",
	INVALID_API_KEY: "অবৈধ API কী।",
	INVALID_USER_ID_FROM_API_KEY: "API কী থেকে পাওয়া ব্যবহারকারীর ID অবৈধ।",
	INVALID_REFERENCE_ID_FROM_API_KEY: "API কী থেকে পাওয়া রেফারেন্স ID অবৈধ।",
	INVALID_API_KEY_GETTER_RETURN_TYPE:
		"API কী গেটার একটি অবৈধ ধরনের কী ফেরত দিয়েছে। string প্রত্যাশিত।",
	SERVER_ONLY_PROPERTY:
		"আপনি যে প্রপার্টি সেট করার চেষ্টা করছেন, তা শুধু সার্ভারের auth ইনস্ট্যান্স থেকেই সেট করা যায়।",
	FAILED_TO_UPDATE_API_KEY: "API কী আপডেট করতে ব্যর্থ",
	NAME_REQUIRED: "API কী-এর নাম আবশ্যক।",
	ORGANIZATION_ID_REQUIRED: "সংস্থার মালিকানাধীন API কী-এর জন্য সংস্থার ID আবশ্যক।",
	USER_NOT_MEMBER_OF_ORGANIZATION: "আপনি এই API কী-এর মালিক সংস্থার সদস্য নন।",
	INSUFFICIENT_API_KEY_PERMISSIONS:
		"সংস্থার API কী-তে এই কাজটি সম্পাদন করার অনুমতি আপনার নেই।",
	NO_DEFAULT_API_KEY_CONFIGURATION_FOUND:
		"কোনো ডিফল্ট api-key কনফিগারেশন পাওয়া যায়নি।",
	ORGANIZATION_PLUGIN_REQUIRED:
		"সংস্থার মালিকানাধীন API কী-এর জন্য সংস্থা প্লাগইন প্রয়োজন। অনুগ্রহ করে সংস্থা প্লাগইনটি ইনস্টল ও কনফিগার করুন।",
	// CIBA plugin
	INVALID_SCOPE: "অনুরোধ করা স্কোপে অবশ্যই 'openid' থাকতে হবে",
	RESOURCE_DROPS_OPENID: "অনুরোধ করা রিসোর্সগুলো 'openid' স্কোপ অনুমোদন করে না",
	UNAPPROVED_RESOURCE: "অনুরোধ করা রিসোর্সটি এই অনুরোধের জন্য অনুমোদিত হয়নি",
	INVALID_BINDING_MESSAGE: "binding_message অবশ্যই সাধারণ লেখা হতে হবে",
	UNKNOWN_USER_ID: "হিন্ট দিয়ে চিহ্নিত ব্যবহারকারীকে পাওয়া যায়নি",
	EXACTLY_ONE_HINT:
		"login_hint, id_token_hint বা login_hint_token-এর মধ্যে ঠিক একটি আবশ্যক",
	UNSUPPORTED_HINT: "শুধু login_hint সমর্থিত",
	UNSUPPORTED_DELIVERY_MODE:
		"ক্লায়েন্টটি এই সার্ভারের সমর্থিত কোনো ডেলিভারি মোডের জন্য নিবন্ধিত নয়",
	NOTIFICATION_TOKEN_REQUIRED:
		"ping ডেলিভারির জন্য client_notification_token আবশ্যক",
	INVALID_AUTH_REQ_ID: "auth_req_id অবৈধ অথবা ইতিমধ্যে ব্যবহৃত হয়েছে",
	EXPIRED_AUTH_REQ_ID: "auth_req_id-এর মেয়াদ শেষ হয়ে গেছে",
	UNKNOWN_REQUEST:
		"এই সাইন-ইন অনুরোধটি অবৈধ, এর মেয়াদ শেষ হয়ে গেছে, অথবা এটি অন্য অ্যাকাউন্টে পাঠানো হয়েছে",
	SCOPE_NOT_REQUESTED: "অনুমোদিত স্কোপগুলো অবশ্যই অনুরোধ করা স্কোপগুলোর মধ্যে থাকতে হবে",
	INVALID_AUTHORIZATION_DETAILS:
		"authorization_details ত্রুটিপূর্ণভাবে গঠিত, অসমর্থিত ধরনের, অথবা সেটির ধরনের জন্য অবৈধ",
	AUTHORIZATION_DETAILS_ON_POLL:
		"টোকেন এন্ডপয়েন্টে পোলিং করার সময় authorization_details গ্রহণ করা হয় না",
	INVALID_ACTOR: "এই অনুরোধের অ্যাক্টর একটি বৈধ RFC 8693 act ক্লেইম নয়",
	UNSUPPORTED_ACR:
		'acr, অথবা কোনোটি উল্লেখ না থাকলে "0", প্রদানকারীর acrValuesSupported-এ নেই',
	// SSO plugin
	SINGLE_LOGOUT_NOT_ENABLED: "সিঙ্গেল লগআউট চালু নেই",
	INVALID_LOGOUT_RESPONSE: "অবৈধ LogoutResponse",
	INVALID_LOGOUT_REQUEST: "অবৈধ LogoutRequest",
	LOGOUT_FAILED_AT_IDP: "IdP-তে লগআউট ব্যর্থ হয়েছে",
	IDP_SLO_NOT_SUPPORTED: "IdP সিঙ্গেল লগআউট সার্ভিস সমর্থন করে না",
	SAML_PROVIDER_NOT_FOUND: "SAML প্রদানকারী পাওয়া যায়নি",
	CERT_SOURCE_MISSING:
		"samlConfig-এর জন্য একটি সাইনিং সার্টিফিকেট (cert বা idpMetadata.cert) অথবা একটি idpMetadata.metadata XML ডকুমেন্ট প্রয়োজন।",
	// SSO: provider registration and domain verification
	DOMAIN_VERIFIED: "ডোমেইনটি ইতিমধ্যে যাচাই করা হয়েছে",
	IDENTIFIER_TOO_LONG: "যাচাইকরণ শনাক্তকারী DNS লেবেলের ৬৩ অক্ষরের সীমা ছাড়িয়ে গেছে",
	NO_PENDING_VERIFICATION: "কোনো অপেক্ষমাণ ডোমেইন যাচাইকরণ নেই",
	DOMAIN_VERIFICATION_FAILED: "ডোমেইনের মালিকানা যাচাই করা যায়নি। পরে আবার চেষ্টা করুন",
	INVALID_DOMAIN: "ডোমেইনটি বৈধ নয়",
	SSO_PROVIDER_CHANGED:
		"অনুরোধ চলাকালীন SSO প্রদানকারী পরিবর্তিত হয়েছে। প্রদানকারী আবার লোড করে পুনরায় চেষ্টা করুন",
	SSO_PROVIDER_MUTATION_REJECTED: "SSO প্রদানকারী পরিবর্তনের অনুমতি নেই",
	SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH:
		"SAML সার্ভিস প্রোভাইডারের মেটাডেটায় স্বাক্ষরিত অ্যাসারশন আবশ্যক হতে হবে",
	SAML_INVALID_SP_METADATA: "SAML সার্ভিস প্রোভাইডারের মেটাডেটা বৈধ নয়",
	// SSO: managing a provider, and what a callback sends on as `error=`
	SSO_PROVIDER_REGISTRATION_DISABLED: "SSO প্রদানকারী নিবন্ধন বন্ধ আছে",
	SSO_PROVIDER_LIMIT_REACHED: "আপনি SSO প্রদানকারীর সর্বোচ্চ সংখ্যায় পৌঁছে গেছেন",
	SSO_NOT_AN_ORGANIZATION_MEMBER: "আপনি এই সংস্থার সদস্য নন",
	SSO_ORGANIZATION_ADMIN_REQUIRED:
		"SSO প্রদানকারী নিবন্ধন করতে আপনাকে সংস্থার মালিক বা অ্যাডমিন হতে হবে",
	SSO_PROVIDER_ID_RESERVED:
		"এই প্রদানকারী আইডি সংরক্ষিত এবং SSO প্রদানকারীর জন্য ব্যবহার করা যাবে না",
	SSO_PROVIDER_ALREADY_EXISTS:
		"এই প্রদানকারী আইডি দিয়ে একটি SSO প্রদানকারী ইতিমধ্যে আছে",
	SSO_PROVIDER_NOT_FOUND: "SSO প্রদানকারী পাওয়া যায়নি",
	SSO_DOMAIN_NOT_VERIFIED: "প্রদানকারীর ডোমেইন যাচাই করা হয়নি",
	SSO_INVALID_PROVIDER: "SSO প্রদানকারী বৈধ নয়",
	SSO_PROVIDER_PRIVATE_ADDRESS:
		"এই SSO প্রদানকারী একটি ব্যক্তিগত নেটওয়ার্কে রয়েছে এবং ব্যবহার করা যাবে না",
	SSO_PROVIDER_ACCESS_DENIED: "এই প্রদানকারীতে আপনার প্রবেশাধিকার নেই",
	SSO_PROVIDER_HAS_LINKED_ACCOUNTS:
		"সংযুক্ত অ্যাকাউন্ট থাকা অবস্থায় SSO প্রদানকারীর পরিচয়ের ক্ষেত্র পরিবর্তন করা যাবে না",
	MISSING_USER_INFO: "আইডেন্টিটি প্রদানকারী কোনো ব্যবহারকারী আইডি বা ইমেইল ঠিকানা পাঠায়নি",
	SSO_PROFILE_MAPPING_FAILED: "SSO প্রোফাইল ম্যাপ করা যায়নি",
	SSO_USER_RESOLUTION_FAILED: "SSO ব্যবহারকারী নির্ধারণ করা যায়নি",
	// SIWE plugin
	SIWE_INVALID_NONCE:
		"SIWE getNonce-কে একটি ERC-4361 nonce ফেরত দিতে হবে: ৮–২৫০টি বর্ণসংখ্যাসূচক অক্ষর।",
	UNAUTHORIZED_SIWE_MESSAGE_MISMATCH:
		"অননুমোদিত: SIWE বার্তাটি প্রত্যাশিত nonce, ডোমেইন, ঠিকানা বা চেইন আইডির সাথে মেলে না",
	UNAUTHORIZED_INVALID_OR_EXPIRED_NONCE: "অননুমোদিত: অবৈধ বা মেয়াদোত্তীর্ণ nonce",
	UNAUTHORIZED_SIWE_MESSAGE_EXPIRED: "অননুমোদিত: SIWE বার্তার মেয়াদ শেষ হয়ে গেছে",
	UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID: "অননুমোদিত: SIWE বার্তাটি এখনও বৈধ নয়",
	// DBSC plugin
	INVALID_REGISTRATION: "ডিভাইসের সাথে যুক্ত সেশনের অবৈধ নিবন্ধন",
	SESSION_ALREADY_BOUND: "সেশনটি ইতিমধ্যে একটি ডিভাইসের সাথে যুক্ত",
	// OpsisID plugin
	OPSISID_UNAVAILABLE: "OpsisID-এ পৌঁছানো যায়নি অথবা এটি অনুরোধ প্রত্যাখ্যান করেছে",
	WEBHOOK_NOT_CONFIGURED: "কোনো OpsisID webhook সিক্রেট কনফিগার করা নেই",
	INVALID_WEBHOOK_SIGNATURE: "OpsisID webhook স্বাক্ষরটি অবৈধ",
	// Agent auth plugin
	INVALID_REQUEST:
		"অনুরোধের গঠন ত্রুটিপূর্ণ, আবশ্যক ফিল্ড অনুপস্থিত, অথবা প্যারামিটারের ধরন অবৈধ",
	INVALID_JWT: "JWT অবৈধ, মেয়াদোত্তীর্ণ, অথবা স্বাক্ষর যাচাই ব্যর্থ হয়েছে",
	AGENT_REVOKED: "এজেন্টটি প্রত্যাহার করা হয়েছে",
	GRANT_REVOKED: "সক্ষমতার অনুমতি প্রত্যাহার করা হয়েছে",
	AGENT_EXPIRED: "এজেন্টের সেশনের মেয়াদ শেষ হয়ে গেছে",
	ABSOLUTE_LIFETIME_EXCEEDED: "এজেন্টের সর্বোচ্চ আয়ুষ্কাল পেরিয়ে গেছে",
	AGENT_PENDING: "এজেন্টটি এখনও অনুমোদনের অপেক্ষায় আছে",
	AGENT_REJECTED: "এজেন্ট নিবন্ধন প্রত্যাখ্যান করা হয়েছে",
	AGENT_CLAIMED: "এজেন্টটি দাবি করা হয়েছে এবং এটি আর সক্রিয় নয়",
	AGENT_NOT_EXPIRED: "এজেন্টটি মেয়াদোত্তীর্ণ অবস্থায় নেই",
	HOST_REVOKED: "হোস্টটি প্রত্যাহার করা হয়েছে",
	HOST_PENDING: "হোস্টটি এখনও অনুমোদনের অপেক্ষায় আছে",
	UNAUTHORIZED: "আপনার এটি করার অনুমতি নেই",
	INTERNAL_ERROR: "সার্ভার অনুরোধটি সম্পন্ন করতে পারেনি",
	UNSUPPORTED_MODE: "অনুরোধ করা মোড এই সার্ভারে সমর্থিত নয়",
	UNSUPPORTED_ALGORITHM: "কী-এর অ্যালগরিদম সার্ভারের সমর্থিত তালিকায় নেই",
	INVALID_CAPABILITIES: "অনুরোধ করা এক বা একাধিক সক্ষমতার নাম বিদ্যমান নেই অথবা অবরুদ্ধ",
	AGENT_EXISTS: "এই পাবলিক কী সহ একটি এজেন্ট ইতিমধ্যে নিবন্ধিত আছে",
	ALREADY_GRANTED: "অনুরোধ করা সব সক্ষমতার অনুমতি ইতিমধ্যে দেওয়া হয়েছে",
	CAPABILITY_NOT_GRANTED: "এই সক্ষমতার জন্য এজেন্টের কোনো সক্রিয় অনুমতি নেই",
	LIMIT_EXCEEDED: "অনুরোধটি এই সক্ষমতার জন্য এজেন্টের সীমা ছাড়িয়ে গেছে",
	CAPABILITY_BLOCKED: "অনুরোধ করা এক বা একাধিক সক্ষমতা সার্ভার নীতি দ্বারা অবরুদ্ধ",
	AGENT_NOT_FOUND: "এজেন্ট পাওয়া যায়নি",
	HOST_NOT_FOUND: "হোস্ট পাওয়া যায়নি",
	INVALID_PUBLIC_KEY: "পাবলিক কী অবৈধ অথবা এর গঠন ত্রুটিপূর্ণ",
	JWT_REPLAY: "এই JWT ইতিমধ্যে ব্যবহার করা হয়েছে",
	REQUEST_BINDING_MISMATCH: "অনুরোধ বাইন্ডিং JWT-এর সাথে মেলে না",
	HOST_EXPIRED: "হোস্টের মেয়াদ শেষ হয়ে গেছে",
	HOST_ALREADY_LINKED: "হোস্টটি ইতিমধ্যে অন্য একজন ব্যবহারকারীর সাথে যুক্ত",
	HOST_KEY_PROOF_REQUIRED:
		"হোস্ট কী নিবন্ধন করতে এই এন্ডপয়েন্টে হোস্ট কী প্রমাণ (সেই কী দিয়ে স্বাক্ষরিত একটি host-key-proof+jwt) প্রয়োজন। @entro-auth/agent এবং @entro-auth/agent-cli আপগ্রেড করুন, এগুলো তা পাঠায়।",
	HOST_KEY_PROOF_INVALID:
		"হোস্ট কী প্রমাণটি অবৈধ, মেয়াদোত্তীর্ণ, পুনরায় পাঠানো অথবা এই অনুরোধের সাথে আবদ্ধ নয়",
	HOST_NOT_PENDING_ENROLLMENT: "হোস্টটি মুলতুবি তালিকাভুক্তির অবস্থায় নেই",
	DYNAMIC_HOST_REGISTRATION_DISABLED:
		"ডায়নামিক হোস্ট নিবন্ধন নিষ্ক্রিয় আছে। `agentAuth({...})`-এ `allowDynamicHostRegistration: true` পাস করে এটি সক্রিয় করুন, অথবা `POST /host/create` + `POST /host/enroll`-এর মাধ্যমে আপনার হোস্ট আগে থেকে তালিকাভুক্ত করুন। দেখুন https://entroauth.com/docs/plugins/agent-auth",
	ENROLLMENT_TOKEN_INVALID: "তালিকাভুক্তি টোকেন অবৈধ",
	ENROLLMENT_TOKEN_EXPIRED: "তালিকাভুক্তি টোকেনের মেয়াদ শেষ হয়ে গেছে",
	CAPABILITY_REQUEST_NOT_FOUND: "সক্ষমতার অনুরোধ পাওয়া যায়নি",
	CAPABILITY_REQUEST_ALREADY_RESOLVED:
		"সক্ষমতার অনুরোধটি ইতিমধ্যে নিষ্পত্তি করা হয়েছে",
	CAPABILITY_REQUEST_OWNER_MISMATCH: "সক্ষমতার অনুরোধটি এই ব্যবহারকারীর নয়",
	FRESH_SESSION_REQUIRED:
		"এই কাজটির জন্য একটি সতেজ প্রমাণীকরণ সেশন প্রয়োজন। অনুগ্রহ করে পুনরায় প্রমাণীকরণ করে আবার চেষ্টা করুন।",
	CAPABILITY_DENIED: "সক্ষমতার অনুরোধ প্রত্যাখ্যান করা হয়েছে",
	AGENT_LIMIT_REACHED: "প্রতি ব্যবহারকারীর সর্বোচ্চ সক্রিয় এজেন্ট সংখ্যা পূর্ণ হয়ে গেছে",
	AUTONOMOUS_OWNER_REQUIRED: "স্বায়ত্তশাসিত এজেন্টের জন্য একজন মালিক নির্ধারণ করা আবশ্যক",
	CIBA_NOT_FOUND: "CIBA প্রমাণীকরণ অনুরোধ পাওয়া যায়নি",
	CIBA_EXPIRED: "CIBA প্রমাণীকরণ অনুরোধের মেয়াদ শেষ হয়ে গেছে",
	CIBA_ALREADY_RESOLVED: "CIBA প্রমাণীকরণ অনুরোধটি ইতিমধ্যে নিষ্পত্তি করা হয়েছে",
	CIBA_SLOW_DOWN: "খুব ঘন ঘন পোলিং করা হচ্ছে, গতি কমান",
	UNKNOWN_CAPABILITIES: "এক বা একাধিক সক্ষমতার নাম চেনা যায়নি",
	CAPABILITY_NOT_FOUND: "সক্ষমতাটি বিদ্যমান নেই",
	AUTH_REQUIRED_FOR_CAPABILITIES:
		"সক্ষমতার তালিকা দেখতে এই সার্ভারে প্রমাণীকরণ প্রয়োজন। প্রথমে একটি এজেন্ট সংযুক্ত করুন, তারপর এজেন্টের JWT দিয়ে আবার চেষ্টা করুন।",
	CONSTRAINT_VIOLATED: "এক বা একাধিক সক্ষমতা সীমাবদ্ধতা লঙ্ঘিত হয়েছে",
	EXECUTE_NOT_CONFIGURED: "সার্ভার কোনো সক্ষমতা নির্বাহ হ্যান্ডলার কনফিগার করেনি",
	UNKNOWN_CONSTRAINT_OPERATOR: "সীমাবদ্ধতায় একটি অচেনা অপারেটর রয়েছে",
	APPROVAL_EXPIRED: "অনুমোদন অনুরোধের মেয়াদ শেষ হয়ে গেছে",
	WEBAUTHN_NOT_ENROLLED:
		"কোনো পাসকি নিবন্ধিত নেই। যেসব সক্ষমতার জন্য সশরীরে উপস্থিতির প্রমাণ প্রয়োজন, সেগুলো অনুমোদনের আগে একটি পাসকি নিবন্ধন করুন।",
	WEBAUTHN_REQUIRED:
		"এই অনুমোদনের জন্য সশরীরে উপস্থিতির প্রমাণ প্রয়োজন। WebAuthn চ্যালেঞ্জ সম্পন্ন করুন।",
	WEBAUTHN_VERIFICATION_FAILED: "WebAuthn যাচাইকরণ ব্যর্থ হয়েছে",

	// SAML identity provider plugin
	UNKNOWN_SERVICE_PROVIDER: "অজানা SAML পরিষেবা প্রদানকারী",
	ACS_URL_NOT_ALLOWED:
		"AssertionConsumerServiceURL এই পরিষেবা প্রদানকারীর জন্য নিবন্ধিত নয়",
	IDP_INITIATED_NOT_ALLOWED:
		"এই অ্যাপ্লিকেশন পরিচয় প্রদানকারী থেকে শুরু করা সাইন-ইন গ্রহণ করে না",
	INVALID_SAML_REQUEST: "SAML অনুরোধটি অবৈধ",
	UNSIGNED_SAML_REQUEST: "এই পরিষেবা প্রদানকারীর স্বাক্ষরিত AuthnRequest প্রয়োজন",
	DUPLICATE_REQUEST_ID: "এই AuthnRequest আগেই প্রক্রিয়া করা হয়েছে",
	RELAY_STATE_TOO_LONG: "RelayState অনুমোদিত দৈর্ঘ্য ছাড়িয়ে গেছে",
	PENDING_REQUEST_NOT_FOUND:
		"SAML সাইন-ইন অনুরোধের মেয়াদ শেষ হয়েছে বা এটি আগেই ব্যবহৃত হয়েছে",
	ACCOUNT_INACTIVE: "আপনার অ্যাকাউন্ট সক্রিয় নয়",
	SESSION_NOT_ALLOWED: "এই ধরনের সেশন দিয়ে অন্য অ্যাপ্লিকেশনে সাইন ইন করা যায় না",
	REAUTHENTICATION_REQUIRED: "এই অ্যাপ্লিকেশনের জন্য আপনাকে আবার সাইন ইন করতে হবে",
	LOGOUT_NOT_SUPPORTED: "এই অ্যাপ্লিকেশন সিঙ্গেল লগআউটের জন্য সেট করা নেই",
	LOGOUT_STATE_NOT_FOUND: "লগআউটের মেয়াদ শেষ হয়েছে বা এটি আগেই সম্পন্ন হয়েছে",
	INVALID_RETURN_TO: "লগআউটের পরে ফেরার ঠিকানাটি অনুমোদিত নয়",
	REGISTRY_NOT_ALLOWED: "আপনার SAML পরিষেবা প্রদানকারী পরিচালনা করার অনুমতি নেই",
	INVALID_SERVICE_PROVIDER: "পরিষেবা প্রদানকারীর কনফিগারেশন অবৈধ",
	SERVICE_PROVIDER_EXISTS:
		"এই id বা entity ID সহ একটি পরিষেবা প্রদানকারী আগে থেকেই আছে",
	SERVICE_PROVIDER_NOT_FOUND: "পরিষেবা প্রদানকারী পাওয়া যায়নি",
	SERVICE_PROVIDER_IN_CODE:
		"এই পরিষেবা প্রদানকারী কোডে সংজ্ঞায়িত এবং এখানে পরিচালনা করা যায় না",
	INVALID_TENANT: "টেন্যান্ট অবৈধ",
	TENANT_EXISTS: "এই সংস্থা আগে থেকেই একটি টেন্যান্ট, অথবা টেন্যান্ট কী ব্যবহৃত হচ্ছে",
	TENANT_NOT_FOUND: "টেন্যান্ট পাওয়া যায়নি",
	TENANT_HAS_SERVICE_PROVIDERS:
		"এই টেন্যান্টের এখনও পরিষেবা প্রদানকারী আছে; আগে সেগুলো সরান",
	TENANT_KEY_RETIRED:
		"এই টেন্যান্ট কী একটি মুছে ফেলা টেন্যান্টের ছিল এবং আবার ব্যবহার করা যাবে না",
	INVALID_TENANT_SIGNING_KEY: "স্বাক্ষর কী অবৈধ",
	TENANT_SIGNING_KEY_EXISTS:
		"এই টেন্যান্টের আগে থেকেই পরবর্তী স্বাক্ষর কী আছে; আগে সেটি সক্রিয় করুন",
	TENANT_SIGNING_KEY_NOT_FOUND: "এই টেন্যান্টের ওই অবস্থায় কোনো স্বাক্ষর কী নেই",
	TENANT_SIGNING_KEY_TOO_NEW:
		"পরবর্তী স্বাক্ষর কী সক্রিয় করার মতো যথেষ্ট সময় ধরে প্রকাশিত হয়নি",
	INVALID_SIGNING_KEY: "স্বাক্ষর কী অবৈধ",
	SIGNING_KEY_EXISTS: "পরবর্তী স্বাক্ষর কী আগে থেকেই আছে; আগে সেটি সক্রিয় করুন",
	SIGNING_KEY_NOT_FOUND: "ওই অবস্থায় কোনো স্বাক্ষর কী নেই",
	SIGNING_KEY_TOO_NEW:
		"পরবর্তী স্বাক্ষর কী সক্রিয় করার মতো যথেষ্ট সময় ধরে প্রকাশিত হয়নি",
};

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
	INVALID_RESOURCE: "প্রদত্ত অনুমতিতে একটি অবৈধ রিসোর্স রয়েছে",
	ROLE_NAME_IS_ALREADY_TAKEN: "এই ভূমিকার নামটি ইতিমধ্যে ব্যবহৃত হচ্ছে",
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
};

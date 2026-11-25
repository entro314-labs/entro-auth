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
};

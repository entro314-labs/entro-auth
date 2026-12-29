import type { TranslationDictionary } from "../types";

/**
 * Thai translations
 */
export const th: TranslationDictionary = {
	USER_NOT_FOUND: "ไม่พบผู้ใช้",
	FAILED_TO_CREATE_USER: "สร้างผู้ใช้ไม่สำเร็จ",
	FAILED_TO_CREATE_SESSION: "สร้างเซสชันไม่สำเร็จ",
	FAILED_TO_UPDATE_USER: "อัปเดตผู้ใช้ไม่สำเร็จ",
	FAILED_TO_DELETE_USER: "ลบผู้ใช้ไม่สำเร็จ",
	FAILED_TO_GET_SESSION: "ดึงเซสชันไม่สำเร็จ",
	INVALID_PASSWORD: "รหัสผ่านไม่ถูกต้อง",
	INVALID_EMAIL: "อีเมลไม่ถูกต้อง",
	INVALID_EMAIL_OR_PASSWORD: "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
	INVALID_USER: "ผู้ใช้ไม่ถูกต้อง",
	SOCIAL_ACCOUNT_ALREADY_LINKED: "บัญชีโซเชียลเชื่อมต่อแล้ว",
	PROVIDER_NOT_FOUND: "ไม่พบผู้ให้บริการ",
	INVALID_TOKEN: "โทเคนไม่ถูกต้อง",
	TOKEN_EXPIRED: "โทเคนหมดอายุ",
	FAILED_TO_GET_USER_INFO: "ดึงข้อมูลผู้ใช้ไม่สำเร็จ",
	USER_EMAIL_NOT_FOUND: "ไม่พบอีเมลผู้ใช้",
	EMAIL_NOT_VERIFIED: "อีเมลยังไม่ได้รับการยืนยัน",
	PASSWORD_TOO_SHORT: "รหัสผ่านสั้นเกินไป",
	PASSWORD_TOO_LONG: "รหัสผ่านยาวเกินไป",
	USER_ALREADY_EXISTS: "ผู้ใช้มีอยู่แล้ว",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "ผู้ใช้มีอยู่แล้ว กรุณาใช้อีเมลอื่น",
	EMAIL_CAN_NOT_BE_UPDATED: "ไม่สามารถอัปเดตอีเมลได้",
	CREDENTIAL_ACCOUNT_NOT_FOUND: "ไม่พบบัญชีข้อมูลรับรอง",
	SESSION_EXPIRED: "เซสชันหมดอายุ กรุณายืนยันตัวตนใหม่เพื่อดำเนินการนี้",
	FAILED_TO_UNLINK_LAST_ACCOUNT: "คุณไม่สามารถยกเลิกการเชื่อมต่อบัญชีสุดท้ายของคุณได้",
	ACCOUNT_NOT_FOUND: "ไม่พบบัญชี",
	USER_ALREADY_HAS_PASSWORD: "ผู้ใช้มีรหัสผ่านอยู่แล้ว กรุณาระบุรหัสผ่านเพื่อลบบัญชี",
	VERIFICATION_EMAIL_NOT_ENABLED: "ไม่ได้เปิดใช้งานอีเมลยืนยัน",
	EMAIL_ALREADY_VERIFIED: "อีเมลได้รับการยืนยันแล้ว",
	EMAIL_MISMATCH: "อีเมลไม่ตรงกัน",
	SESSION_NOT_FRESH: "เซสชันไม่ใหม่",
	LINKED_ACCOUNT_ALREADY_EXISTS: "บัญชีที่เชื่อมต่อมีอยู่แล้ว",
	VALIDATION_ERROR: "ข้อผิดพลาดในการตรวจสอบ",
	MISSING_FIELD: "ต้องกรอกฟิลด์นี้",
	PASSWORD_ALREADY_SET: "ผู้ใช้มีรหัสผ่านที่ตั้งค่าไว้แล้ว",
	ID_TOKEN_NOT_SUPPORTED: "ไม่รองรับ id_token",
	INVALID_ID_TOKEN_NONCE:
		"ไม่พบ nonce ของ id_token หรือ nonce หมดอายุหรือไม่เป็นที่รู้จัก",
	ID_TOKEN_NONCE_NOT_ENABLED:
		"ไม่ได้เปิดใช้งานการออก nonce ของ id_token สำหรับผู้ให้บริการนี้",
	CHANGE_EMAIL_DISABLED: "การเปลี่ยนอีเมลถูกปิดใช้งาน",
	CROSS_SITE_NAVIGATION_LOGIN_BLOCKED:
		"การเข้าสู่ระบบผ่านการนำทางข้ามไซต์ถูกบล็อก คำขอนี้ดูเหมือนเป็นการโจมตีแบบ CSRF",
	INVALID_ORIGIN: "origin ไม่ถูกต้อง",
	INVALID_CALLBACK_URL: "callbackURL ไม่ถูกต้อง",
	INVALID_REDIRECT_URL: "redirectURL ไม่ถูกต้อง",
	INVALID_ERROR_CALLBACK_URL: "errorCallbackURL ไม่ถูกต้อง",
	INVALID_NEW_USER_CALLBACK_URL: "newUserCallbackURL ไม่ถูกต้อง",
	MISSING_OR_NULL_ORIGIN: "ไม่มี Origin หรือ Origin เป็น null",
	CALLBACK_URL_REQUIRED: "จำเป็นต้องระบุ callbackURL",
	FAILED_TO_CREATE_VERIFICATION: "ไม่สามารถสร้างการยืนยันได้",
	FIELD_NOT_ALLOWED: "ไม่อนุญาตให้ตั้งค่าฟิลด์นี้",
	ASYNC_VALIDATION_NOT_SUPPORTED: "ไม่รองรับการตรวจสอบแบบอะซิงโครนัส",
	METHOD_NOT_ALLOWED_DEFER_SESSION_REQUIRED:
		"เมธอด POST ต้องเปิดใช้งาน deferSessionRefresh ในการตั้งค่าเซสชัน",
	BODY_MUST_BE_AN_OBJECT: "เนื้อหาคำขอต้องเป็นออบเจ็กต์",
	TOO_MANY_REQUESTS: "มีคำขอมากเกินไป กรุณาลองใหม่ภายหลัง",
	// Email OTP plugin
	OTP_EXPIRED: "รหัสหมดอายุแล้ว",
	INVALID_OTP: "รหัสไม่ถูกต้อง",
	TOO_MANY_ATTEMPTS: "พยายามหลายครั้งเกินไป",
	SEND_VERIFICATION_NOT_IMPLEMENTED: "ยังไม่ได้ตั้งค่าการส่งอีเมลยืนยัน",
	INVALID_OTP_TYPE: "ประเภทรหัสไม่ถูกต้อง",
	OTP_IS_HASHED: "รหัสถูกจัดเก็บแบบแฮชและไม่สามารถส่งคืนเป็นข้อความธรรมดาได้",
	CHANGE_EMAIL_WITH_OTP_DISABLED: "การเปลี่ยนอีเมลด้วยรหัสถูกปิดใช้งาน",
	EMAIL_IS_THE_SAME: "อีเมลเหมือนเดิม",
	CURRENT_EMAIL_OTP_REQUIRED: "ต้องใช้รหัสเพื่อยืนยันอีเมลปัจจุบัน",
	EMAIL_ALREADY_IN_USE: "อีเมลนี้ถูกใช้งานแล้ว",
	OTP_VERIFICATION_FAILED: "ไม่สามารถยืนยันรหัสได้",
	// Two-factor plugin
	OTP_NOT_ENABLED: "ยังไม่ได้เปิดใช้รหัสแบบใช้ครั้งเดียว",
	OTP_NOT_CONFIGURED: "รหัสแบบใช้ครั้งเดียวไม่พร้อมใช้งาน",
	OTP_HAS_EXPIRED: "รหัสหมดอายุแล้ว",
	TOTP_NOT_ENABLED: "ยังไม่ได้เปิดใช้แอปยืนยันตัวตน",
	TOTP_ALREADY_ENABLED: "เปิดใช้แอปยืนยันตัวตนอยู่แล้ว",
	TOTP_NOT_CONFIGURED: "แอปยืนยันตัวตนไม่พร้อมใช้งาน",
	PASSKEY_NOT_CONFIGURED: "พาสคีย์ไม่พร้อมใช้งานเป็นขั้นตอนที่สอง",
	PASSKEY_NOT_REGISTERED: "กรุณาลงทะเบียนพาสคีย์ก่อน",
	SETUP_ALREADY_STARTED:
		"มีการเริ่มตั้งค่าการยืนยันสองขั้นตอนอีกรายการในเวลาเดียวกัน กรุณาเริ่มใหม่",
	SECOND_FACTOR_CHANGE_IN_PROGRESS:
		"การเปลี่ยนแปลงอื่นของพาสคีย์หรือการยืนยันสองขั้นตอนของบัญชีนี้ยังไม่เสร็จสิ้น กรุณาลองอีกครั้ง",
	SECOND_FACTOR_CHANGE_TIMED_OUT:
		"การเปลี่ยนแปลงการยืนยันสองขั้นตอนนี้ใช้เวลานานเกินไปและถูกหยุด กรุณาตรวจสอบว่าเปิดใช้อยู่หรือไม่ แล้วเริ่มใหม่",
	TWO_FACTOR_NOT_ENABLED: "ยังไม่ได้เปิดใช้การยืนยันสองขั้นตอน",
	BACKUP_CODES_NOT_ENABLED: "ยังไม่ได้เปิดใช้รหัสสำรอง",
	INVALID_BACKUP_CODE: "รหัสสำรองไม่ถูกต้อง",
	INVALID_CODE: "รหัสไม่ถูกต้อง",
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: "พยายามหลายครั้งเกินไป กรุณาขอรหัสใหม่",
	ACCOUNT_TEMPORARILY_LOCKED:
		"ยืนยันไม่สำเร็จหลายครั้งเกินไป บัญชีของคุณถูกล็อกชั่วคราว กรุณาลองอีกครั้งในภายหลัง",
	INVALID_TWO_FACTOR_COOKIE: "ขั้นตอนการเข้าสู่ระบบใช้ไม่ได้แล้ว กรุณาเข้าสู่ระบบอีกครั้ง",
	FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE:
		"ไม่สามารถทำให้คำขอยืนยันสองขั้นตอนเป็นโมฆะได้",
	SECOND_FACTOR_REQUIRED:
		"บัญชีนี้เปิดใช้การยืนยันสองขั้นตอน กรุณายืนยันด้วยรหัสของขั้นตอนที่สองแทน",
	PROVIDER_NOT_LINKED:
		"วิธีลงชื่อเข้าใช้นี้ยังไม่ได้เชื่อมโยงกับบัญชี กรุณาลงชื่อเข้าใช้ด้วยวิธีอื่น แล้วเชื่อมโยงจากบัญชีของคุณ",
	// Organization plugin
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION:
		"คุณไม่ได้รับอนุญาตให้สร้างองค์กรใหม่",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS:
		"คุณมีองค์กรครบจำนวนสูงสุดแล้ว",
	ORGANIZATION_ALREADY_EXISTS: "องค์กรมีอยู่แล้ว",
	ORGANIZATION_SLUG_ALREADY_TAKEN: "slug ขององค์กรถูกใช้ไปแล้ว",
	ORGANIZATION_NOT_FOUND: "ไม่พบองค์กร",
	ORGANIZATION_DELETION_DISABLED: "การลบองค์กรถูกปิดใช้งาน",
	USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION: "ผู้ใช้ไม่ได้เป็นสมาชิกขององค์กร",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_ORGANIZATION: "คุณไม่ได้รับอนุญาตให้อัปเดตองค์กรนี้",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_ORGANIZATION: "คุณไม่ได้รับอนุญาตให้ลบองค์กรนี้",
	NO_ACTIVE_ORGANIZATION: "ไม่มีองค์กรที่ใช้งานอยู่",
	USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION: "ผู้ใช้เป็นสมาชิกขององค์กรนี้อยู่แล้ว",
	MEMBER_NOT_FOUND: "ไม่พบสมาชิก",
	ROLE_NOT_FOUND: "ไม่พบบทบาท",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM: "คุณไม่ได้รับอนุญาตให้สร้างทีมใหม่",
	TEAM_ALREADY_EXISTS: "ทีมมีอยู่แล้ว",
	TEAM_NOT_FOUND: "ไม่พบทีม",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
		"คุณไม่สามารถออกจากองค์กรได้เนื่องจากเป็นเจ้าของเพียงคนเดียว",
	YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION:
		"คุณเป็นเจ้าขององค์กรเพียงคนเดียว โปรดยืนยันว่ายอมให้องค์กรไม่มีเจ้าของก่อนลบบัญชีของคุณ",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER:
		"คุณไม่สามารถออกจากองค์กรโดยไม่เหลือเจ้าของได้",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER: "คุณไม่ได้รับอนุญาตให้ลบสมาชิกรายนี้",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION:
		"คุณไม่ได้รับอนุญาตให้เชิญผู้ใช้เข้าร่วมองค์กรนี้",
	USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION: "ผู้ใช้ได้รับคำเชิญเข้าร่วมองค์กรนี้แล้ว",
	INVITATION_NOT_FOUND: "ไม่พบคำเชิญ",
	YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION: "คุณไม่ใช่ผู้รับคำเชิญนี้",
	EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
		"ต้องยืนยันอีเมลก่อนตอบรับหรือปฏิเสธคำเชิญ",
	EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
		"ต้องยืนยันอีเมลเพื่อดูหรือแสดงรายการคำเชิญสำหรับอีเมลของเซสชัน",
	YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION: "คุณไม่ได้รับอนุญาตให้ยกเลิกคำเชิญนี้",
	YOU_ARE_NOT_ALLOWED_TO_LIST_INVITATIONS:
		"คุณไม่ได้รับอนุญาตให้แสดงรายการคำเชิญขององค์กรนี้",
	INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION:
		"ผู้เชิญไม่ได้เป็นสมาชิกขององค์กรแล้ว",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE:
		"คุณไม่ได้รับอนุญาตให้เชิญผู้ใช้ด้วยบทบาทนี้",
	FAILED_TO_RETRIEVE_INVITATION: "ดึงคำเชิญไม่สำเร็จ",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS: "คุณมีทีมครบจำนวนสูงสุดแล้ว",
	UNABLE_TO_REMOVE_LAST_TEAM: "ไม่สามารถลบทีมสุดท้ายได้",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER: "คุณไม่ได้รับอนุญาตให้อัปเดตสมาชิกรายนี้",
	ORGANIZATION_MEMBERSHIP_LIMIT_REACHED: "จำนวนสมาชิกขององค์กรถึงขีดจำกัดแล้ว",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION:
		"คุณไม่ได้รับอนุญาตให้สร้างทีมในองค์กรนี้",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_TEAMS_IN_THIS_ORGANIZATION:
		"คุณไม่ได้รับอนุญาตให้ลบทีมในองค์กรนี้",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_TEAM: "คุณไม่ได้รับอนุญาตให้อัปเดตทีมนี้",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_TEAM: "คุณไม่ได้รับอนุญาตให้ลบทีมนี้",
	INVITATION_LIMIT_REACHED: "จำนวนคำเชิญถึงขีดจำกัดแล้ว",
	INVITATION_EMAIL_NOT_SENT: "ไม่สามารถส่งอีเมลคำเชิญได้ จึงยังไม่มีใครได้รับเชิญ",
	TEAM_MEMBER_LIMIT_REACHED: "จำนวนสมาชิกของทีมถึงขีดจำกัดแล้ว",
	USER_IS_NOT_A_MEMBER_OF_THE_TEAM: "ผู้ใช้ไม่ได้เป็นสมาชิกของทีม",
	YOU_CAN_NOT_ACCESS_THE_MEMBERS_OF_THIS_TEAM:
		"คุณไม่ได้รับอนุญาตให้แสดงรายการสมาชิกของทีมนี้",
	YOU_DO_NOT_HAVE_AN_ACTIVE_TEAM: "คุณไม่มีทีมที่ใช้งานอยู่",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM_MEMBER:
		"คุณไม่ได้รับอนุญาตให้สร้างสมาชิกใหม่",
	YOU_ARE_NOT_ALLOWED_TO_REMOVE_A_TEAM_MEMBER: "คุณไม่ได้รับอนุญาตให้ลบสมาชิกของทีม",
	YOU_ARE_NOT_ALLOWED_TO_ACCESS_THIS_ORGANIZATION:
		"คุณไม่ได้รับอนุญาตให้เข้าถึงองค์กรนี้ในฐานะเจ้าของ",
	YOU_ARE_NOT_A_MEMBER_OF_THIS_ORGANIZATION: "คุณไม่ได้เป็นสมาชิกขององค์กรนี้",
	MISSING_AC_INSTANCE:
		"การควบคุมการเข้าถึงแบบไดนามิกต้องมีอินสแตนซ์ ac ที่กำหนดไว้ล่วงหน้าในปลั๊กอินยืนยันตัวตนฝั่งเซิร์ฟเวอร์ ดูรายละเอียดเพิ่มเติมได้ในล็อกของเซิร์ฟเวอร์",
	YOU_MUST_BE_IN_AN_ORGANIZATION_TO_CREATE_A_ROLE:
		"คุณต้องอยู่ในองค์กรจึงจะสร้างบทบาทได้",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_ROLE: "คุณไม่ได้รับอนุญาตให้สร้างบทบาท",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_A_ROLE: "คุณไม่ได้รับอนุญาตให้อัปเดตบทบาท",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_A_ROLE: "คุณไม่ได้รับอนุญาตให้ลบบทบาท",
	YOU_ARE_NOT_ALLOWED_TO_READ_A_ROLE: "คุณไม่ได้รับอนุญาตให้อ่านบทบาท",
	YOU_ARE_NOT_ALLOWED_TO_LIST_A_ROLE: "คุณไม่ได้รับอนุญาตให้แสดงรายการบทบาท",
	YOU_ARE_NOT_ALLOWED_TO_GET_A_ROLE: "คุณไม่ได้รับอนุญาตให้ดึงบทบาท",
	TOO_MANY_ROLES: "องค์กรนี้มีบทบาทมากเกินไป",
	TOO_MANY_MEMBER_ROLES: "สมาชิกได้รับมอบหมายบทบาทมากเกินไป",
	PERMISSION_CHECK_LIMIT_EXCEEDED: "ขอสิทธิ์มากเกินไปในการตรวจสอบครั้งเดียว",
	INVALID_PERMISSION_REQUEST: "คำขอตรวจสอบสิทธิ์ไม่ถูกต้อง",
	INVALID_RESOURCE: "สิทธิ์ที่ระบุมีทรัพยากรที่ไม่ถูกต้อง",
	ROLE_NAME_IS_ALREADY_TAKEN: "ชื่อบทบาทนั้นถูกใช้ไปแล้ว",
	INVALID_ROLE_NAME: "ชื่อบทบาทไม่ถูกต้อง",
	CANNOT_DELETE_A_PRE_DEFINED_ROLE: "ไม่สามารถลบบทบาทที่กำหนดไว้ล่วงหน้าได้",
	ROLE_IS_ASSIGNED_TO_MEMBERS:
		"ไม่สามารถลบบทบาทที่กำหนดให้สมาชิกอยู่ได้ กรุณากำหนดบทบาทอื่นให้สมาชิกก่อน",
	INVALID_TEAM_ID: "ID ของทีมมีอักขระสงวน",
	// Admin plugin
	YOU_CANNOT_BAN_YOURSELF: "คุณไม่สามารถแบนตัวเองได้",
	YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE: "คุณไม่ได้รับอนุญาตให้เปลี่ยนบทบาทของผู้ใช้",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_USERS: "คุณไม่ได้รับอนุญาตให้สร้างผู้ใช้",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS: "คุณไม่ได้รับอนุญาตให้แสดงรายการผู้ใช้",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS_SESSIONS:
		"คุณไม่ได้รับอนุญาตให้แสดงรายการเซสชันของผู้ใช้",
	YOU_ARE_NOT_ALLOWED_TO_BAN_USERS: "คุณไม่ได้รับอนุญาตให้แบนผู้ใช้",
	YOU_ARE_NOT_ALLOWED_TO_IMPERSONATE_USERS: "คุณไม่ได้รับอนุญาตให้สวมรอยเป็นผู้ใช้",
	YOU_ARE_NOT_ALLOWED_TO_REVOKE_USERS_SESSIONS:
		"คุณไม่ได้รับอนุญาตให้เพิกถอนเซสชันของผู้ใช้",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_USERS: "คุณไม่ได้รับอนุญาตให้ลบผู้ใช้",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PASSWORD: "คุณไม่ได้รับอนุญาตให้ตั้งรหัสผ่านของผู้ใช้",
	BANNED_USER: "คุณถูกแบนจากแอปพลิเคชันนี้",
	YOU_ARE_NOT_ALLOWED_TO_GET_USER: "คุณไม่ได้รับอนุญาตให้ดึงข้อมูลผู้ใช้",
	NO_DATA_TO_UPDATE: "ไม่มีข้อมูลให้อัปเดต",
	TWO_FACTOR_CLAIM_CANNOT_BE_UPDATED:
		"ไม่สามารถตั้งค่าการล็อกการยืนยันสองขั้นตอนของบัญชีได้",
	TWO_FACTOR_ENABLED_MUST_BE_A_BOOLEAN:
		"twoFactorEnabled ต้องเป็น true หรือ false",
	TWO_FACTOR_NEEDS_A_SECOND_STEP:
		"บัญชีนี้ไม่มีวิธีสำหรับขั้นตอนที่สอง การยืนยันสองขั้นตอนต้องเปิดใช้โดยบัญชีเอง หรือต้องมีรหัสที่ส่งให้หรือพาสคีย์",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_USERS: "คุณไม่ได้รับอนุญาตให้อัปเดตผู้ใช้",
	YOU_CANNOT_REMOVE_YOURSELF: "คุณไม่สามารถลบตัวเองได้",
	YOU_ARE_NOT_ALLOWED_TO_SET_NON_EXISTENT_VALUE:
		"คุณไม่ได้รับอนุญาตให้ตั้งค่าบทบาทที่ไม่มีอยู่",
	YOU_CANNOT_IMPERSONATE_ADMINS: "คุณไม่สามารถสวมรอยเป็นผู้ดูแลระบบได้",
	INVALID_ROLE_TYPE: "ประเภทบทบาทไม่ถูกต้อง",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_EMAIL: "คุณไม่ได้รับอนุญาตให้อัปเดตอีเมลของผู้ใช้",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PHONE_NUMBER:
		"คุณไม่ได้รับอนุญาตให้อัปเดตหมายเลขโทรศัพท์ของผู้ใช้",
	PASSWORD_CANNOT_BE_UPDATED_VIA_UPDATE_USER:
		"ไม่สามารถอัปเดตรหัสผ่านผ่าน update-user ได้ กรุณาใช้เอนด์พอยต์ set-user-password แทน",
	USER_ID_CANNOT_BE_UPDATED: "ไม่สามารถอัปเดต ID ผู้ใช้ได้",
	// Phone number plugin
	INVALID_PHONE_NUMBER: "หมายเลขโทรศัพท์ไม่ถูกต้อง",
	PHONE_NUMBER_EXIST: "หมายเลขโทรศัพท์มีอยู่แล้ว",
	PHONE_NUMBER_NOT_EXIST: "หมายเลขโทรศัพท์ยังไม่ได้ลงทะเบียน",
	INVALID_PHONE_NUMBER_OR_PASSWORD: "หมายเลขโทรศัพท์หรือรหัสผ่านไม่ถูกต้อง",
	UNEXPECTED_ERROR: "ข้อผิดพลาดที่ไม่คาดคิด",
	OTP_NOT_FOUND: "ไม่พบ OTP",
	PHONE_NUMBER_NOT_VERIFIED: "หมายเลขโทรศัพท์ยังไม่ได้รับการยืนยัน",
	PHONE_NUMBER_PENDING_VERIFICATION: "หมายเลขโทรศัพท์ต้องมีการพิสูจน์ความเป็นเจ้าของบัญชี",
	PHONE_NUMBER_CANNOT_BE_UPDATED: "ไม่สามารถอัปเดตหมายเลขโทรศัพท์ได้",
	PHONE_NUMBER_CANNOT_BE_SET: "ตั้งค่าหมายเลขโทรศัพท์ได้ด้วยการยืนยันหมายเลขเท่านั้น",
	SEND_OTP_NOT_IMPLEMENTED: "ยังไม่ได้ติดตั้งใช้งาน sendOTP",
	// Username plugin
	INVALID_USERNAME_OR_PASSWORD: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง",
	USERNAME_IS_ALREADY_TAKEN: "ชื่อผู้ใช้นี้ถูกใช้ไปแล้ว กรุณาลองชื่ออื่น",
	USERNAME_TOO_SHORT: "ชื่อผู้ใช้สั้นเกินไป",
	USERNAME_TOO_LONG: "ชื่อผู้ใช้ยาวเกินไป",
	INVALID_USERNAME: "ชื่อผู้ใช้ไม่ถูกต้อง",
	INVALID_DISPLAY_USERNAME: "ชื่อผู้ใช้ที่แสดงไม่ถูกต้อง",
	USERNAME_IS_IMMUTABLE: "ไม่สามารถอัปเดตชื่อผู้ใช้ได้",
	// Waitlist plugin
	INVITATION_REQUIRED: "ต้องมีคำเชิญจึงจะสมัครใช้งานได้",
	INVALID_INVITATION: "คำเชิญไม่ถูกต้องหรือหมดอายุแล้ว",
	NOT_ALLOWED_TO_MANAGE_WAITLIST: "คุณไม่ได้รับอนุญาตให้จัดการรายชื่อรอ",
	// Audit log plugin
	NOT_ALLOWED_TO_READ_AUDIT_LOG: "คุณไม่ได้รับอนุญาตให้อ่านรายการบันทึกการตรวจสอบเหล่านี้",
	// Passkey plugin
	ORIGIN_NOT_CONFIGURED:
		"ยังไม่ได้ตั้งค่า origin ของพาสคีย์ กรุณาตั้งค่าตัวเลือก `origin` ของปลั๊กอินพาสคีย์หรือกำหนดค่า `baseURL`",
	CHALLENGE_NOT_FOUND: "ไม่พบชาเลนจ์",
	SIGN_IN_DISABLED: "การเข้าสู่ระบบด้วยพาสคีย์เพียงอย่างเดียวถูกปิดอยู่",
	SETUP_NOT_STARTED: "ไม่มีการตั้งค่าการยืนยันสองขั้นตอนด้วยพาสคีย์ที่รอดำเนินการให้เสร็จ",
	USER_VERIFICATION_REQUIRED:
		"บัญชีนี้เปิดใช้การยืนยันสองขั้นตอน กรุณาเข้าสู่ระบบด้วยรหัสผ่าน หรือด้วยพาสคีย์ที่ตรวจสอบ PIN ลายนิ้วมือ หรือใบหน้าของคุณ",
	PASSKEY_REMOVAL_PENDING:
		"พาสคีย์รายการหนึ่งของบัญชีนี้กำลังถูกลบ และฐานข้อมูลยังไม่ได้ยืนยัน พาสคีย์นั้นไม่นับเป็นพาสคีย์ของบัญชีอีกต่อไป กรุณาขอลบอีกครั้ง โดยจะลบพาสคีย์อื่นไม่ได้จนกว่าการลบนี้จะเสร็จสิ้น",
	PASSKEY_NOT_REMOVED: "ไม่สามารถลบพาสคีย์ได้ ไม่มีการเปลี่ยนแปลงใด ๆ",
	ONLY_SECOND_FACTOR:
		"พาสคีย์นี้เป็นวิธียืนยันขั้นตอนที่สองเพียงวิธีเดียวของบัญชี กรุณาเพิ่มอีกวิธีหรือปิดการยืนยันสองขั้นตอนก่อนลบ",
	YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY: "คุณไม่ได้รับอนุญาตให้ลงทะเบียนพาสคีย์นี้",
	FAILED_TO_VERIFY_REGISTRATION: "ยืนยันการลงทะเบียนไม่สำเร็จ",
	PASSKEY_NOT_FOUND: "ไม่พบพาสคีย์",
	AUTHENTICATION_FAILED: "ยืนยันตัวตนไม่สำเร็จ",
	UNABLE_TO_CREATE_SESSION: "ไม่สามารถสร้างเซสชันได้",
	FAILED_TO_UPDATE_PASSKEY: "อัปเดตพาสคีย์ไม่สำเร็จ",
	PREVIOUSLY_REGISTERED: "ลงทะเบียนไว้แล้ว",
	REGISTRATION_CANCELLED: "ยกเลิกการลงทะเบียนแล้ว",
	AUTH_CANCELLED: "ยกเลิกการยืนยันตัวตนแล้ว",
	UNKNOWN_ERROR: "เกิดข้อผิดพลาดบางอย่าง",
	SESSION_REQUIRED: "การลงทะเบียนพาสคีย์ต้องใช้เซสชันที่ยืนยันตัวตนแล้ว",
	RESOLVE_USER_REQUIRED:
		"เมื่อ requireSession เป็น false การลงทะเบียนพาสคีย์ต้องใช้เซสชันที่ยืนยันตัวตนแล้วหรือคอลแบ็ก resolveUser",
	RESOLVED_USER_INVALID: "ผู้ใช้ที่ระบุได้ไม่ถูกต้อง",
	// Anonymous plugin
	INVALID_EMAIL_FORMAT: "อีเมลไม่ได้ถูกสร้างในรูปแบบที่ถูกต้อง",
	COULD_NOT_CREATE_SESSION: "สร้างเซสชันไม่ได้",
	ANONYMOUS_USERS_CANNOT_SIGN_IN_AGAIN_ANONYMOUSLY:
		"ผู้ใช้แบบไม่ระบุตัวตนไม่สามารถเข้าสู่ระบบแบบไม่ระบุตัวตนซ้ำได้",
	FAILED_TO_DELETE_ANONYMOUS_USER: "ลบผู้ใช้แบบไม่ระบุตัวตนไม่สำเร็จ",
	FAILED_TO_DELETE_ANONYMOUS_USER_SESSIONS: "ลบเซสชันของผู้ใช้แบบไม่ระบุตัวตนไม่สำเร็จ",
	USER_IS_NOT_ANONYMOUS: "ผู้ใช้ไม่ใช่ผู้ใช้แบบไม่ระบุตัวตน",
	DELETE_ANONYMOUS_USER_DISABLED: "การลบผู้ใช้แบบไม่ระบุตัวตนถูกปิดใช้งาน",
	// Multi-session plugin
	INVALID_SESSION_TOKEN: "โทเคนเซสชันไม่ถูกต้อง",
	// Generic OAuth plugin
	INVALID_OAUTH_CONFIGURATION: "การกำหนดค่า OAuth ไม่ถูกต้อง",
	TOKEN_URL_NOT_FOUND: "การกำหนดค่า OAuth ไม่ถูกต้อง ไม่พบ URL ของโทเคน",
	PUSHED_AUTHORIZATION_REQUEST_FAILED: "คำขอการให้สิทธิ์แบบพุชไม่สำเร็จ",
	USER_INFO_SUBJECT_MISMATCH: "การตอบกลับ UserInfo และโทเคน ID ระบุผู้ใช้คนละคนกัน",
	// Device authorization plugin
	INVALID_DEVICE_CODE: "รหัสอุปกรณ์ไม่ถูกต้อง",
	EXPIRED_DEVICE_CODE: "รหัสอุปกรณ์หมดอายุแล้ว",
	EXPIRED_USER_CODE: "รหัสผู้ใช้หมดอายุแล้ว",
	AUTHORIZATION_PENDING: "รอการให้สิทธิ์",
	ACCESS_DENIED: "การเข้าถึงถูกปฏิเสธ",
	INVALID_USER_CODE: "รหัสผู้ใช้ไม่ถูกต้อง",
	DEVICE_CODE_ALREADY_PROCESSED: "รหัสอุปกรณ์ถูกดำเนินการไปแล้ว",
	DEVICE_CODE_NOT_CLAIMED:
		"รหัสอุปกรณ์ยังไม่ได้ถูกผูกกับเซสชันที่ทำการยืนยัน กรุณาเรียก `GET /device` พร้อม `user_code` ขณะเข้าสู่ระบบอยู่ก่อนอนุมัติหรือปฏิเสธ",
	POLLING_TOO_FREQUENTLY: "โพลถี่เกินไป",
	INVALID_DEVICE_CODE_STATUS: "สถานะรหัสอุปกรณ์ไม่ถูกต้อง",
	AUTHENTICATION_REQUIRED: "ต้องยืนยันตัวตน",
	// Captcha plugin
	VERIFICATION_FAILED: "ยืนยัน Captcha ไม่สำเร็จ",
	MISSING_RESPONSE: "ไม่พบการตอบกลับ CAPTCHA",
	// OAuth popup plugin
	POPUP_SIGN_IN_FAILED: "เข้าสู่ระบบผ่านป๊อปอัปไม่สำเร็จ",
	POPUP_BLOCKED: "ป๊อปอัปเข้าสู่ระบบถูกเบราว์เซอร์บล็อก",
	POPUP_CLOSED: "ป๊อปอัปเข้าสู่ระบบถูกปิดก่อนดำเนินการเสร็จ",
	POPUP_TIMEOUT: "ป๊อปอัปเข้าสู่ระบบหมดเวลา",
	// Have I Been Pwned plugin
	PASSWORD_COMPROMISED: "รหัสผ่านที่คุณป้อนเคยรั่วไหล กรุณาเลือกรหัสผ่านอื่น",
	// API key plugin
	INVALID_METADATA_TYPE: "metadata ต้องเป็นออบเจ็กต์หรือ undefined",
	REFILL_AMOUNT_AND_INTERVAL_REQUIRED:
		"จำเป็นต้องระบุ refillAmount เมื่อระบุ refillInterval",
	REFILL_INTERVAL_AND_AMOUNT_REQUIRED:
		"จำเป็นต้องระบุ refillInterval เมื่อระบุ refillAmount",
	USER_BANNED: "ผู้ใช้ถูกแบน",
	UNAUTHORIZED_SESSION: "เซสชันไม่ได้รับอนุญาตหรือไม่ถูกต้อง",
	KEY_NOT_FOUND: "ไม่พบคีย์ API",
	KEY_DISABLED: "คีย์ API ถูกปิดใช้งาน",
	KEY_EXPIRED: "คีย์ API หมดอายุแล้ว",
	USAGE_EXCEEDED: "คีย์ API ถึงขีดจำกัดการใช้งานแล้ว",
	KEY_NOT_RECOVERABLE: "ไม่สามารถกู้คืนคีย์ API ได้",
	EXPIRES_IN_IS_TOO_SMALL: "expiresIn น้อยกว่าค่าต่ำสุดที่กำหนดไว้ล่วงหน้า",
	EXPIRES_IN_IS_TOO_LARGE: "expiresIn มากกว่าค่าสูงสุดที่กำหนดไว้ล่วงหน้า",
	INVALID_REMAINING: "จำนวนครั้งที่เหลือมากเกินไปหรือน้อยเกินไป",
	INVALID_PREFIX_LENGTH: "ความยาวของคำนำหน้ามากเกินไปหรือน้อยเกินไป",
	INVALID_NAME_LENGTH: "ความยาวของชื่อมากเกินไปหรือน้อยเกินไป",
	METADATA_DISABLED: "metadata ถูกปิดใช้งาน",
	RATE_LIMIT_EXCEEDED: "เกินขีดจำกัดอัตราคำขอแล้ว",
	RATE_LIMITED: "เกินขีดจำกัดอัตราคำขอแล้ว",
	NO_VALUES_TO_UPDATE: "ไม่มีค่าให้อัปเดต",
	KEY_DISABLED_EXPIRATION: "การกำหนดวันหมดอายุของคีย์แบบกำหนดเองถูกปิดใช้งาน",
	INVALID_API_KEY: "คีย์ API ไม่ถูกต้อง",
	INVALID_USER_ID_FROM_API_KEY: "ID ผู้ใช้จากคีย์ API ไม่ถูกต้อง",
	INVALID_REFERENCE_ID_FROM_API_KEY: "ID อ้างอิงจากคีย์ API ไม่ถูกต้อง",
	INVALID_API_KEY_GETTER_RETURN_TYPE:
		"getter ของคีย์ API ส่งคืนประเภทคีย์ที่ไม่ถูกต้อง ต้องเป็น string",
	SERVER_ONLY_PROPERTY:
		"พร็อพเพอร์ตี้ที่คุณพยายามตั้งค่าสามารถตั้งค่าได้จากอินสแตนซ์ยืนยันตัวตนฝั่งเซิร์ฟเวอร์เท่านั้น",
	FAILED_TO_UPDATE_API_KEY: "อัปเดตคีย์ API ไม่สำเร็จ",
	NAME_REQUIRED: "จำเป็นต้องระบุชื่อคีย์ API",
	ORGANIZATION_ID_REQUIRED: "จำเป็นต้องระบุ ID องค์กรสำหรับคีย์ API ที่องค์กรเป็นเจ้าของ",
	USER_NOT_MEMBER_OF_ORGANIZATION: "คุณไม่ได้เป็นสมาชิกขององค์กรที่เป็นเจ้าของคีย์ API นี้",
	INSUFFICIENT_API_KEY_PERMISSIONS: "คุณไม่ได้รับอนุญาตให้ดำเนินการนี้กับคีย์ API ขององค์กร",
	NO_DEFAULT_API_KEY_CONFIGURATION_FOUND: "ไม่พบการกำหนดค่า api-key เริ่มต้น",
	ORGANIZATION_PLUGIN_REQUIRED:
		"คีย์ API ที่องค์กรเป็นเจ้าของต้องใช้ปลั๊กอินองค์กร กรุณาติดตั้งและกำหนดค่าปลั๊กอินองค์กร",
	// CIBA plugin
	INVALID_SCOPE: "ขอบเขตที่ร้องขอต้องมี 'openid'",
	RESOURCE_DROPS_OPENID: "ทรัพยากรที่ร้องขอไม่อนุญาตให้ใช้ขอบเขต 'openid'",
	UNAPPROVED_RESOURCE: "ทรัพยากรที่ร้องขอไม่ได้รับการอนุมัติสำหรับคำขอนี้",
	INVALID_BINDING_MESSAGE: "binding_message ต้องเป็นข้อความธรรมดา",
	UNKNOWN_USER_ID: "ไม่พบผู้ใช้ที่ระบุด้วย hint",
	EXACTLY_ONE_HINT:
		"ต้องระบุ login_hint, id_token_hint หรือ login_hint_token เพียงอย่างใดอย่างหนึ่งเท่านั้น",
	UNSUPPORTED_HINT: "รองรับเฉพาะ login_hint เท่านั้น",
	UNSUPPORTED_DELIVERY_MODE:
		"ไคลเอนต์ไม่ได้ลงทะเบียนสำหรับโหมดการส่งมอบที่เซิร์ฟเวอร์นี้รองรับ",
	NOTIFICATION_TOKEN_REQUIRED:
		"จำเป็นต้องระบุ client_notification_token สำหรับการส่งมอบแบบ ping",
	INVALID_AUTH_REQ_ID: "auth_req_id ไม่ถูกต้องหรือถูกใช้ไปแล้ว",
	EXPIRED_AUTH_REQ_ID: "auth_req_id หมดอายุแล้ว",
	UNKNOWN_REQUEST: "คำขอเข้าสู่ระบบนี้ไม่ถูกต้อง หมดอายุแล้ว หรือถูกส่งไปยังบัญชีอื่น",
	SCOPE_NOT_REQUESTED: "ขอบเขตที่อนุมัติต้องอยู่ในขอบเขตที่ร้องขอ",
	INVALID_AUTHORIZATION_DETAILS:
		"authorization_details มีรูปแบบไม่ถูกต้อง เป็นประเภทที่ไม่รองรับ หรือไม่ถูกต้องสำหรับประเภทนั้น",
	AUTHORIZATION_DETAILS_ON_POLL:
		"ไม่รับ authorization_details เมื่อโพลเอนด์พอยต์โทเคน",
	INVALID_ACTOR: "ผู้กระทำของคำขอนี้ไม่ใช่เคลม act ที่ถูกต้องตาม RFC 8693",
	UNSUPPORTED_ACR:
		'acr หรือ "0" เมื่อไม่ได้ระบุ ไม่อยู่ใน acrValuesSupported ของผู้ให้บริการ',
	// SSO plugin
	SINGLE_LOGOUT_NOT_ENABLED: "ยังไม่ได้เปิดใช้ Single Logout",
	INVALID_LOGOUT_RESPONSE: "LogoutResponse ไม่ถูกต้อง",
	INVALID_LOGOUT_REQUEST: "LogoutRequest ไม่ถูกต้อง",
	LOGOUT_FAILED_AT_IDP: "ออกจากระบบที่ IdP ไม่สำเร็จ",
	IDP_SLO_NOT_SUPPORTED: "IdP ไม่รองรับ Single Logout Service",
	SAML_PROVIDER_NOT_FOUND: "ไม่พบผู้ให้บริการ SAML",
	CERT_SOURCE_MISSING:
		"samlConfig ต้องมีใบรับรองสำหรับลงนาม (cert หรือ idpMetadata.cert) หรือเอกสาร XML ของ idpMetadata.metadata",
	// SSO: provider registration and domain verification
	DOMAIN_VERIFIED: "โดเมนได้รับการยืนยันแล้ว",
	IDENTIFIER_TOO_LONG: "ตัวระบุการยืนยันยาวเกินขีดจำกัด 63 อักขระของป้ายกำกับ DNS",
	NO_PENDING_VERIFICATION: "ไม่มีการยืนยันโดเมนที่รอดำเนินการ",
	DOMAIN_VERIFICATION_FAILED:
		"ไม่สามารถยืนยันความเป็นเจ้าของโดเมนได้ โปรดลองอีกครั้งในภายหลัง",
	INVALID_DOMAIN: "โดเมนไม่ถูกต้อง",
	SSO_PROVIDER_CHANGED:
		"ผู้ให้บริการ SSO เปลี่ยนแปลงระหว่างดำเนินการตามคำขอ โปรดโหลดผู้ให้บริการใหม่แล้วลองอีกครั้ง",
	SSO_PROVIDER_MUTATION_REJECTED: "ไม่อนุญาตให้เปลี่ยนแปลงผู้ให้บริการ SSO",
	SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH:
		"เมทาดาทาของผู้ให้บริการ SAML ต้องกำหนดให้ assertion มีลายเซ็น",
	SAML_INVALID_SP_METADATA: "เมทาดาทาของผู้ให้บริการ SAML ไม่ถูกต้อง",
	// SSO: managing a provider, and what a callback sends on as `error=`
	SSO_PROVIDER_REGISTRATION_DISABLED: "การลงทะเบียนผู้ให้บริการ SSO ถูกปิดอยู่",
	SSO_PROVIDER_LIMIT_REACHED: "คุณมีผู้ให้บริการ SSO ครบจำนวนสูงสุดแล้ว",
	SSO_NOT_AN_ORGANIZATION_MEMBER: "คุณไม่ได้เป็นสมาชิกขององค์กรนี้",
	SSO_ORGANIZATION_ADMIN_REQUIRED:
		"คุณต้องเป็นเจ้าขององค์กรหรือผู้ดูแลระบบจึงจะลงทะเบียนผู้ให้บริการ SSO ได้",
	SSO_PROVIDER_ID_RESERVED: "รหัสผู้ให้บริการนี้ถูกสงวนไว้และใช้กับผู้ให้บริการ SSO ไม่ได้",
	SSO_PROVIDER_ALREADY_EXISTS: "มีผู้ให้บริการ SSO ที่ใช้รหัสผู้ให้บริการนี้อยู่แล้ว",
	SSO_PROVIDER_NOT_FOUND: "ไม่พบผู้ให้บริการ SSO",
	SSO_DOMAIN_NOT_VERIFIED: "โดเมนของผู้ให้บริการยังไม่ได้รับการยืนยัน",
	SSO_INVALID_PROVIDER: "ผู้ให้บริการ SSO ไม่ถูกต้อง",
	SSO_PROVIDER_PRIVATE_ADDRESS:
		"ผู้ให้บริการ SSO นี้อยู่ในเครือข่ายส่วนตัวและไม่สามารถใช้งานได้",
	SSO_PROVIDER_ORIGIN_NOT_ALLOWED: "ผู้ให้บริการ SSO นี้มีที่อยู่ที่ไม่อยู่ในรายการที่อยู่ที่อนุญาต",
	SSO_PROVIDER_ACCESS_DENIED: "คุณไม่มีสิทธิ์เข้าถึงผู้ให้บริการนี้",
	SSO_PROVIDER_HAS_LINKED_ACCOUNTS:
		"ไม่สามารถเปลี่ยนฟิลด์ระบุตัวตนของผู้ให้บริการ SSO ได้ขณะที่ยังมีบัญชีที่เชื่อมโยงอยู่",
	MISSING_USER_INFO: "ผู้ให้บริการข้อมูลประจำตัวไม่ได้ส่งรหัสผู้ใช้หรือที่อยู่อีเมลมา",
	SSO_PROFILE_MAPPING_FAILED: "ไม่สามารถจับคู่โปรไฟล์ SSO ได้",
	SSO_USER_RESOLUTION_FAILED: "ไม่สามารถระบุผู้ใช้ SSO ได้",
	// SIWE plugin
	SIWE_INVALID_NONCE:
		"SIWE getNonce ต้องส่งคืน nonce ตาม ERC-4361: ตัวอักษรและตัวเลข 8–250 ตัว",
	UNAUTHORIZED_SIWE_MESSAGE_MISMATCH:
		"ไม่ได้รับอนุญาต: ข้อความ SIWE ไม่ตรงกับ nonce, โดเมน, ที่อยู่ หรือ chain ID ที่คาดไว้",
	UNAUTHORIZED_INVALID_OR_EXPIRED_NONCE: "ไม่ได้รับอนุญาต: nonce ไม่ถูกต้องหรือหมดอายุ",
	UNAUTHORIZED_SIWE_MESSAGE_EXPIRED: "ไม่ได้รับอนุญาต: ข้อความ SIWE หมดอายุแล้ว",
	UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID: "ไม่ได้รับอนุญาต: ข้อความ SIWE ยังไม่มีผล",
	// DBSC plugin
	INVALID_REGISTRATION: "การลงทะเบียนเซสชันที่ผูกกับอุปกรณ์ไม่ถูกต้อง",
	SESSION_ALREADY_BOUND: "เซสชันถูกผูกกับอุปกรณ์อยู่แล้ว",
	// OpsisID plugin
	OPSISID_UNAVAILABLE: "ไม่สามารถติดต่อ OpsisID ได้หรือ OpsisID ปฏิเสธคำขอ",
	WEBHOOK_NOT_CONFIGURED: "ไม่ได้กำหนดค่าความลับของ webhook ของ OpsisID",
	INVALID_WEBHOOK_SIGNATURE: "ลายเซ็น webhook ของ OpsisID ไม่ถูกต้อง",
	// Agent auth plugin
	INVALID_REQUEST: "คำขอมีรูปแบบผิดพลาด ขาดฟิลด์ที่จำเป็น หรือประเภทพารามิเตอร์ไม่ถูกต้อง",
	INVALID_JWT: "JWT ไม่ถูกต้อง หมดอายุ หรือการตรวจสอบลายเซ็นไม่สำเร็จ",
	AGENT_REVOKED: "เอเจนต์ถูกเพิกถอนแล้ว",
	GRANT_REVOKED: "สิทธิ์ที่ให้สำหรับความสามารถถูกเพิกถอนแล้ว",
	AGENT_EXPIRED: "เซสชันของเอเจนต์หมดอายุแล้ว",
	ABSOLUTE_LIFETIME_EXCEEDED: "เอเจนต์เกินอายุการใช้งานสูงสุดแล้ว",
	AGENT_PENDING: "เอเจนต์ยังรอการอนุมัติ",
	AGENT_REJECTED: "การลงทะเบียนเอเจนต์ถูกปฏิเสธ",
	AGENT_CLAIMED: "เอเจนต์ถูกอ้างสิทธิ์แล้วและไม่ได้ใช้งานอีกต่อไป",
	AGENT_NOT_EXPIRED: "เอเจนต์ไม่ได้อยู่ในสถานะหมดอายุ",
	HOST_REVOKED: "โฮสต์ถูกเพิกถอนแล้ว",
	HOST_PENDING: "โฮสต์ยังรอการอนุมัติ",
	UNAUTHORIZED: "คุณไม่มีสิทธิ์ดำเนินการนี้",
	INTERNAL_ERROR: "เซิร์ฟเวอร์ดำเนินการตามคำขอให้เสร็จสิ้นไม่ได้",
	UNSUPPORTED_MODE: "เซิร์ฟเวอร์นี้ไม่รองรับโหมดที่ร้องขอ",
	UNSUPPORTED_ALGORITHM: "อัลกอริทึมของคีย์ไม่อยู่ในรายการที่เซิร์ฟเวอร์รองรับ",
	INVALID_CAPABILITIES: "ชื่อความสามารถที่ร้องขออย่างน้อยหนึ่งรายการไม่มีอยู่หรือถูกบล็อก",
	AGENT_EXISTS: "มีเอเจนต์ที่ลงทะเบียนด้วยคีย์สาธารณะนี้อยู่แล้ว",
	ALREADY_GRANTED: "ความสามารถที่ร้องขอทั้งหมดได้รับสิทธิ์แล้ว",
	CAPABILITY_NOT_GRANTED: "เอเจนต์ไม่มีสิทธิ์ที่ใช้งานอยู่สำหรับความสามารถนี้",
	LIMIT_EXCEEDED: "คำขอเกินขีดจำกัดของเอเจนต์สำหรับความสามารถนี้",
	CAPABILITY_BLOCKED:
		"ความสามารถที่ร้องขออย่างน้อยหนึ่งรายการถูกบล็อกโดยนโยบายของเซิร์ฟเวอร์",
	AGENT_NOT_FOUND: "ไม่พบเอเจนต์",
	HOST_NOT_FOUND: "ไม่พบโฮสต์",
	INVALID_PUBLIC_KEY: "คีย์สาธารณะไม่ถูกต้องหรือมีรูปแบบผิดพลาด",
	JWT_REPLAY: "JWT ถูกใช้ไปแล้ว",
	REQUEST_BINDING_MISMATCH: "การผูกคำขอไม่ตรงกับ JWT",
	HOST_EXPIRED: "โฮสต์หมดอายุแล้ว",
	HOST_ALREADY_LINKED: "โฮสต์เชื่อมโยงกับผู้ใช้รายอื่นอยู่แล้ว",
	HOST_KEY_PROOF_REQUIRED:
		"เอนด์พอยต์นี้ต้องใช้หลักฐานคีย์ของโฮสต์ (host-key-proof+jwt ที่ลงนามด้วยคีย์นั้น) เพื่อลงทะเบียนคีย์ของโฮสต์ กรุณาอัปเกรด @entro-auth/agent และ @entro-auth/agent-cli ซึ่งจะส่งหลักฐานดังกล่าว",
	HOST_KEY_PROOF_INVALID:
		"หลักฐานคีย์ของโฮสต์ไม่ถูกต้อง หมดอายุ ถูกใช้ซ้ำ หรือไม่ได้ผูกกับคำขอนี้",
	HOST_NOT_PENDING_ENROLLMENT: "โฮสต์ไม่ได้อยู่ในสถานะรอการลงทะเบียน",
	DYNAMIC_HOST_REGISTRATION_DISABLED:
		"การลงทะเบียนโฮสต์แบบไดนามิกถูกปิดใช้งาน เปิดใช้งานได้โดยส่ง `allowDynamicHostRegistration: true` ให้กับ `agentAuth({...})` หรือลงทะเบียนโฮสต์ล่วงหน้าผ่าน `POST /host/create` + `POST /host/enroll` ดูที่ https://entroauth.com/docs/plugins/agent-auth",
	ENROLLMENT_TOKEN_INVALID: "โทเคนสำหรับลงทะเบียนไม่ถูกต้อง",
	ENROLLMENT_TOKEN_EXPIRED: "โทเคนสำหรับลงทะเบียนหมดอายุ",
	CAPABILITY_REQUEST_NOT_FOUND: "ไม่พบคำขอความสามารถ",
	CAPABILITY_REQUEST_ALREADY_RESOLVED: "คำขอความสามารถได้รับการดำเนินการแล้ว",
	CAPABILITY_REQUEST_OWNER_MISMATCH: "คำขอความสามารถไม่ได้เป็นของผู้ใช้รายนี้",
	FRESH_SESSION_REQUIRED:
		"การดำเนินการนี้ต้องใช้เซสชันที่เพิ่งยืนยันตัวตน กรุณายืนยันตัวตนใหม่แล้วลองอีกครั้ง",
	CAPABILITY_DENIED: "คำขอความสามารถถูกปฏิเสธ",
	AGENT_LIMIT_REACHED: "ถึงจำนวนเอเจนต์ที่ใช้งานอยู่สูงสุดต่อผู้ใช้แล้ว",
	AUTONOMOUS_OWNER_REQUIRED: "เอเจนต์อัตโนมัติต้องระบุเจ้าของได้",
	CIBA_NOT_FOUND: "ไม่พบคำขอยืนยันตัวตน CIBA",
	CIBA_EXPIRED: "คำขอยืนยันตัวตน CIBA หมดอายุแล้ว",
	CIBA_ALREADY_RESOLVED: "คำขอยืนยันตัวตน CIBA ได้รับการดำเนินการแล้ว",
	CIBA_SLOW_DOWN: "ส่งคำขอตรวจสอบถี่เกินไป กรุณาชะลอลง",
	UNKNOWN_CAPABILITIES: "ไม่รู้จักชื่อความสามารถอย่างน้อยหนึ่งรายการ",
	CAPABILITY_NOT_FOUND: "ไม่มีความสามารถนี้",
	AUTH_REQUIRED_FOR_CAPABILITIES:
		"เซิร์ฟเวอร์นี้ต้องยืนยันตัวตนก่อนจึงจะแสดงรายการความสามารถได้ กรุณาเชื่อมต่อเอเจนต์ก่อน แล้วลองอีกครั้งด้วย JWT ของเอเจนต์",
	CONSTRAINT_VIOLATED: "มีการละเมิดข้อจำกัดของความสามารถอย่างน้อยหนึ่งรายการ",
	EXECUTE_NOT_CONFIGURED: "เซิร์ฟเวอร์ยังไม่ได้กำหนดค่าตัวจัดการการดำเนินการความสามารถ",
	UNKNOWN_CONSTRAINT_OPERATOR: "ข้อจำกัดมีตัวดำเนินการที่ไม่รู้จัก",
	APPROVAL_EXPIRED: "คำขออนุมัติหมดอายุแล้ว",
	WEBAUTHN_NOT_ENROLLED:
		"ยังไม่มีพาสคีย์ที่ลงทะเบียนไว้ กรุณาลงทะเบียนพาสคีย์ก่อนอนุมัติความสามารถที่ต้องมีหลักฐานว่าคุณอยู่ตรงนั้นจริง",
	WEBAUTHN_REQUIRED:
		"การอนุมัตินี้ต้องมีหลักฐานว่าคุณอยู่ตรงนั้นจริง กรุณาทำการทดสอบ WebAuthn ให้เสร็จสิ้น",
	WEBAUTHN_VERIFICATION_FAILED: "การตรวจสอบ WebAuthn ไม่สำเร็จ",

	// SAML identity provider plugin
	UNKNOWN_SERVICE_PROVIDER: "ไม่รู้จักผู้ให้บริการ SAML นี้",
	ACS_URL_NOT_ALLOWED:
		"AssertionConsumerServiceURL ไม่ได้ลงทะเบียนไว้สำหรับผู้ให้บริการนี้",
	IDP_INITIATED_NOT_ALLOWED:
		"แอปพลิเคชันนี้ไม่รับการลงชื่อเข้าใช้ที่เริ่มจากผู้ให้บริการข้อมูลประจำตัว",
	INVALID_SAML_REQUEST: "คำขอ SAML ไม่ถูกต้อง",
	UNSIGNED_SAML_REQUEST: "ผู้ให้บริการนี้ต้องการ AuthnRequest ที่ลงนามแล้ว",
	DUPLICATE_REQUEST_ID: "AuthnRequest นี้ถูกประมวลผลไปแล้ว",
	RELAY_STATE_TOO_LONG: "RelayState ยาวเกินกว่าที่อนุญาต",
	PENDING_REQUEST_NOT_FOUND: "คำขอลงชื่อเข้าใช้ SAML หมดอายุหรือถูกใช้ไปแล้ว",
	ACCOUNT_INACTIVE: "บัญชีของคุณไม่ได้ใช้งานอยู่",
	SESSION_NOT_ALLOWED: "เซสชันประเภทนี้ใช้ลงชื่อเข้าใช้แอปพลิเคชันอื่นไม่ได้",
	REAUTHENTICATION_REQUIRED: "แอปพลิเคชันนี้ต้องการให้คุณลงชื่อเข้าใช้อีกครั้ง",
	LOGOUT_NOT_SUPPORTED: "แอปพลิเคชันนี้ไม่ได้ตั้งค่าสำหรับการออกจากระบบครั้งเดียว",
	LOGOUT_STATE_NOT_FOUND: "การออกจากระบบหมดอายุหรือเสร็จสิ้นไปแล้ว",
	INVALID_RETURN_TO: "ไม่อนุญาตให้ใช้ที่อยู่สำหรับกลับมาหลังออกจากระบบนี้",
	REGISTRY_NOT_ALLOWED: "คุณไม่ได้รับอนุญาตให้จัดการผู้ให้บริการ SAML",
	INVALID_SERVICE_PROVIDER: "การกำหนดค่าผู้ให้บริการไม่ถูกต้อง",
	SERVICE_PROVIDER_EXISTS: "มีผู้ให้บริการที่ใช้ id หรือ entity ID นี้อยู่แล้ว",
	SERVICE_PROVIDER_NOT_FOUND: "ไม่พบผู้ให้บริการ",
	SERVICE_PROVIDER_IN_CODE: "ผู้ให้บริการนี้กำหนดไว้ในโค้ดและจัดการที่นี่ไม่ได้",
	INVALID_TENANT: "ผู้เช่าไม่ถูกต้อง",
	TENANT_EXISTS: "องค์กรนี้เป็นผู้เช่าอยู่แล้ว หรือคีย์ผู้เช่าถูกใช้ไปแล้ว",
	TENANT_NOT_FOUND: "ไม่พบผู้เช่า",
	TENANT_HAS_SERVICE_PROVIDERS: "ผู้เช่านี้ยังมีผู้ให้บริการอยู่ โปรดลบออกก่อน",
	TENANT_KEY_RETIRED: "คีย์ผู้เช่านี้เคยเป็นของผู้เช่าที่ถูกลบและใช้ซ้ำไม่ได้",
	INVALID_TENANT_SIGNING_KEY: "คีย์ลงนามไม่ถูกต้อง",
	TENANT_SIGNING_KEY_EXISTS: "ผู้เช่านี้มีคีย์ลงนามถัดไปอยู่แล้ว โปรดเปิดใช้งานก่อน",
	TENANT_SIGNING_KEY_NOT_FOUND: "ผู้เช่านี้ไม่มีคีย์ลงนามในสถานะนั้น",
	TENANT_SIGNING_KEY_TOO_NEW: "คีย์ลงนามถัดไปยังเผยแพร่ไม่นานพอที่จะเปิดใช้งาน",
	INVALID_SIGNING_KEY: "คีย์ลงนามไม่ถูกต้อง",
	SIGNING_KEY_EXISTS: "มีคีย์ลงนามถัดไปอยู่แล้ว โปรดเปิดใช้งานก่อน",
	SIGNING_KEY_NOT_FOUND: "ไม่มีคีย์ลงนามในสถานะนั้น",
	SIGNING_KEY_TOO_NEW: "คีย์ลงนามถัดไปยังเผยแพร่ไม่นานพอที่จะเปิดใช้งาน",
};

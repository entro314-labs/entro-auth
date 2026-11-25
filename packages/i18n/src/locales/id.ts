import type { TranslationDictionary } from "../types";

/**
 * Indonesian translations
 */
export const id: TranslationDictionary = {
	USER_NOT_FOUND: "Pengguna tidak ditemukan",
	FAILED_TO_CREATE_USER: "Gagal membuat pengguna",
	FAILED_TO_CREATE_SESSION: "Gagal membuat sesi",
	FAILED_TO_UPDATE_USER: "Gagal memperbarui pengguna",
	FAILED_TO_DELETE_USER: "Gagal menghapus pengguna",
	FAILED_TO_GET_SESSION: "Gagal mendapatkan sesi",
	INVALID_PASSWORD: "Kata sandi tidak valid",
	INVALID_EMAIL: "Alamat email tidak valid",
	INVALID_EMAIL_OR_PASSWORD: "Email atau kata sandi tidak valid",
	INVALID_USER: "Pengguna tidak valid",
	SOCIAL_ACCOUNT_ALREADY_LINKED: "Akun sosial sudah ditautkan",
	PROVIDER_NOT_FOUND: "Penyedia tidak ditemukan",
	INVALID_TOKEN: "Token tidak valid",
	TOKEN_EXPIRED: "Token sudah kedaluwarsa",
	FAILED_TO_GET_USER_INFO: "Gagal mendapatkan informasi pengguna",
	USER_EMAIL_NOT_FOUND: "Email pengguna tidak ditemukan",
	EMAIL_NOT_VERIFIED: "Email belum diverifikasi",
	PASSWORD_TOO_SHORT: "Kata sandi terlalu pendek",
	PASSWORD_TOO_LONG: "Kata sandi terlalu panjang",
	USER_ALREADY_EXISTS: "Pengguna sudah ada",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
		"Pengguna sudah ada. Gunakan email lain.",
	EMAIL_CAN_NOT_BE_UPDATED: "Email tidak dapat diperbarui",
	CREDENTIAL_ACCOUNT_NOT_FOUND: "Akun kredensial tidak ditemukan",
	SESSION_EXPIRED:
		"Sesi telah kedaluwarsa. Autentikasi ulang untuk melakukan tindakan ini.",
	FAILED_TO_UNLINK_LAST_ACCOUNT:
		"Anda tidak dapat memutuskan tautan akun terakhir Anda",
	ACCOUNT_NOT_FOUND: "Akun tidak ditemukan",
	USER_ALREADY_HAS_PASSWORD:
		"Pengguna sudah memiliki kata sandi. Berikan kata sandi tersebut untuk menghapus akun.",
	VERIFICATION_EMAIL_NOT_ENABLED: "Email verifikasi tidak diaktifkan",
	EMAIL_ALREADY_VERIFIED: "Email sudah diverifikasi",
	EMAIL_MISMATCH: "Email tidak cocok",
	SESSION_NOT_FRESH: "Sesi tidak segar",
	LINKED_ACCOUNT_ALREADY_EXISTS: "Akun yang ditautkan sudah ada",
	VALIDATION_ERROR: "Kesalahan validasi",
	MISSING_FIELD: "Kolom ini diperlukan",
	PASSWORD_ALREADY_SET: "Pengguna sudah memiliki kata sandi yang ditetapkan",
	// Email OTP plugin
	OTP_EXPIRED: "Kode telah kedaluwarsa",
	INVALID_OTP: "Kode tidak valid",
	TOO_MANY_ATTEMPTS: "Terlalu banyak percobaan",
	SEND_VERIFICATION_NOT_IMPLEMENTED: "Pengiriman email verifikasi belum diatur",
	INVALID_OTP_TYPE: "Jenis kode tidak valid",
	OTP_IS_HASHED:
		"Kode disimpan dalam bentuk hash dan tidak dapat dikembalikan sebagai teks biasa",
	CHANGE_EMAIL_WITH_OTP_DISABLED: "Perubahan email dengan kode dinonaktifkan",
	EMAIL_IS_THE_SAME: "Email sama dengan yang sekarang",
	CURRENT_EMAIL_OTP_REQUIRED:
		"Kode diperlukan untuk memverifikasi email saat ini",
	EMAIL_ALREADY_IN_USE: "Email sudah digunakan",
	OTP_VERIFICATION_FAILED: "Kode tidak dapat diverifikasi",
	// Two-factor plugin
	OTP_NOT_ENABLED: "Kode sekali pakai tidak diaktifkan",
	OTP_NOT_CONFIGURED: "Kode sekali pakai tidak tersedia",
	OTP_HAS_EXPIRED: "Kode telah kedaluwarsa",
	TOTP_NOT_ENABLED: "Aplikasi autentikator tidak diaktifkan",
	TOTP_ALREADY_ENABLED: "Aplikasi autentikator sudah diaktifkan",
	TOTP_NOT_CONFIGURED: "Aplikasi autentikator tidak tersedia",
	PASSKEY_NOT_CONFIGURED: "Passkey tidak tersedia sebagai faktor kedua",
	PASSKEY_NOT_REGISTERED: "Daftarkan passkey terlebih dahulu",
	SETUP_ALREADY_STARTED:
		"Penyiapan verifikasi dua langkah lain dimulai pada saat yang sama. Mulai lagi.",
	SECOND_FACTOR_CHANGE_IN_PROGRESS:
		"Perubahan lain pada passkey atau verifikasi dua langkah akun ini belum selesai. Coba lagi.",
	SECOND_FACTOR_CHANGE_TIMED_OUT:
		"Perubahan verifikasi dua langkah ini memakan waktu terlalu lama dan dihentikan. Periksa apakah sudah aktif, lalu mulai lagi.",
	TWO_FACTOR_NOT_ENABLED: "Verifikasi dua langkah tidak diaktifkan",
	BACKUP_CODES_NOT_ENABLED: "Kode cadangan tidak diaktifkan",
	INVALID_BACKUP_CODE: "Kode cadangan tidak valid",
	INVALID_CODE: "Kode tidak valid",
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE:
		"Terlalu banyak percobaan. Minta kode baru.",
	ACCOUNT_TEMPORARILY_LOCKED:
		"Terlalu banyak percobaan gagal. Akun Anda dikunci sementara. Coba lagi nanti.",
	INVALID_TWO_FACTOR_COOKIE: "Langkah masuk tidak lagi berlaku. Masuk lagi.",
	SECOND_FACTOR_REQUIRED:
		"Akun ini mengaktifkan verifikasi dua langkah. Konfirmasikan dengan kode dari langkah kedua.",
};

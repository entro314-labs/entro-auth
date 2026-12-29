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
	ID_TOKEN_NOT_SUPPORTED: "id_token tidak didukung",
	INVALID_ID_TOKEN_NONCE:
		"Nilai nonce id_token tidak ada, kedaluwarsa, atau tidak dikenal",
	ID_TOKEN_NONCE_NOT_ENABLED:
		"Penerbitan nonce id_token tidak diaktifkan untuk penyedia ini",
	CHANGE_EMAIL_DISABLED: "Perubahan email dinonaktifkan",
	CROSS_SITE_NAVIGATION_LOGIN_BLOCKED:
		"Proses masuk melalui navigasi lintas situs diblokir. Permintaan ini tampaknya merupakan serangan CSRF.",
	INVALID_ORIGIN: "Nilai origin tidak valid",
	INVALID_CALLBACK_URL: "callbackURL tidak valid",
	INVALID_REDIRECT_URL: "redirectURL tidak valid",
	INVALID_ERROR_CALLBACK_URL: "errorCallbackURL tidak valid",
	INVALID_NEW_USER_CALLBACK_URL: "newUserCallbackURL tidak valid",
	MISSING_OR_NULL_ORIGIN: "Origin tidak ada atau bernilai null",
	CALLBACK_URL_REQUIRED: "callbackURL wajib diisi",
	FAILED_TO_CREATE_VERIFICATION: "Tidak dapat membuat verifikasi",
	FIELD_NOT_ALLOWED: "Kolom ini tidak boleh diatur",
	ASYNC_VALIDATION_NOT_SUPPORTED: "Validasi asinkron tidak didukung",
	METHOD_NOT_ALLOWED_DEFER_SESSION_REQUIRED:
		"Metode POST mengharuskan deferSessionRefresh diaktifkan di konfigurasi sesi",
	BODY_MUST_BE_AN_OBJECT: "Isi permintaan harus berupa objek",
	TOO_MANY_REQUESTS: "Terlalu banyak permintaan. Coba lagi nanti.",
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
	FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE:
		"Gagal membatalkan tantangan dua faktor",
	SECOND_FACTOR_REQUIRED:
		"Akun ini mengaktifkan verifikasi dua langkah. Konfirmasikan dengan kode dari langkah kedua.",
	PROVIDER_NOT_LINKED:
		"Metode masuk ini belum ditautkan ke akun. Masuk dengan cara lain, lalu tautkan dari akun Anda.",
	// Organization plugin
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION:
		"Anda tidak diizinkan membuat organisasi baru",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS:
		"Anda telah mencapai jumlah maksimum organisasi",
	ORGANIZATION_ALREADY_EXISTS: "Organisasi sudah ada",
	ORGANIZATION_SLUG_ALREADY_TAKEN: "Slug organisasi sudah digunakan",
	ORGANIZATION_NOT_FOUND: "Organisasi tidak ditemukan",
	ORGANIZATION_DELETION_DISABLED: "Penghapusan organisasi dinonaktifkan",
	USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION: "Pengguna bukan anggota organisasi",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_ORGANIZATION:
		"Anda tidak diizinkan memperbarui organisasi ini",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_ORGANIZATION:
		"Anda tidak diizinkan menghapus organisasi ini",
	NO_ACTIVE_ORGANIZATION: "Tidak ada organisasi aktif",
	USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION:
		"Pengguna sudah menjadi anggota organisasi ini",
	MEMBER_NOT_FOUND: "Anggota tidak ditemukan",
	ROLE_NOT_FOUND: "Peran tidak ditemukan",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM:
		"Anda tidak diizinkan membuat tim baru",
	TEAM_ALREADY_EXISTS: "Tim sudah ada",
	TEAM_NOT_FOUND: "Tim tidak ditemukan",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
		"Anda tidak dapat meninggalkan organisasi sebagai satu-satunya pemilik",
	YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION:
		"Anda adalah satu-satunya pemilik sebuah organisasi. Konfirmasikan bahwa organisasi itu boleh ditinggalkan tanpa pemilik sebelum menghapus akun Anda",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER:
		"Anda tidak dapat meninggalkan organisasi tanpa pemilik",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER:
		"Anda tidak diizinkan menghapus anggota ini",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION:
		"Anda tidak diizinkan mengundang pengguna ke organisasi ini",
	USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
		"Pengguna sudah diundang ke organisasi ini",
	INVITATION_NOT_FOUND: "Undangan tidak ditemukan",
	YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION:
		"Anda bukan penerima undangan ini",
	EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
		"Verifikasi email diperlukan sebelum menerima atau menolak undangan",
	EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
		"Verifikasi email diperlukan untuk melihat atau menampilkan daftar undangan bagi email sesi",
	YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION:
		"Anda tidak diizinkan membatalkan undangan ini",
	YOU_ARE_NOT_ALLOWED_TO_LIST_INVITATIONS:
		"Anda tidak diizinkan melihat daftar undangan organisasi ini",
	INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION:
		"Pengundang bukan lagi anggota organisasi",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE:
		"Anda tidak diizinkan mengundang pengguna dengan peran ini",
	FAILED_TO_RETRIEVE_INVITATION: "Gagal mengambil undangan",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS:
		"Anda telah mencapai jumlah maksimum tim",
	UNABLE_TO_REMOVE_LAST_TEAM: "Tidak dapat menghapus tim terakhir",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER:
		"Anda tidak diizinkan memperbarui anggota ini",
	ORGANIZATION_MEMBERSHIP_LIMIT_REACHED:
		"Batas keanggotaan organisasi telah tercapai",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION:
		"Anda tidak diizinkan membuat tim di organisasi ini",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_TEAMS_IN_THIS_ORGANIZATION:
		"Anda tidak diizinkan menghapus tim di organisasi ini",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_TEAM:
		"Anda tidak diizinkan memperbarui tim ini",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_TEAM:
		"Anda tidak diizinkan menghapus tim ini",
	INVITATION_LIMIT_REACHED: "Batas undangan telah tercapai",
	INVITATION_EMAIL_NOT_SENT:
		"Email undangan tidak dapat dikirim, sehingga tidak ada yang diundang",
	TEAM_MEMBER_LIMIT_REACHED: "Batas anggota tim telah tercapai",
	USER_IS_NOT_A_MEMBER_OF_THE_TEAM: "Pengguna bukan anggota tim",
	YOU_CAN_NOT_ACCESS_THE_MEMBERS_OF_THIS_TEAM:
		"Anda tidak diizinkan melihat daftar anggota tim ini",
	YOU_DO_NOT_HAVE_AN_ACTIVE_TEAM: "Anda tidak memiliki tim aktif",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM_MEMBER:
		"Anda tidak diizinkan membuat anggota baru",
	YOU_ARE_NOT_ALLOWED_TO_REMOVE_A_TEAM_MEMBER:
		"Anda tidak diizinkan menghapus anggota tim",
	YOU_ARE_NOT_ALLOWED_TO_ACCESS_THIS_ORGANIZATION:
		"Anda tidak diizinkan mengakses organisasi ini sebagai pemilik",
	YOU_ARE_NOT_A_MEMBER_OF_THIS_ORGANIZATION:
		"Anda bukan anggota organisasi ini",
	MISSING_AC_INSTANCE:
		"Kontrol Akses Dinamis memerlukan instance ac yang telah ditentukan sebelumnya pada plugin autentikasi server. Baca log server untuk informasi selengkapnya",
	YOU_MUST_BE_IN_AN_ORGANIZATION_TO_CREATE_A_ROLE:
		"Anda harus berada dalam organisasi untuk membuat peran",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_ROLE: "Anda tidak diizinkan membuat peran",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_A_ROLE:
		"Anda tidak diizinkan memperbarui peran",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_A_ROLE: "Anda tidak diizinkan menghapus peran",
	YOU_ARE_NOT_ALLOWED_TO_READ_A_ROLE: "Anda tidak diizinkan membaca peran",
	YOU_ARE_NOT_ALLOWED_TO_LIST_A_ROLE:
		"Anda tidak diizinkan melihat daftar peran",
	YOU_ARE_NOT_ALLOWED_TO_GET_A_ROLE: "Anda tidak diizinkan mendapatkan peran",
	TOO_MANY_ROLES: "Organisasi ini memiliki terlalu banyak peran",
	TOO_MANY_MEMBER_ROLES: "Anggota memiliki terlalu banyak peran",
	PERMISSION_CHECK_LIMIT_EXCEEDED:
		"Terlalu banyak izin diminta dalam satu pemeriksaan",
	INVALID_PERMISSION_REQUEST: "Permintaan pemeriksaan izin tidak valid",
	INVALID_RESOURCE:
		"Izin yang diberikan menyertakan sumber daya yang tidak valid",
	ROLE_NAME_IS_ALREADY_TAKEN: "Nama peran tersebut sudah digunakan",
	INVALID_ROLE_NAME: "Nama peran tidak valid",
	CANNOT_DELETE_A_PRE_DEFINED_ROLE:
		"Tidak dapat menghapus peran yang sudah ditentukan sebelumnya",
	ROLE_IS_ASSIGNED_TO_MEMBERS:
		"Tidak dapat menghapus peran yang ditetapkan ke anggota. Tetapkan peran lain untuk anggota tersebut terlebih dahulu",
	INVALID_TEAM_ID: "ID tim berisi karakter yang dicadangkan",
	// Admin plugin
	YOU_CANNOT_BAN_YOURSELF: "Anda tidak dapat memblokir diri sendiri",
	YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE:
		"Anda tidak diizinkan mengubah peran pengguna",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_USERS: "Anda tidak diizinkan membuat pengguna",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS:
		"Anda tidak diizinkan melihat daftar pengguna",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS_SESSIONS:
		"Anda tidak diizinkan melihat daftar sesi pengguna",
	YOU_ARE_NOT_ALLOWED_TO_BAN_USERS: "Anda tidak diizinkan memblokir pengguna",
	YOU_ARE_NOT_ALLOWED_TO_IMPERSONATE_USERS:
		"Anda tidak diizinkan menyamar sebagai pengguna",
	YOU_ARE_NOT_ALLOWED_TO_REVOKE_USERS_SESSIONS:
		"Anda tidak diizinkan mencabut sesi pengguna",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_USERS:
		"Anda tidak diizinkan menghapus pengguna",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PASSWORD:
		"Anda tidak diizinkan mengatur kata sandi pengguna",
	BANNED_USER: "Anda telah diblokir dari aplikasi ini",
	YOU_ARE_NOT_ALLOWED_TO_GET_USER:
		"Anda tidak diizinkan mendapatkan data pengguna",
	NO_DATA_TO_UPDATE: "Tidak ada data untuk diperbarui",
	TWO_FACTOR_CLAIM_CANNOT_BE_UPDATED:
		"Kunci verifikasi dua langkah sebuah akun tidak dapat diatur",
	TWO_FACTOR_ENABLED_MUST_BE_A_BOOLEAN:
		"twoFactorEnabled harus bernilai true atau false",
	TWO_FACTOR_NEEDS_A_SECOND_STEP:
		"Akun ini tidak memiliki cara untuk melakukan langkah kedua. Verifikasi dua langkah diaktifkan oleh akun itu sendiri, atau memerlukan kode yang dikirim atau passkey.",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_USERS:
		"Anda tidak diizinkan memperbarui pengguna",
	YOU_CANNOT_REMOVE_YOURSELF: "Anda tidak dapat menghapus diri sendiri",
	YOU_ARE_NOT_ALLOWED_TO_SET_NON_EXISTENT_VALUE:
		"Anda tidak diizinkan menetapkan nilai peran yang tidak ada",
	YOU_CANNOT_IMPERSONATE_ADMINS: "Anda tidak dapat menyamar sebagai admin",
	INVALID_ROLE_TYPE: "Jenis peran tidak valid",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_EMAIL:
		"Anda tidak diizinkan memperbarui email pengguna",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PHONE_NUMBER:
		"Anda tidak diizinkan memperbarui nomor telepon pengguna",
	PASSWORD_CANNOT_BE_UPDATED_VIA_UPDATE_USER:
		"Kata sandi tidak dapat diperbarui melalui update-user. Gunakan endpoint set-user-password sebagai gantinya",
	USER_ID_CANNOT_BE_UPDATED: "ID pengguna tidak dapat diperbarui",
	// Phone number plugin
	INVALID_PHONE_NUMBER: "Nomor telepon tidak valid",
	PHONE_NUMBER_EXIST: "Nomor telepon sudah ada",
	PHONE_NUMBER_NOT_EXIST: "Nomor telepon belum terdaftar",
	INVALID_PHONE_NUMBER_OR_PASSWORD: "Nomor telepon atau kata sandi tidak valid",
	UNEXPECTED_ERROR: "Kesalahan tak terduga",
	OTP_NOT_FOUND: "OTP tidak ditemukan",
	PHONE_NUMBER_NOT_VERIFIED: "Nomor telepon belum diverifikasi",
	PHONE_NUMBER_PENDING_VERIFICATION:
		"Nomor telepon memerlukan bukti kepemilikan akun",
	PHONE_NUMBER_CANNOT_BE_UPDATED: "Nomor telepon tidak dapat diperbarui",
	PHONE_NUMBER_CANNOT_BE_SET:
		"Nomor telepon hanya dapat ditetapkan dengan memverifikasinya",
	SEND_OTP_NOT_IMPLEMENTED: "sendOTP belum diimplementasikan",
	// Username plugin
	INVALID_USERNAME_OR_PASSWORD: "Nama pengguna atau kata sandi tidak valid",
	USERNAME_IS_ALREADY_TAKEN: "Nama pengguna sudah digunakan. Coba yang lain.",
	USERNAME_TOO_SHORT: "Nama pengguna terlalu pendek",
	USERNAME_TOO_LONG: "Nama pengguna terlalu panjang",
	INVALID_USERNAME: "Nama pengguna tidak valid",
	INVALID_DISPLAY_USERNAME: "Nama pengguna tampilan tidak valid",
	USERNAME_IS_IMMUTABLE: "Nama pengguna tidak dapat diperbarui",
	// Waitlist plugin
	INVITATION_REQUIRED: "Undangan diperlukan untuk mendaftar",
	INVALID_INVITATION: "Undangan tidak valid atau sudah kedaluwarsa",
	NOT_ALLOWED_TO_MANAGE_WAITLIST:
		"Anda tidak diizinkan mengelola daftar tunggu",
	// Audit log plugin
	NOT_ALLOWED_TO_READ_AUDIT_LOG:
		"Anda tidak diizinkan membaca entri log audit ini",
	// Passkey plugin
	ORIGIN_NOT_CONFIGURED:
		"Origin passkey belum dikonfigurasi. Atur opsi `origin` pada plugin passkey atau konfigurasikan `baseURL`.",
	CHALLENGE_NOT_FOUND: "Challenge tidak ditemukan",
	SIGN_IN_DISABLED: "Masuk hanya dengan passkey dinonaktifkan",
	SETUP_NOT_STARTED:
		"Tidak ada penyiapan verifikasi dua langkah dengan passkey yang menunggu untuk diselesaikan.",
	USER_VERIFICATION_REQUIRED:
		"Akun ini mengaktifkan verifikasi dua langkah. Masuk dengan kata sandi Anda, atau dengan passkey yang memeriksa PIN, sidik jari, atau wajah Anda.",
	PASSKEY_REMOVAL_PENDING:
		"Sebuah passkey akun ini sedang dihapus, dan basis data belum mengonfirmasinya. Passkey tersebut tidak lagi dihitung sebagai passkey akun. Minta penghapusan itu lagi; tidak ada passkey lain yang dapat dihapus sampai penghapusan itu selesai.",
	PASSKEY_NOT_REMOVED: "Passkey tidak dapat dihapus. Tidak ada yang diubah.",
	ONLY_SECOND_FACTOR:
		"Passkey ini adalah satu-satunya faktor kedua akun. Tambahkan yang lain, atau nonaktifkan verifikasi dua langkah, sebelum menghapusnya.",
	YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY:
		"Anda tidak diizinkan mendaftarkan passkey ini",
	FAILED_TO_VERIFY_REGISTRATION: "Gagal memverifikasi pendaftaran",
	PASSKEY_NOT_FOUND: "Passkey tidak ditemukan",
	AUTHENTICATION_FAILED: "Autentikasi gagal",
	UNABLE_TO_CREATE_SESSION: "Tidak dapat membuat sesi",
	FAILED_TO_UPDATE_PASSKEY: "Gagal memperbarui passkey",
	PREVIOUSLY_REGISTERED: "Sudah terdaftar sebelumnya",
	REGISTRATION_CANCELLED: "Pendaftaran dibatalkan",
	AUTH_CANCELLED: "Autentikasi dibatalkan",
	UNKNOWN_ERROR: "Terjadi kesalahan",
	SESSION_REQUIRED: "Pendaftaran passkey memerlukan sesi yang terautentikasi",
	RESOLVE_USER_REQUIRED:
		"Pendaftaran passkey memerlukan sesi yang terautentikasi atau callback resolveUser jika requireSession bernilai false",
	RESOLVED_USER_INVALID: "Pengguna yang diperoleh tidak valid",
	// Anonymous plugin
	INVALID_EMAIL_FORMAT: "Email tidak dibuat dalam format yang valid",
	COULD_NOT_CREATE_SESSION: "Tidak dapat membuat sesi",
	ANONYMOUS_USERS_CANNOT_SIGN_IN_AGAIN_ANONYMOUSLY:
		"Pengguna anonim tidak dapat masuk lagi secara anonim",
	FAILED_TO_DELETE_ANONYMOUS_USER: "Gagal menghapus pengguna anonim",
	FAILED_TO_DELETE_ANONYMOUS_USER_SESSIONS:
		"Gagal menghapus sesi pengguna anonim",
	USER_IS_NOT_ANONYMOUS: "Pengguna bukan pengguna anonim",
	DELETE_ANONYMOUS_USER_DISABLED: "Penghapusan pengguna anonim dinonaktifkan",
	// Multi-session plugin
	INVALID_SESSION_TOKEN: "Token sesi tidak valid",
	// Generic OAuth plugin
	INVALID_OAUTH_CONFIGURATION: "Konfigurasi OAuth tidak valid",
	TOKEN_URL_NOT_FOUND:
		"Konfigurasi OAuth tidak valid. URL token tidak ditemukan.",
	PUSHED_AUTHORIZATION_REQUEST_FAILED:
		"Permintaan otorisasi (pushed authorization request) gagal",
	USER_INFO_SUBJECT_MISMATCH:
		"Respons UserInfo dan token ID merujuk ke pengguna yang berbeda",
	// Device authorization plugin
	INVALID_DEVICE_CODE: "Kode perangkat tidak valid",
	EXPIRED_DEVICE_CODE: "Kode perangkat telah kedaluwarsa",
	EXPIRED_USER_CODE: "Kode pengguna telah kedaluwarsa",
	AUTHORIZATION_PENDING: "Menunggu otorisasi",
	ACCESS_DENIED: "Akses ditolak",
	INVALID_USER_CODE: "Kode pengguna tidak valid",
	DEVICE_CODE_ALREADY_PROCESSED: "Kode perangkat sudah diproses",
	DEVICE_CODE_NOT_CLAIMED:
		"Kode perangkat belum diklaim oleh sesi yang memverifikasi; panggil `GET /device` dengan `user_code` saat sudah masuk sebelum menyetujui atau menolak",
	POLLING_TOO_FREQUENTLY: "Polling terlalu sering",
	INVALID_DEVICE_CODE_STATUS: "Status kode perangkat tidak valid",
	AUTHENTICATION_REQUIRED: "Autentikasi diperlukan",
	// Captcha plugin
	VERIFICATION_FAILED: "Verifikasi CAPTCHA gagal",
	MISSING_RESPONSE: "Respons CAPTCHA tidak ada",
	// OAuth popup plugin
	POPUP_SIGN_IN_FAILED: "Masuk melalui popup gagal",
	POPUP_BLOCKED: "Popup masuk diblokir oleh browser",
	POPUP_CLOSED: "Popup masuk ditutup sebelum selesai",
	POPUP_TIMEOUT: "Waktu tunggu popup masuk habis",
	// Have I Been Pwned plugin
	PASSWORD_COMPROMISED:
		"Kata sandi yang Anda masukkan telah bocor. Pilih kata sandi lain.",
	// API key plugin
	INVALID_METADATA_TYPE: "metadata harus berupa objek atau undefined",
	REFILL_AMOUNT_AND_INTERVAL_REQUIRED:
		"refillAmount wajib diisi jika refillInterval diberikan",
	REFILL_INTERVAL_AND_AMOUNT_REQUIRED:
		"refillInterval wajib diisi jika refillAmount diberikan",
	USER_BANNED: "Pengguna diblokir",
	UNAUTHORIZED_SESSION: "Sesi tidak diotorisasi atau tidak valid",
	KEY_NOT_FOUND: "Kunci API tidak ditemukan",
	KEY_DISABLED: "Kunci API dinonaktifkan",
	KEY_EXPIRED: "Kunci API telah kedaluwarsa",
	USAGE_EXCEEDED: "Kunci API telah mencapai batas penggunaannya",
	KEY_NOT_RECOVERABLE: "Kunci API tidak dapat dipulihkan",
	EXPIRES_IN_IS_TOO_SMALL:
		"expiresIn lebih kecil dari nilai minimum yang telah ditentukan.",
	EXPIRES_IN_IS_TOO_LARGE:
		"expiresIn lebih besar dari nilai maksimum yang telah ditentukan.",
	INVALID_REMAINING: "Nilai remaining terlalu besar atau terlalu kecil.",
	INVALID_PREFIX_LENGTH: "Panjang prefiks terlalu besar atau terlalu kecil.",
	INVALID_NAME_LENGTH: "Panjang nama terlalu besar atau terlalu kecil.",
	METADATA_DISABLED: "metadata dinonaktifkan.",
	RATE_LIMIT_EXCEEDED: "Batas permintaan terlampaui.",
	RATE_LIMITED: "Batas permintaan terlampaui.",
	NO_VALUES_TO_UPDATE: "Tidak ada nilai untuk diperbarui.",
	KEY_DISABLED_EXPIRATION:
		"Nilai kedaluwarsa kustom untuk kunci dinonaktifkan.",
	INVALID_API_KEY: "Kunci API tidak valid.",
	INVALID_USER_ID_FROM_API_KEY: "ID pengguna dari kunci API tidak valid.",
	INVALID_REFERENCE_ID_FROM_API_KEY: "ID referensi dari kunci API tidak valid.",
	INVALID_API_KEY_GETTER_RETURN_TYPE:
		"Getter kunci API mengembalikan jenis kunci yang tidak valid. Seharusnya string.",
	SERVER_ONLY_PROPERTY:
		"Properti yang Anda coba atur hanya dapat diatur dari instance autentikasi server.",
	FAILED_TO_UPDATE_API_KEY: "Gagal memperbarui kunci API",
	NAME_REQUIRED: "Nama kunci API wajib diisi.",
	ORGANIZATION_ID_REQUIRED:
		"ID organisasi wajib diisi untuk kunci API milik organisasi.",
	USER_NOT_MEMBER_OF_ORGANIZATION:
		"Anda bukan anggota organisasi yang memiliki kunci API ini.",
	INSUFFICIENT_API_KEY_PERMISSIONS:
		"Anda tidak diizinkan melakukan tindakan ini pada kunci API organisasi.",
	NO_DEFAULT_API_KEY_CONFIGURATION_FOUND:
		"Konfigurasi api-key default tidak ditemukan.",
	ORGANIZATION_PLUGIN_REQUIRED:
		"Plugin organisasi diperlukan untuk kunci API milik organisasi. Instal dan konfigurasikan plugin organisasi.",
	// CIBA plugin
	INVALID_SCOPE: "Scope yang diminta harus menyertakan 'openid'",
	RESOURCE_DROPS_OPENID:
		"Sumber daya yang diminta tidak mengizinkan scope 'openid'",
	UNAPPROVED_RESOURCE:
		"Sumber daya yang diminta tidak disetujui untuk permintaan ini",
	INVALID_BINDING_MESSAGE: "binding_message harus berupa teks biasa",
	UNKNOWN_USER_ID: "Pengguna yang diidentifikasi oleh hint tidak ditemukan",
	EXACTLY_ONE_HINT:
		"Tepat satu dari login_hint, id_token_hint, atau login_hint_token wajib diisi",
	UNSUPPORTED_HINT: "Hanya login_hint yang didukung",
	UNSUPPORTED_DELIVERY_MODE:
		"Klien tidak terdaftar untuk mode pengiriman yang didukung server ini",
	NOTIFICATION_TOKEN_REQUIRED:
		"client_notification_token wajib diisi untuk pengiriman ping",
	INVALID_AUTH_REQ_ID: "auth_req_id tidak valid atau sudah digunakan",
	EXPIRED_AUTH_REQ_ID: "auth_req_id telah kedaluwarsa",
	UNKNOWN_REQUEST:
		"Permintaan masuk ini tidak valid, telah kedaluwarsa, atau dikirim ke akun lain",
	SCOPE_NOT_REQUESTED:
		"Scope yang disetujui harus termasuk dalam scope yang diminta",
	INVALID_AUTHORIZATION_DETAILS:
		"authorization_details salah format, jenisnya tidak didukung, atau tidak valid untuk jenisnya",
	AUTHORIZATION_DETAILS_ON_POLL:
		"authorization_details tidak diterima saat melakukan polling ke endpoint token",
	INVALID_ACTOR:
		"Aktor untuk permintaan ini bukan claim act RFC 8693 yang valid",
	UNSUPPORTED_ACR:
		'acr, atau "0" jika tidak ada yang dinyatakan, tidak ada dalam acrValuesSupported penyedia',
	// SSO plugin
	SINGLE_LOGOUT_NOT_ENABLED: "Single Logout tidak diaktifkan",
	INVALID_LOGOUT_RESPONSE: "LogoutResponse tidak valid",
	INVALID_LOGOUT_REQUEST: "LogoutRequest tidak valid",
	LOGOUT_FAILED_AT_IDP: "Proses keluar gagal di IdP",
	IDP_SLO_NOT_SUPPORTED: "IdP tidak mendukung Single Logout Service",
	SAML_PROVIDER_NOT_FOUND: "Penyedia SAML tidak ditemukan",
	CERT_SOURCE_MISSING:
		"samlConfig memerlukan sertifikat penandatanganan (cert atau idpMetadata.cert) atau dokumen XML idpMetadata.metadata.",
	// SSO: provider registration and domain verification
	DOMAIN_VERIFIED: "Domain sudah diverifikasi",
	IDENTIFIER_TOO_LONG:
		"Pengenal verifikasi melebihi batas label DNS sebanyak 63 karakter",
	NO_PENDING_VERIFICATION: "Tidak ada verifikasi domain yang tertunda",
	DOMAIN_VERIFICATION_FAILED:
		"Kepemilikan domain tidak dapat diverifikasi. Coba lagi nanti",
	INVALID_DOMAIN: "Domain tidak valid",
	SSO_PROVIDER_CHANGED:
		"Penyedia SSO berubah saat permintaan sedang diproses. Muat ulang penyedia lalu coba lagi",
	SSO_PROVIDER_MUTATION_REJECTED: "Perubahan penyedia SSO tidak diizinkan",
	SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH:
		"Metadata penyedia layanan SAML harus mewajibkan asersi yang ditandatangani",
	SAML_INVALID_SP_METADATA: "Metadata penyedia layanan SAML tidak valid",
	// SSO: managing a provider, and what a callback sends on as `error=`
	SSO_PROVIDER_REGISTRATION_DISABLED: "Pendaftaran penyedia SSO dinonaktifkan",
	SSO_PROVIDER_LIMIT_REACHED:
		"Anda telah mencapai jumlah maksimum penyedia SSO",
	SSO_NOT_AN_ORGANIZATION_MEMBER: "Anda bukan anggota organisasi ini",
	SSO_ORGANIZATION_ADMIN_REQUIRED:
		"Anda harus menjadi pemilik atau admin organisasi untuk mendaftarkan penyedia SSO",
	SSO_PROVIDER_ID_RESERVED:
		"ID penyedia ini dicadangkan dan tidak dapat digunakan untuk penyedia SSO",
	SSO_PROVIDER_ALREADY_EXISTS: "Penyedia SSO dengan ID penyedia ini sudah ada",
	SSO_PROVIDER_NOT_FOUND: "Penyedia SSO tidak ditemukan",
	SSO_DOMAIN_NOT_VERIFIED: "Domain penyedia belum diverifikasi",
	SSO_INVALID_PROVIDER: "Penyedia SSO tidak valid",
	SSO_PROVIDER_PRIVATE_ADDRESS:
		"Penyedia SSO ini berada di jaringan privat dan tidak dapat digunakan",
	SSO_PROVIDER_ORIGIN_NOT_ALLOWED:
		"Penyedia SSO ini memiliki alamat yang tidak ada dalam daftar alamat yang diizinkan",
	SSO_PROVIDER_ACCESS_DENIED: "Anda tidak memiliki akses ke penyedia ini",
	SSO_PROVIDER_HAS_LINKED_ACCOUNTS:
		"Kolom identitas penyedia SSO tidak dapat diubah selama masih ada akun yang tertaut",
	MISSING_USER_INFO:
		"Penyedia identitas tidak mengirimkan ID pengguna atau alamat email",
	SSO_PROFILE_MAPPING_FAILED: "Profil SSO tidak dapat dipetakan",
	SSO_USER_RESOLUTION_FAILED: "Pengguna SSO tidak dapat ditentukan",
	// SIWE plugin
	SIWE_INVALID_NONCE:
		"SIWE getNonce harus mengembalikan nonce ERC-4361: 8–250 karakter alfanumerik.",
	UNAUTHORIZED_SIWE_MESSAGE_MISMATCH:
		"Tidak sah: pesan SIWE tidak cocok dengan nonce, domain, alamat, atau ID chain yang diharapkan",
	UNAUTHORIZED_INVALID_OR_EXPIRED_NONCE:
		"Tidak sah: nonce tidak valid atau kedaluwarsa",
	UNAUTHORIZED_SIWE_MESSAGE_EXPIRED: "Tidak sah: pesan SIWE telah kedaluwarsa",
	UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID:
		"Tidak sah: pesan SIWE belum berlaku",
	// DBSC plugin
	INVALID_REGISTRATION: "Pendaftaran sesi terikat perangkat tidak valid",
	SESSION_ALREADY_BOUND: "Sesi sudah terikat ke perangkat",
	// OpsisID plugin
	OPSISID_UNAVAILABLE: "OpsisID tidak dapat dihubungi atau menolak permintaan",
	WEBHOOK_NOT_CONFIGURED:
		"Tidak ada rahasia webhook OpsisID yang dikonfigurasi",
	INVALID_WEBHOOK_SIGNATURE: "Tanda tangan webhook OpsisID tidak valid",
	// Agent auth plugin
	INVALID_REQUEST:
		"Permintaan salah format, tidak memiliki bidang wajib, atau tipe parameternya tidak valid",
	INVALID_JWT:
		"JWT tidak valid, sudah kedaluwarsa, atau verifikasi tanda tangannya gagal",
	AGENT_REVOKED: "Agen telah dicabut",
	GRANT_REVOKED: "Pemberian izin kapabilitas telah dicabut",
	AGENT_EXPIRED: "Sesi agen sudah kedaluwarsa",
	ABSOLUTE_LIFETIME_EXCEEDED: "Masa hidup maksimum agen telah habis",
	AGENT_PENDING: "Agen masih menunggu persetujuan",
	AGENT_REJECTED: "Pendaftaran agen ditolak",
	AGENT_CLAIMED: "Agen telah diklaim dan tidak lagi aktif",
	AGENT_NOT_EXPIRED: "Agen tidak dalam status kedaluwarsa",
	HOST_REVOKED: "Host telah dicabut",
	HOST_PENDING: "Host masih menunggu persetujuan",
	UNAUTHORIZED: "Anda tidak diizinkan melakukan tindakan ini",
	INTERNAL_ERROR: "Server tidak dapat menyelesaikan permintaan",
	UNSUPPORTED_MODE: "Mode yang diminta tidak didukung oleh server ini",
	UNSUPPORTED_ALGORITHM:
		"Algoritma kunci tidak termasuk dalam daftar yang didukung server",
	INVALID_CAPABILITIES:
		"Satu atau beberapa nama kapabilitas yang diminta tidak ada atau diblokir",
	AGENT_EXISTS: "Agen dengan kunci publik ini sudah terdaftar",
	ALREADY_GRANTED: "Semua kapabilitas yang diminta sudah diberikan",
	CAPABILITY_NOT_GRANTED:
		"Agen tidak memiliki izin aktif untuk kapabilitas ini",
	LIMIT_EXCEEDED: "Permintaan melebihi batas agen untuk kapabilitas ini",
	CAPABILITY_BLOCKED:
		"Satu atau beberapa kapabilitas yang diminta diblokir oleh kebijakan server",
	AGENT_NOT_FOUND: "Agen tidak ditemukan",
	HOST_NOT_FOUND: "Host tidak ditemukan",
	INVALID_PUBLIC_KEY: "Kunci publik tidak valid atau salah format",
	JWT_REPLAY: "JWT sudah pernah digunakan",
	REQUEST_BINDING_MISMATCH: "Pengikatan permintaan tidak cocok dengan JWT",
	HOST_EXPIRED: "Host sudah kedaluwarsa",
	HOST_ALREADY_LINKED: "Host sudah ditautkan ke pengguna lain",
	HOST_KEY_PROOF_REQUIRED:
		"Endpoint ini memerlukan bukti kunci host (host-key-proof+jwt yang ditandatangani oleh kunci tersebut) untuk mendaftarkan kunci host. Tingkatkan @entro-auth/agent dan @entro-auth/agent-cli, yang mengirimkan bukti tersebut.",
	HOST_KEY_PROOF_INVALID:
		"Bukti kunci host tidak valid, kedaluwarsa, dikirim ulang, atau tidak terikat pada permintaan ini",
	HOST_NOT_PENDING_ENROLLMENT: "Host tidak dalam status menunggu enrolmen",
	DYNAMIC_HOST_REGISTRATION_DISABLED:
		"Pendaftaran host dinamis dinonaktifkan. Aktifkan dengan meneruskan `allowDynamicHostRegistration: true` ke `agentAuth({...})`, atau enrol host Anda terlebih dahulu melalui `POST /host/create` + `POST /host/enroll`. Lihat https://entroauth.com/docs/plugins/agent-auth",
	ENROLLMENT_TOKEN_INVALID: "Token enrolmen tidak valid",
	ENROLLMENT_TOKEN_EXPIRED: "Token enrolmen sudah kedaluwarsa",
	CAPABILITY_REQUEST_NOT_FOUND: "Permintaan kapabilitas tidak ditemukan",
	CAPABILITY_REQUEST_ALREADY_RESOLVED: "Permintaan kapabilitas sudah diproses",
	CAPABILITY_REQUEST_OWNER_MISMATCH:
		"Permintaan kapabilitas bukan milik pengguna ini",
	FRESH_SESSION_REQUIRED:
		"Operasi ini memerlukan sesi autentikasi yang masih baru. Lakukan autentikasi ulang dan coba lagi.",
	CAPABILITY_DENIED: "Permintaan kapabilitas ditolak",
	AGENT_LIMIT_REACHED: "Jumlah maksimum agen aktif per pengguna telah tercapai",
	AUTONOMOUS_OWNER_REQUIRED:
		"Agen otonom memerlukan pemilik yang dapat ditentukan",
	CIBA_NOT_FOUND: "Permintaan autentikasi CIBA tidak ditemukan",
	CIBA_EXPIRED: "Permintaan autentikasi CIBA sudah kedaluwarsa",
	CIBA_ALREADY_RESOLVED: "Permintaan autentikasi CIBA sudah diproses",
	CIBA_SLOW_DOWN: "Polling terlalu sering, perlambat",
	UNKNOWN_CAPABILITIES: "Satu atau beberapa nama kapabilitas tidak dikenali",
	CAPABILITY_NOT_FOUND: "Kapabilitas tidak ada",
	AUTH_REQUIRED_FOR_CAPABILITIES:
		"Server ini memerlukan autentikasi untuk menampilkan daftar kapabilitas. Hubungkan agen terlebih dahulu, lalu coba lagi dengan JWT agen.",
	CONSTRAINT_VIOLATED: "Satu atau beberapa batasan kapabilitas dilanggar",
	EXECUTE_NOT_CONFIGURED:
		"Server belum mengonfigurasi handler eksekusi kapabilitas",
	UNKNOWN_CONSTRAINT_OPERATOR: "Batasan berisi operator yang tidak dikenali",
	APPROVAL_EXPIRED: "Permintaan persetujuan sudah kedaluwarsa",
	WEBAUTHN_NOT_ENROLLED:
		"Belum ada passkey yang terdaftar. Daftarkan passkey sebelum menyetujui kapabilitas yang memerlukan bukti kehadiran fisik.",
	WEBAUTHN_REQUIRED:
		"Persetujuan ini memerlukan bukti kehadiran fisik. Selesaikan tantangan WebAuthn.",
	WEBAUTHN_VERIFICATION_FAILED: "Verifikasi WebAuthn gagal",

	// SAML identity provider plugin
	UNKNOWN_SERVICE_PROVIDER: "Penyedia layanan SAML tidak dikenal",
	ACS_URL_NOT_ALLOWED:
		"AssertionConsumerServiceURL tidak terdaftar untuk penyedia layanan ini",
	IDP_INITIATED_NOT_ALLOWED:
		"Aplikasi ini tidak menerima masuk yang dimulai dari penyedia identitas",
	INVALID_SAML_REQUEST: "Permintaan SAML tidak valid",
	UNSIGNED_SAML_REQUEST:
		"Penyedia layanan ini mewajibkan AuthnRequest yang ditandatangani",
	DUPLICATE_REQUEST_ID: "AuthnRequest ini sudah diproses",
	RELAY_STATE_TOO_LONG: "RelayState melebihi panjang yang diizinkan",
	PENDING_REQUEST_NOT_FOUND:
		"Permintaan masuk SAML telah kedaluwarsa atau sudah digunakan",
	ACCOUNT_INACTIVE: "Akun Anda tidak aktif",
	SESSION_NOT_ALLOWED:
		"Jenis sesi ini tidak dapat digunakan untuk masuk ke aplikasi lain",
	REAUTHENTICATION_REQUIRED: "Aplikasi ini mengharuskan Anda masuk kembali",
	LOGOUT_NOT_SUPPORTED: "Aplikasi ini tidak disiapkan untuk single logout",
	LOGOUT_STATE_NOT_FOUND: "Proses keluar telah kedaluwarsa atau sudah selesai",
	INVALID_RETURN_TO: "Alamat kembali setelah keluar tidak diizinkan",
	REGISTRY_NOT_ALLOWED: "Anda tidak diizinkan mengelola penyedia layanan SAML",
	INVALID_SERVICE_PROVIDER: "Konfigurasi penyedia layanan tidak valid",
	SERVICE_PROVIDER_EXISTS:
		"Penyedia layanan dengan id atau entity ID ini sudah ada",
	SERVICE_PROVIDER_NOT_FOUND: "Penyedia layanan tidak ditemukan",
	SERVICE_PROVIDER_IN_CODE:
		"Penyedia layanan ini didefinisikan dalam kode dan tidak dapat dikelola di sini",
	INVALID_TENANT: "Tenant tidak valid",
	TENANT_EXISTS:
		"Organisasi ini sudah menjadi tenant, atau kunci tenant sudah dipakai",
	TENANT_NOT_FOUND: "Tenant tidak ditemukan",
	TENANT_HAS_SERVICE_PROVIDERS:
		"Tenant ini masih memiliki penyedia layanan; hapus terlebih dahulu",
	TENANT_KEY_RETIRED:
		"Kunci tenant ini milik tenant yang telah dihapus dan tidak dapat digunakan lagi",
	INVALID_TENANT_SIGNING_KEY: "Kunci penandatanganan tidak valid",
	TENANT_SIGNING_KEY_EXISTS:
		"Tenant ini sudah memiliki kunci penandatanganan berikutnya; aktifkan terlebih dahulu",
	TENANT_SIGNING_KEY_NOT_FOUND:
		"Tenant ini tidak memiliki kunci penandatanganan dalam keadaan tersebut",
	TENANT_SIGNING_KEY_TOO_NEW:
		"Kunci penandatanganan berikutnya belum cukup lama diterbitkan untuk diaktifkan",
	INVALID_SIGNING_KEY: "Kunci penandatanganan tidak valid",
	SIGNING_KEY_EXISTS:
		"Sudah ada kunci penandatanganan berikutnya; aktifkan terlebih dahulu",
	SIGNING_KEY_NOT_FOUND:
		"Tidak ada kunci penandatanganan dalam keadaan tersebut",
	SIGNING_KEY_TOO_NEW:
		"Kunci penandatanganan berikutnya belum cukup lama diterbitkan untuk diaktifkan",
};

import type { TranslationDictionary } from "../types";

/**
 * Ukrainian translations
 */
export const uk: TranslationDictionary = {
	USER_NOT_FOUND: "Користувача не знайдено",
	FAILED_TO_CREATE_USER: "Не вдалося створити користувача",
	FAILED_TO_CREATE_SESSION: "Не вдалося створити сеанс",
	FAILED_TO_UPDATE_USER: "Не вдалося оновити користувача",
	FAILED_TO_DELETE_USER: "Не вдалося видалити користувача",
	FAILED_TO_GET_SESSION: "Не вдалося отримати сеанс",
	INVALID_PASSWORD: "Неправильний пароль",
	INVALID_EMAIL: "Недійсна адреса електронної пошти",
	INVALID_EMAIL_OR_PASSWORD: "Неправильна адреса електронної пошти або пароль",
	INVALID_USER: "Недійсний користувач",
	SOCIAL_ACCOUNT_ALREADY_LINKED: "Соціальний акаунт вже прив'язано",
	PROVIDER_NOT_FOUND: "Провайдера не знайдено",
	INVALID_TOKEN: "Недійсний токен",
	TOKEN_EXPIRED: "Термін дії токена закінчився",
	FAILED_TO_GET_USER_INFO: "Не вдалося отримати інформацію про користувача",
	USER_EMAIL_NOT_FOUND: "Адресу електронної пошти користувача не знайдено",
	EMAIL_NOT_VERIFIED: "Адресу електронної пошти не підтверджено",
	PASSWORD_TOO_SHORT: "Пароль занадто короткий",
	PASSWORD_TOO_LONG: "Пароль занадто довгий",
	USER_ALREADY_EXISTS: "Користувач вже існує",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
		"Користувач вже існує. Використовуйте іншу адресу електронної пошти.",
	EMAIL_CAN_NOT_BE_UPDATED: "Адресу електронної пошти не можна оновити",
	CREDENTIAL_ACCOUNT_NOT_FOUND: "Обліковий запис із даними не знайдено",
	SESSION_EXPIRED:
		"Сеанс закінчився. Пройдіть повторну аутентифікацію для виконання цієї дії.",
	FAILED_TO_UNLINK_LAST_ACCOUNT: "Ви не можете від'єднати останній акаунт",
	ACCOUNT_NOT_FOUND: "Акаунт не знайдено",
	USER_ALREADY_HAS_PASSWORD:
		"Користувач вже має пароль. Вкажіть його, щоб видалити акаунт.",
	VERIFICATION_EMAIL_NOT_ENABLED: "Лист для підтвердження не увімкнено",
	EMAIL_ALREADY_VERIFIED: "Адресу електронної пошти вже підтверджено",
	EMAIL_MISMATCH: "Адреси електронної пошти не збігаються",
	SESSION_NOT_FRESH: "Сеанс не є актуальним",
	LINKED_ACCOUNT_ALREADY_EXISTS: "Прив'язаний акаунт вже існує",
	VALIDATION_ERROR: "Помилка валідації",
	MISSING_FIELD: "Це поле є обов'язковим",
	PASSWORD_ALREADY_SET: "У користувача вже встановлено пароль",
	// Email OTP plugin
	OTP_EXPIRED: "Термін дії коду минув",
	INVALID_OTP: "Неправильний код",
	TOO_MANY_ATTEMPTS: "Забагато спроб",
	SEND_VERIFICATION_NOT_IMPLEMENTED:
		"Надсилання листів для підтвердження не налаштовано",
	INVALID_OTP_TYPE: "Неприпустимий тип коду",
	OTP_IS_HASHED:
		"Код зберігається у хешованому вигляді й не може бути повернений відкритим текстом",
	CHANGE_EMAIL_WITH_OTP_DISABLED:
		"Зміну адреси електронної пошти за кодом вимкнено",
	EMAIL_IS_THE_SAME: "Адреса електронної пошти та сама",
	CURRENT_EMAIL_OTP_REQUIRED:
		"Для підтвердження поточної адреси електронної пошти потрібен код",
	EMAIL_ALREADY_IN_USE: "Адреса електронної пошти вже використовується",
	OTP_VERIFICATION_FAILED: "Не вдалося перевірити код",
	// Two-factor plugin
	OTP_NOT_ENABLED: "Одноразові коди не ввімкнено",
	OTP_NOT_CONFIGURED: "Одноразові коди недоступні",
	OTP_HAS_EXPIRED: "Термін дії коду минув",
	TOTP_NOT_ENABLED: "Застосунок-автентифікатор не ввімкнено",
	TOTP_ALREADY_ENABLED: "Застосунок-автентифікатор уже ввімкнено",
	TOTP_NOT_CONFIGURED: "Застосунок-автентифікатор недоступний",
	PASSKEY_NOT_CONFIGURED: "Ключі доступу недоступні як другий фактор",
	PASSKEY_NOT_REGISTERED: "Спочатку зареєструйте ключ доступу",
	SETUP_ALREADY_STARTED:
		"Одночасно було розпочато інше налаштування двофакторної автентифікації. Почніть знову.",
	SECOND_FACTOR_CHANGE_IN_PROGRESS:
		"Іншу зміну ключів доступу або двофакторної автентифікації цього облікового запису ще не завершено. Спробуйте ще раз.",
	SECOND_FACTOR_CHANGE_TIMED_OUT:
		"Ця зміна двофакторної автентифікації тривала надто довго й була зупинена. Перевірте, чи її ввімкнено, і почніть знову.",
	TWO_FACTOR_NOT_ENABLED: "Двофакторну автентифікацію не ввімкнено",
	BACKUP_CODES_NOT_ENABLED: "Резервні коди не ввімкнено",
	INVALID_BACKUP_CODE: "Неправильний резервний код",
	INVALID_CODE: "Неправильний код",
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: "Забагато спроб. Запросіть новий код.",
	ACCOUNT_TEMPORARILY_LOCKED:
		"Забагато невдалих спроб. Ваш обліковий запис тимчасово заблоковано. Спробуйте пізніше.",
	INVALID_TWO_FACTOR_COOKIE: "Крок входу більше не дійсний. Увійдіть знову.",
	SECOND_FACTOR_REQUIRED:
		"Для цього облікового запису ввімкнено двофакторну автентифікацію. Підтвердьте дію кодом другого кроку.",
};

import type { TranslationDictionary } from "../types";

/**
 * Russian translations
 */
export const ru: TranslationDictionary = {
	USER_NOT_FOUND: "Пользователь не найден",
	FAILED_TO_CREATE_USER: "Не удалось создать пользователя",
	FAILED_TO_CREATE_SESSION: "Не удалось создать сессию",
	FAILED_TO_UPDATE_USER: "Не удалось обновить пользователя",
	FAILED_TO_DELETE_USER: "Не удалось удалить пользователя",
	FAILED_TO_GET_SESSION: "Не удалось получить сессию",
	INVALID_PASSWORD: "Неверный пароль",
	INVALID_EMAIL: "Недействительный адрес электронной почты",
	INVALID_EMAIL_OR_PASSWORD: "Неверный адрес электронной почты или пароль",
	INVALID_USER: "Недействительный пользователь",
	SOCIAL_ACCOUNT_ALREADY_LINKED: "Аккаунт в социальной сети уже привязан",
	PROVIDER_NOT_FOUND: "Провайдер не найден",
	INVALID_TOKEN: "Недействительный токен",
	TOKEN_EXPIRED: "Токен истёк",
	FAILED_TO_GET_USER_INFO: "Не удалось получить информацию о пользователе",
	USER_EMAIL_NOT_FOUND: "Электронная почта пользователя не найдена",
	EMAIL_NOT_VERIFIED: "Электронная почта не подтверждена",
	PASSWORD_TOO_SHORT: "Пароль слишком короткий",
	PASSWORD_TOO_LONG: "Пароль слишком длинный",
	USER_ALREADY_EXISTS: "Пользователь уже существует",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
		"Пользователь уже существует. Используйте другой адрес электронной почты.",
	EMAIL_CAN_NOT_BE_UPDATED: "Адрес электронной почты не может быть обновлён",
	CREDENTIAL_ACCOUNT_NOT_FOUND: "Учётная запись с паролем не найдена",
	SESSION_EXPIRED:
		"Сессия истекла. Выполните повторную аутентификацию для выполнения этого действия.",
	FAILED_TO_UNLINK_LAST_ACCOUNT: "Вы не можете отвязать последний аккаунт",
	ACCOUNT_NOT_FOUND: "Аккаунт не найден",
	USER_ALREADY_HAS_PASSWORD:
		"У пользователя уже есть пароль. Укажите его для удаления аккаунта.",
	VERIFICATION_EMAIL_NOT_ENABLED: "Письмо для подтверждения не включено",
	EMAIL_ALREADY_VERIFIED: "Электронная почта уже подтверждена",
	EMAIL_MISMATCH: "Адреса электронной почты не совпадают",
	SESSION_NOT_FRESH: "Сессия устарела",
	LINKED_ACCOUNT_ALREADY_EXISTS: "Привязанный аккаунт уже существует",
	VALIDATION_ERROR: "Ошибка валидации",
	MISSING_FIELD: "Это поле обязательно для заполнения",
	PASSWORD_ALREADY_SET: "У пользователя уже установлен пароль",
	// Email OTP plugin
	OTP_EXPIRED: "Срок действия кода истёк",
	INVALID_OTP: "Неверный код",
	TOO_MANY_ATTEMPTS: "Слишком много попыток",
	SEND_VERIFICATION_NOT_IMPLEMENTED:
		"Отправка писем для подтверждения не настроена",
	INVALID_OTP_TYPE: "Недопустимый тип кода",
	OTP_IS_HASHED:
		"Код хранится в хешированном виде и не может быть возвращён открытым текстом",
	CHANGE_EMAIL_WITH_OTP_DISABLED:
		"Смена адреса электронной почты по коду отключена",
	EMAIL_IS_THE_SAME: "Адрес электронной почты совпадает с текущим",
	CURRENT_EMAIL_OTP_REQUIRED:
		"Для подтверждения текущего адреса электронной почты требуется код",
	EMAIL_ALREADY_IN_USE: "Адрес электронной почты уже используется",
	OTP_VERIFICATION_FAILED: "Не удалось проверить код",
	// Two-factor plugin
	OTP_NOT_ENABLED: "Одноразовые коды не включены",
	OTP_NOT_CONFIGURED: "Одноразовые коды недоступны",
	OTP_HAS_EXPIRED: "Срок действия кода истёк",
	TOTP_NOT_ENABLED: "Приложение-аутентификатор не включено",
	TOTP_ALREADY_ENABLED: "Приложение-аутентификатор уже включено",
	TOTP_NOT_CONFIGURED: "Приложение-аутентификатор недоступно",
	PASSKEY_NOT_CONFIGURED: "Ключи доступа недоступны как второй фактор",
	PASSKEY_NOT_REGISTERED: "Сначала зарегистрируйте ключ доступа",
	SETUP_ALREADY_STARTED:
		"Одновременно была начата другая настройка двухфакторной аутентификации. Начните заново.",
	SECOND_FACTOR_CHANGE_IN_PROGRESS:
		"Другое изменение ключей доступа или двухфакторной аутентификации этой учётной записи ещё не завершено. Повторите попытку.",
	SECOND_FACTOR_CHANGE_TIMED_OUT:
		"Это изменение двухфакторной аутентификации заняло слишком много времени и было остановлено. Проверьте, включена ли она, и начните заново.",
	TWO_FACTOR_NOT_ENABLED: "Двухфакторная аутентификация не включена",
	BACKUP_CODES_NOT_ENABLED: "Резервные коды не включены",
	INVALID_BACKUP_CODE: "Неверный резервный код",
	INVALID_CODE: "Неверный код",
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE:
		"Слишком много попыток. Запросите новый код.",
	ACCOUNT_TEMPORARILY_LOCKED:
		"Слишком много неудачных попыток. Ваша учётная запись временно заблокирована. Повторите попытку позже.",
	INVALID_TWO_FACTOR_COOKIE: "Этап входа больше недействителен. Войдите снова.",
	SECOND_FACTOR_REQUIRED:
		"Для этой учётной записи включена двухфакторная аутентификация. Подтвердите действие кодом второго шага.",
};

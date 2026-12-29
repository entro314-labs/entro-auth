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
	ID_TOKEN_NOT_SUPPORTED: "id_token не поддерживается",
	INVALID_ID_TOKEN_NONCE:
		"Значение nonce для id_token отсутствует, истекло или неизвестно",
	ID_TOKEN_NONCE_NOT_ENABLED:
		"Выдача nonce для id_token не включена для этого провайдера",
	CHANGE_EMAIL_DISABLED: "Смена адреса электронной почты отключена",
	CROSS_SITE_NAVIGATION_LOGIN_BLOCKED:
		"Вход при межсайтовом переходе заблокирован. Этот запрос похож на CSRF-атаку.",
	INVALID_ORIGIN: "Недопустимый origin",
	INVALID_CALLBACK_URL: "Недопустимый callbackURL",
	INVALID_REDIRECT_URL: "Недопустимый redirectURL",
	INVALID_ERROR_CALLBACK_URL: "Недопустимый errorCallbackURL",
	INVALID_NEW_USER_CALLBACK_URL: "Недопустимый newUserCallbackURL",
	MISSING_OR_NULL_ORIGIN: "Заголовок Origin отсутствует или равен null",
	CALLBACK_URL_REQUIRED: "Параметр callbackURL обязателен",
	FAILED_TO_CREATE_VERIFICATION: "Не удалось создать подтверждение",
	FIELD_NOT_ALLOWED: "Это поле нельзя задавать",
	ASYNC_VALIDATION_NOT_SUPPORTED: "Асинхронная валидация не поддерживается",
	METHOD_NOT_ALLOWED_DEFER_SESSION_REQUIRED:
		"Для метода POST в настройках сессии должен быть включён deferSessionRefresh",
	BODY_MUST_BE_AN_OBJECT: "Тело запроса должно быть объектом",
	TOO_MANY_REQUESTS: "Слишком много запросов. Повторите попытку позже.",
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
	FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE:
		"Не удалось аннулировать запрос двухфакторной проверки",
	SECOND_FACTOR_REQUIRED:
		"Для этой учётной записи включена двухфакторная аутентификация. Подтвердите действие кодом второго шага.",
	PROVIDER_NOT_LINKED:
		"Этот способ входа не привязан к учётной записи. Войдите другим способом, затем привяжите его в своей учётной записи.",
	// Organization plugin
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION:
		"Вам не разрешено создавать новую организацию",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS:
		"Вы достигли максимального количества организаций",
	ORGANIZATION_ALREADY_EXISTS: "Организация уже существует",
	ORGANIZATION_SLUG_ALREADY_TAKEN: "Slug организации уже занят",
	ORGANIZATION_NOT_FOUND: "Организация не найдена",
	ORGANIZATION_DELETION_DISABLED: "Удаление организаций отключено",
	USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION:
		"Пользователь не является участником организации",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_ORGANIZATION:
		"Вам не разрешено обновлять эту организацию",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_ORGANIZATION:
		"Вам не разрешено удалять эту организацию",
	NO_ACTIVE_ORGANIZATION: "Нет активной организации",
	USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION:
		"Пользователь уже является участником этой организации",
	MEMBER_NOT_FOUND: "Участник не найден",
	ROLE_NOT_FOUND: "Роль не найдена",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM:
		"Вам не разрешено создавать новую команду",
	TEAM_ALREADY_EXISTS: "Команда уже существует",
	TEAM_NOT_FOUND: "Команда не найдена",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
		"Вы не можете покинуть организацию, будучи её единственным владельцем",
	YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION:
		"Вы единственный владелец организации. Подтвердите, что она может остаться без владельца, прежде чем удалять свою учётную запись",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER:
		"Вы не можете покинуть организацию, оставив её без владельца",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER:
		"Вам не разрешено удалять этого участника",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION:
		"Вам не разрешено приглашать пользователей в эту организацию",
	USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
		"Пользователь уже приглашён в эту организацию",
	INVITATION_NOT_FOUND: "Приглашение не найдено",
	YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION:
		"Вы не являетесь получателем этого приглашения",
	EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
		"Чтобы принять или отклонить приглашение, необходимо подтвердить адрес электронной почты",
	EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
		"Чтобы просмотреть приглашение или получить список приглашений для адреса электронной почты сессии, необходимо подтвердить этот адрес",
	YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION:
		"Вам не разрешено отменять это приглашение",
	YOU_ARE_NOT_ALLOWED_TO_LIST_INVITATIONS:
		"Вам не разрешено просматривать список приглашений этой организации",
	INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION:
		"Пригласивший больше не является участником организации",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE:
		"Вам не разрешено приглашать пользователя с этой ролью",
	FAILED_TO_RETRIEVE_INVITATION: "Не удалось получить приглашение",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS:
		"Вы достигли максимального количества команд",
	UNABLE_TO_REMOVE_LAST_TEAM: "Невозможно удалить последнюю команду",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER:
		"Вам не разрешено обновлять этого участника",
	ORGANIZATION_MEMBERSHIP_LIMIT_REACHED:
		"Достигнут лимит участников организации",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION:
		"Вам не разрешено создавать команды в этой организации",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_TEAMS_IN_THIS_ORGANIZATION:
		"Вам не разрешено удалять команды в этой организации",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_TEAM:
		"Вам не разрешено обновлять эту команду",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_TEAM:
		"Вам не разрешено удалять эту команду",
	INVITATION_LIMIT_REACHED: "Достигнут лимит приглашений",
	INVITATION_EMAIL_NOT_SENT:
		"Не удалось отправить письмо с приглашением, поэтому никто не был приглашён",
	TEAM_MEMBER_LIMIT_REACHED: "Достигнут лимит участников команды",
	USER_IS_NOT_A_MEMBER_OF_THE_TEAM:
		"Пользователь не является участником команды",
	YOU_CAN_NOT_ACCESS_THE_MEMBERS_OF_THIS_TEAM:
		"Вам не разрешено просматривать список участников этой команды",
	YOU_DO_NOT_HAVE_AN_ACTIVE_TEAM: "У вас нет активной команды",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM_MEMBER:
		"Вам не разрешено создавать нового участника",
	YOU_ARE_NOT_ALLOWED_TO_REMOVE_A_TEAM_MEMBER:
		"Вам не разрешено удалять участника команды",
	YOU_ARE_NOT_ALLOWED_TO_ACCESS_THIS_ORGANIZATION:
		"Вам не разрешён доступ к этой организации в качестве владельца",
	YOU_ARE_NOT_A_MEMBER_OF_THIS_ORGANIZATION:
		"Вы не являетесь участником этой организации",
	MISSING_AC_INSTANCE:
		"Для динамического управления доступом в серверном плагине аутентификации должен быть заранее задан экземпляр ac. Подробности смотрите в журналах сервера",
	YOU_MUST_BE_IN_AN_ORGANIZATION_TO_CREATE_A_ROLE:
		"Чтобы создать роль, вы должны состоять в организации",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_ROLE: "Вам не разрешено создавать роль",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_A_ROLE: "Вам не разрешено обновлять роль",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_A_ROLE: "Вам не разрешено удалять роль",
	YOU_ARE_NOT_ALLOWED_TO_READ_A_ROLE: "Вам не разрешено читать роль",
	YOU_ARE_NOT_ALLOWED_TO_LIST_A_ROLE:
		"Вам не разрешено просматривать список ролей",
	YOU_ARE_NOT_ALLOWED_TO_GET_A_ROLE: "Вам не разрешено получать роль",
	TOO_MANY_ROLES: "В этой организации слишком много ролей",
	TOO_MANY_MEMBER_ROLES: "Участнику назначено слишком много ролей",
	PERMISSION_CHECK_LIMIT_EXCEEDED:
		"В одной проверке запрошено слишком много разрешений",
	INVALID_PERMISSION_REQUEST: "Недопустимый запрос на проверку разрешений",
	INVALID_RESOURCE: "Указанное разрешение содержит недопустимый ресурс",
	ROLE_NAME_IS_ALREADY_TAKEN: "Это название роли уже занято",
	INVALID_ROLE_NAME: "Недопустимое название роли",
	CANNOT_DELETE_A_PRE_DEFINED_ROLE: "Нельзя удалить предопределённую роль",
	ROLE_IS_ASSIGNED_TO_MEMBERS:
		"Нельзя удалить роль, назначенную участникам. Сначала назначьте этим участникам другую роль",
	INVALID_TEAM_ID: "Идентификатор команды содержит зарезервированный символ",
	// Admin plugin
	YOU_CANNOT_BAN_YOURSELF: "Вы не можете заблокировать себя",
	YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE:
		"Вам не разрешено изменять роль пользователей",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_USERS:
		"Вам не разрешено создавать пользователей",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS:
		"Вам не разрешено просматривать список пользователей",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS_SESSIONS:
		"Вам не разрешено просматривать список сессий пользователей",
	YOU_ARE_NOT_ALLOWED_TO_BAN_USERS:
		"Вам не разрешено блокировать пользователей",
	YOU_ARE_NOT_ALLOWED_TO_IMPERSONATE_USERS:
		"Вам не разрешено входить от имени пользователей",
	YOU_ARE_NOT_ALLOWED_TO_REVOKE_USERS_SESSIONS:
		"Вам не разрешено отзывать сессии пользователей",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_USERS: "Вам не разрешено удалять пользователей",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PASSWORD:
		"Вам не разрешено устанавливать пароль пользователей",
	BANNED_USER: "Вы заблокированы в этом приложении",
	YOU_ARE_NOT_ALLOWED_TO_GET_USER:
		"Вам не разрешено получать данные пользователя",
	NO_DATA_TO_UPDATE: "Нет данных для обновления",
	TWO_FACTOR_CLAIM_CANNOT_BE_UPDATED:
		"Блокировку двухфакторной аутентификации учётной записи нельзя задать",
	TWO_FACTOR_ENABLED_MUST_BE_A_BOOLEAN:
		"Значение twoFactorEnabled должно быть true или false",
	TWO_FACTOR_NEEDS_A_SECOND_STEP:
		"У этой учётной записи нет способа пройти второй шаг. Двухфакторную аутентификацию включает сама учётная запись, либо для неё нужны отправляемые коды или ключ доступа.",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_USERS:
		"Вам не разрешено обновлять пользователей",
	YOU_CANNOT_REMOVE_YOURSELF: "Вы не можете удалить себя",
	YOU_ARE_NOT_ALLOWED_TO_SET_NON_EXISTENT_VALUE:
		"Вам не разрешено задавать несуществующее значение роли",
	YOU_CANNOT_IMPERSONATE_ADMINS:
		"Вы не можете входить от имени администраторов",
	INVALID_ROLE_TYPE: "Недопустимый тип роли",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_EMAIL:
		"Вам не разрешено обновлять адрес электронной почты пользователей",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PHONE_NUMBER:
		"Вам не разрешено обновлять номер телефона пользователей",
	PASSWORD_CANNOT_BE_UPDATED_VIA_UPDATE_USER:
		"Пароль нельзя обновить через update-user. Используйте вместо этого эндпоинт set-user-password",
	USER_ID_CANNOT_BE_UPDATED: "Идентификатор пользователя нельзя обновить",
	// Phone number plugin
	INVALID_PHONE_NUMBER: "Недействительный номер телефона",
	PHONE_NUMBER_EXIST: "Номер телефона уже существует",
	PHONE_NUMBER_NOT_EXIST: "Номер телефона не зарегистрирован",
	INVALID_PHONE_NUMBER_OR_PASSWORD: "Неверный номер телефона или пароль",
	UNEXPECTED_ERROR: "Непредвиденная ошибка",
	OTP_NOT_FOUND: "OTP не найден",
	PHONE_NUMBER_NOT_VERIFIED: "Номер телефона не подтверждён",
	PHONE_NUMBER_PENDING_VERIFICATION:
		"Для номера телефона требуется подтверждение владения учётной записью",
	PHONE_NUMBER_CANNOT_BE_UPDATED: "Номер телефона нельзя обновить",
	PHONE_NUMBER_CANNOT_BE_SET:
		"Номер телефона можно задать только путём его подтверждения",
	SEND_OTP_NOT_IMPLEMENTED: "sendOTP не реализован",
	// Username plugin
	INVALID_USERNAME_OR_PASSWORD: "Неверное имя пользователя или пароль",
	USERNAME_IS_ALREADY_TAKEN: "Имя пользователя уже занято. Попробуйте другое.",
	USERNAME_TOO_SHORT: "Имя пользователя слишком короткое",
	USERNAME_TOO_LONG: "Имя пользователя слишком длинное",
	INVALID_USERNAME: "Недопустимое имя пользователя",
	INVALID_DISPLAY_USERNAME: "Недопустимое отображаемое имя пользователя",
	USERNAME_IS_IMMUTABLE: "Имя пользователя нельзя обновить",
	// Waitlist plugin
	INVITATION_REQUIRED: "Для регистрации требуется приглашение",
	INVALID_INVITATION: "Приглашение недействительно или его срок действия истёк",
	NOT_ALLOWED_TO_MANAGE_WAITLIST:
		"У вас нет прав на управление списком ожидания",
	// Audit log plugin
	NOT_ALLOWED_TO_READ_AUDIT_LOG:
		"У вас нет прав на чтение этих записей журнала аудита",
	// Passkey plugin
	ORIGIN_NOT_CONFIGURED:
		"Origin для ключей доступа не настроен. Задайте параметр `origin` плагина passkey или настройте `baseURL`.",
	CHALLENGE_NOT_FOUND: "Проверочный запрос не найден",
	SIGN_IN_DISABLED: "Вход только по ключу доступа отключён",
	SETUP_NOT_STARTED:
		"Нет настройки двухфакторной аутентификации по ключу доступа, ожидающей завершения.",
	USER_VERIFICATION_REQUIRED:
		"Для этой учётной записи включена двухфакторная аутентификация. Войдите с паролем или с ключом доступа, который проверяет ваш PIN-код, отпечаток пальца или лицо.",
	PASSKEY_REMOVAL_PENDING:
		"Один из ключей доступа этой учётной записи удаляется, и база данных ещё не подтвердила удаление. Он больше не считается ключом доступа учётной записи. Запросите это удаление ещё раз; пока оно не завершится, другие ключи доступа удалить нельзя.",
	PASSKEY_NOT_REMOVED: "Не удалось удалить ключ доступа. Ничего не изменено.",
	ONLY_SECOND_FACTOR:
		"Этот ключ доступа — единственный второй фактор учётной записи. Прежде чем удалить его, добавьте другой или отключите двухфакторную аутентификацию.",
	YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY:
		"Вам не разрешено регистрировать этот ключ доступа",
	FAILED_TO_VERIFY_REGISTRATION: "Не удалось проверить регистрацию",
	PASSKEY_NOT_FOUND: "Ключ доступа не найден",
	AUTHENTICATION_FAILED: "Аутентификация не удалась",
	UNABLE_TO_CREATE_SESSION: "Не удалось создать сессию",
	FAILED_TO_UPDATE_PASSKEY: "Не удалось обновить ключ доступа",
	PREVIOUSLY_REGISTERED: "Зарегистрирован ранее",
	REGISTRATION_CANCELLED: "Регистрация отменена",
	AUTH_CANCELLED: "Аутентификация отменена",
	UNKNOWN_ERROR: "Что-то пошло не так",
	SESSION_REQUIRED:
		"Для регистрации ключа доступа требуется аутентифицированная сессия",
	RESOLVE_USER_REQUIRED:
		"Для регистрации ключа доступа требуется аутентифицированная сессия либо, если requireSession равен false, функция обратного вызова resolveUser",
	RESOLVED_USER_INVALID: "Полученный пользователь недействителен",
	// Anonymous plugin
	INVALID_EMAIL_FORMAT:
		"Адрес электронной почты сгенерирован в недопустимом формате",
	COULD_NOT_CREATE_SESSION: "Не удалось создать сессию",
	ANONYMOUS_USERS_CANNOT_SIGN_IN_AGAIN_ANONYMOUSLY:
		"Анонимные пользователи не могут повторно войти анонимно",
	FAILED_TO_DELETE_ANONYMOUS_USER: "Не удалось удалить анонимного пользователя",
	FAILED_TO_DELETE_ANONYMOUS_USER_SESSIONS:
		"Не удалось удалить сессии анонимного пользователя",
	USER_IS_NOT_ANONYMOUS: "Пользователь не является анонимным",
	DELETE_ANONYMOUS_USER_DISABLED: "Удаление анонимных пользователей отключено",
	// Multi-session plugin
	INVALID_SESSION_TOKEN: "Недействительный токен сессии",
	// Generic OAuth plugin
	INVALID_OAUTH_CONFIGURATION: "Недопустимая конфигурация OAuth",
	TOKEN_URL_NOT_FOUND: "Недопустимая конфигурация OAuth. URL токена не найден.",
	PUSHED_AUTHORIZATION_REQUEST_FAILED:
		"Запрос авторизации (pushed authorization request) завершился ошибкой",
	USER_INFO_SUBJECT_MISMATCH:
		"Ответ UserInfo и ID-токен указывают на разных пользователей",
	// Device authorization plugin
	INVALID_DEVICE_CODE: "Недействительный код устройства",
	EXPIRED_DEVICE_CODE: "Срок действия кода устройства истёк",
	EXPIRED_USER_CODE: "Срок действия кода пользователя истёк",
	AUTHORIZATION_PENDING: "Ожидается авторизация",
	ACCESS_DENIED: "Доступ запрещён",
	INVALID_USER_CODE: "Неверный код пользователя",
	DEVICE_CODE_ALREADY_PROCESSED: "Код устройства уже обработан",
	DEVICE_CODE_NOT_CLAIMED:
		"Код устройства не закреплён за проверяющей сессией; прежде чем одобрять или отклонять, вызовите `GET /device` с `user_code`, выполнив вход",
	POLLING_TOO_FREQUENTLY: "Опрос выполняется слишком часто",
	INVALID_DEVICE_CODE_STATUS: "Недопустимый статус кода устройства",
	AUTHENTICATION_REQUIRED: "Требуется аутентификация",
	// Captcha plugin
	VERIFICATION_FAILED: "Проверка CAPTCHA не пройдена",
	MISSING_RESPONSE: "Отсутствует ответ CAPTCHA",
	// OAuth popup plugin
	POPUP_SIGN_IN_FAILED: "Не удалось войти через всплывающее окно",
	POPUP_BLOCKED: "Всплывающее окно входа заблокировано браузером",
	POPUP_CLOSED: "Всплывающее окно входа было закрыто до завершения входа",
	POPUP_TIMEOUT: "Время ожидания всплывающего окна входа истекло",
	// Have I Been Pwned plugin
	PASSWORD_COMPROMISED:
		"Введённый вами пароль был скомпрометирован. Выберите другой пароль.",
	// API key plugin
	INVALID_METADATA_TYPE: "Значение metadata должно быть объектом или undefined",
	REFILL_AMOUNT_AND_INTERVAL_REQUIRED:
		"Параметр refillAmount обязателен, если указан refillInterval",
	REFILL_INTERVAL_AND_AMOUNT_REQUIRED:
		"Параметр refillInterval обязателен, если указан refillAmount",
	USER_BANNED: "Пользователь заблокирован",
	UNAUTHORIZED_SESSION: "Неавторизованная или недействительная сессия",
	KEY_NOT_FOUND: "API-ключ не найден",
	KEY_DISABLED: "API-ключ отключён",
	KEY_EXPIRED: "Срок действия API-ключа истёк",
	USAGE_EXCEEDED: "API-ключ достиг лимита использования",
	KEY_NOT_RECOVERABLE: "API-ключ невозможно восстановить",
	EXPIRES_IN_IS_TOO_SMALL:
		"Значение expiresIn меньше предопределённого минимального значения.",
	EXPIRES_IN_IS_TOO_LARGE:
		"Значение expiresIn больше предопределённого максимального значения.",
	INVALID_REMAINING: "Оставшееся количество слишком велико или слишком мало.",
	INVALID_PREFIX_LENGTH: "Длина префикса слишком велика или слишком мала.",
	INVALID_NAME_LENGTH: "Длина названия слишком велика или слишком мала.",
	METADATA_DISABLED: "Поле metadata отключено.",
	RATE_LIMIT_EXCEEDED: "Превышен лимит запросов.",
	RATE_LIMITED: "Превышен лимит запросов.",
	NO_VALUES_TO_UPDATE: "Нет значений для обновления.",
	KEY_DISABLED_EXPIRATION:
		"Произвольные значения срока действия ключа отключены.",
	INVALID_API_KEY: "Недействительный API-ключ.",
	INVALID_USER_ID_FROM_API_KEY: "ID пользователя из API-ключа недействителен.",
	INVALID_REFERENCE_ID_FROM_API_KEY:
		"Ссылочный ID из API-ключа недействителен.",
	INVALID_API_KEY_GETTER_RETURN_TYPE:
		"Геттер API-ключа вернул ключ недопустимого типа. Ожидался string.",
	SERVER_ONLY_PROPERTY:
		"Свойство, которое вы пытаетесь задать, можно задать только из серверного экземпляра auth.",
	FAILED_TO_UPDATE_API_KEY: "Не удалось обновить API-ключ",
	NAME_REQUIRED: "Название API-ключа обязательно.",
	ORGANIZATION_ID_REQUIRED:
		"Для API-ключей, принадлежащих организации, требуется ID организации.",
	USER_NOT_MEMBER_OF_ORGANIZATION:
		"Вы не являетесь участником организации, которой принадлежит этот API-ключ.",
	INSUFFICIENT_API_KEY_PERMISSIONS:
		"У вас нет разрешения на выполнение этого действия с API-ключами организации.",
	NO_DEFAULT_API_KEY_CONFIGURATION_FOUND:
		"Конфигурация api-key по умолчанию не найдена.",
	ORGANIZATION_PLUGIN_REQUIRED:
		"Для API-ключей, принадлежащих организации, требуется плагин organization. Установите и настройте плагин organization.",
	// CIBA plugin
	INVALID_SCOPE: "Запрошенный scope должен включать 'openid'",
	RESOURCE_DROPS_OPENID: "Запрошенные ресурсы не допускают scope 'openid'",
	UNAPPROVED_RESOURCE: "Запрошенный ресурс не был одобрен для этого запроса",
	INVALID_BINDING_MESSAGE:
		"Значение binding_message должно быть простым текстом",
	UNKNOWN_USER_ID: "Пользователь, на которого указывает подсказка, не найден",
	EXACTLY_ONE_HINT:
		"Требуется ровно один из параметров: login_hint, id_token_hint или login_hint_token",
	UNSUPPORTED_HINT: "Поддерживается только login_hint",
	UNSUPPORTED_DELIVERY_MODE:
		"Клиент не зарегистрирован для режима доставки, поддерживаемого этим сервером",
	NOTIFICATION_TOKEN_REQUIRED:
		"Для доставки в режиме ping требуется client_notification_token",
	INVALID_AUTH_REQ_ID:
		"Значение auth_req_id недействительно или уже использовано",
	EXPIRED_AUTH_REQ_ID: "Срок действия auth_req_id истёк",
	UNKNOWN_REQUEST:
		"Этот запрос на вход недействителен, истёк или был отправлен другой учётной записи",
	SCOPE_NOT_REQUESTED:
		"Одобренные значения scope должны входить в число запрошенных",
	INVALID_AUTHORIZATION_DETAILS:
		"Значение authorization_details имеет неверный формат, неподдерживаемый тип или недопустимо для своего типа",
	AUTHORIZATION_DETAILS_ON_POLL:
		"Параметр authorization_details не принимается при опросе эндпоинта токена",
	INVALID_ACTOR:
		"Актор этого запроса не является допустимым утверждением act по RFC 8693",
	UNSUPPORTED_ACR:
		'Значение acr, или "0", если оно не указано, отсутствует в acrValuesSupported провайдера',
	// SSO plugin
	SINGLE_LOGOUT_NOT_ENABLED: "Single Logout не включён",
	INVALID_LOGOUT_RESPONSE: "Недопустимый LogoutResponse",
	INVALID_LOGOUT_REQUEST: "Недопустимый LogoutRequest",
	LOGOUT_FAILED_AT_IDP: "Не удалось выполнить выход на стороне IdP",
	IDP_SLO_NOT_SUPPORTED: "IdP не поддерживает Single Logout Service",
	SAML_PROVIDER_NOT_FOUND: "Провайдер SAML не найден",
	CERT_SOURCE_MISSING:
		"Для samlConfig требуется сертификат подписи (cert или idpMetadata.cert) либо XML-документ idpMetadata.metadata.",
	// SSO: provider registration and domain verification
	DOMAIN_VERIFIED: "Домен уже подтверждён",
	IDENTIFIER_TOO_LONG:
		"Идентификатор подтверждения превышает ограничение метки DNS в 63 символа",
	NO_PENDING_VERIFICATION: "Нет ожидающего подтверждения домена",
	DOMAIN_VERIFICATION_FAILED:
		"Не удалось подтвердить владение доменом. Повторите попытку позже",
	INVALID_DOMAIN: "Недопустимый домен",
	SSO_PROVIDER_CHANGED:
		"Провайдер SSO изменился во время выполнения запроса. Загрузите провайдера заново и повторите попытку",
	SSO_PROVIDER_MUTATION_REJECTED: "Изменение провайдера SSO не разрешено",
	SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH:
		"Метаданные поставщика услуг SAML должны требовать подписанных утверждений",
	SAML_INVALID_SP_METADATA: "Недопустимые метаданные поставщика услуг SAML",
	// SSO: managing a provider, and what a callback sends on as `error=`
	SSO_PROVIDER_REGISTRATION_DISABLED: "Регистрация провайдеров SSO отключена",
	SSO_PROVIDER_LIMIT_REACHED: "Вы достигли максимального числа провайдеров SSO",
	SSO_NOT_AN_ORGANIZATION_MEMBER: "Вы не являетесь участником организации",
	SSO_ORGANIZATION_ADMIN_REQUIRED:
		"Чтобы регистрировать провайдеров SSO, нужно быть владельцем или администратором организации",
	SSO_PROVIDER_ID_RESERVED:
		"Этот идентификатор провайдера зарезервирован и не может использоваться для провайдера SSO",
	SSO_PROVIDER_ALREADY_EXISTS:
		"Провайдер SSO с таким идентификатором уже существует",
	SSO_PROVIDER_NOT_FOUND: "Провайдер SSO не найден",
	SSO_DOMAIN_NOT_VERIFIED: "Домен провайдера не подтверждён",
	SSO_INVALID_PROVIDER: "Недопустимый провайдер SSO",
	SSO_PROVIDER_PRIVATE_ADDRESS:
		"Этот провайдер SSO находится в частной сети и не может использоваться",
	SSO_PROVIDER_ORIGIN_NOT_ALLOWED:
		"У этого провайдера SSO есть адрес, которого нет в списке разрешённых адресов",
	SSO_PROVIDER_ACCESS_DENIED: "У вас нет доступа к этому провайдеру",
	SSO_PROVIDER_HAS_LINKED_ACCOUNTS:
		"Нельзя изменить идентификационные поля провайдера SSO, пока существуют связанные учётные записи",
	MISSING_USER_INFO:
		"Провайдер удостоверений не передал идентификатор пользователя или адрес электронной почты",
	SSO_PROFILE_MAPPING_FAILED: "Не удалось сопоставить профиль SSO",
	SSO_USER_RESOLUTION_FAILED: "Не удалось определить пользователя SSO",
	// SIWE plugin
	SIWE_INVALID_NONCE:
		"SIWE getNonce должен возвращать nonce ERC-4361: от 8 до 250 буквенно-цифровых символов.",
	UNAUTHORIZED_SIWE_MESSAGE_MISMATCH:
		"Не авторизовано: сообщение SIWE не соответствует ожидаемому nonce, домену, адресу или ID сети",
	UNAUTHORIZED_INVALID_OR_EXPIRED_NONCE:
		"Не авторизовано: недействительный или просроченный nonce",
	UNAUTHORIZED_SIWE_MESSAGE_EXPIRED:
		"Не авторизовано: срок действия сообщения SIWE истёк",
	UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID:
		"Не авторизовано: сообщение SIWE ещё не действительно",
	// DBSC plugin
	INVALID_REGISTRATION:
		"Недействительная регистрация сеанса, привязанного к устройству",
	SESSION_ALREADY_BOUND: "Сеанс уже привязан к устройству",
	// OpsisID plugin
	OPSISID_UNAVAILABLE: "OpsisID недоступен или отклонил запрос",
	WEBHOOK_NOT_CONFIGURED: "Секрет вебхука OpsisID не настроен",
	INVALID_WEBHOOK_SIGNATURE: "Подпись вебхука OpsisID недействительна",
	// Agent auth plugin
	INVALID_REQUEST:
		"Неверно сформированный запрос, отсутствуют обязательные поля или указаны недопустимые типы параметров",
	INVALID_JWT: "JWT недействителен, истёк или не прошёл проверку подписи",
	AGENT_REVOKED: "Агент отозван",
	GRANT_REVOKED: "Разрешение на возможность отозвано",
	AGENT_EXPIRED: "Сессия агента истекла",
	ABSOLUTE_LIFETIME_EXCEEDED: "Абсолютный срок жизни агента истёк",
	AGENT_PENDING: "Агент ещё ожидает одобрения",
	AGENT_REJECTED: "В регистрации агента отказано",
	AGENT_CLAIMED: "Агент был принят пользователем и больше не активен",
	AGENT_NOT_EXPIRED: "Агент не находится в состоянии с истёкшим сроком",
	HOST_REVOKED: "Хост отозван",
	HOST_PENDING: "Хост ещё ожидает одобрения",
	UNAUTHORIZED: "У вас нет прав на это действие",
	INTERNAL_ERROR: "Серверу не удалось выполнить запрос",
	UNSUPPORTED_MODE: "Запрошенный режим не поддерживается этим сервером",
	UNSUPPORTED_ALGORITHM:
		"Алгоритм ключа не входит в число поддерживаемых сервером",
	INVALID_CAPABILITIES:
		"Одна или несколько запрошенных возможностей не существуют или заблокированы",
	AGENT_EXISTS: "Агент с этим открытым ключом уже зарегистрирован",
	ALREADY_GRANTED: "Все запрошенные возможности уже предоставлены",
	CAPABILITY_NOT_GRANTED:
		"У агента нет действующего разрешения на эту возможность",
	LIMIT_EXCEEDED: "Запрос превышает ограничения агента для этой возможности",
	CAPABILITY_BLOCKED:
		"Одна или несколько запрошенных возможностей заблокированы политикой сервера",
	AGENT_NOT_FOUND: "Агент не найден",
	HOST_NOT_FOUND: "Хост не найден",
	INVALID_PUBLIC_KEY: "Открытый ключ недействителен или неверно сформирован",
	JWT_REPLAY: "Этот JWT уже был использован",
	REQUEST_BINDING_MISMATCH: "Привязка запроса не соответствует JWT",
	HOST_EXPIRED: "Срок действия хоста истёк",
	HOST_ALREADY_LINKED: "Хост уже привязан к другому пользователю",
	HOST_KEY_PROOF_REQUIRED:
		"Чтобы зарегистрировать ключ хоста, этой конечной точке требуется подтверждение ключа хоста (host-key-proof+jwt, подписанный этим ключом). Обновите @entro-auth/agent и @entro-auth/agent-cli, которые его отправляют.",
	HOST_KEY_PROOF_INVALID:
		"Подтверждение ключа хоста недействительно, просрочено, использовано повторно или не привязано к этому запросу",
	HOST_NOT_PENDING_ENROLLMENT:
		"Хост не находится в состоянии ожидания подключения",
	DYNAMIC_HOST_REGISTRATION_DISABLED:
		"Динамическая регистрация хостов отключена. Включите её, передав `allowDynamicHostRegistration: true` в `agentAuth({...})`, или заранее подключите хост через `POST /host/create` + `POST /host/enroll`. См. https://entroauth.com/docs/plugins/agent-auth",
	ENROLLMENT_TOKEN_INVALID: "Токен подключения недействителен",
	ENROLLMENT_TOKEN_EXPIRED: "Токен подключения истёк",
	CAPABILITY_REQUEST_NOT_FOUND: "Запрос возможности не найден",
	CAPABILITY_REQUEST_ALREADY_RESOLVED: "Запрос возможности уже обработан",
	CAPABILITY_REQUEST_OWNER_MISMATCH:
		"Запрос возможности не принадлежит этому пользователю",
	FRESH_SESSION_REQUIRED:
		"Для этой операции требуется свежая сессия аутентификации. Выполните повторную аутентификацию и попробуйте снова.",
	CAPABILITY_DENIED: "В запросе возможности отказано",
	AGENT_LIMIT_REACHED:
		"Достигнуто максимальное число активных агентов на пользователя",
	AUTONOMOUS_OWNER_REQUIRED:
		"Для автономных агентов необходимо определить владельца",
	CIBA_NOT_FOUND: "Запрос аутентификации CIBA не найден",
	CIBA_EXPIRED: "Срок действия запроса аутентификации CIBA истёк",
	CIBA_ALREADY_RESOLVED: "Запрос аутентификации CIBA уже обработан",
	CIBA_SLOW_DOWN: "Слишком частые опросы, снизьте частоту",
	UNKNOWN_CAPABILITIES:
		"Одно или несколько названий возможностей не распознаны",
	CAPABILITY_NOT_FOUND: "Возможность не существует",
	AUTH_REQUIRED_FOR_CAPABILITIES:
		"Этому серверу требуется аутентификация для получения списка возможностей. Сначала подключите агента, затем повторите запрос с JWT агента.",
	CONSTRAINT_VIOLATED: "Нарушено одно или несколько ограничений возможности",
	EXECUTE_NOT_CONFIGURED:
		"На сервере не настроен обработчик выполнения возможностей",
	UNKNOWN_CONSTRAINT_OPERATOR: "Ограничение содержит неизвестный оператор",
	APPROVAL_EXPIRED: "Срок действия запроса на одобрение истёк",
	WEBAUTHN_NOT_ENROLLED:
		"Нет зарегистрированных ключей доступа. Зарегистрируйте ключ доступа, прежде чем одобрять возможности, требующие подтверждения физического присутствия.",
	WEBAUTHN_REQUIRED:
		"Для этого одобрения требуется подтверждение физического присутствия. Пройдите проверку WebAuthn.",
	WEBAUTHN_VERIFICATION_FAILED: "Проверка WebAuthn не пройдена",

	// SAML identity provider plugin
	UNKNOWN_SERVICE_PROVIDER: "Неизвестный поставщик услуг SAML",
	ACS_URL_NOT_ALLOWED:
		"AssertionConsumerServiceURL не зарегистрирован для этого поставщика услуг",
	IDP_INITIATED_NOT_ALLOWED:
		"Это приложение не принимает вход, начатый поставщиком удостоверений",
	INVALID_SAML_REQUEST: "Недопустимый запрос SAML",
	UNSIGNED_SAML_REQUEST:
		"Этот поставщик услуг требует подписанных AuthnRequest",
	DUPLICATE_REQUEST_ID: "Этот AuthnRequest уже обработан",
	RELAY_STATE_TOO_LONG: "RelayState превышает допустимую длину",
	PENDING_REQUEST_NOT_FOUND:
		"Срок действия запроса на вход SAML истёк, или запрос уже использован",
	ACCOUNT_INACTIVE: "Ваша учётная запись не активна",
	SESSION_NOT_ALLOWED:
		"Этот тип сеанса нельзя использовать для входа в другие приложения",
	REAUTHENTICATION_REQUIRED: "Это приложение требует войти заново",
	LOGOUT_NOT_SUPPORTED: "Это приложение не настроено для единого выхода",
	LOGOUT_STATE_NOT_FOUND: "Срок действия выхода истёк, или выход уже завершён",
	INVALID_RETURN_TO: "Адрес возврата после выхода не разрешён",
	REGISTRY_NOT_ALLOWED: "Вам не разрешено управлять поставщиками услуг SAML",
	INVALID_SERVICE_PROVIDER: "Недопустимая конфигурация поставщика услуг",
	SERVICE_PROVIDER_EXISTS:
		"Поставщик услуг с таким id или entity ID уже существует",
	SERVICE_PROVIDER_NOT_FOUND: "Поставщик услуг не найден",
	SERVICE_PROVIDER_IN_CODE:
		"Этот поставщик услуг задан в коде, и им нельзя управлять здесь",
	INVALID_TENANT: "Недопустимый арендатор",
	TENANT_EXISTS:
		"Эта организация уже является арендатором, или ключ арендатора занят",
	TENANT_NOT_FOUND: "Арендатор не найден",
	TENANT_HAS_SERVICE_PROVIDERS:
		"У этого арендатора ещё есть поставщики услуг; сначала удалите их",
	TENANT_KEY_RETIRED:
		"Этот ключ арендатора принадлежал удалённому арендатору и не может использоваться снова",
	INVALID_TENANT_SIGNING_KEY: "Недопустимый ключ подписи",
	TENANT_SIGNING_KEY_EXISTS:
		"У этого арендатора уже есть следующий ключ подписи; сначала активируйте его",
	TENANT_SIGNING_KEY_NOT_FOUND:
		"У этого арендатора нет ключа подписи в таком состоянии",
	TENANT_SIGNING_KEY_TOO_NEW:
		"Следующий ключ подписи опубликован недостаточно давно, чтобы его активировать",
	INVALID_SIGNING_KEY: "Недопустимый ключ подписи",
	SIGNING_KEY_EXISTS:
		"Следующий ключ подписи уже есть; сначала активируйте его",
	SIGNING_KEY_NOT_FOUND: "Нет ключа подписи в таком состоянии",
	SIGNING_KEY_TOO_NEW:
		"Следующий ключ подписи опубликован недостаточно давно, чтобы его активировать",
};

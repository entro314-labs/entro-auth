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
	ID_TOKEN_NOT_SUPPORTED: "id_token не підтримується",
	INVALID_ID_TOKEN_NONCE:
		"Значення nonce для id_token відсутнє, прострочене або невідоме",
	ID_TOKEN_NONCE_NOT_ENABLED:
		"Видачу nonce для id_token не ввімкнено для цього провайдера",
	CHANGE_EMAIL_DISABLED: "Зміну адреси електронної пошти вимкнено",
	CROSS_SITE_NAVIGATION_LOGIN_BLOCKED:
		"Вхід під час міжсайтового переходу заблоковано. Цей запит схожий на CSRF-атаку.",
	INVALID_ORIGIN: "Неприпустимий origin",
	INVALID_CALLBACK_URL: "Неприпустимий callbackURL",
	INVALID_REDIRECT_URL: "Неприпустимий redirectURL",
	INVALID_ERROR_CALLBACK_URL: "Неприпустимий errorCallbackURL",
	INVALID_NEW_USER_CALLBACK_URL: "Неприпустимий newUserCallbackURL",
	MISSING_OR_NULL_ORIGIN: "Заголовок Origin відсутній або дорівнює null",
	CALLBACK_URL_REQUIRED: "Параметр callbackURL є обов'язковим",
	FAILED_TO_CREATE_VERIFICATION: "Не вдалося створити підтвердження",
	FIELD_NOT_ALLOWED: "Це поле не можна задавати",
	ASYNC_VALIDATION_NOT_SUPPORTED: "Асинхронна валідація не підтримується",
	METHOD_NOT_ALLOWED_DEFER_SESSION_REQUIRED:
		"Для методу POST у налаштуваннях сеансу має бути ввімкнено deferSessionRefresh",
	BODY_MUST_BE_AN_OBJECT: "Тіло запиту має бути об'єктом",
	TOO_MANY_REQUESTS: "Забагато запитів. Спробуйте ще раз пізніше.",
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
	FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE:
		"Не вдалося анулювати запит двофакторної перевірки",
	SECOND_FACTOR_REQUIRED:
		"Для цього облікового запису ввімкнено двофакторну автентифікацію. Підтвердьте дію кодом другого кроку.",
	PROVIDER_NOT_LINKED:
		"Цей спосіб входу не прив'язано до облікового запису. Увійдіть іншим способом, а потім прив'яжіть його у своєму обліковому записі.",
	// Organization plugin
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION:
		"Вам не дозволено створювати нову організацію",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS:
		"Ви досягли максимальної кількості організацій",
	ORGANIZATION_ALREADY_EXISTS: "Організація вже існує",
	ORGANIZATION_SLUG_ALREADY_TAKEN: "Slug організації вже зайнято",
	ORGANIZATION_NOT_FOUND: "Організацію не знайдено",
	ORGANIZATION_DELETION_DISABLED: "Видалення організацій вимкнено",
	USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION:
		"Користувач не є учасником організації",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_ORGANIZATION:
		"Вам не дозволено оновлювати цю організацію",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_ORGANIZATION:
		"Вам не дозволено видаляти цю організацію",
	NO_ACTIVE_ORGANIZATION: "Немає активної організації",
	USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION:
		"Користувач вже є учасником цієї організації",
	MEMBER_NOT_FOUND: "Учасника не знайдено",
	ROLE_NOT_FOUND: "Роль не знайдено",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM:
		"Вам не дозволено створювати нову команду",
	TEAM_ALREADY_EXISTS: "Команда вже існує",
	TEAM_NOT_FOUND: "Команду не знайдено",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
		"Ви не можете покинути організацію, будучи її єдиним власником",
	YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION:
		"Ви єдиний власник організації. Підтвердьте, що вона може залишитися без власника, перш ніж видаляти свій обліковий запис",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER:
		"Ви не можете покинути організацію, залишивши її без власника",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER:
		"Вам не дозволено видаляти цього учасника",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION:
		"Вам не дозволено запрошувати користувачів до цієї організації",
	USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
		"Користувача вже запрошено до цієї організації",
	INVITATION_NOT_FOUND: "Запрошення не знайдено",
	YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION:
		"Ви не є отримувачем цього запрошення",
	EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
		"Щоб прийняти або відхилити запрошення, потрібно підтвердити адресу електронної пошти",
	EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
		"Щоб переглянути запрошення або отримати список запрошень для адреси електронної пошти сеансу, потрібно підтвердити цю адресу",
	YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION:
		"Вам не дозволено скасовувати це запрошення",
	YOU_ARE_NOT_ALLOWED_TO_LIST_INVITATIONS:
		"Вам не дозволено переглядати список запрошень цієї організації",
	INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION:
		"Той, хто запросив, більше не є учасником організації",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE:
		"Вам не дозволено запрошувати користувача з цією роллю",
	FAILED_TO_RETRIEVE_INVITATION: "Не вдалося отримати запрошення",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS:
		"Ви досягли максимальної кількості команд",
	UNABLE_TO_REMOVE_LAST_TEAM: "Неможливо видалити останню команду",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER:
		"Вам не дозволено оновлювати цього учасника",
	ORGANIZATION_MEMBERSHIP_LIMIT_REACHED:
		"Досягнуто ліміту учасників організації",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION:
		"Вам не дозволено створювати команди в цій організації",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_TEAMS_IN_THIS_ORGANIZATION:
		"Вам не дозволено видаляти команди в цій організації",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_TEAM:
		"Вам не дозволено оновлювати цю команду",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_TEAM:
		"Вам не дозволено видаляти цю команду",
	INVITATION_LIMIT_REACHED: "Досягнуто ліміту запрошень",
	INVITATION_EMAIL_NOT_SENT:
		"Не вдалося надіслати лист із запрошенням, тому нікого не запрошено",
	TEAM_MEMBER_LIMIT_REACHED: "Досягнуто ліміту учасників команди",
	USER_IS_NOT_A_MEMBER_OF_THE_TEAM: "Користувач не є учасником команди",
	YOU_CAN_NOT_ACCESS_THE_MEMBERS_OF_THIS_TEAM:
		"Вам не дозволено переглядати список учасників цієї команди",
	YOU_DO_NOT_HAVE_AN_ACTIVE_TEAM: "У вас немає активної команди",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM_MEMBER:
		"Вам не дозволено створювати нового учасника",
	YOU_ARE_NOT_ALLOWED_TO_REMOVE_A_TEAM_MEMBER:
		"Вам не дозволено видаляти учасника команди",
	YOU_ARE_NOT_ALLOWED_TO_ACCESS_THIS_ORGANIZATION:
		"Вам не дозволено отримувати доступ до цієї організації як власнику",
	YOU_ARE_NOT_A_MEMBER_OF_THIS_ORGANIZATION:
		"Ви не є учасником цієї організації",
	MISSING_AC_INSTANCE:
		"Для динамічного керування доступом у серверному плагіні автентифікації має бути заздалегідь визначено екземпляр ac. Докладніше дивіться в журналах сервера",
	YOU_MUST_BE_IN_AN_ORGANIZATION_TO_CREATE_A_ROLE:
		"Щоб створити роль, ви маєте бути в організації",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_ROLE: "Вам не дозволено створювати роль",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_A_ROLE: "Вам не дозволено оновлювати роль",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_A_ROLE: "Вам не дозволено видаляти роль",
	YOU_ARE_NOT_ALLOWED_TO_READ_A_ROLE: "Вам не дозволено читати роль",
	YOU_ARE_NOT_ALLOWED_TO_LIST_A_ROLE:
		"Вам не дозволено переглядати список ролей",
	YOU_ARE_NOT_ALLOWED_TO_GET_A_ROLE: "Вам не дозволено отримувати роль",
	TOO_MANY_ROLES: "У цій організації забагато ролей",
	TOO_MANY_MEMBER_ROLES: "Учаснику призначено забагато ролей",
	PERMISSION_CHECK_LIMIT_EXCEEDED:
		"В одній перевірці запитано забагато дозволів",
	INVALID_PERMISSION_REQUEST: "Неприпустимий запит на перевірку дозволів",
	INVALID_RESOURCE: "Наданий дозвіл містить неприпустимий ресурс",
	ROLE_NAME_IS_ALREADY_TAKEN: "Ця назва ролі вже зайнята",
	INVALID_ROLE_NAME: "Неприпустима назва ролі",
	CANNOT_DELETE_A_PRE_DEFINED_ROLE:
		"Не можна видалити попередньо визначену роль",
	ROLE_IS_ASSIGNED_TO_MEMBERS:
		"Не можна видалити роль, призначену учасникам. Спочатку призначте цим учасникам іншу роль",
	INVALID_TEAM_ID: "Ідентифікатор команди містить зарезервований символ",
	// Admin plugin
	YOU_CANNOT_BAN_YOURSELF: "Ви не можете заблокувати себе",
	YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE:
		"Вам не дозволено змінювати роль користувачів",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_USERS:
		"Вам не дозволено створювати користувачів",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS:
		"Вам не дозволено переглядати список користувачів",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS_SESSIONS:
		"Вам не дозволено переглядати список сеансів користувачів",
	YOU_ARE_NOT_ALLOWED_TO_BAN_USERS: "Вам не дозволено блокувати користувачів",
	YOU_ARE_NOT_ALLOWED_TO_IMPERSONATE_USERS:
		"Вам не дозволено входити від імені користувачів",
	YOU_ARE_NOT_ALLOWED_TO_REVOKE_USERS_SESSIONS:
		"Вам не дозволено відкликати сеанси користувачів",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_USERS: "Вам не дозволено видаляти користувачів",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PASSWORD:
		"Вам не дозволено встановлювати пароль користувачів",
	BANNED_USER: "Вас заблоковано в цьому застосунку",
	YOU_ARE_NOT_ALLOWED_TO_GET_USER:
		"Вам не дозволено отримувати дані користувача",
	NO_DATA_TO_UPDATE: "Немає даних для оновлення",
	TWO_FACTOR_CLAIM_CANNOT_BE_UPDATED:
		"Блокування двофакторної автентифікації облікового запису не можна задати",
	TWO_FACTOR_ENABLED_MUST_BE_A_BOOLEAN:
		"Значення twoFactorEnabled має бути true або false",
	TWO_FACTOR_NEEDS_A_SECOND_STEP:
		"Цей обліковий запис не має чим пройти другий крок. Двофакторну автентифікацію вмикає сам обліковий запис, або для неї потрібні надіслані коди чи ключ доступу.",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_USERS:
		"Вам не дозволено оновлювати користувачів",
	YOU_CANNOT_REMOVE_YOURSELF: "Ви не можете видалити себе",
	YOU_ARE_NOT_ALLOWED_TO_SET_NON_EXISTENT_VALUE:
		"Вам не дозволено задавати неіснуюче значення ролі",
	YOU_CANNOT_IMPERSONATE_ADMINS:
		"Ви не можете входити від імені адміністраторів",
	INVALID_ROLE_TYPE: "Неприпустимий тип ролі",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_EMAIL:
		"Вам не дозволено оновлювати адресу електронної пошти користувачів",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PHONE_NUMBER:
		"Вам не дозволено оновлювати номер телефону користувачів",
	PASSWORD_CANNOT_BE_UPDATED_VIA_UPDATE_USER:
		"Пароль не можна оновити через update-user. Натомість використовуйте ендпоінт set-user-password",
	USER_ID_CANNOT_BE_UPDATED: "Ідентифікатор користувача не можна оновити",
	// Phone number plugin
	INVALID_PHONE_NUMBER: "Недійсний номер телефону",
	PHONE_NUMBER_EXIST: "Номер телефону вже існує",
	PHONE_NUMBER_NOT_EXIST: "Номер телефону не зареєстровано",
	INVALID_PHONE_NUMBER_OR_PASSWORD: "Неправильний номер телефону або пароль",
	UNEXPECTED_ERROR: "Неочікувана помилка",
	OTP_NOT_FOUND: "OTP не знайдено",
	PHONE_NUMBER_NOT_VERIFIED: "Номер телефону не підтверджено",
	PHONE_NUMBER_PENDING_VERIFICATION:
		"Для номера телефону потрібне підтвердження володіння обліковим записом",
	PHONE_NUMBER_CANNOT_BE_UPDATED: "Номер телефону не можна оновити",
	PHONE_NUMBER_CANNOT_BE_SET:
		"Номер телефону можна задати лише через його підтвердження",
	SEND_OTP_NOT_IMPLEMENTED: "sendOTP не реалізовано",
	// Username plugin
	INVALID_USERNAME_OR_PASSWORD: "Неправильне ім'я користувача або пароль",
	USERNAME_IS_ALREADY_TAKEN: "Ім'я користувача вже зайняте. Спробуйте інше.",
	USERNAME_TOO_SHORT: "Ім'я користувача занадто коротке",
	USERNAME_TOO_LONG: "Ім'я користувача занадто довге",
	INVALID_USERNAME: "Неприпустиме ім'я користувача",
	INVALID_DISPLAY_USERNAME: "Неприпустиме відображуване ім'я користувача",
	USERNAME_IS_IMMUTABLE: "Ім'я користувача не можна оновити",
	// Waitlist plugin
	INVITATION_REQUIRED: "Для реєстрації потрібне запрошення",
	INVALID_INVITATION: "Запрошення недійсне або термін його дії минув",
	NOT_ALLOWED_TO_MANAGE_WAITLIST:
		"У вас немає прав на керування списком очікування",
	// Audit log plugin
	NOT_ALLOWED_TO_READ_AUDIT_LOG:
		"У вас немає прав на читання цих записів журналу аудиту",
	// Passkey plugin
	ORIGIN_NOT_CONFIGURED:
		"Origin для ключів доступу не налаштовано. Задайте параметр `origin` плагіна passkey або налаштуйте `baseURL`.",
	CHALLENGE_NOT_FOUND: "Перевірочний запит не знайдено",
	SIGN_IN_DISABLED: "Вхід лише за ключем доступу вимкнено",
	SETUP_NOT_STARTED:
		"Немає налаштування двофакторної автентифікації за ключем доступу, яке очікує завершення.",
	USER_VERIFICATION_REQUIRED:
		"Для цього облікового запису ввімкнено двофакторну автентифікацію. Увійдіть із паролем або з ключем доступу, який перевіряє ваш PIN-код, відбиток пальця чи обличчя.",
	PASSKEY_REMOVAL_PENDING:
		"Один із ключів доступу цього облікового запису видаляється, і база даних ще не підтвердила видалення. Він більше не вважається ключем доступу облікового запису. Запросіть це видалення ще раз; доки воно не завершиться, інші ключі доступу видалити не можна.",
	PASSKEY_NOT_REMOVED: "Не вдалося видалити ключ доступу. Нічого не змінено.",
	ONLY_SECOND_FACTOR:
		"Цей ключ доступу — єдиний другий фактор облікового запису. Перш ніж видалити його, додайте інший або вимкніть двофакторну автентифікацію.",
	YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY:
		"Вам не дозволено реєструвати цей ключ доступу",
	FAILED_TO_VERIFY_REGISTRATION: "Не вдалося перевірити реєстрацію",
	PASSKEY_NOT_FOUND: "Ключ доступу не знайдено",
	AUTHENTICATION_FAILED: "Автентифікація не вдалася",
	UNABLE_TO_CREATE_SESSION: "Не вдалося створити сеанс",
	FAILED_TO_UPDATE_PASSKEY: "Не вдалося оновити ключ доступу",
	PREVIOUSLY_REGISTERED: "Зареєстровано раніше",
	REGISTRATION_CANCELLED: "Реєстрацію скасовано",
	AUTH_CANCELLED: "Автентифікацію скасовано",
	UNKNOWN_ERROR: "Щось пішло не так",
	SESSION_REQUIRED:
		"Для реєстрації ключа доступу потрібен автентифікований сеанс",
	RESOLVE_USER_REQUIRED:
		"Для реєстрації ключа доступу потрібен автентифікований сеанс або, якщо requireSession дорівнює false, функція зворотного виклику resolveUser",
	RESOLVED_USER_INVALID: "Отриманий користувач недійсний",
	// Anonymous plugin
	INVALID_EMAIL_FORMAT:
		"Адресу електронної пошти згенеровано в неприпустимому форматі",
	COULD_NOT_CREATE_SESSION: "Не вдалося створити сеанс",
	ANONYMOUS_USERS_CANNOT_SIGN_IN_AGAIN_ANONYMOUSLY:
		"Анонімні користувачі не можуть повторно ввійти анонімно",
	FAILED_TO_DELETE_ANONYMOUS_USER: "Не вдалося видалити анонімного користувача",
	FAILED_TO_DELETE_ANONYMOUS_USER_SESSIONS:
		"Не вдалося видалити сеанси анонімного користувача",
	USER_IS_NOT_ANONYMOUS: "Користувач не є анонімним",
	DELETE_ANONYMOUS_USER_DISABLED: "Видалення анонімних користувачів вимкнено",
	// Multi-session plugin
	INVALID_SESSION_TOKEN: "Недійсний токен сеансу",
	// Generic OAuth plugin
	INVALID_OAUTH_CONFIGURATION: "Неприпустима конфігурація OAuth",
	TOKEN_URL_NOT_FOUND:
		"Неприпустима конфігурація OAuth. URL токена не знайдено.",
	PUSHED_AUTHORIZATION_REQUEST_FAILED:
		"Запит авторизації (pushed authorization request) завершився помилкою",
	USER_INFO_SUBJECT_MISMATCH:
		"Відповідь UserInfo та ID-токен вказують на різних користувачів",
	// Device authorization plugin
	INVALID_DEVICE_CODE: "Недійсний код пристрою",
	EXPIRED_DEVICE_CODE: "Термін дії коду пристрою минув",
	EXPIRED_USER_CODE: "Термін дії коду користувача минув",
	AUTHORIZATION_PENDING: "Очікується авторизація",
	ACCESS_DENIED: "Доступ заборонено",
	INVALID_USER_CODE: "Неправильний код користувача",
	DEVICE_CODE_ALREADY_PROCESSED: "Код пристрою вже оброблено",
	DEVICE_CODE_NOT_CLAIMED:
		"Код пристрою не закріплено за сеансом перевірки; перш ніж схвалювати або відхиляти, викличте `GET /device` з `user_code`, увійшовши в систему",
	POLLING_TOO_FREQUENTLY: "Опитування виконується занадто часто",
	INVALID_DEVICE_CODE_STATUS: "Неприпустимий статус коду пристрою",
	AUTHENTICATION_REQUIRED: "Потрібна автентифікація",
	// Captcha plugin
	VERIFICATION_FAILED: "Перевірку CAPTCHA не пройдено",
	MISSING_RESPONSE: "Відсутня відповідь CAPTCHA",
	// OAuth popup plugin
	POPUP_SIGN_IN_FAILED: "Не вдалося ввійти через спливне вікно",
	POPUP_BLOCKED: "Спливне вікно входу заблоковано браузером",
	POPUP_CLOSED: "Спливне вікно входу було закрито до завершення входу",
	POPUP_TIMEOUT: "Час очікування спливного вікна входу минув",
	// Have I Been Pwned plugin
	PASSWORD_COMPROMISED:
		"Введений вами пароль було скомпрометовано. Виберіть інший пароль.",
	// API key plugin
	INVALID_METADATA_TYPE: "Значення metadata має бути об'єктом або undefined",
	REFILL_AMOUNT_AND_INTERVAL_REQUIRED:
		"Параметр refillAmount є обов'язковим, якщо вказано refillInterval",
	REFILL_INTERVAL_AND_AMOUNT_REQUIRED:
		"Параметр refillInterval є обов'язковим, якщо вказано refillAmount",
	USER_BANNED: "Користувача заблоковано",
	UNAUTHORIZED_SESSION: "Неавторизований або недійсний сеанс",
	KEY_NOT_FOUND: "API-ключ не знайдено",
	KEY_DISABLED: "API-ключ вимкнено",
	KEY_EXPIRED: "Термін дії API-ключа минув",
	USAGE_EXCEEDED: "API-ключ досяг ліміту використання",
	KEY_NOT_RECOVERABLE: "API-ключ неможливо відновити",
	EXPIRES_IN_IS_TOO_SMALL:
		"Значення expiresIn менше за попередньо визначене мінімальне значення.",
	EXPIRES_IN_IS_TOO_LARGE:
		"Значення expiresIn більше за попередньо визначене максимальне значення.",
	INVALID_REMAINING: "Залишкова кількість занадто велика або занадто мала.",
	INVALID_PREFIX_LENGTH: "Довжина префікса занадто велика або занадто мала.",
	INVALID_NAME_LENGTH: "Довжина назви занадто велика або занадто мала.",
	METADATA_DISABLED: "Поле metadata вимкнено.",
	RATE_LIMIT_EXCEEDED: "Перевищено ліміт запитів.",
	RATE_LIMITED: "Перевищено ліміт запитів.",
	NO_VALUES_TO_UPDATE: "Немає значень для оновлення.",
	KEY_DISABLED_EXPIRATION: "Довільні значення терміну дії ключа вимкнено.",
	INVALID_API_KEY: "Недійсний API-ключ.",
	INVALID_USER_ID_FROM_API_KEY: "ID користувача з API-ключа недійсний.",
	INVALID_REFERENCE_ID_FROM_API_KEY: "Посилальний ID з API-ключа недійсний.",
	INVALID_API_KEY_GETTER_RETURN_TYPE:
		"Гетер API-ключа повернув ключ неприпустимого типу. Очікувався string.",
	SERVER_ONLY_PROPERTY:
		"Властивість, яку ви намагаєтеся задати, можна задати лише із серверного екземпляра auth.",
	FAILED_TO_UPDATE_API_KEY: "Не вдалося оновити API-ключ",
	NAME_REQUIRED: "Назва API-ключа є обов'язковою.",
	ORGANIZATION_ID_REQUIRED:
		"Для API-ключів, що належать організації, потрібен ID організації.",
	USER_NOT_MEMBER_OF_ORGANIZATION:
		"Ви не є учасником організації, якій належить цей API-ключ.",
	INSUFFICIENT_API_KEY_PERMISSIONS:
		"У вас немає дозволу виконувати цю дію з API-ключами організації.",
	NO_DEFAULT_API_KEY_CONFIGURATION_FOUND:
		"Типову конфігурацію api-key не знайдено.",
	ORGANIZATION_PLUGIN_REQUIRED:
		"Для API-ключів, що належать організації, потрібен плагін organization. Установіть і налаштуйте плагін organization.",
	// CIBA plugin
	INVALID_SCOPE: "Запитаний scope має містити 'openid'",
	RESOURCE_DROPS_OPENID: "Запитані ресурси не допускають scope 'openid'",
	UNAPPROVED_RESOURCE: "Запитаний ресурс не було схвалено для цього запиту",
	INVALID_BINDING_MESSAGE: "Значення binding_message має бути простим текстом",
	UNKNOWN_USER_ID: "Користувача, на якого вказує підказка, не знайдено",
	EXACTLY_ONE_HINT:
		"Потрібен рівно один із параметрів: login_hint, id_token_hint або login_hint_token",
	UNSUPPORTED_HINT: "Підтримується лише login_hint",
	UNSUPPORTED_DELIVERY_MODE:
		"Клієнта не зареєстровано для режиму доставки, який підтримує цей сервер",
	NOTIFICATION_TOKEN_REQUIRED:
		"Для доставки в режимі ping потрібен client_notification_token",
	INVALID_AUTH_REQ_ID: "Значення auth_req_id недійсне або вже використане",
	EXPIRED_AUTH_REQ_ID: "Термін дії auth_req_id минув",
	UNKNOWN_REQUEST:
		"Цей запит на вхід недійсний, прострочений або надісланий іншому обліковому запису",
	SCOPE_NOT_REQUESTED: "Схвалені значення scope мають входити до запитаних",
	INVALID_AUTHORIZATION_DETAILS:
		"Значення authorization_details має неправильний формат, непідтримуваний тип або неприпустиме для свого типу",
	AUTHORIZATION_DETAILS_ON_POLL:
		"Параметр authorization_details не приймається під час опитування ендпоінта токена",
	INVALID_ACTOR:
		"Актор цього запиту не є допустимим твердженням act за RFC 8693",
	UNSUPPORTED_ACR:
		'Значення acr, або "0", якщо його не вказано, відсутнє в acrValuesSupported провайдера',
	// SSO plugin
	SINGLE_LOGOUT_NOT_ENABLED: "Single Logout не ввімкнено",
	INVALID_LOGOUT_RESPONSE: "Неприпустимий LogoutResponse",
	INVALID_LOGOUT_REQUEST: "Неприпустимий LogoutRequest",
	LOGOUT_FAILED_AT_IDP: "Не вдалося виконати вихід на боці IdP",
	IDP_SLO_NOT_SUPPORTED: "IdP не підтримує Single Logout Service",
	SAML_PROVIDER_NOT_FOUND: "Провайдера SAML не знайдено",
	CERT_SOURCE_MISSING:
		"Для samlConfig потрібен сертифікат підпису (cert або idpMetadata.cert) або XML-документ idpMetadata.metadata.",
	// SSO: provider registration and domain verification
	DOMAIN_VERIFIED: "Домен уже підтверджено",
	IDENTIFIER_TOO_LONG:
		"Ідентифікатор підтвердження перевищує обмеження мітки DNS у 63 символи",
	NO_PENDING_VERIFICATION: "Немає підтвердження домену, що очікує",
	DOMAIN_VERIFICATION_FAILED:
		"Не вдалося підтвердити володіння доменом. Спробуйте ще раз пізніше",
	INVALID_DOMAIN: "Неприпустимий домен",
	SSO_PROVIDER_CHANGED:
		"Провайдер SSO змінився під час виконання запиту. Завантажте провайдера знову та спробуйте ще раз",
	SSO_PROVIDER_MUTATION_REJECTED: "Змінювати провайдера SSO не дозволено",
	SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH:
		"Метадані постачальника послуг SAML мають вимагати підписаних тверджень",
	SAML_INVALID_SP_METADATA: "Неприпустимі метадані постачальника послуг SAML",
	// SSO: managing a provider, and what a callback sends on as `error=`
	SSO_PROVIDER_REGISTRATION_DISABLED: "Реєстрацію провайдерів SSO вимкнено",
	SSO_PROVIDER_LIMIT_REACHED:
		"Ви досягли максимальної кількості провайдерів SSO",
	SSO_NOT_AN_ORGANIZATION_MEMBER: "Ви не є учасником організації",
	SSO_ORGANIZATION_ADMIN_REQUIRED:
		"Щоб реєструвати провайдерів SSO, потрібно бути власником або адміністратором організації",
	SSO_PROVIDER_ID_RESERVED:
		"Цей ідентифікатор провайдера зарезервовано, і його не можна використати для провайдера SSO",
	SSO_PROVIDER_ALREADY_EXISTS:
		"Провайдер SSO з таким ідентифікатором уже існує",
	SSO_PROVIDER_NOT_FOUND: "Провайдера SSO не знайдено",
	SSO_DOMAIN_NOT_VERIFIED: "Домен провайдера не підтверджено",
	SSO_INVALID_PROVIDER: "Неприпустимий провайдер SSO",
	SSO_PROVIDER_PRIVATE_ADDRESS:
		"Цей провайдер SSO розташований у приватній мережі, і його не можна використовувати",
	SSO_PROVIDER_ORIGIN_NOT_ALLOWED:
		"Цей провайдер SSO має адресу, якої немає у списку дозволених адрес",
	SSO_PROVIDER_ACCESS_DENIED: "У вас немає доступу до цього провайдера",
	SSO_PROVIDER_HAS_LINKED_ACCOUNTS:
		"Не можна змінити ідентифікаційні поля провайдера SSO, доки існують пов'язані облікові записи",
	MISSING_USER_INFO:
		"Провайдер ідентичності не надіслав ідентифікатор користувача або адресу електронної пошти",
	SSO_PROFILE_MAPPING_FAILED: "Не вдалося зіставити профіль SSO",
	SSO_USER_RESOLUTION_FAILED: "Не вдалося визначити користувача SSO",
	// SIWE plugin
	SIWE_INVALID_NONCE:
		"SIWE getNonce має повертати nonce ERC-4361: від 8 до 250 буквено-цифрових символів.",
	UNAUTHORIZED_SIWE_MESSAGE_MISMATCH:
		"Не авторизовано: повідомлення SIWE не відповідає очікуваному nonce, домену, адресі або ID мережі",
	UNAUTHORIZED_INVALID_OR_EXPIRED_NONCE:
		"Не авторизовано: недійсний або прострочений nonce",
	UNAUTHORIZED_SIWE_MESSAGE_EXPIRED:
		"Не авторизовано: термін дії повідомлення SIWE минув",
	UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID:
		"Не авторизовано: повідомлення SIWE ще не дійсне",
	// DBSC plugin
	INVALID_REGISTRATION: "Недійсна реєстрація сеансу, прив'язаного до пристрою",
	SESSION_ALREADY_BOUND: "Сеанс уже прив'язано до пристрою",
	// OpsisID plugin
	OPSISID_UNAVAILABLE: "OpsisID недоступний або відхилив запит",
	WEBHOOK_NOT_CONFIGURED: "Секрет вебхука OpsisID не налаштовано",
	INVALID_WEBHOOK_SIGNATURE: "Підпис вебхука OpsisID недійсний",
	// Agent auth plugin
	INVALID_REQUEST:
		"Неправильно сформований запит, відсутні обов'язкові поля або вказано недійсні типи параметрів",
	INVALID_JWT: "JWT недійсний, прострочений або не пройшов перевірку підпису",
	AGENT_REVOKED: "Агента відкликано",
	GRANT_REVOKED: "Дозвіл на можливість відкликано",
	AGENT_EXPIRED: "Сеанс агента закінчився",
	ABSOLUTE_LIFETIME_EXCEEDED: "Абсолютний термін життя агента минув",
	AGENT_PENDING: "Агент ще очікує на схвалення",
	AGENT_REJECTED: "У реєстрації агента відмовлено",
	AGENT_CLAIMED: "Агента прийнято користувачем, і він більше не активний",
	AGENT_NOT_EXPIRED: "Агент не перебуває в стані із закінченим терміном дії",
	HOST_REVOKED: "Хост відкликано",
	HOST_PENDING: "Хост ще очікує на схвалення",
	UNAUTHORIZED: "Ви не маєте права виконувати цю дію",
	INTERNAL_ERROR: "Серверу не вдалося виконати запит",
	UNSUPPORTED_MODE: "Запитаний режим не підтримується цим сервером",
	UNSUPPORTED_ALGORITHM:
		"Алгоритм ключа не входить до переліку підтримуваних сервером",
	INVALID_CAPABILITIES:
		"Одна або кілька запитаних можливостей не існують або заблоковані",
	AGENT_EXISTS: "Агента з цим відкритим ключем уже зареєстровано",
	ALREADY_GRANTED: "Усі запитані можливості вже надано",
	CAPABILITY_NOT_GRANTED: "Агент не має чинного дозволу на цю можливість",
	LIMIT_EXCEEDED: "Запит перевищує обмеження агента для цієї можливості",
	CAPABILITY_BLOCKED:
		"Одна або кілька запитаних можливостей заблоковані політикою сервера",
	AGENT_NOT_FOUND: "Агента не знайдено",
	HOST_NOT_FOUND: "Хост не знайдено",
	INVALID_PUBLIC_KEY: "Відкритий ключ недійсний або неправильно сформований",
	JWT_REPLAY: "Цей JWT уже використано",
	REQUEST_BINDING_MISMATCH: "Прив'язка запиту не відповідає JWT",
	HOST_EXPIRED: "Термін дії хоста закінчився",
	HOST_ALREADY_LINKED: "Хост уже прив'язаний до іншого користувача",
	HOST_KEY_PROOF_REQUIRED:
		"Щоб зареєструвати ключ хоста, цій кінцевій точці потрібне підтвердження ключа хоста (host-key-proof+jwt, підписаний цим ключем). Оновіть @entro-auth/agent і @entro-auth/agent-cli, які його надсилають.",
	HOST_KEY_PROOF_INVALID:
		"Підтвердження ключа хоста недійсне, прострочене, використане повторно або не прив'язане до цього запиту",
	HOST_NOT_PENDING_ENROLLMENT:
		"Хост не перебуває в стані очікування підключення",
	DYNAMIC_HOST_REGISTRATION_DISABLED:
		"Динамічну реєстрацію хостів вимкнено. Увімкніть її, передавши `allowDynamicHostRegistration: true` в `agentAuth({...})`, або заздалегідь підключіть хост через `POST /host/create` + `POST /host/enroll`. Див. https://entroauth.com/docs/plugins/agent-auth",
	ENROLLMENT_TOKEN_INVALID: "Токен підключення недійсний",
	ENROLLMENT_TOKEN_EXPIRED: "Термін дії токена підключення закінчився",
	CAPABILITY_REQUEST_NOT_FOUND: "Запит можливості не знайдено",
	CAPABILITY_REQUEST_ALREADY_RESOLVED: "Запит можливості вже опрацьовано",
	CAPABILITY_REQUEST_OWNER_MISMATCH:
		"Запит можливості не належить цьому користувачеві",
	FRESH_SESSION_REQUIRED:
		"Для цієї операції потрібен свіжий сеанс аутентифікації. Пройдіть повторну аутентифікацію та спробуйте ще раз.",
	CAPABILITY_DENIED: "У запиті можливості відмовлено",
	AGENT_LIMIT_REACHED:
		"Досягнуто максимальної кількості активних агентів на користувача",
	AUTONOMOUS_OWNER_REQUIRED:
		"Для автономних агентів потрібно визначити власника",
	CIBA_NOT_FOUND: "Запит аутентифікації CIBA не знайдено",
	CIBA_EXPIRED: "Термін дії запиту аутентифікації CIBA закінчився",
	CIBA_ALREADY_RESOLVED: "Запит аутентифікації CIBA вже опрацьовано",
	CIBA_SLOW_DOWN: "Занадто часті опитування, зменште частоту",
	UNKNOWN_CAPABILITIES: "Одну або кілька назв можливостей не розпізнано",
	CAPABILITY_NOT_FOUND: "Можливість не існує",
	AUTH_REQUIRED_FOR_CAPABILITIES:
		"Цьому серверу потрібна аутентифікація для отримання списку можливостей. Спочатку підключіть агента, а потім повторіть запит із JWT агента.",
	CONSTRAINT_VIOLATED: "Порушено одне або кілька обмежень можливості",
	EXECUTE_NOT_CONFIGURED:
		"На сервері не налаштовано обробник виконання можливостей",
	UNKNOWN_CONSTRAINT_OPERATOR: "Обмеження містить нерозпізнаний оператор",
	APPROVAL_EXPIRED: "Термін дії запиту на схвалення закінчився",
	WEBAUTHN_NOT_ENROLLED:
		"Немає зареєстрованих ключів доступу. Зареєструйте ключ доступу, перш ніж схвалювати можливості, що потребують підтвердження фізичної присутності.",
	WEBAUTHN_REQUIRED:
		"Для цього схвалення потрібне підтвердження фізичної присутності. Пройдіть перевірку WebAuthn.",
	WEBAUTHN_VERIFICATION_FAILED: "Перевірка WebAuthn не вдалася",

	// SAML identity provider plugin
	UNKNOWN_SERVICE_PROVIDER: "Невідомий постачальник послуг SAML",
	ACS_URL_NOT_ALLOWED:
		"AssertionConsumerServiceURL не зареєстровано для цього постачальника послуг",
	IDP_INITIATED_NOT_ALLOWED:
		"Цей застосунок не приймає вхід, розпочатий постачальником ідентифікації",
	INVALID_SAML_REQUEST: "Неприпустимий запит SAML",
	UNSIGNED_SAML_REQUEST:
		"Цей постачальник послуг вимагає підписаних AuthnRequest",
	DUPLICATE_REQUEST_ID: "Цей AuthnRequest уже оброблено",
	RELAY_STATE_TOO_LONG: "RelayState перевищує дозволену довжину",
	PENDING_REQUEST_NOT_FOUND:
		"Термін дії запиту на вхід SAML минув, або запит уже використано",
	ACCOUNT_INACTIVE: "Ваш обліковий запис не активний",
	SESSION_NOT_ALLOWED:
		"Цей тип сеансу не можна використовувати для входу в інші застосунки",
	REAUTHENTICATION_REQUIRED: "Цей застосунок вимагає ввійти знову",
	LOGOUT_NOT_SUPPORTED: "Цей застосунок не налаштовано для єдиного виходу",
	LOGOUT_STATE_NOT_FOUND: "Термін дії виходу минув, або вихід уже завершено",
	INVALID_RETURN_TO: "Адреса повернення після виходу не дозволена",
	REGISTRY_NOT_ALLOWED: "Вам не дозволено керувати постачальниками послуг SAML",
	INVALID_SERVICE_PROVIDER: "Неприпустима конфігурація постачальника послуг",
	SERVICE_PROVIDER_EXISTS:
		"Постачальник послуг із таким id або entity ID уже існує",
	SERVICE_PROVIDER_NOT_FOUND: "Постачальника послуг не знайдено",
	SERVICE_PROVIDER_IN_CODE:
		"Цього постачальника послуг визначено в коді, і ним не можна керувати тут",
	INVALID_TENANT: "Неприпустимий орендар",
	TENANT_EXISTS: "Ця організація вже є орендарем, або ключ орендаря зайнято",
	TENANT_NOT_FOUND: "Орендаря не знайдено",
	TENANT_HAS_SERVICE_PROVIDERS:
		"Цей орендар ще має постачальників послуг; спершу видаліть їх",
	TENANT_KEY_RETIRED:
		"Цей ключ орендаря належав видаленому орендарю і не може бути використаний знову",
	INVALID_TENANT_SIGNING_KEY: "Неприпустимий ключ підпису",
	TENANT_SIGNING_KEY_EXISTS:
		"Цей орендар уже має наступний ключ підпису; спершу активуйте його",
	TENANT_SIGNING_KEY_NOT_FOUND:
		"Цей орендар не має ключа підпису в такому стані",
	TENANT_SIGNING_KEY_TOO_NEW:
		"Наступний ключ підпису опубліковано недостатньо давно, щоб його активувати",
	INVALID_SIGNING_KEY: "Неприпустимий ключ підпису",
	SIGNING_KEY_EXISTS: "Наступний ключ підпису вже є; спершу активуйте його",
	SIGNING_KEY_NOT_FOUND: "Немає ключа підпису в такому стані",
	SIGNING_KEY_TOO_NEW:
		"Наступний ключ підпису опубліковано недостатньо давно, щоб його активувати",
};

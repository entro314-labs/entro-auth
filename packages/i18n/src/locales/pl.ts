import type { TranslationDictionary } from "../types";

/**
 * Polish translations
 */
export const pl: TranslationDictionary = {
	USER_NOT_FOUND: "Użytkownik nie znaleziony",
	FAILED_TO_CREATE_USER: "Nie udało się utworzyć użytkownika",
	FAILED_TO_CREATE_SESSION: "Nie udało się utworzyć sesji",
	FAILED_TO_UPDATE_USER: "Nie udało się zaktualizować użytkownika",
	FAILED_TO_DELETE_USER: "Nie udało się usunąć użytkownika",
	FAILED_TO_GET_SESSION: "Nie udało się pobrać sesji",
	INVALID_PASSWORD: "Nieprawidłowe hasło",
	INVALID_EMAIL: "Nieprawidłowy adres e-mail",
	INVALID_EMAIL_OR_PASSWORD: "Nieprawidłowy adres e-mail lub hasło",
	INVALID_USER: "Nieprawidłowy użytkownik",
	SOCIAL_ACCOUNT_ALREADY_LINKED: "Konto społecznościowe jest już połączone",
	PROVIDER_NOT_FOUND: "Dostawca nie znaleziony",
	INVALID_TOKEN: "Nieprawidłowy token",
	TOKEN_EXPIRED: "Token wygasł",
	FAILED_TO_GET_USER_INFO: "Nie udało się pobrać informacji o użytkowniku",
	USER_EMAIL_NOT_FOUND: "Adres e-mail użytkownika nie znaleziony",
	EMAIL_NOT_VERIFIED: "Adres e-mail nie został zweryfikowany",
	PASSWORD_TOO_SHORT: "Hasło jest za krótkie",
	PASSWORD_TOO_LONG: "Hasło jest za długie",
	USER_ALREADY_EXISTS: "Użytkownik już istnieje",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
		"Użytkownik już istnieje. Użyj innego adresu e-mail.",
	EMAIL_CAN_NOT_BE_UPDATED: "Adres e-mail nie może zostać zaktualizowany",
	CREDENTIAL_ACCOUNT_NOT_FOUND:
		"Konto z danymi uwierzytelniającymi nie znalezione",
	SESSION_EXPIRED:
		"Sesja wygasła. Uwierzytelnij się ponownie, aby wykonać tę akcję.",
	FAILED_TO_UNLINK_LAST_ACCOUNT: "Nie możesz odłączyć swojego ostatniego konta",
	ACCOUNT_NOT_FOUND: "Konto nie znalezione",
	USER_ALREADY_HAS_PASSWORD:
		"Użytkownik ma już hasło. Podaj je, aby usunąć konto.",
	VERIFICATION_EMAIL_NOT_ENABLED: "E-mail weryfikacyjny nie jest włączony",
	EMAIL_ALREADY_VERIFIED: "Adres e-mail jest już zweryfikowany",
	EMAIL_MISMATCH: "Adresy e-mail nie są zgodne",
	SESSION_NOT_FRESH: "Sesja nie jest aktualna",
	LINKED_ACCOUNT_ALREADY_EXISTS: "Połączone konto już istnieje",
	VALIDATION_ERROR: "Błąd walidacji",
	MISSING_FIELD: "To pole jest wymagane",
	PASSWORD_ALREADY_SET: "Użytkownik ma już ustawione hasło",
	ID_TOKEN_NOT_SUPPORTED: "id_token nie jest obsługiwany",
	INVALID_ID_TOKEN_NONCE:
		"Brakująca, wygasła lub nieznana wartość nonce dla id_token",
	ID_TOKEN_NONCE_NOT_ENABLED:
		"Wydawane wartości nonce dla id_token nie są włączone dla tego dostawcy",
	CHANGE_EMAIL_DISABLED: "Zmiana adresu e-mail jest wyłączona",
	CROSS_SITE_NAVIGATION_LOGIN_BLOCKED:
		"Logowanie przez nawigację między witrynami zostało zablokowane. To żądanie wygląda na atak CSRF.",
	INVALID_ORIGIN: "Nieprawidłowe źródło",
	INVALID_CALLBACK_URL: "Nieprawidłowy callbackURL",
	INVALID_REDIRECT_URL: "Nieprawidłowy redirectURL",
	INVALID_ERROR_CALLBACK_URL: "Nieprawidłowy errorCallbackURL",
	INVALID_NEW_USER_CALLBACK_URL: "Nieprawidłowy newUserCallbackURL",
	MISSING_OR_NULL_ORIGIN: "Brak Origin lub wartość null",
	CALLBACK_URL_REQUIRED: "callbackURL jest wymagany",
	FAILED_TO_CREATE_VERIFICATION: "Nie udało się utworzyć weryfikacji",
	FIELD_NOT_ALLOWED: "Ustawienie pola nie jest dozwolone",
	ASYNC_VALIDATION_NOT_SUPPORTED:
		"Walidacja asynchroniczna nie jest obsługiwana",
	METHOD_NOT_ALLOWED_DEFER_SESSION_REQUIRED:
		"Metoda POST wymaga włączenia deferSessionRefresh w konfiguracji sesji",
	BODY_MUST_BE_AN_OBJECT: "Treść żądania musi być obiektem",
	TOO_MANY_REQUESTS: "Zbyt wiele żądań. Spróbuj ponownie później.",
	// Email OTP plugin
	OTP_EXPIRED: "Kod wygasł",
	INVALID_OTP: "Kod jest nieprawidłowy",
	TOO_MANY_ATTEMPTS: "Zbyt wiele prób",
	SEND_VERIFICATION_NOT_IMPLEMENTED:
		"Wysyłanie wiadomości weryfikacyjnych nie jest skonfigurowane",
	INVALID_OTP_TYPE: "Nieprawidłowy typ kodu",
	OTP_IS_HASHED:
		"Kod jest przechowywany w postaci skrótu i nie można go zwrócić jawnym tekstem",
	CHANGE_EMAIL_WITH_OTP_DISABLED:
		"Zmiana adresu e-mail za pomocą kodu jest wyłączona",
	EMAIL_IS_THE_SAME: "Adres e-mail jest taki sam",
	CURRENT_EMAIL_OTP_REQUIRED:
		"Do weryfikacji obecnego adresu e-mail wymagany jest kod",
	EMAIL_ALREADY_IN_USE: "Adres e-mail jest już używany",
	OTP_VERIFICATION_FAILED: "Nie udało się zweryfikować kodu",
	// Two-factor plugin
	OTP_NOT_ENABLED: "Kody jednorazowe nie są włączone",
	OTP_NOT_CONFIGURED: "Kody jednorazowe nie są dostępne",
	OTP_HAS_EXPIRED: "Kod wygasł",
	TOTP_NOT_ENABLED: "Aplikacja uwierzytelniająca nie jest włączona",
	TOTP_ALREADY_ENABLED: "Aplikacja uwierzytelniająca jest już włączona",
	TOTP_NOT_CONFIGURED: "Aplikacja uwierzytelniająca nie jest dostępna",
	PASSKEY_NOT_CONFIGURED: "Klucze dostępu nie są dostępne jako drugi składnik",
	PASSKEY_NOT_REGISTERED: "Najpierw zarejestruj klucz dostępu",
	SETUP_ALREADY_STARTED:
		"W tym samym czasie rozpoczęto inną konfigurację weryfikacji dwuetapowej. Zacznij od nowa.",
	SECOND_FACTOR_CHANGE_IN_PROGRESS:
		"Inna zmiana kluczy dostępu lub weryfikacji dwuetapowej tego konta nie została jeszcze zakończona. Spróbuj ponownie.",
	SECOND_FACTOR_CHANGE_TIMED_OUT:
		"Ta zmiana weryfikacji dwuetapowej trwała zbyt długo i została przerwana. Sprawdź, czy jest włączona, i zacznij od nowa.",
	TWO_FACTOR_NOT_ENABLED: "Weryfikacja dwuetapowa nie jest włączona",
	BACKUP_CODES_NOT_ENABLED: "Kody zapasowe nie są włączone",
	INVALID_BACKUP_CODE: "Kod zapasowy jest nieprawidłowy",
	INVALID_CODE: "Kod jest nieprawidłowy",
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: "Zbyt wiele prób. Poproś o nowy kod.",
	ACCOUNT_TEMPORARILY_LOCKED:
		"Zbyt wiele nieudanych prób. Twoje konto jest tymczasowo zablokowane. Spróbuj ponownie później.",
	INVALID_TWO_FACTOR_COOKIE:
		"Krok logowania nie jest już ważny. Zaloguj się ponownie.",
	FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE:
		"Nie udało się unieważnić wyzwania uwierzytelniania dwuskładnikowego",
	SECOND_FACTOR_REQUIRED:
		"To konto ma włączoną weryfikację dwuetapową. Potwierdź kodem z drugiego etapu.",
	PROVIDER_NOT_LINKED:
		"Ta metoda logowania nie jest powiązana z kontem. Zaloguj się w inny sposób, a następnie powiąż ją w ustawieniach konta.",
	// Organization plugin
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION:
		"Nie masz uprawnień do utworzenia nowej organizacji",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS:
		"Osiągnięto maksymalną liczbę organizacji",
	ORGANIZATION_ALREADY_EXISTS: "Organizacja już istnieje",
	ORGANIZATION_SLUG_ALREADY_TAKEN: "Slug organizacji jest już zajęty",
	ORGANIZATION_NOT_FOUND: "Organizacja nie znaleziona",
	ORGANIZATION_DELETION_DISABLED: "Usuwanie organizacji jest wyłączone",
	USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION:
		"Użytkownik nie jest członkiem organizacji",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_ORGANIZATION:
		"Nie masz uprawnień do aktualizacji tej organizacji",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_ORGANIZATION:
		"Nie masz uprawnień do usunięcia tej organizacji",
	NO_ACTIVE_ORGANIZATION: "Brak aktywnej organizacji",
	USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION:
		"Użytkownik jest już członkiem tej organizacji",
	MEMBER_NOT_FOUND: "Członek nie znaleziony",
	ROLE_NOT_FOUND: "Rola nie znaleziona",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM:
		"Nie masz uprawnień do utworzenia nowego zespołu",
	TEAM_ALREADY_EXISTS: "Zespół już istnieje",
	TEAM_NOT_FOUND: "Zespół nie znaleziony",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
		"Nie możesz opuścić organizacji jako jedyny właściciel",
	YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION:
		"Jesteś jedynym właścicielem organizacji. Potwierdź, że może ona pozostać bez właściciela, zanim usuniesz swoje konto",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER:
		"Nie możesz pozostawić organizacji bez właściciela",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER:
		"Nie masz uprawnień do usunięcia tego członka",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION:
		"Nie masz uprawnień do zapraszania użytkowników do tej organizacji",
	USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
		"Użytkownik został już zaproszony do tej organizacji",
	INVITATION_NOT_FOUND: "Zaproszenie nie znalezione",
	YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION:
		"Nie jesteś adresatem zaproszenia",
	EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
		"Przed przyjęciem lub odrzuceniem zaproszenia wymagana jest weryfikacja adresu e-mail",
	EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
		"Do wyświetlania zaproszeń lub ich listy dla adresu e-mail sesji wymagana jest weryfikacja adresu e-mail",
	YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION:
		"Nie masz uprawnień do anulowania tego zaproszenia",
	YOU_ARE_NOT_ALLOWED_TO_LIST_INVITATIONS:
		"Nie masz uprawnień do wyświetlania listy zaproszeń tej organizacji",
	INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION:
		"Osoba zapraszająca nie jest już członkiem organizacji",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE:
		"Nie masz uprawnień do zaproszenia użytkownika z tą rolą",
	FAILED_TO_RETRIEVE_INVITATION: "Nie udało się pobrać zaproszenia",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS:
		"Osiągnięto maksymalną liczbę zespołów",
	UNABLE_TO_REMOVE_LAST_TEAM: "Nie można usunąć ostatniego zespołu",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER:
		"Nie masz uprawnień do aktualizacji tego członka",
	ORGANIZATION_MEMBERSHIP_LIMIT_REACHED:
		"Osiągnięto limit członków organizacji",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION:
		"Nie masz uprawnień do tworzenia zespołów w tej organizacji",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_TEAMS_IN_THIS_ORGANIZATION:
		"Nie masz uprawnień do usuwania zespołów w tej organizacji",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_TEAM:
		"Nie masz uprawnień do aktualizacji tego zespołu",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_TEAM:
		"Nie masz uprawnień do usunięcia tego zespołu",
	INVITATION_LIMIT_REACHED: "Osiągnięto limit zaproszeń",
	INVITATION_EMAIL_NOT_SENT:
		"Nie udało się wysłać wiadomości z zaproszeniem, więc nikt nie został zaproszony",
	TEAM_MEMBER_LIMIT_REACHED: "Osiągnięto limit członków zespołu",
	USER_IS_NOT_A_MEMBER_OF_THE_TEAM: "Użytkownik nie jest członkiem zespołu",
	YOU_CAN_NOT_ACCESS_THE_MEMBERS_OF_THIS_TEAM:
		"Nie masz uprawnień do wyświetlania listy członków tego zespołu",
	YOU_DO_NOT_HAVE_AN_ACTIVE_TEAM: "Nie masz aktywnego zespołu",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM_MEMBER:
		"Nie masz uprawnień do utworzenia nowego członka",
	YOU_ARE_NOT_ALLOWED_TO_REMOVE_A_TEAM_MEMBER:
		"Nie masz uprawnień do usunięcia członka zespołu",
	YOU_ARE_NOT_ALLOWED_TO_ACCESS_THIS_ORGANIZATION:
		"Nie masz uprawnień do uzyskania dostępu do tej organizacji jako właściciel",
	YOU_ARE_NOT_A_MEMBER_OF_THIS_ORGANIZATION:
		"Nie jesteś członkiem tej organizacji",
	MISSING_AC_INSTANCE:
		"Dynamiczna kontrola dostępu wymaga wstępnie zdefiniowanej instancji ac we wtyczce auth serwera. Więcej informacji znajdziesz w logach serwera",
	YOU_MUST_BE_IN_AN_ORGANIZATION_TO_CREATE_A_ROLE:
		"Aby utworzyć rolę, musisz należeć do organizacji",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_ROLE: "Nie masz uprawnień do utworzenia roli",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_A_ROLE:
		"Nie masz uprawnień do aktualizacji roli",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_A_ROLE: "Nie masz uprawnień do usunięcia roli",
	YOU_ARE_NOT_ALLOWED_TO_READ_A_ROLE: "Nie masz uprawnień do odczytu roli",
	YOU_ARE_NOT_ALLOWED_TO_LIST_A_ROLE:
		"Nie masz uprawnień do wyświetlania listy ról",
	YOU_ARE_NOT_ALLOWED_TO_GET_A_ROLE: "Nie masz uprawnień do pobrania roli",
	TOO_MANY_ROLES: "Ta organizacja ma zbyt wiele ról",
	TOO_MANY_MEMBER_ROLES: "Członek ma przypisanych zbyt wiele ról",
	PERMISSION_CHECK_LIMIT_EXCEEDED:
		"W jednym sprawdzeniu zażądano zbyt wielu uprawnień",
	INVALID_PERMISSION_REQUEST: "Nieprawidłowe żądanie sprawdzenia uprawnień",
	INVALID_RESOURCE: "Podane uprawnienie zawiera nieprawidłowy zasób",
	ROLE_NAME_IS_ALREADY_TAKEN: "Ta nazwa roli jest już zajęta",
	INVALID_ROLE_NAME: "Nazwa roli jest nieprawidłowa",
	CANNOT_DELETE_A_PRE_DEFINED_ROLE:
		"Nie można usunąć wstępnie zdefiniowanej roli",
	ROLE_IS_ASSIGNED_TO_MEMBERS:
		"Nie można usunąć roli przypisanej do członków. Najpierw przypisz członkom inną rolę",
	INVALID_TEAM_ID: "Identyfikator zespołu zawiera zastrzeżony znak",
	// Admin plugin
	YOU_CANNOT_BAN_YOURSELF: "Nie możesz zbanować siebie",
	YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE:
		"Nie masz uprawnień do zmiany roli użytkowników",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_USERS:
		"Nie masz uprawnień do tworzenia użytkowników",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS:
		"Nie masz uprawnień do wyświetlania listy użytkowników",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS_SESSIONS:
		"Nie masz uprawnień do wyświetlania listy sesji użytkowników",
	YOU_ARE_NOT_ALLOWED_TO_BAN_USERS:
		"Nie masz uprawnień do banowania użytkowników",
	YOU_ARE_NOT_ALLOWED_TO_IMPERSONATE_USERS:
		"Nie masz uprawnień do podszywania się pod użytkowników",
	YOU_ARE_NOT_ALLOWED_TO_REVOKE_USERS_SESSIONS:
		"Nie masz uprawnień do unieważniania sesji użytkowników",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_USERS:
		"Nie masz uprawnień do usuwania użytkowników",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PASSWORD:
		"Nie masz uprawnień do ustawiania hasła użytkowników",
	BANNED_USER: "Zbanowano Cię w tej aplikacji",
	YOU_ARE_NOT_ALLOWED_TO_GET_USER: "Nie masz uprawnień do pobrania użytkownika",
	NO_DATA_TO_UPDATE: "Brak danych do aktualizacji",
	TWO_FACTOR_CLAIM_CANNOT_BE_UPDATED:
		"Blokady weryfikacji dwuetapowej konta nie można ustawić",
	TWO_FACTOR_ENABLED_MUST_BE_A_BOOLEAN:
		"twoFactorEnabled musi mieć wartość true lub false",
	TWO_FACTOR_NEEDS_A_SECOND_STEP:
		"To konto nie ma czym wykonać drugiego etapu. Weryfikację dwuetapową włącza samo konto albo potrzebne są wysyłane kody lub klucz dostępu.",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_USERS:
		"Nie masz uprawnień do aktualizowania użytkowników",
	YOU_CANNOT_REMOVE_YOURSELF: "Nie możesz usunąć siebie",
	YOU_ARE_NOT_ALLOWED_TO_SET_NON_EXISTENT_VALUE:
		"Nie masz uprawnień do ustawienia nieistniejącej wartości roli",
	YOU_CANNOT_IMPERSONATE_ADMINS: "Nie możesz podszywać się pod administratorów",
	INVALID_ROLE_TYPE: "Nieprawidłowy typ roli",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_EMAIL:
		"Nie masz uprawnień do aktualizowania adresu e-mail użytkowników",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PHONE_NUMBER:
		"Nie masz uprawnień do aktualizowania numeru telefonu użytkowników",
	PASSWORD_CANNOT_BE_UPDATED_VIA_UPDATE_USER:
		"Hasło nie może zostać zaktualizowane przez update-user. Zamiast tego użyj endpointu set-user-password",
	USER_ID_CANNOT_BE_UPDATED:
		"Identyfikator użytkownika nie może zostać zaktualizowany",
	// Phone number plugin
	INVALID_PHONE_NUMBER: "Nieprawidłowy numer telefonu",
	PHONE_NUMBER_EXIST: "Numer telefonu już istnieje",
	PHONE_NUMBER_NOT_EXIST: "Numer telefonu nie jest zarejestrowany",
	INVALID_PHONE_NUMBER_OR_PASSWORD: "Nieprawidłowy numer telefonu lub hasło",
	UNEXPECTED_ERROR: "Nieoczekiwany błąd",
	OTP_NOT_FOUND: "Kod OTP nie znaleziony",
	PHONE_NUMBER_NOT_VERIFIED: "Numer telefonu nie został zweryfikowany",
	PHONE_NUMBER_PENDING_VERIFICATION:
		"Numer telefonu wymaga dowodu własności konta",
	PHONE_NUMBER_CANNOT_BE_UPDATED:
		"Numer telefonu nie może zostać zaktualizowany",
	PHONE_NUMBER_CANNOT_BE_SET:
		"Numer telefonu można ustawić tylko przez jego weryfikację",
	SEND_OTP_NOT_IMPLEMENTED: "sendOTP nie jest zaimplementowane",
	// Username plugin
	INVALID_USERNAME_OR_PASSWORD: "Nieprawidłowa nazwa użytkownika lub hasło",
	USERNAME_IS_ALREADY_TAKEN:
		"Nazwa użytkownika jest już zajęta. Spróbuj innej.",
	USERNAME_TOO_SHORT: "Nazwa użytkownika jest za krótka",
	USERNAME_TOO_LONG: "Nazwa użytkownika jest za długa",
	INVALID_USERNAME: "Nazwa użytkownika jest nieprawidłowa",
	INVALID_DISPLAY_USERNAME: "Wyświetlana nazwa użytkownika jest nieprawidłowa",
	USERNAME_IS_IMMUTABLE: "Nazwa użytkownika nie może zostać zaktualizowana",
	// Waitlist plugin
	INVITATION_REQUIRED: "Do rejestracji wymagane jest zaproszenie",
	INVALID_INVITATION: "Zaproszenie jest nieprawidłowe lub wygasło",
	NOT_ALLOWED_TO_MANAGE_WAITLIST:
		"Nie masz uprawnień do zarządzania listą oczekujących",
	// Audit log plugin
	NOT_ALLOWED_TO_READ_AUDIT_LOG:
		"Nie masz uprawnień do odczytu tych wpisów dziennika audytu",
	// Passkey plugin
	ORIGIN_NOT_CONFIGURED:
		"Źródło kluczy dostępu nie jest skonfigurowane. Ustaw opcję `origin` wtyczki passkey lub skonfiguruj `baseURL`.",
	CHALLENGE_NOT_FOUND: "Wyzwanie nie znalezione",
	SIGN_IN_DISABLED: "Logowanie samym kluczem dostępu jest wyłączone",
	SETUP_NOT_STARTED:
		"Żadna konfiguracja weryfikacji dwuetapowej kluczem dostępu nie czeka na dokończenie.",
	USER_VERIFICATION_REQUIRED:
		"To konto ma włączoną weryfikację dwuetapową. Zaloguj się hasłem lub kluczem dostępu, który sprawdza Twój PIN, odcisk palca lub twarz.",
	PASSKEY_REMOVAL_PENDING:
		"Klucz dostępu tego konta jest usuwany, a baza danych jeszcze tego nie potwierdziła. Nie liczy się już jako klucz dostępu konta. Poproś o to usunięcie ponownie; dopóki się nie zakończy, nie można usunąć żadnego innego klucza dostępu.",
	PASSKEY_NOT_REMOVED:
		"Nie udało się usunąć klucza dostępu. Nic nie zostało zmienione.",
	ONLY_SECOND_FACTOR:
		"Ten klucz dostępu jest jedynym drugim składnikiem konta. Zanim go usuniesz, dodaj inny lub wyłącz weryfikację dwuetapową.",
	YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY:
		"Nie masz uprawnień do zarejestrowania tego klucza dostępu",
	FAILED_TO_VERIFY_REGISTRATION: "Nie udało się zweryfikować rejestracji",
	PASSKEY_NOT_FOUND: "Klucz dostępu nie znaleziony",
	AUTHENTICATION_FAILED: "Uwierzytelnianie nie powiodło się",
	UNABLE_TO_CREATE_SESSION: "Nie udało się utworzyć sesji",
	FAILED_TO_UPDATE_PASSKEY: "Nie udało się zaktualizować klucza dostępu",
	PREVIOUSLY_REGISTERED: "Zarejestrowano już wcześniej",
	REGISTRATION_CANCELLED: "Rejestracja anulowana",
	AUTH_CANCELLED: "Uwierzytelnianie anulowane",
	UNKNOWN_ERROR: "Coś poszło nie tak",
	SESSION_REQUIRED: "Rejestracja klucza dostępu wymaga uwierzytelnionej sesji",
	RESOLVE_USER_REQUIRED:
		"Rejestracja klucza dostępu wymaga uwierzytelnionej sesji albo wywołania zwrotnego resolveUser, gdy requireSession ma wartość false",
	RESOLVED_USER_INVALID: "Ustalony użytkownik jest nieprawidłowy",
	// Anonymous plugin
	INVALID_EMAIL_FORMAT:
		"Adres e-mail nie został wygenerowany w prawidłowym formacie",
	COULD_NOT_CREATE_SESSION: "Nie udało się utworzyć sesji",
	ANONYMOUS_USERS_CANNOT_SIGN_IN_AGAIN_ANONYMOUSLY:
		"Anonimowi użytkownicy nie mogą ponownie zalogować się anonimowo",
	FAILED_TO_DELETE_ANONYMOUS_USER:
		"Nie udało się usunąć anonimowego użytkownika",
	FAILED_TO_DELETE_ANONYMOUS_USER_SESSIONS:
		"Nie udało się usunąć sesji anonimowego użytkownika",
	USER_IS_NOT_ANONYMOUS: "Użytkownik nie jest anonimowy",
	DELETE_ANONYMOUS_USER_DISABLED:
		"Usuwanie anonimowych użytkowników jest wyłączone",
	// Multi-session plugin
	INVALID_SESSION_TOKEN: "Nieprawidłowy token sesji",
	// Generic OAuth plugin
	INVALID_OAUTH_CONFIGURATION: "Nieprawidłowa konfiguracja OAuth",
	TOKEN_URL_NOT_FOUND:
		"Nieprawidłowa konfiguracja OAuth. Adres URL tokenu nie znaleziony.",
	PUSHED_AUTHORIZATION_REQUEST_FAILED:
		"Wypchnięte żądanie autoryzacji nie powiodło się",
	USER_INFO_SUBJECT_MISMATCH:
		"Odpowiedź UserInfo i token ID wskazują różnych użytkowników",
	// Device authorization plugin
	INVALID_DEVICE_CODE: "Nieprawidłowy kod urządzenia",
	EXPIRED_DEVICE_CODE: "Kod urządzenia wygasł",
	EXPIRED_USER_CODE: "Kod użytkownika wygasł",
	AUTHORIZATION_PENDING: "Oczekiwanie na autoryzację",
	ACCESS_DENIED: "Odmowa dostępu",
	INVALID_USER_CODE: "Nieprawidłowy kod użytkownika",
	DEVICE_CODE_ALREADY_PROCESSED: "Kod urządzenia został już przetworzony",
	DEVICE_CODE_NOT_CLAIMED:
		"Kod urządzenia nie został zarezerwowany przez sesję weryfikującą; przed zatwierdzeniem lub odrzuceniem wywołaj po zalogowaniu `GET /device` z `user_code`",
	POLLING_TOO_FREQUENTLY: "Zbyt częste odpytywanie",
	INVALID_DEVICE_CODE_STATUS: "Nieprawidłowy status kodu urządzenia",
	AUTHENTICATION_REQUIRED: "Wymagane uwierzytelnienie",
	// Captcha plugin
	VERIFICATION_FAILED: "Weryfikacja Captcha nie powiodła się",
	MISSING_RESPONSE: "Brak odpowiedzi CAPTCHA",
	// OAuth popup plugin
	POPUP_SIGN_IN_FAILED: "Logowanie w wyskakującym oknie nie powiodło się",
	POPUP_BLOCKED:
		"Wyskakujące okno logowania zostało zablokowane przez przeglądarkę",
	POPUP_CLOSED:
		"Wyskakujące okno logowania zostało zamknięte przed zakończeniem logowania",
	POPUP_TIMEOUT: "Upłynął limit czasu wyskakującego okna logowania",
	// Have I Been Pwned plugin
	PASSWORD_COMPROMISED: "Podane hasło zostało ujawnione. Wybierz inne hasło.",
	// API key plugin
	INVALID_METADATA_TYPE:
		"metadata musi być obiektem lub mieć wartość undefined",
	REFILL_AMOUNT_AND_INTERVAL_REQUIRED:
		"refillAmount jest wymagane, gdy podano refillInterval",
	REFILL_INTERVAL_AND_AMOUNT_REQUIRED:
		"refillInterval jest wymagane, gdy podano refillAmount",
	USER_BANNED: "Użytkownik jest zbanowany",
	UNAUTHORIZED_SESSION: "Nieautoryzowana lub nieprawidłowa sesja",
	KEY_NOT_FOUND: "Klucz API nie znaleziony",
	KEY_DISABLED: "Klucz API jest wyłączony",
	KEY_EXPIRED: "Klucz API wygasł",
	USAGE_EXCEEDED: "Klucz API osiągnął limit użycia",
	KEY_NOT_RECOVERABLE: "Klucza API nie można odzyskać",
	EXPIRES_IN_IS_TOO_SMALL:
		"expiresIn jest mniejsze niż wstępnie zdefiniowana wartość minimalna.",
	EXPIRES_IN_IS_TOO_LARGE:
		"expiresIn jest większe niż wstępnie zdefiniowana wartość maksymalna.",
	INVALID_REMAINING: "Pozostała liczba użyć jest za duża albo za mała.",
	INVALID_PREFIX_LENGTH: "Długość prefiksu jest za duża albo za mała.",
	INVALID_NAME_LENGTH: "Długość nazwy jest za duża albo za mała.",
	METADATA_DISABLED: "Metadane są wyłączone.",
	RATE_LIMIT_EXCEEDED: "Przekroczono limit żądań.",
	RATE_LIMITED: "Przekroczono limit żądań.",
	NO_VALUES_TO_UPDATE: "Brak wartości do aktualizacji.",
	KEY_DISABLED_EXPIRATION:
		"Niestandardowe wartości wygaśnięcia klucza są wyłączone.",
	INVALID_API_KEY: "Nieprawidłowy klucz API.",
	INVALID_USER_ID_FROM_API_KEY:
		"Identyfikator użytkownika z klucza API jest nieprawidłowy.",
	INVALID_REFERENCE_ID_FROM_API_KEY:
		"Identyfikator referencyjny z klucza API jest nieprawidłowy.",
	INVALID_API_KEY_GETTER_RETURN_TYPE:
		"Getter klucza API zwrócił nieprawidłowy typ klucza. Oczekiwano string.",
	SERVER_ONLY_PROPERTY:
		"Właściwość, którą próbujesz ustawić, można ustawić tylko z instancji auth serwera.",
	FAILED_TO_UPDATE_API_KEY: "Nie udało się zaktualizować klucza API",
	NAME_REQUIRED: "Nazwa klucza API jest wymagana.",
	ORGANIZATION_ID_REQUIRED:
		"ID organizacji jest wymagane dla kluczy API należących do organizacji.",
	USER_NOT_MEMBER_OF_ORGANIZATION:
		"Nie jesteś członkiem organizacji, do której należy ten klucz API.",
	INSUFFICIENT_API_KEY_PERMISSIONS:
		"Nie masz uprawnień do wykonania tej akcji na kluczach API organizacji.",
	NO_DEFAULT_API_KEY_CONFIGURATION_FOUND:
		"Nie znaleziono domyślnej konfiguracji api-key.",
	ORGANIZATION_PLUGIN_REQUIRED:
		"Wtyczka organization jest wymagana dla kluczy API należących do organizacji. Zainstaluj i skonfiguruj wtyczkę organization.",
	// CIBA plugin
	INVALID_SCOPE: "Żądany zakres musi zawierać 'openid'",
	RESOURCE_DROPS_OPENID: "Żądane zasoby nie zezwalają na zakres 'openid'",
	UNAPPROVED_RESOURCE: "Żądany zasób nie został zatwierdzony dla tego żądania",
	INVALID_BINDING_MESSAGE: "binding_message musi być zwykłym tekstem",
	UNKNOWN_USER_ID: "Nie znaleziono użytkownika określonego przez wskazówkę",
	EXACTLY_ONE_HINT:
		"Wymagany jest dokładnie jeden z parametrów login_hint, id_token_hint lub login_hint_token",
	UNSUPPORTED_HINT: "Obsługiwany jest tylko login_hint",
	UNSUPPORTED_DELIVERY_MODE:
		"Klient nie jest zarejestrowany dla żadnego trybu dostarczania obsługiwanego przez ten serwer",
	NOTIFICATION_TOKEN_REQUIRED:
		"client_notification_token jest wymagany przy dostarczaniu w trybie ping",
	INVALID_AUTH_REQ_ID: "auth_req_id jest nieprawidłowy lub został już użyty",
	EXPIRED_AUTH_REQ_ID: "auth_req_id wygasł",
	UNKNOWN_REQUEST:
		"To żądanie logowania jest nieprawidłowe, wygasło lub zostało wysłane na inne konto",
	SCOPE_NOT_REQUESTED:
		"Zatwierdzone zakresy muszą należeć do żądanych zakresów",
	INVALID_AUTHORIZATION_DETAILS:
		"authorization_details mają nieprawidłową strukturę, nieobsługiwany typ albo są nieprawidłowe dla swojego typu",
	AUTHORIZATION_DETAILS_ON_POLL:
		"authorization_details nie jest akceptowane podczas odpytywania endpointu tokenu",
	INVALID_ACTOR:
		"Aktor tego żądania nie jest prawidłowym oświadczeniem act według RFC 8693",
	UNSUPPORTED_ACR:
		'Wartość acr, albo "0", gdy jej nie podano, nie znajduje się w acrValuesSupported dostawcy',
	// SSO plugin
	SINGLE_LOGOUT_NOT_ENABLED: "Wylogowanie jednokrotne nie jest włączone",
	INVALID_LOGOUT_RESPONSE: "Nieprawidłowy LogoutResponse",
	INVALID_LOGOUT_REQUEST: "Nieprawidłowy LogoutRequest",
	LOGOUT_FAILED_AT_IDP: "Wylogowanie nie powiodło się po stronie IdP",
	IDP_SLO_NOT_SUPPORTED: "IdP nie obsługuje usługi wylogowania jednokrotnego",
	SAML_PROVIDER_NOT_FOUND: "Dostawca SAML nie znaleziony",
	CERT_SOURCE_MISSING:
		"samlConfig wymaga certyfikatu podpisującego (cert lub idpMetadata.cert) albo dokumentu XML w idpMetadata.metadata.",
	// SSO: provider registration and domain verification
	DOMAIN_VERIFIED: "Domena została już zweryfikowana",
	IDENTIFIER_TOO_LONG:
		"Identyfikator weryfikacji przekracza limit 63 znaków etykiety DNS",
	NO_PENDING_VERIFICATION: "Brak oczekującej weryfikacji domeny",
	DOMAIN_VERIFICATION_FAILED:
		"Nie udało się zweryfikować własności domeny. Spróbuj ponownie później",
	INVALID_DOMAIN: "Nieprawidłowa domena",
	SSO_PROVIDER_CHANGED:
		"Dostawca SSO zmienił się w trakcie przetwarzania żądania. Wczytaj dostawcę ponownie i spróbuj jeszcze raz",
	SSO_PROVIDER_MUTATION_REJECTED: "Zmiana dostawcy SSO jest niedozwolona",
	SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH:
		"Metadane dostawcy usług SAML muszą wymagać podpisanych asercji",
	SAML_INVALID_SP_METADATA: "Nieprawidłowe metadane dostawcy usług SAML",
	// SSO: managing a provider, and what a callback sends on as `error=`
	SSO_PROVIDER_REGISTRATION_DISABLED:
		"Rejestracja dostawców SSO jest wyłączona",
	SSO_PROVIDER_LIMIT_REACHED: "Osiągnięto maksymalną liczbę dostawców SSO",
	SSO_NOT_AN_ORGANIZATION_MEMBER: "Nie jesteś członkiem tej organizacji",
	SSO_ORGANIZATION_ADMIN_REQUIRED:
		"Aby rejestrować dostawców SSO, musisz być właścicielem lub administratorem organizacji",
	SSO_PROVIDER_ID_RESERVED:
		"Ten identyfikator dostawcy jest zastrzeżony i nie może być użyty dla dostawcy SSO",
	SSO_PROVIDER_ALREADY_EXISTS:
		"Dostawca SSO o tym identyfikatorze już istnieje",
	SSO_PROVIDER_NOT_FOUND: "Nie znaleziono dostawcy SSO",
	SSO_DOMAIN_NOT_VERIFIED: "Domena dostawcy nie została zweryfikowana",
	SSO_INVALID_PROVIDER: "Nieprawidłowy dostawca SSO",
	SSO_PROVIDER_PRIVATE_ADDRESS:
		"Ten dostawca SSO znajduje się w sieci prywatnej i nie można go użyć",
	SSO_PROVIDER_ORIGIN_NOT_ALLOWED:
		"Ten dostawca SSO ma adres, którego nie ma na liście dozwolonych adresów",
	SSO_PROVIDER_ACCESS_DENIED: "Nie masz dostępu do tego dostawcy",
	SSO_PROVIDER_HAS_LINKED_ACCOUNTS:
		"Nie można zmienić pól tożsamości dostawcy SSO, dopóki istnieją powiązane konta",
	MISSING_USER_INFO:
		"Dostawca tożsamości nie przesłał identyfikatora użytkownika ani adresu e-mail",
	SSO_PROFILE_MAPPING_FAILED: "Nie udało się zmapować profilu SSO",
	SSO_USER_RESOLUTION_FAILED: "Nie udało się ustalić użytkownika SSO",
	// SIWE plugin
	SIWE_INVALID_NONCE:
		"SIWE getNonce musi zwracać nonce ERC-4361: od 8 do 250 znaków alfanumerycznych.",
	UNAUTHORIZED_SIWE_MESSAGE_MISMATCH:
		"Brak autoryzacji: wiadomość SIWE nie odpowiada oczekiwanemu nonce, domenie, adresowi ani identyfikatorowi łańcucha",
	UNAUTHORIZED_INVALID_OR_EXPIRED_NONCE:
		"Brak autoryzacji: nieprawidłowy lub wygasły nonce",
	UNAUTHORIZED_SIWE_MESSAGE_EXPIRED: "Brak autoryzacji: wiadomość SIWE wygasła",
	UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID:
		"Brak autoryzacji: wiadomość SIWE nie jest jeszcze ważna",
	// DBSC plugin
	INVALID_REGISTRATION:
		"Nieprawidłowa rejestracja sesji powiązanej z urządzeniem",
	SESSION_ALREADY_BOUND: "Sesja jest już powiązana z urządzeniem",
	// OpsisID plugin
	OPSISID_UNAVAILABLE:
		"Nie udało się połączyć z OpsisID lub odrzucił on żądanie",
	WEBHOOK_NOT_CONFIGURED: "Nie skonfigurowano sekretu webhooka OpsisID",
	INVALID_WEBHOOK_SIGNATURE: "Podpis webhooka OpsisID jest nieprawidłowy",
	// Agent auth plugin
	INVALID_REQUEST:
		"Nieprawidłowo sformułowane żądanie, brak wymaganych pól lub nieprawidłowe typy parametrów",
	INVALID_JWT:
		"JWT jest nieprawidłowy, wygasł lub weryfikacja podpisu nie powiodła się",
	AGENT_REVOKED: "Agent został unieważniony",
	GRANT_REVOKED: "Przyznane uprawnienie zostało cofnięte",
	AGENT_EXPIRED: "Sesja agenta wygasła",
	ABSOLUTE_LIFETIME_EXCEEDED: "Upłynął maksymalny czas życia agenta",
	AGENT_PENDING: "Agent nadal oczekuje na zatwierdzenie",
	AGENT_REJECTED: "Odrzucono rejestrację agenta",
	AGENT_CLAIMED: "Agent został przejęty i nie jest już aktywny",
	AGENT_NOT_EXPIRED: "Agent nie jest w stanie wygaśnięcia",
	HOST_REVOKED: "Host został unieważniony",
	HOST_PENDING: "Host nadal oczekuje na zatwierdzenie",
	UNAUTHORIZED: "Nie masz uprawnień do wykonania tej czynności",
	INTERNAL_ERROR: "Serwer nie mógł zrealizować żądania",
	UNSUPPORTED_MODE: "Ten serwer nie obsługuje żądanego trybu",
	UNSUPPORTED_ALGORITHM:
		"Algorytm klucza nie należy do zestawu obsługiwanego przez serwer",
	INVALID_CAPABILITIES:
		"Co najmniej jedna z żądanych nazw uprawnień nie istnieje lub jest zablokowana",
	AGENT_EXISTS: "Agent z tym kluczem publicznym jest już zarejestrowany",
	ALREADY_GRANTED: "Wszystkie żądane uprawnienia zostały już przyznane",
	CAPABILITY_NOT_GRANTED: "Agent nie ma aktywnego przyznania tego uprawnienia",
	LIMIT_EXCEEDED: "Żądanie przekracza limity agenta dla tego uprawnienia",
	CAPABILITY_BLOCKED:
		"Co najmniej jedno z żądanych uprawnień jest zablokowane przez zasady serwera",
	AGENT_NOT_FOUND: "Agent nie znaleziony",
	HOST_NOT_FOUND: "Host nie znaleziony",
	INVALID_PUBLIC_KEY:
		"Klucz publiczny jest nieprawidłowy lub błędnie sformułowany",
	JWT_REPLAY: "JWT został już użyty",
	REQUEST_BINDING_MISMATCH: "Powiązanie żądania nie zgadza się z JWT",
	HOST_EXPIRED: "Host wygasł",
	HOST_ALREADY_LINKED: "Host jest już połączony z innym użytkownikiem",
	HOST_KEY_PROOF_REQUIRED:
		"Ten punkt końcowy wymaga dowodu klucza hosta (host-key-proof+jwt podpisanego tym kluczem), aby zarejestrować klucz hosta. Zaktualizuj @entro-auth/agent i @entro-auth/agent-cli, które go wysyłają.",
	HOST_KEY_PROOF_INVALID:
		"Dowód klucza hosta jest nieprawidłowy, wygasł, został użyty ponownie lub nie jest powiązany z tym żądaniem",
	HOST_NOT_PENDING_ENROLLMENT:
		"Host nie jest w stanie oczekiwania na rejestrację",
	DYNAMIC_HOST_REGISTRATION_DISABLED:
		"Dynamiczna rejestracja hostów jest wyłączona. Włącz ją, przekazując `allowDynamicHostRegistration: true` do `agentAuth({...})`, lub zarejestruj hosta z wyprzedzeniem przez `POST /host/create` + `POST /host/enroll`. Zobacz https://entroauth.com/docs/plugins/agent-auth",
	ENROLLMENT_TOKEN_INVALID: "Token rejestracyjny jest nieprawidłowy",
	ENROLLMENT_TOKEN_EXPIRED: "Token rejestracyjny wygasł",
	CAPABILITY_REQUEST_NOT_FOUND: "Żądanie uprawnienia nie znalezione",
	CAPABILITY_REQUEST_ALREADY_RESOLVED:
		"Żądanie uprawnienia zostało już rozpatrzone",
	CAPABILITY_REQUEST_OWNER_MISMATCH:
		"Żądanie uprawnienia nie należy do tego użytkownika",
	FRESH_SESSION_REQUIRED:
		"Ta operacja wymaga świeżej sesji uwierzytelnienia. Uwierzytelnij się ponownie i spróbuj jeszcze raz.",
	CAPABILITY_DENIED: "Żądanie uprawnienia zostało odrzucone",
	AGENT_LIMIT_REACHED:
		"Osiągnięto maksymalną liczbę aktywnych agentów na użytkownika",
	AUTONOMOUS_OWNER_REQUIRED:
		"Autonomiczni agenci wymagają ustalenia właściciela",
	CIBA_NOT_FOUND: "Żądanie uwierzytelnienia CIBA nie znalezione",
	CIBA_EXPIRED: "Żądanie uwierzytelnienia CIBA wygasło",
	CIBA_ALREADY_RESOLVED:
		"Żądanie uwierzytelnienia CIBA zostało już rozpatrzone",
	CIBA_SLOW_DOWN: "Zbyt częste odpytywanie, zwolnij",
	UNKNOWN_CAPABILITIES:
		"Co najmniej jedna nazwa uprawnienia nie jest rozpoznawana",
	CAPABILITY_NOT_FOUND: "Uprawnienie nie istnieje",
	AUTH_REQUIRED_FOR_CAPABILITIES:
		"Ten serwer wymaga uwierzytelnienia, aby wyświetlić listę uprawnień. Najpierw połącz agenta, a następnie spróbuj ponownie z JWT agenta.",
	CONSTRAINT_VIOLATED: "Naruszono co najmniej jedno ograniczenie uprawnienia",
	EXECUTE_NOT_CONFIGURED:
		"Serwer nie ma skonfigurowanej obsługi wykonywania uprawnień",
	UNKNOWN_CONSTRAINT_OPERATOR: "Ograniczenie zawiera nierozpoznany operator",
	APPROVAL_EXPIRED: "Żądanie zatwierdzenia wygasło",
	WEBAUTHN_NOT_ENROLLED:
		"Brak zarejestrowanych kluczy dostępu. Zarejestruj klucz dostępu, zanim zatwierdzisz uprawnienia wymagające potwierdzenia fizycznej obecności.",
	WEBAUTHN_REQUIRED:
		"To zatwierdzenie wymaga potwierdzenia fizycznej obecności. Ukończ wyzwanie WebAuthn.",
	WEBAUTHN_VERIFICATION_FAILED: "Weryfikacja WebAuthn nie powiodła się",

	// SAML identity provider plugin
	UNKNOWN_SERVICE_PROVIDER: "Nieznany dostawca usług SAML",
	ACS_URL_NOT_ALLOWED:
		"AssertionConsumerServiceURL nie jest zarejestrowany dla tego dostawcy usług",
	IDP_INITIATED_NOT_ALLOWED:
		"Ta aplikacja nie przyjmuje logowania rozpoczętego przez dostawcę tożsamości",
	INVALID_SAML_REQUEST: "Nieprawidłowe żądanie SAML",
	UNSIGNED_SAML_REQUEST:
		"Ten dostawca usług wymaga podpisanych żądań AuthnRequest",
	DUPLICATE_REQUEST_ID: "To żądanie AuthnRequest zostało już przetworzone",
	RELAY_STATE_TOO_LONG: "RelayState przekracza dozwoloną długość",
	PENDING_REQUEST_NOT_FOUND:
		"Żądanie logowania SAML wygasło lub zostało już użyte",
	ACCOUNT_INACTIVE: "Twoje konto nie jest aktywne",
	SESSION_NOT_ALLOWED:
		"Tego rodzaju sesji nie można użyć do logowania w innych aplikacjach",
	REAUTHENTICATION_REQUIRED: "Ta aplikacja wymaga ponownego zalogowania",
	LOGOUT_NOT_SUPPORTED:
		"Ta aplikacja nie jest skonfigurowana do jednokrotnego wylogowania",
	LOGOUT_STATE_NOT_FOUND: "Wylogowanie wygasło lub zostało już zakończone",
	INVALID_RETURN_TO: "Adres powrotu po wylogowaniu jest niedozwolony",
	REGISTRY_NOT_ALLOWED:
		"Nie masz uprawnień do zarządzania dostawcami usług SAML",
	INVALID_SERVICE_PROVIDER: "Nieprawidłowa konfiguracja dostawcy usług",
	SERVICE_PROVIDER_EXISTS: "Dostawca usług o tym id lub entity ID już istnieje",
	SERVICE_PROVIDER_NOT_FOUND: "Nie znaleziono dostawcy usług",
	SERVICE_PROVIDER_IN_CODE:
		"Ten dostawca usług jest zdefiniowany w kodzie i nie można nim tutaj zarządzać",
	INVALID_TENANT: "Nieprawidłowy tenant",
	TENANT_EXISTS:
		"Ta organizacja jest już tenantem albo klucz tenanta jest zajęty",
	TENANT_NOT_FOUND: "Nie znaleziono tenanta",
	TENANT_HAS_SERVICE_PROVIDERS:
		"Ten tenant ma jeszcze dostawców usług; najpierw ich usuń",
	TENANT_KEY_RETIRED:
		"Ten klucz tenanta należał do usuniętego tenanta i nie można go użyć ponownie",
	INVALID_TENANT_SIGNING_KEY: "Nieprawidłowy klucz podpisujący",
	TENANT_SIGNING_KEY_EXISTS:
		"Ten tenant ma już następny klucz podpisujący; najpierw go aktywuj",
	TENANT_SIGNING_KEY_NOT_FOUND:
		"Ten tenant nie ma klucza podpisującego w tym stanie",
	TENANT_SIGNING_KEY_TOO_NEW:
		"Następny klucz podpisujący nie jest opublikowany wystarczająco długo, aby go aktywować",
	INVALID_SIGNING_KEY: "Nieprawidłowy klucz podpisujący",
	SIGNING_KEY_EXISTS:
		"Istnieje już następny klucz podpisujący; najpierw go aktywuj",
	SIGNING_KEY_NOT_FOUND: "Nie ma klucza podpisującego w tym stanie",
	SIGNING_KEY_TOO_NEW:
		"Następny klucz podpisujący nie jest opublikowany wystarczająco długo, aby go aktywować",
};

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
	SECOND_FACTOR_REQUIRED:
		"To konto ma włączoną weryfikację dwuetapową. Potwierdź kodem z drugiego etapu.",
};

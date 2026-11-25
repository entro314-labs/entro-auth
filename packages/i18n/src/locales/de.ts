import type { TranslationDictionary } from "../types";

/**
 * German translations
 */
export const de: TranslationDictionary = {
	USER_NOT_FOUND: "Benutzer nicht gefunden",
	FAILED_TO_CREATE_USER: "Benutzer konnte nicht erstellt werden",
	FAILED_TO_CREATE_SESSION: "Sitzung konnte nicht erstellt werden",
	FAILED_TO_UPDATE_USER: "Benutzer konnte nicht aktualisiert werden",
	FAILED_TO_DELETE_USER: "Benutzer konnte nicht gelöscht werden",
	FAILED_TO_GET_SESSION: "Sitzung konnte nicht abgerufen werden",
	INVALID_PASSWORD: "Ungültiges Passwort",
	INVALID_EMAIL: "Ungültige E-Mail-Adresse",
	INVALID_EMAIL_OR_PASSWORD: "Ungültige E-Mail-Adresse oder Passwort",
	INVALID_USER: "Ungültiger Benutzer",
	SOCIAL_ACCOUNT_ALREADY_LINKED: "Social-Media-Konto bereits verknüpft",
	PROVIDER_NOT_FOUND: "Anbieter nicht gefunden",
	INVALID_TOKEN: "Ungültiges Token",
	TOKEN_EXPIRED: "Token abgelaufen",
	FAILED_TO_GET_USER_INFO:
		"Benutzerinformationen konnten nicht abgerufen werden",
	USER_EMAIL_NOT_FOUND: "Benutzer-E-Mail nicht gefunden",
	EMAIL_NOT_VERIFIED: "E-Mail-Adresse nicht verifiziert",
	PASSWORD_TOO_SHORT: "Passwort zu kurz",
	PASSWORD_TOO_LONG: "Passwort zu lang",
	USER_ALREADY_EXISTS: "Benutzer existiert bereits",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
		"Benutzer existiert bereits. Bitte verwenden Sie eine andere E-Mail-Adresse.",
	EMAIL_CAN_NOT_BE_UPDATED: "E-Mail-Adresse kann nicht aktualisiert werden",
	CREDENTIAL_ACCOUNT_NOT_FOUND: "Anmeldekonto nicht gefunden",
	SESSION_EXPIRED:
		"Sitzung abgelaufen. Bitte authentifizieren Sie sich erneut, um diese Aktion durchzuführen.",
	FAILED_TO_UNLINK_LAST_ACCOUNT: "Sie können Ihr letztes Konto nicht trennen",
	ACCOUNT_NOT_FOUND: "Konto nicht gefunden",
	USER_ALREADY_HAS_PASSWORD:
		"Der Benutzer hat bereits ein Passwort. Geben Sie dieses an, um das Konto zu löschen.",
	VERIFICATION_EMAIL_NOT_ENABLED: "Bestätigungs-E-Mail ist nicht aktiviert",
	EMAIL_ALREADY_VERIFIED: "E-Mail-Adresse ist bereits verifiziert",
	EMAIL_MISMATCH: "E-Mail-Adressen stimmen nicht überein",
	SESSION_NOT_FRESH: "Sitzung ist nicht aktuell",
	LINKED_ACCOUNT_ALREADY_EXISTS: "Verknüpftes Konto existiert bereits",
	VALIDATION_ERROR: "Validierungsfehler",
	MISSING_FIELD: "Dieses Feld ist erforderlich",
	PASSWORD_ALREADY_SET: "Benutzer hat bereits ein Passwort festgelegt",
	// Email OTP plugin
	OTP_EXPIRED: "Der Code ist abgelaufen",
	INVALID_OTP: "Der Code ist ungültig",
	TOO_MANY_ATTEMPTS: "Zu viele Versuche",
	SEND_VERIFICATION_NOT_IMPLEMENTED:
		"Der Versand von Bestätigungs-E-Mails ist nicht eingerichtet",
	INVALID_OTP_TYPE: "Ungültiger Code-Typ",
	OTP_IS_HASHED:
		"Der Code ist gehasht gespeichert und kann nicht im Klartext zurückgegeben werden",
	CHANGE_EMAIL_WITH_OTP_DISABLED:
		"Das Ändern der E-Mail-Adresse per Code ist deaktiviert",
	EMAIL_IS_THE_SAME: "Die E-Mail-Adresse ist dieselbe",
	CURRENT_EMAIL_OTP_REQUIRED:
		"Zur Bestätigung der aktuellen E-Mail-Adresse ist ein Code erforderlich",
	EMAIL_ALREADY_IN_USE: "Die E-Mail-Adresse wird bereits verwendet",
	OTP_VERIFICATION_FAILED: "Der Code konnte nicht überprüft werden",
	// Two-factor plugin
	OTP_NOT_ENABLED: "Einmalcodes sind nicht aktiviert",
	OTP_NOT_CONFIGURED: "Einmalcodes sind nicht verfügbar",
	OTP_HAS_EXPIRED: "Der Code ist abgelaufen",
	TOTP_NOT_ENABLED: "Die Authenticator-App ist nicht aktiviert",
	TOTP_ALREADY_ENABLED: "Die Authenticator-App ist bereits aktiviert",
	TOTP_NOT_CONFIGURED: "Die Authenticator-App ist nicht verfügbar",
	PASSKEY_NOT_CONFIGURED: "Passkeys sind als zweiter Faktor nicht verfügbar",
	PASSKEY_NOT_REGISTERED: "Registrieren Sie zuerst einen Passkey",
	SETUP_ALREADY_STARTED:
		"Gleichzeitig wurde eine andere Einrichtung der Zwei-Faktor-Authentifizierung gestartet. Beginnen Sie erneut.",
	SECOND_FACTOR_CHANGE_IN_PROGRESS:
		"Eine andere Änderung an den Passkeys oder der Zwei-Faktor-Authentifizierung dieses Kontos ist noch nicht abgeschlossen. Versuchen Sie es erneut.",
	SECOND_FACTOR_CHANGE_TIMED_OUT:
		"Diese Änderung der Zwei-Faktor-Authentifizierung hat zu lange gedauert und wurde abgebrochen. Prüfen Sie, ob sie aktiviert ist, und beginnen Sie dann erneut.",
	TWO_FACTOR_NOT_ENABLED:
		"Die Zwei-Faktor-Authentifizierung ist nicht aktiviert",
	BACKUP_CODES_NOT_ENABLED: "Backup-Codes sind nicht aktiviert",
	INVALID_BACKUP_CODE: "Der Backup-Code ist ungültig",
	INVALID_CODE: "Der Code ist ungültig",
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE:
		"Zu viele Versuche. Bitte fordern Sie einen neuen Code an.",
	ACCOUNT_TEMPORARILY_LOCKED:
		"Zu viele fehlgeschlagene Versuche. Ihr Konto ist vorübergehend gesperrt. Bitte versuchen Sie es später erneut.",
	INVALID_TWO_FACTOR_COOKIE:
		"Der Anmeldeschritt ist nicht mehr gültig. Bitte melden Sie sich erneut an.",
	SECOND_FACTOR_REQUIRED:
		"Für dieses Konto ist die Zwei-Faktor-Authentifizierung aktiviert. Bestätigen Sie stattdessen mit einem Code des zweiten Schritts.",
};

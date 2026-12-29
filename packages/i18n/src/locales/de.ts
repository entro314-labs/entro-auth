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
	ID_TOKEN_NOT_SUPPORTED: "id_token wird nicht unterstützt",
	INVALID_ID_TOKEN_NONCE:
		"Fehlende, abgelaufene oder unbekannte id_token-Nonce",
	ID_TOKEN_NONCE_NOT_ENABLED:
		"Ausgestellte id_token-Nonces sind für diesen Anbieter nicht aktiviert",
	CHANGE_EMAIL_DISABLED: "Das Ändern der E-Mail-Adresse ist deaktiviert",
	CROSS_SITE_NAVIGATION_LOGIN_BLOCKED:
		"Anmeldung über Cross-Site-Navigation blockiert. Diese Anfrage scheint ein CSRF-Angriff zu sein.",
	INVALID_ORIGIN: "Ungültiger Origin",
	INVALID_CALLBACK_URL: "Ungültige callbackURL",
	INVALID_REDIRECT_URL: "Ungültige redirectURL",
	INVALID_ERROR_CALLBACK_URL: "Ungültige errorCallbackURL",
	INVALID_NEW_USER_CALLBACK_URL: "Ungültige newUserCallbackURL",
	MISSING_OR_NULL_ORIGIN: "Origin fehlt oder ist null",
	CALLBACK_URL_REQUIRED: "callbackURL ist erforderlich",
	FAILED_TO_CREATE_VERIFICATION: "Verifizierung konnte nicht erstellt werden",
	FIELD_NOT_ALLOWED: "Feld darf nicht gesetzt werden",
	ASYNC_VALIDATION_NOT_SUPPORTED:
		"Asynchrone Validierung wird nicht unterstützt",
	METHOD_NOT_ALLOWED_DEFER_SESSION_REQUIRED:
		"Die POST-Methode erfordert, dass deferSessionRefresh in der Sitzungskonfiguration aktiviert ist",
	BODY_MUST_BE_AN_OBJECT: "Body muss ein Objekt sein",
	TOO_MANY_REQUESTS: "Zu viele Anfragen. Bitte versuchen Sie es später erneut.",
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
	FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE:
		"Die Zwei-Faktor-Anfrage konnte nicht ungültig gemacht werden",
	SECOND_FACTOR_REQUIRED:
		"Für dieses Konto ist die Zwei-Faktor-Authentifizierung aktiviert. Bestätigen Sie stattdessen mit einem Code des zweiten Schritts.",
	PROVIDER_NOT_LINKED:
		"Diese Anmeldemethode ist nicht mit dem Konto verknüpft. Melden Sie sich auf anderem Weg an und verknüpfen Sie sie dann in Ihrem Konto.",
	// Organization plugin
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION:
		"Sie dürfen keine neue Organisation erstellen",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS:
		"Sie haben die maximale Anzahl an Organisationen erreicht",
	ORGANIZATION_ALREADY_EXISTS: "Organisation existiert bereits",
	ORGANIZATION_SLUG_ALREADY_TAKEN: "Organisations-Slug bereits vergeben",
	ORGANIZATION_NOT_FOUND: "Organisation nicht gefunden",
	ORGANIZATION_DELETION_DISABLED:
		"Das Löschen von Organisationen ist deaktiviert",
	USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION:
		"Benutzer ist kein Mitglied der Organisation",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_ORGANIZATION:
		"Sie dürfen diese Organisation nicht aktualisieren",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_ORGANIZATION:
		"Sie dürfen diese Organisation nicht löschen",
	NO_ACTIVE_ORGANIZATION: "Keine aktive Organisation",
	USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION:
		"Benutzer ist bereits Mitglied dieser Organisation",
	MEMBER_NOT_FOUND: "Mitglied nicht gefunden",
	ROLE_NOT_FOUND: "Rolle nicht gefunden",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM:
		"Sie dürfen kein neues Team erstellen",
	TEAM_ALREADY_EXISTS: "Team existiert bereits",
	TEAM_NOT_FOUND: "Team nicht gefunden",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
		"Sie können die Organisation als einziger Inhaber nicht verlassen",
	YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION:
		"Sie sind der einzige Inhaber einer Organisation. Bestätigen Sie, dass sie ohne Inhaber bleiben darf, bevor Sie Ihr Konto löschen",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER:
		"Sie können die Organisation nicht ohne Inhaber zurücklassen",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER:
		"Sie dürfen dieses Mitglied nicht löschen",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION:
		"Sie dürfen keine Benutzer in diese Organisation einladen",
	USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
		"Benutzer wurde bereits in diese Organisation eingeladen",
	INVITATION_NOT_FOUND: "Einladung nicht gefunden",
	YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION:
		"Sie sind nicht der Empfänger der Einladung",
	EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
		"E-Mail-Verifizierung erforderlich, bevor die Einladung angenommen oder abgelehnt werden kann",
	EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
		"E-Mail-Verifizierung erforderlich, um Einladungen für die E-Mail-Adresse der Sitzung anzuzeigen oder aufzulisten",
	YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION:
		"Sie dürfen diese Einladung nicht zurückziehen",
	YOU_ARE_NOT_ALLOWED_TO_LIST_INVITATIONS:
		"Sie dürfen die Einladungen dieser Organisation nicht auflisten",
	INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION:
		"Die einladende Person ist kein Mitglied der Organisation mehr",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE:
		"Sie dürfen keinen Benutzer mit dieser Rolle einladen",
	FAILED_TO_RETRIEVE_INVITATION: "Einladung konnte nicht abgerufen werden",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS:
		"Sie haben die maximale Anzahl an Teams erreicht",
	UNABLE_TO_REMOVE_LAST_TEAM: "Das letzte Team kann nicht entfernt werden",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER:
		"Sie dürfen dieses Mitglied nicht aktualisieren",
	ORGANIZATION_MEMBERSHIP_LIMIT_REACHED:
		"Mitgliederlimit der Organisation erreicht",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION:
		"Sie dürfen in dieser Organisation keine Teams erstellen",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_TEAMS_IN_THIS_ORGANIZATION:
		"Sie dürfen in dieser Organisation keine Teams löschen",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_TEAM:
		"Sie dürfen dieses Team nicht aktualisieren",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_TEAM:
		"Sie dürfen dieses Team nicht löschen",
	INVITATION_LIMIT_REACHED: "Einladungslimit erreicht",
	INVITATION_EMAIL_NOT_SENT:
		"Die Einladungs-E-Mail konnte nicht gesendet werden, daher wurde niemand eingeladen",
	TEAM_MEMBER_LIMIT_REACHED: "Mitgliederlimit des Teams erreicht",
	USER_IS_NOT_A_MEMBER_OF_THE_TEAM: "Benutzer ist kein Mitglied des Teams",
	YOU_CAN_NOT_ACCESS_THE_MEMBERS_OF_THIS_TEAM:
		"Sie dürfen die Mitglieder dieses Teams nicht auflisten",
	YOU_DO_NOT_HAVE_AN_ACTIVE_TEAM: "Sie haben kein aktives Team",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM_MEMBER:
		"Sie dürfen kein neues Mitglied erstellen",
	YOU_ARE_NOT_ALLOWED_TO_REMOVE_A_TEAM_MEMBER:
		"Sie dürfen kein Teammitglied entfernen",
	YOU_ARE_NOT_ALLOWED_TO_ACCESS_THIS_ORGANIZATION:
		"Sie dürfen nicht als Inhaber auf diese Organisation zugreifen",
	YOU_ARE_NOT_A_MEMBER_OF_THIS_ORGANIZATION:
		"Sie sind kein Mitglied dieser Organisation",
	MISSING_AC_INSTANCE:
		"Die dynamische Zugriffskontrolle erfordert eine vordefinierte ac-Instanz im Auth-Plugin des Servers. Weitere Informationen finden Sie in den Serverprotokollen",
	YOU_MUST_BE_IN_AN_ORGANIZATION_TO_CREATE_A_ROLE:
		"Sie müssen einer Organisation angehören, um eine Rolle zu erstellen",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_ROLE: "Sie dürfen keine Rolle erstellen",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_A_ROLE: "Sie dürfen keine Rolle aktualisieren",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_A_ROLE: "Sie dürfen keine Rolle löschen",
	YOU_ARE_NOT_ALLOWED_TO_READ_A_ROLE: "Sie dürfen keine Rolle lesen",
	YOU_ARE_NOT_ALLOWED_TO_LIST_A_ROLE: "Sie dürfen keine Rollen auflisten",
	YOU_ARE_NOT_ALLOWED_TO_GET_A_ROLE: "Sie dürfen keine Rolle abrufen",
	TOO_MANY_ROLES: "Diese Organisation hat zu viele Rollen",
	TOO_MANY_MEMBER_ROLES: "Dem Mitglied sind zu viele Rollen zugewiesen",
	PERMISSION_CHECK_LIMIT_EXCEEDED:
		"In einer einzelnen Prüfung wurden zu viele Berechtigungen angefragt",
	INVALID_PERMISSION_REQUEST: "Ungültige Anfrage zur Berechtigungsprüfung",
	INVALID_RESOURCE:
		"Die angegebene Berechtigung enthält eine ungültige Ressource",
	ROLE_NAME_IS_ALREADY_TAKEN: "Dieser Rollenname ist bereits vergeben",
	INVALID_ROLE_NAME: "Der Rollenname ist ungültig",
	CANNOT_DELETE_A_PRE_DEFINED_ROLE:
		"Eine vordefinierte Rolle kann nicht gelöscht werden",
	ROLE_IS_ASSIGNED_TO_MEMBERS:
		"Eine Rolle, die Mitgliedern zugewiesen ist, kann nicht gelöscht werden. Bitte weisen Sie den Mitgliedern zuerst eine andere Rolle zu",
	INVALID_TEAM_ID: "Die Team-ID enthält ein reserviertes Zeichen",
	// Admin plugin
	YOU_CANNOT_BAN_YOURSELF: "Sie können sich nicht selbst sperren",
	YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE:
		"Sie dürfen die Rolle von Benutzern nicht ändern",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_USERS: "Sie dürfen keine Benutzer erstellen",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS: "Sie dürfen keine Benutzer auflisten",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS_SESSIONS:
		"Sie dürfen die Sitzungen von Benutzern nicht auflisten",
	YOU_ARE_NOT_ALLOWED_TO_BAN_USERS: "Sie dürfen keine Benutzer sperren",
	YOU_ARE_NOT_ALLOWED_TO_IMPERSONATE_USERS:
		"Sie dürfen sich nicht als andere Benutzer ausgeben",
	YOU_ARE_NOT_ALLOWED_TO_REVOKE_USERS_SESSIONS:
		"Sie dürfen die Sitzungen von Benutzern nicht widerrufen",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_USERS: "Sie dürfen keine Benutzer löschen",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PASSWORD:
		"Sie dürfen das Passwort von Benutzern nicht festlegen",
	BANNED_USER: "Sie wurden für diese Anwendung gesperrt",
	YOU_ARE_NOT_ALLOWED_TO_GET_USER: "Sie dürfen den Benutzer nicht abrufen",
	NO_DATA_TO_UPDATE: "Keine Daten zum Aktualisieren",
	TWO_FACTOR_CLAIM_CANNOT_BE_UPDATED:
		"Die Sperre der Zwei-Faktor-Authentifizierung eines Kontos kann nicht gesetzt werden",
	TWO_FACTOR_ENABLED_MUST_BE_A_BOOLEAN:
		"twoFactorEnabled muss true oder false sein",
	TWO_FACTOR_NEEDS_A_SECOND_STEP:
		"Dieses Konto hat nichts, womit ein zweiter Schritt durchgeführt werden kann. Die Zwei-Faktor-Authentifizierung wird vom Konto selbst aktiviert oder erfordert gesendete Codes oder einen Passkey.",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_USERS:
		"Sie dürfen keine Benutzer aktualisieren",
	YOU_CANNOT_REMOVE_YOURSELF: "Sie können sich nicht selbst entfernen",
	YOU_ARE_NOT_ALLOWED_TO_SET_NON_EXISTENT_VALUE:
		"Sie dürfen keinen nicht vorhandenen Rollenwert festlegen",
	YOU_CANNOT_IMPERSONATE_ADMINS:
		"Sie können sich nicht als Administratoren ausgeben",
	INVALID_ROLE_TYPE: "Ungültiger Rollentyp",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_EMAIL:
		"Sie dürfen die E-Mail-Adresse von Benutzern nicht aktualisieren",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PHONE_NUMBER:
		"Sie dürfen die Telefonnummer von Benutzern nicht aktualisieren",
	PASSWORD_CANNOT_BE_UPDATED_VIA_UPDATE_USER:
		"Das Passwort kann nicht über update-user aktualisiert werden. Verwenden Sie stattdessen den Endpunkt set-user-password",
	USER_ID_CANNOT_BE_UPDATED: "Die Benutzer-ID kann nicht aktualisiert werden",
	// Phone number plugin
	INVALID_PHONE_NUMBER: "Ungültige Telefonnummer",
	PHONE_NUMBER_EXIST: "Telefonnummer existiert bereits",
	PHONE_NUMBER_NOT_EXIST: "Telefonnummer ist nicht registriert",
	INVALID_PHONE_NUMBER_OR_PASSWORD: "Ungültige Telefonnummer oder Passwort",
	UNEXPECTED_ERROR: "Unerwarteter Fehler",
	OTP_NOT_FOUND: "OTP nicht gefunden",
	PHONE_NUMBER_NOT_VERIFIED: "Telefonnummer nicht verifiziert",
	PHONE_NUMBER_PENDING_VERIFICATION:
		"Die Telefonnummer erfordert einen Nachweis der Kontoinhaberschaft",
	PHONE_NUMBER_CANNOT_BE_UPDATED:
		"Telefonnummer kann nicht aktualisiert werden",
	PHONE_NUMBER_CANNOT_BE_SET:
		"Die Telefonnummer kann nur durch Verifizierung festgelegt werden",
	SEND_OTP_NOT_IMPLEMENTED: "sendOTP ist nicht implementiert",
	// Username plugin
	INVALID_USERNAME_OR_PASSWORD: "Ungültiger Benutzername oder Passwort",
	USERNAME_IS_ALREADY_TAKEN:
		"Der Benutzername ist bereits vergeben. Bitte versuchen Sie einen anderen.",
	USERNAME_TOO_SHORT: "Benutzername ist zu kurz",
	USERNAME_TOO_LONG: "Benutzername ist zu lang",
	INVALID_USERNAME: "Benutzername ist ungültig",
	INVALID_DISPLAY_USERNAME: "Der angezeigte Benutzername ist ungültig",
	USERNAME_IS_IMMUTABLE: "Benutzername kann nicht aktualisiert werden",
	// Waitlist plugin
	INVITATION_REQUIRED: "Für die Registrierung ist eine Einladung erforderlich",
	INVALID_INVITATION: "Die Einladung ist ungültig oder abgelaufen",
	NOT_ALLOWED_TO_MANAGE_WAITLIST: "Sie dürfen die Warteliste nicht verwalten",
	// Audit log plugin
	NOT_ALLOWED_TO_READ_AUDIT_LOG:
		"Sie dürfen diese Audit-Log-Einträge nicht lesen",
	// Passkey plugin
	ORIGIN_NOT_CONFIGURED:
		"Der Passkey-Origin ist nicht konfiguriert. Setzen Sie die Option `origin` des Passkey-Plugins oder konfigurieren Sie `baseURL`.",
	CHALLENGE_NOT_FOUND: "Challenge nicht gefunden",
	SIGN_IN_DISABLED: "Die Anmeldung nur mit einem Passkey ist deaktiviert",
	SETUP_NOT_STARTED:
		"Es gibt keine Einrichtung der Zwei-Faktor-Authentifizierung per Passkey, die noch abgeschlossen werden muss.",
	USER_VERIFICATION_REQUIRED:
		"Für dieses Konto ist die Zwei-Faktor-Authentifizierung aktiviert. Melden Sie sich mit Ihrem Passwort an oder mit einem Passkey, der Ihre PIN, Ihren Fingerabdruck oder Ihr Gesicht prüft.",
	PASSKEY_REMOVAL_PENDING:
		"Ein Passkey dieses Kontos wird gerade entfernt, und die Datenbank hat dies noch nicht bestätigt. Er zählt nicht mehr als Passkey des Kontos. Fordern Sie diese Entfernung erneut an; bis sie abgeschlossen ist, kann kein anderer Passkey entfernt werden.",
	PASSKEY_NOT_REMOVED:
		"Der Passkey konnte nicht entfernt werden. Es wurde nichts geändert.",
	ONLY_SECOND_FACTOR:
		"Dieser Passkey ist der einzige zweite Faktor des Kontos. Fügen Sie einen weiteren hinzu oder deaktivieren Sie die Zwei-Faktor-Authentifizierung, bevor Sie ihn entfernen.",
	YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY:
		"Sie dürfen diesen Passkey nicht registrieren",
	FAILED_TO_VERIFY_REGISTRATION:
		"Registrierung konnte nicht verifiziert werden",
	PASSKEY_NOT_FOUND: "Passkey nicht gefunden",
	AUTHENTICATION_FAILED: "Authentifizierung fehlgeschlagen",
	UNABLE_TO_CREATE_SESSION: "Sitzung konnte nicht erstellt werden",
	FAILED_TO_UPDATE_PASSKEY: "Passkey konnte nicht aktualisiert werden",
	PREVIOUSLY_REGISTERED: "Bereits registriert",
	REGISTRATION_CANCELLED: "Registrierung abgebrochen",
	AUTH_CANCELLED: "Authentifizierung abgebrochen",
	UNKNOWN_ERROR: "Etwas ist schiefgelaufen",
	SESSION_REQUIRED:
		"Die Passkey-Registrierung erfordert eine authentifizierte Sitzung",
	RESOLVE_USER_REQUIRED:
		"Die Passkey-Registrierung erfordert entweder eine authentifizierte Sitzung oder einen resolveUser-Callback, wenn requireSession false ist",
	RESOLVED_USER_INVALID: "Der aufgelöste Benutzer ist ungültig",
	// Anonymous plugin
	INVALID_EMAIL_FORMAT:
		"Die E-Mail-Adresse wurde nicht in einem gültigen Format generiert",
	COULD_NOT_CREATE_SESSION: "Sitzung konnte nicht erstellt werden",
	ANONYMOUS_USERS_CANNOT_SIGN_IN_AGAIN_ANONYMOUSLY:
		"Anonyme Benutzer können sich nicht erneut anonym anmelden",
	FAILED_TO_DELETE_ANONYMOUS_USER:
		"Anonymer Benutzer konnte nicht gelöscht werden",
	FAILED_TO_DELETE_ANONYMOUS_USER_SESSIONS:
		"Sitzungen des anonymen Benutzers konnten nicht gelöscht werden",
	USER_IS_NOT_ANONYMOUS: "Benutzer ist nicht anonym",
	DELETE_ANONYMOUS_USER_DISABLED:
		"Das Löschen anonymer Benutzer ist deaktiviert",
	// Multi-session plugin
	INVALID_SESSION_TOKEN: "Ungültiges Sitzungstoken",
	// Generic OAuth plugin
	INVALID_OAUTH_CONFIGURATION: "Ungültige OAuth-Konfiguration",
	TOKEN_URL_NOT_FOUND:
		"Ungültige OAuth-Konfiguration. Token-URL nicht gefunden.",
	PUSHED_AUTHORIZATION_REQUEST_FAILED:
		"Der Pushed Authorization Request ist fehlgeschlagen",
	USER_INFO_SUBJECT_MISMATCH:
		"Die UserInfo-Antwort und das ID-Token nennen unterschiedliche Benutzer",
	// Device authorization plugin
	INVALID_DEVICE_CODE: "Ungültiger Gerätecode",
	EXPIRED_DEVICE_CODE: "Der Gerätecode ist abgelaufen",
	EXPIRED_USER_CODE: "Der Benutzercode ist abgelaufen",
	AUTHORIZATION_PENDING: "Autorisierung ausstehend",
	ACCESS_DENIED: "Zugriff verweigert",
	INVALID_USER_CODE: "Ungültiger Benutzercode",
	DEVICE_CODE_ALREADY_PROCESSED: "Gerätecode bereits verarbeitet",
	DEVICE_CODE_NOT_CLAIMED:
		"Der Gerätecode wurde von keiner verifizierenden Sitzung beansprucht; rufen Sie angemeldet `GET /device` mit dem `user_code` auf, bevor Sie zustimmen oder ablehnen",
	POLLING_TOO_FREQUENTLY: "Zu häufige Abfragen",
	INVALID_DEVICE_CODE_STATUS: "Ungültiger Status des Gerätecodes",
	AUTHENTICATION_REQUIRED: "Authentifizierung erforderlich",
	// Captcha plugin
	VERIFICATION_FAILED: "Captcha-Verifizierung fehlgeschlagen",
	MISSING_RESPONSE: "CAPTCHA-Antwort fehlt",
	// OAuth popup plugin
	POPUP_SIGN_IN_FAILED: "Anmeldung per Pop-up fehlgeschlagen",
	POPUP_BLOCKED: "Das Anmelde-Pop-up wurde vom Browser blockiert",
	POPUP_CLOSED: "Das Anmelde-Pop-up wurde vor Abschluss geschlossen",
	POPUP_TIMEOUT: "Zeitüberschreitung beim Anmelde-Pop-up",
	// Have I Been Pwned plugin
	PASSWORD_COMPROMISED:
		"Das eingegebene Passwort wurde kompromittiert. Bitte wählen Sie ein anderes Passwort.",
	// API key plugin
	INVALID_METADATA_TYPE: "metadata muss ein Objekt oder undefined sein",
	REFILL_AMOUNT_AND_INTERVAL_REQUIRED:
		"refillAmount ist erforderlich, wenn refillInterval angegeben ist",
	REFILL_INTERVAL_AND_AMOUNT_REQUIRED:
		"refillInterval ist erforderlich, wenn refillAmount angegeben ist",
	USER_BANNED: "Benutzer ist gesperrt",
	UNAUTHORIZED_SESSION: "Nicht autorisierte oder ungültige Sitzung",
	KEY_NOT_FOUND: "API-Schlüssel nicht gefunden",
	KEY_DISABLED: "API-Schlüssel ist deaktiviert",
	KEY_EXPIRED: "API-Schlüssel ist abgelaufen",
	USAGE_EXCEEDED: "API-Schlüssel hat sein Nutzungslimit erreicht",
	KEY_NOT_RECOVERABLE: "API-Schlüssel kann nicht wiederhergestellt werden",
	EXPIRES_IN_IS_TOO_SMALL:
		"expiresIn ist kleiner als der vordefinierte Mindestwert.",
	EXPIRES_IN_IS_TOO_LARGE:
		"expiresIn ist größer als der vordefinierte Höchstwert.",
	INVALID_REMAINING:
		"Die verbleibende Anzahl ist entweder zu groß oder zu klein.",
	INVALID_PREFIX_LENGTH: "Die Präfixlänge ist entweder zu groß oder zu klein.",
	INVALID_NAME_LENGTH: "Die Namenslänge ist entweder zu groß oder zu klein.",
	METADATA_DISABLED: "Metadaten sind deaktiviert.",
	RATE_LIMIT_EXCEEDED: "Anfragelimit überschritten.",
	RATE_LIMITED: "Anfragelimit überschritten.",
	NO_VALUES_TO_UPDATE: "Keine Werte zum Aktualisieren.",
	KEY_DISABLED_EXPIRATION:
		"Benutzerdefinierte Ablaufwerte für Schlüssel sind deaktiviert.",
	INVALID_API_KEY: "Ungültiger API-Schlüssel.",
	INVALID_USER_ID_FROM_API_KEY:
		"Die Benutzer-ID aus dem API-Schlüssel ist ungültig.",
	INVALID_REFERENCE_ID_FROM_API_KEY:
		"Die Referenz-ID aus dem API-Schlüssel ist ungültig.",
	INVALID_API_KEY_GETTER_RETURN_TYPE:
		"Der Getter des API-Schlüssels hat einen ungültigen Schlüsseltyp zurückgegeben. Erwartet wurde string.",
	SERVER_ONLY_PROPERTY:
		"Die Eigenschaft, die Sie festlegen möchten, kann nur über die Auth-Instanz des Servers festgelegt werden.",
	FAILED_TO_UPDATE_API_KEY: "API-Schlüssel konnte nicht aktualisiert werden",
	NAME_REQUIRED: "Der Name des API-Schlüssels ist erforderlich.",
	ORGANIZATION_ID_REQUIRED:
		"Für organisationseigene API-Schlüssel ist die Organisations-ID erforderlich.",
	USER_NOT_MEMBER_OF_ORGANIZATION:
		"Sie sind kein Mitglied der Organisation, der dieser API-Schlüssel gehört.",
	INSUFFICIENT_API_KEY_PERMISSIONS:
		"Sie haben keine Berechtigung, diese Aktion für API-Schlüssel der Organisation durchzuführen.",
	NO_DEFAULT_API_KEY_CONFIGURATION_FOUND:
		"Keine Standardkonfiguration für api-key gefunden.",
	ORGANIZATION_PLUGIN_REQUIRED:
		"Für organisationseigene API-Schlüssel ist das Organization-Plugin erforderlich. Bitte installieren und konfigurieren Sie das Organization-Plugin.",
	// CIBA plugin
	INVALID_SCOPE: "Der angeforderte Scope muss 'openid' enthalten",
	RESOURCE_DROPS_OPENID:
		"Die angeforderten Ressourcen lassen den Scope 'openid' nicht zu",
	UNAPPROVED_RESOURCE:
		"Die angeforderte Ressource wurde für diese Anfrage nicht genehmigt",
	INVALID_BINDING_MESSAGE: "binding_message muss reiner Text sein",
	UNKNOWN_USER_ID:
		"Der durch den Hinweis identifizierte Benutzer wurde nicht gefunden",
	EXACTLY_ONE_HINT:
		"Genau eines von login_hint, id_token_hint oder login_hint_token ist erforderlich",
	UNSUPPORTED_HINT: "Nur login_hint wird unterstützt",
	UNSUPPORTED_DELIVERY_MODE:
		"Der Client ist für keinen Zustellmodus registriert, den dieser Server unterstützt",
	NOTIFICATION_TOKEN_REQUIRED:
		"client_notification_token ist für die Zustellung per ping erforderlich",
	INVALID_AUTH_REQ_ID: "auth_req_id ist ungültig oder wurde bereits verwendet",
	EXPIRED_AUTH_REQ_ID: "auth_req_id ist abgelaufen",
	UNKNOWN_REQUEST:
		"Diese Anmeldeanfrage ist ungültig, abgelaufen oder wurde an ein anderes Konto gesendet",
	SCOPE_NOT_REQUESTED:
		"Die genehmigten Scopes müssen zu den angeforderten Scopes gehören",
	INVALID_AUTHORIZATION_DETAILS:
		"authorization_details sind fehlerhaft formatiert, haben einen nicht unterstützten Typ oder sind für ihren Typ ungültig",
	AUTHORIZATION_DETAILS_ON_POLL:
		"authorization_details wird bei der Abfrage des Token-Endpunkts nicht akzeptiert",
	INVALID_ACTOR:
		"Der Akteur für diese Anfrage ist kein gültiger act-Claim nach RFC 8693",
	UNSUPPORTED_ACR:
		'Der acr-Wert, oder "0", wenn keiner angegeben ist, ist nicht in acrValuesSupported des Anbieters enthalten',
	// SSO plugin
	SINGLE_LOGOUT_NOT_ENABLED: "Single Logout ist nicht aktiviert",
	INVALID_LOGOUT_RESPONSE: "Ungültige LogoutResponse",
	INVALID_LOGOUT_REQUEST: "Ungültiger LogoutRequest",
	LOGOUT_FAILED_AT_IDP: "Abmeldung beim IdP fehlgeschlagen",
	IDP_SLO_NOT_SUPPORTED: "Der IdP unterstützt keinen Single Logout Service",
	SAML_PROVIDER_NOT_FOUND: "SAML-Anbieter nicht gefunden",
	CERT_SOURCE_MISSING:
		"samlConfig erfordert entweder ein Signaturzertifikat (cert oder idpMetadata.cert) oder ein XML-Dokument in idpMetadata.metadata.",
	// SSO: provider registration and domain verification
	DOMAIN_VERIFIED: "Die Domain wurde bereits verifiziert",
	IDENTIFIER_TOO_LONG:
		"Die Verifizierungskennung überschreitet die DNS-Label-Grenze von 63 Zeichen",
	NO_PENDING_VERIFICATION: "Es gibt keine ausstehende Domain-Verifizierung",
	DOMAIN_VERIFICATION_FAILED:
		"Die Inhaberschaft der Domain konnte nicht überprüft werden. Versuche es später erneut",
	INVALID_DOMAIN: "Ungültige Domain",
	SSO_PROVIDER_CHANGED:
		"Der SSO-Anbieter hat sich während der Anfrage geändert. Lade den Anbieter neu und versuche es erneut",
	SSO_PROVIDER_MUTATION_REJECTED:
		"Die Änderung des SSO-Anbieters ist nicht erlaubt",
	SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH:
		"Die Metadaten des SAML-Dienstanbieters müssen signierte Assertions verlangen",
	SAML_INVALID_SP_METADATA: "Ungültige Metadaten des SAML-Dienstanbieters",
	// SSO: managing a provider, and what a callback sends on as `error=`
	SSO_PROVIDER_REGISTRATION_DISABLED:
		"Die Registrierung von SSO-Anbietern ist deaktiviert",
	SSO_PROVIDER_LIMIT_REACHED:
		"Du hast die maximale Anzahl an SSO-Anbietern erreicht",
	SSO_NOT_AN_ORGANIZATION_MEMBER: "Du bist kein Mitglied der Organisation",
	SSO_ORGANIZATION_ADMIN_REQUIRED:
		"Du musst Inhaber oder Administrator der Organisation sein, um SSO-Anbieter zu registrieren",
	SSO_PROVIDER_ID_RESERVED:
		"Diese Anbieter-ID ist reserviert und kann nicht für einen SSO-Anbieter verwendet werden",
	SSO_PROVIDER_ALREADY_EXISTS:
		"Ein SSO-Anbieter mit dieser Anbieter-ID existiert bereits",
	SSO_PROVIDER_NOT_FOUND: "SSO-Anbieter nicht gefunden",
	SSO_DOMAIN_NOT_VERIFIED: "Die Domain des Anbieters wurde nicht verifiziert",
	SSO_INVALID_PROVIDER: "Ungültiger SSO-Anbieter",
	SSO_PROVIDER_PRIVATE_ADDRESS:
		"Dieser SSO-Anbieter befindet sich in einem privaten Netzwerk und kann nicht verwendet werden",
	SSO_PROVIDER_ORIGIN_NOT_ALLOWED:
		"Dieser SSO-Anbieter hat eine Adresse, die nicht auf der Liste der erlaubten Adressen steht",
	SSO_PROVIDER_ACCESS_DENIED: "Du hast keinen Zugriff auf diesen Anbieter",
	SSO_PROVIDER_HAS_LINKED_ACCOUNTS:
		"Die Identitätsfelder des SSO-Anbieters können nicht geändert werden, solange verknüpfte Konten bestehen",
	MISSING_USER_INFO:
		"Der Identitätsanbieter hat weder eine Benutzer-ID noch eine E-Mail-Adresse gesendet",
	SSO_PROFILE_MAPPING_FAILED: "Das SSO-Profil konnte nicht zugeordnet werden",
	SSO_USER_RESOLUTION_FAILED: "Der SSO-Benutzer konnte nicht ermittelt werden",
	// SIWE plugin
	SIWE_INVALID_NONCE:
		"SIWE getNonce muss eine ERC-4361-Nonce zurückgeben: 8–250 alphanumerische Zeichen.",
	UNAUTHORIZED_SIWE_MESSAGE_MISMATCH:
		"Nicht autorisiert: Die SIWE-Nachricht stimmt nicht mit der erwarteten Nonce, Domain, Adresse oder Chain-ID überein",
	UNAUTHORIZED_INVALID_OR_EXPIRED_NONCE:
		"Nicht autorisiert: Ungültige oder abgelaufene Nonce",
	UNAUTHORIZED_SIWE_MESSAGE_EXPIRED:
		"Nicht autorisiert: Die SIWE-Nachricht ist abgelaufen",
	UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID:
		"Nicht autorisiert: Die SIWE-Nachricht ist noch nicht gültig",
	// DBSC plugin
	INVALID_REGISTRATION:
		"Ungültige Registrierung einer gerätegebundenen Sitzung",
	SESSION_ALREADY_BOUND: "Die Sitzung ist bereits an ein Gerät gebunden",
	// OpsisID plugin
	OPSISID_UNAVAILABLE:
		"OpsisID war nicht erreichbar oder hat die Anfrage abgelehnt",
	WEBHOOK_NOT_CONFIGURED: "Es ist kein OpsisID-Webhook-Geheimnis konfiguriert",
	INVALID_WEBHOOK_SIGNATURE: "Die OpsisID-Webhook-Signatur ist ungültig",
	// Agent auth plugin
	INVALID_REQUEST:
		"Fehlerhafte Anfrage, fehlende Pflichtfelder oder ungültige Parametertypen",
	INVALID_JWT:
		"JWT ist ungültig oder abgelaufen, oder die Signaturprüfung ist fehlgeschlagen",
	AGENT_REVOKED: "Agent wurde widerrufen",
	GRANT_REVOKED: "Die Freigabe der Fähigkeit wurde widerrufen",
	AGENT_EXPIRED: "Die Sitzung des Agenten ist abgelaufen",
	ABSOLUTE_LIFETIME_EXCEEDED:
		"Die maximale Lebensdauer des Agenten ist abgelaufen",
	AGENT_PENDING: "Der Agent wartet noch auf Genehmigung",
	AGENT_REJECTED: "Die Registrierung des Agenten wurde abgelehnt",
	AGENT_CLAIMED: "Der Agent wurde übernommen und ist nicht mehr aktiv",
	AGENT_NOT_EXPIRED: "Der Agent befindet sich nicht im Status „abgelaufen“",
	HOST_REVOKED: "Host wurde widerrufen",
	HOST_PENDING: "Der Host wartet noch auf Genehmigung",
	UNAUTHORIZED: "Sie sind dazu nicht berechtigt",
	INTERNAL_ERROR: "Der Server konnte die Anfrage nicht abschließen",
	UNSUPPORTED_MODE:
		"Der angeforderte Modus wird von diesem Server nicht unterstützt",
	UNSUPPORTED_ALGORITHM:
		"Der Schlüsselalgorithmus gehört nicht zu den vom Server unterstützten Algorithmen",
	INVALID_CAPABILITIES:
		"Mindestens ein angeforderter Fähigkeitsname existiert nicht oder ist gesperrt",
	AGENT_EXISTS:
		"Ein Agent mit diesem öffentlichen Schlüssel ist bereits registriert",
	ALREADY_GRANTED: "Alle angeforderten Fähigkeiten sind bereits freigegeben",
	CAPABILITY_NOT_GRANTED:
		"Der Agent hat keine aktive Freigabe für diese Fähigkeit",
	LIMIT_EXCEEDED:
		"Die Anfrage überschreitet die Limits des Agenten für diese Fähigkeit",
	CAPABILITY_BLOCKED:
		"Mindestens eine angeforderte Fähigkeit ist durch die Serverrichtlinie gesperrt",
	AGENT_NOT_FOUND: "Agent nicht gefunden",
	HOST_NOT_FOUND: "Host nicht gefunden",
	INVALID_PUBLIC_KEY: "Der öffentliche Schlüssel ist ungültig oder fehlerhaft",
	JWT_REPLAY: "JWT wurde bereits verwendet",
	REQUEST_BINDING_MISMATCH:
		"Die Anfragebindung stimmt nicht mit dem JWT überein",
	HOST_EXPIRED: "Der Host ist abgelaufen",
	HOST_ALREADY_LINKED:
		"Der Host ist bereits mit einem anderen Benutzer verknüpft",
	HOST_KEY_PROOF_REQUIRED:
		"Dieser Endpunkt benötigt einen Host-Schlüsselnachweis (ein mit dem Schlüssel signiertes host-key-proof+jwt), um einen Host-Schlüssel zu registrieren. Aktualisieren Sie @entro-auth/agent und @entro-auth/agent-cli, die ihn mitsenden.",
	HOST_KEY_PROOF_INVALID:
		"Der Host-Schlüsselnachweis ist ungültig, abgelaufen, wurde erneut verwendet oder ist nicht an diese Anfrage gebunden",
	HOST_NOT_PENDING_ENROLLMENT:
		"Der Host befindet sich nicht im Status einer ausstehenden Einschreibung",
	DYNAMIC_HOST_REGISTRATION_DISABLED:
		"Die dynamische Host-Registrierung ist deaktiviert. Aktivieren Sie sie, indem Sie `allowDynamicHostRegistration: true` an `agentAuth({...})` übergeben, oder schreiben Sie Ihren Host vorab über `POST /host/create` + `POST /host/enroll` ein. Siehe https://entroauth.com/docs/plugins/agent-auth",
	ENROLLMENT_TOKEN_INVALID: "Das Einschreibungstoken ist ungültig",
	ENROLLMENT_TOKEN_EXPIRED: "Das Einschreibungstoken ist abgelaufen",
	CAPABILITY_REQUEST_NOT_FOUND: "Fähigkeitsanfrage nicht gefunden",
	CAPABILITY_REQUEST_ALREADY_RESOLVED:
		"Die Fähigkeitsanfrage wurde bereits bearbeitet",
	CAPABILITY_REQUEST_OWNER_MISMATCH:
		"Die Fähigkeitsanfrage gehört nicht zu diesem Benutzer",
	FRESH_SESSION_REQUIRED:
		"Für diesen Vorgang ist eine aktuelle Authentifizierungssitzung erforderlich. Bitte authentifizieren Sie sich erneut und versuchen Sie es noch einmal.",
	CAPABILITY_DENIED: "Die Fähigkeitsanfrage wurde abgelehnt",
	AGENT_LIMIT_REACHED:
		"Die maximale Anzahl aktiver Agenten pro Benutzer ist erreicht",
	AUTONOMOUS_OWNER_REQUIRED:
		"Für autonome Agenten muss ein Eigentümer ermittelt werden",
	CIBA_NOT_FOUND: "CIBA-Authentifizierungsanfrage nicht gefunden",
	CIBA_EXPIRED: "Die CIBA-Authentifizierungsanfrage ist abgelaufen",
	CIBA_ALREADY_RESOLVED:
		"Die CIBA-Authentifizierungsanfrage wurde bereits bearbeitet",
	CIBA_SLOW_DOWN: "Zu häufige Abfragen, bitte langsamer",
	UNKNOWN_CAPABILITIES: "Mindestens ein Fähigkeitsname wird nicht erkannt",
	CAPABILITY_NOT_FOUND: "Die Fähigkeit existiert nicht",
	AUTH_REQUIRED_FOR_CAPABILITIES:
		"Dieser Server erfordert eine Authentifizierung, um Fähigkeiten aufzulisten. Verbinden Sie zuerst einen Agenten und versuchen Sie es dann erneut mit dem JWT des Agenten.",
	CONSTRAINT_VIOLATED:
		"Mindestens eine Einschränkung der Fähigkeit wurde verletzt",
	EXECUTE_NOT_CONFIGURED:
		"Auf dem Server ist kein Handler zum Ausführen von Fähigkeiten konfiguriert",
	UNKNOWN_CONSTRAINT_OPERATOR:
		"Die Einschränkung enthält einen unbekannten Operator",
	APPROVAL_EXPIRED: "Die Genehmigungsanfrage ist abgelaufen",
	WEBAUTHN_NOT_ENROLLED:
		"Keine Passkeys registriert. Registrieren Sie einen Passkey, bevor Sie Fähigkeiten genehmigen, die einen Nachweis der physischen Anwesenheit erfordern.",
	WEBAUTHN_REQUIRED:
		"Diese Genehmigung erfordert einen Nachweis der physischen Anwesenheit. Schließen Sie die WebAuthn-Challenge ab.",
	WEBAUTHN_VERIFICATION_FAILED: "Die WebAuthn-Verifizierung ist fehlgeschlagen",

	// SAML identity provider plugin
	UNKNOWN_SERVICE_PROVIDER: "Unbekannter SAML-Service-Provider",
	ACS_URL_NOT_ALLOWED:
		"Die AssertionConsumerServiceURL ist für diesen Service-Provider nicht registriert",
	IDP_INITIATED_NOT_ALLOWED:
		"Diese Anwendung akzeptiert keine Anmeldung, die vom Identitätsanbieter gestartet wurde",
	INVALID_SAML_REQUEST: "Ungültige SAML-Anfrage",
	UNSIGNED_SAML_REQUEST:
		"Dieser Service-Provider verlangt signierte AuthnRequests",
	DUPLICATE_REQUEST_ID: "Dieser AuthnRequest wurde bereits verarbeitet",
	RELAY_STATE_TOO_LONG: "RelayState überschreitet die zulässige Länge",
	PENDING_REQUEST_NOT_FOUND:
		"Die SAML-Anmeldeanfrage ist abgelaufen oder wurde bereits verwendet",
	ACCOUNT_INACTIVE: "Ihr Konto ist nicht aktiv",
	SESSION_NOT_ALLOWED:
		"Mit dieser Art von Sitzung ist keine Anmeldung bei anderen Anwendungen möglich",
	REAUTHENTICATION_REQUIRED:
		"Diese Anwendung verlangt, dass Sie sich erneut anmelden",
	LOGOUT_NOT_SUPPORTED:
		"Diese Anwendung ist nicht für Single Logout eingerichtet",
	LOGOUT_STATE_NOT_FOUND:
		"Die Abmeldung ist abgelaufen oder wurde bereits abgeschlossen",
	INVALID_RETURN_TO:
		"Die Rücksprungadresse nach der Abmeldung ist nicht erlaubt",
	REGISTRY_NOT_ALLOWED: "Sie dürfen keine SAML-Service-Provider verwalten",
	INVALID_SERVICE_PROVIDER: "Ungültige Service-Provider-Konfiguration",
	SERVICE_PROVIDER_EXISTS:
		"Ein Service-Provider mit dieser ID oder Entity-ID existiert bereits",
	SERVICE_PROVIDER_NOT_FOUND: "Service-Provider nicht gefunden",
	SERVICE_PROVIDER_IN_CODE:
		"Dieser Service-Provider ist im Code definiert und kann hier nicht verwaltet werden",
	INVALID_TENANT: "Ungültiger Mandant",
	TENANT_EXISTS:
		"Diese Organisation ist bereits ein Mandant, oder der Mandantenschlüssel ist vergeben",
	TENANT_NOT_FOUND: "Mandant nicht gefunden",
	TENANT_HAS_SERVICE_PROVIDERS:
		"Dieser Mandant hat noch Service-Provider; entfernen Sie diese zuerst",
	TENANT_KEY_RETIRED:
		"Dieser Mandantenschlüssel gehörte zu einem gelöschten Mandanten und kann nicht erneut verwendet werden",
	INVALID_TENANT_SIGNING_KEY: "Ungültiger Signaturschlüssel",
	TENANT_SIGNING_KEY_EXISTS:
		"Dieser Mandant hat bereits einen nächsten Signaturschlüssel; aktivieren Sie ihn zuerst",
	TENANT_SIGNING_KEY_NOT_FOUND:
		"Dieser Mandant hat keinen Signaturschlüssel in diesem Zustand",
	TENANT_SIGNING_KEY_TOO_NEW:
		"Der nächste Signaturschlüssel ist noch nicht lange genug veröffentlicht, um aktiviert zu werden",
	INVALID_SIGNING_KEY: "Ungültiger Signaturschlüssel",
	SIGNING_KEY_EXISTS:
		"Es gibt bereits einen nächsten Signaturschlüssel; aktivieren Sie ihn zuerst",
	SIGNING_KEY_NOT_FOUND: "Es gibt keinen Signaturschlüssel in diesem Zustand",
	SIGNING_KEY_TOO_NEW:
		"Der nächste Signaturschlüssel ist noch nicht lange genug veröffentlicht, um aktiviert zu werden",
};

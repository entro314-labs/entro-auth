import type { TranslationDictionary } from "../types";

/**
 * Dutch translations
 */
export const nl: TranslationDictionary = {
	USER_NOT_FOUND: "Gebruiker niet gevonden",
	FAILED_TO_CREATE_USER: "Gebruiker aanmaken mislukt",
	FAILED_TO_CREATE_SESSION: "Sessie aanmaken mislukt",
	FAILED_TO_UPDATE_USER: "Gebruiker bijwerken mislukt",
	FAILED_TO_DELETE_USER: "Gebruiker verwijderen mislukt",
	FAILED_TO_GET_SESSION: "Sessie ophalen mislukt",
	INVALID_PASSWORD: "Ongeldig wachtwoord",
	INVALID_EMAIL: "Ongeldig e-mailadres",
	INVALID_EMAIL_OR_PASSWORD: "Ongeldig e-mailadres of wachtwoord",
	INVALID_USER: "Ongeldige gebruiker",
	SOCIAL_ACCOUNT_ALREADY_LINKED: "Sociaal account al gekoppeld",
	PROVIDER_NOT_FOUND: "Provider niet gevonden",
	INVALID_TOKEN: "Ongeldig token",
	TOKEN_EXPIRED: "Token verlopen",
	FAILED_TO_GET_USER_INFO: "Gebruikersinformatie ophalen mislukt",
	USER_EMAIL_NOT_FOUND: "E-mailadres van gebruiker niet gevonden",
	EMAIL_NOT_VERIFIED: "E-mailadres niet geverifieerd",
	PASSWORD_TOO_SHORT: "Wachtwoord te kort",
	PASSWORD_TOO_LONG: "Wachtwoord te lang",
	USER_ALREADY_EXISTS: "Gebruiker bestaat al",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
		"Gebruiker bestaat al. Gebruik een ander e-mailadres.",
	EMAIL_CAN_NOT_BE_UPDATED: "E-mailadres kan niet worden bijgewerkt",
	CREDENTIAL_ACCOUNT_NOT_FOUND: "Referentieaccount niet gevonden",
	SESSION_EXPIRED:
		"Sessie verlopen. Authenticeer opnieuw om deze actie uit te voeren.",
	FAILED_TO_UNLINK_LAST_ACCOUNT: "U kunt uw laatste account niet ontkoppelen",
	ACCOUNT_NOT_FOUND: "Account niet gevonden",
	USER_ALREADY_HAS_PASSWORD:
		"Gebruiker heeft al een wachtwoord. Geef dit op om het account te verwijderen.",
	VERIFICATION_EMAIL_NOT_ENABLED: "Verificatie-e-mail is niet ingeschakeld",
	EMAIL_ALREADY_VERIFIED: "E-mailadres is al geverifieerd",
	EMAIL_MISMATCH: "E-mailadressen komen niet overeen",
	SESSION_NOT_FRESH: "Sessie is niet actueel",
	LINKED_ACCOUNT_ALREADY_EXISTS: "Gekoppeld account bestaat al",
	VALIDATION_ERROR: "Validatiefout",
	MISSING_FIELD: "Dit veld is verplicht",
	PASSWORD_ALREADY_SET: "Gebruiker heeft al een wachtwoord ingesteld",
	// Email OTP plugin
	OTP_EXPIRED: "De code is verlopen",
	INVALID_OTP: "De code is ongeldig",
	TOO_MANY_ATTEMPTS: "Te veel pogingen",
	SEND_VERIFICATION_NOT_IMPLEMENTED:
		"Het verzenden van verificatie-e-mails is niet ingesteld",
	INVALID_OTP_TYPE: "Ongeldig codetype",
	OTP_IS_HASHED:
		"De code is gehasht opgeslagen en kan niet als platte tekst worden teruggegeven",
	CHANGE_EMAIL_WITH_OTP_DISABLED:
		"Het wijzigen van het e-mailadres met een code is uitgeschakeld",
	EMAIL_IS_THE_SAME: "Het e-mailadres is hetzelfde",
	CURRENT_EMAIL_OTP_REQUIRED:
		"Er is een code nodig om het huidige e-mailadres te verifiëren",
	EMAIL_ALREADY_IN_USE: "E-mailadres is al in gebruik",
	OTP_VERIFICATION_FAILED: "De code kon niet worden geverifieerd",
	// Two-factor plugin
	OTP_NOT_ENABLED: "Eenmalige codes zijn niet ingeschakeld",
	OTP_NOT_CONFIGURED: "Eenmalige codes zijn niet beschikbaar",
	OTP_HAS_EXPIRED: "De code is verlopen",
	TOTP_NOT_ENABLED: "De authenticator-app is niet ingeschakeld",
	TOTP_ALREADY_ENABLED: "De authenticator-app is al ingeschakeld",
	TOTP_NOT_CONFIGURED: "De authenticator-app is niet beschikbaar",
	PASSKEY_NOT_CONFIGURED: "Passkeys zijn niet beschikbaar als tweede factor",
	PASSKEY_NOT_REGISTERED: "Registreer eerst een passkey",
	SETUP_ALREADY_STARTED:
		"Er is tegelijkertijd een andere installatie van tweestapsverificatie gestart. Begin opnieuw.",
	SECOND_FACTOR_CHANGE_IN_PROGRESS:
		"Een andere wijziging aan de passkeys of tweestapsverificatie van dit account is nog niet klaar. Probeer het opnieuw.",
	SECOND_FACTOR_CHANGE_TIMED_OUT:
		"Deze wijziging van de tweestapsverificatie duurde te lang en is gestopt. Controleer of ze is ingeschakeld en begin dan opnieuw.",
	TWO_FACTOR_NOT_ENABLED: "Tweestapsverificatie is niet ingeschakeld",
	BACKUP_CODES_NOT_ENABLED: "Back-upcodes zijn niet ingeschakeld",
	INVALID_BACKUP_CODE: "De back-upcode is ongeldig",
	INVALID_CODE: "De code is ongeldig",
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE:
		"Te veel pogingen. Vraag een nieuwe code aan.",
	ACCOUNT_TEMPORARILY_LOCKED:
		"Te veel mislukte pogingen. Je account is tijdelijk vergrendeld. Probeer het later opnieuw.",
	INVALID_TWO_FACTOR_COOKIE:
		"De aanmeldstap is niet meer geldig. Meld je opnieuw aan.",
	SECOND_FACTOR_REQUIRED:
		"Dit account heeft tweestapsverificatie ingeschakeld. Bevestig in plaats daarvan met een code van de tweede stap.",
};

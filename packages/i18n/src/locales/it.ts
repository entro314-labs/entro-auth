import type { TranslationDictionary } from "../types";

/**
 * Italian translations
 */
export const it: TranslationDictionary = {
	USER_NOT_FOUND: "Utente non trovato",
	FAILED_TO_CREATE_USER: "Impossibile creare l'utente",
	FAILED_TO_CREATE_SESSION: "Impossibile creare la sessione",
	FAILED_TO_UPDATE_USER: "Impossibile aggiornare l'utente",
	FAILED_TO_DELETE_USER: "Impossibile eliminare l'utente",
	FAILED_TO_GET_SESSION: "Impossibile ottenere la sessione",
	INVALID_PASSWORD: "Password non valida",
	INVALID_EMAIL: "Indirizzo e-mail non valido",
	INVALID_EMAIL_OR_PASSWORD: "Indirizzo e-mail o password non validi",
	INVALID_USER: "Utente non valido",
	SOCIAL_ACCOUNT_ALREADY_LINKED: "Account social già collegato",
	PROVIDER_NOT_FOUND: "Provider non trovato",
	INVALID_TOKEN: "Token non valido",
	TOKEN_EXPIRED: "Token scaduto",
	FAILED_TO_GET_USER_INFO: "Impossibile ottenere le informazioni dell'utente",
	USER_EMAIL_NOT_FOUND: "Indirizzo e-mail dell'utente non trovato",
	EMAIL_NOT_VERIFIED: "Indirizzo e-mail non verificato",
	PASSWORD_TOO_SHORT: "Password troppo corta",
	PASSWORD_TOO_LONG: "Password troppo lunga",
	USER_ALREADY_EXISTS: "L'utente esiste già",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
		"L'utente esiste già. Usa un altro indirizzo e-mail.",
	EMAIL_CAN_NOT_BE_UPDATED: "L'indirizzo e-mail non può essere aggiornato",
	CREDENTIAL_ACCOUNT_NOT_FOUND: "Account delle credenziali non trovato",
	SESSION_EXPIRED:
		"Sessione scaduta. Esegui nuovamente l'autenticazione per eseguire questa azione.",
	FAILED_TO_UNLINK_LAST_ACCOUNT: "Non puoi scollegare il tuo ultimo account",
	ACCOUNT_NOT_FOUND: "Account non trovato",
	USER_ALREADY_HAS_PASSWORD:
		"L'utente ha già una password. Forniscila per eliminare l'account.",
	VERIFICATION_EMAIL_NOT_ENABLED: "L'e-mail di verifica non è abilitata",
	EMAIL_ALREADY_VERIFIED: "L'indirizzo e-mail è già verificato",
	EMAIL_MISMATCH: "Gli indirizzi e-mail non corrispondono",
	SESSION_NOT_FRESH: "La sessione non è recente",
	LINKED_ACCOUNT_ALREADY_EXISTS: "L'account collegato esiste già",
	VALIDATION_ERROR: "Errore di validazione",
	MISSING_FIELD: "Questo campo è obbligatorio",
	PASSWORD_ALREADY_SET: "L'utente ha già una password impostata",
	// Email OTP plugin
	OTP_EXPIRED: "Il codice è scaduto",
	INVALID_OTP: "Il codice non è valido",
	TOO_MANY_ATTEMPTS: "Troppi tentativi",
	SEND_VERIFICATION_NOT_IMPLEMENTED:
		"L'invio delle email di verifica non è configurato",
	INVALID_OTP_TYPE: "Tipo di codice non valido",
	OTP_IS_HASHED:
		"Il codice è salvato con hash e non può essere restituito in chiaro",
	CHANGE_EMAIL_WITH_OTP_DISABLED:
		"La modifica dell'email tramite codice è disattivata",
	EMAIL_IS_THE_SAME: "L'email è la stessa",
	CURRENT_EMAIL_OTP_REQUIRED:
		"È necessario un codice per verificare l'email attuale",
	EMAIL_ALREADY_IN_USE: "Email già in uso",
	OTP_VERIFICATION_FAILED: "Impossibile verificare il codice",
	// Two-factor plugin
	OTP_NOT_ENABLED: "I codici monouso non sono attivi",
	OTP_NOT_CONFIGURED: "I codici monouso non sono disponibili",
	OTP_HAS_EXPIRED: "Il codice è scaduto",
	TOTP_NOT_ENABLED: "L'app di autenticazione non è attiva",
	TOTP_ALREADY_ENABLED: "L'app di autenticazione è già attiva",
	TOTP_NOT_CONFIGURED: "L'app di autenticazione non è disponibile",
	PASSKEY_NOT_CONFIGURED:
		"Le passkey non sono disponibili come secondo fattore",
	PASSKEY_NOT_REGISTERED: "Registra prima una passkey",
	SETUP_ALREADY_STARTED:
		"Un'altra configurazione della verifica in due passaggi è stata avviata nello stesso momento. Ricomincia.",
	SECOND_FACTOR_CHANGE_IN_PROGRESS:
		"Un'altra modifica alle passkey o alla verifica in due passaggi di questo account non è ancora terminata. Riprova.",
	SECOND_FACTOR_CHANGE_TIMED_OUT:
		"Questa modifica alla verifica in due passaggi ha richiesto troppo tempo ed è stata interrotta. Controlla se è attiva, poi ricomincia.",
	TWO_FACTOR_NOT_ENABLED: "La verifica in due passaggi non è attiva",
	BACKUP_CODES_NOT_ENABLED: "I codici di backup non sono attivi",
	INVALID_BACKUP_CODE: "Il codice di backup non è valido",
	INVALID_CODE: "Il codice non è valido",
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE:
		"Troppi tentativi. Richiedi un nuovo codice.",
	ACCOUNT_TEMPORARILY_LOCKED:
		"Troppi tentativi non riusciti. Il tuo account è temporaneamente bloccato. Riprova più tardi.",
	INVALID_TWO_FACTOR_COOKIE:
		"Il passaggio di accesso non è più valido. Accedi di nuovo.",
	SECOND_FACTOR_REQUIRED:
		"Questo account ha la verifica in due passaggi attiva. Conferma invece con un codice del secondo passaggio.",
};

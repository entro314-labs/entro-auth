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
	ID_TOKEN_NOT_SUPPORTED: "id_token non supportato",
	INVALID_ID_TOKEN_NONCE: "Nonce dell'id_token mancante, scaduto o sconosciuto",
	ID_TOKEN_NONCE_NOT_ENABLED:
		"I nonce id_token emessi non sono abilitati per questo provider",
	CHANGE_EMAIL_DISABLED: "La modifica dell'indirizzo e-mail è disattivata",
	CROSS_SITE_NAVIGATION_LOGIN_BLOCKED:
		"Accesso tramite navigazione tra siti bloccato. Questa richiesta sembra essere un attacco CSRF.",
	INVALID_ORIGIN: "Origine non valida",
	INVALID_CALLBACK_URL: "callbackURL non valido",
	INVALID_REDIRECT_URL: "redirectURL non valido",
	INVALID_ERROR_CALLBACK_URL: "errorCallbackURL non valido",
	INVALID_NEW_USER_CALLBACK_URL: "newUserCallbackURL non valido",
	MISSING_OR_NULL_ORIGIN: "Origin mancante o null",
	CALLBACK_URL_REQUIRED: "callbackURL è obbligatorio",
	FAILED_TO_CREATE_VERIFICATION: "Impossibile creare la verifica",
	FIELD_NOT_ALLOWED: "Non è consentito impostare questo campo",
	ASYNC_VALIDATION_NOT_SUPPORTED: "La validazione asincrona non è supportata",
	METHOD_NOT_ALLOWED_DEFER_SESSION_REQUIRED:
		"Il metodo POST richiede che deferSessionRefresh sia abilitato nella configurazione della sessione",
	BODY_MUST_BE_AN_OBJECT: "Il corpo deve essere un oggetto",
	TOO_MANY_REQUESTS: "Troppe richieste. Riprova più tardi.",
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
	FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE:
		"Impossibile invalidare la verifica a due fattori",
	SECOND_FACTOR_REQUIRED:
		"Questo account ha la verifica in due passaggi attiva. Conferma invece con un codice del secondo passaggio.",
	PROVIDER_NOT_LINKED:
		"Questo metodo di accesso non è collegato all'account. Accedi in un altro modo, poi collegalo dal tuo account.",
	// Organization plugin
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION:
		"Non sei autorizzato a creare una nuova organizzazione",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS:
		"Hai raggiunto il numero massimo di organizzazioni",
	ORGANIZATION_ALREADY_EXISTS: "L'organizzazione esiste già",
	ORGANIZATION_SLUG_ALREADY_TAKEN: "Slug dell'organizzazione già in uso",
	ORGANIZATION_NOT_FOUND: "Organizzazione non trovata",
	ORGANIZATION_DELETION_DISABLED:
		"L'eliminazione delle organizzazioni è disattivata",
	USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION:
		"L'utente non è membro dell'organizzazione",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_ORGANIZATION:
		"Non sei autorizzato ad aggiornare questa organizzazione",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_ORGANIZATION:
		"Non sei autorizzato a eliminare questa organizzazione",
	NO_ACTIVE_ORGANIZATION: "Nessuna organizzazione attiva",
	USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION:
		"L'utente è già membro di questa organizzazione",
	MEMBER_NOT_FOUND: "Membro non trovato",
	ROLE_NOT_FOUND: "Ruolo non trovato",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM:
		"Non sei autorizzato a creare un nuovo team",
	TEAM_ALREADY_EXISTS: "Il team esiste già",
	TEAM_NOT_FOUND: "Team non trovato",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
		"Non puoi lasciare l'organizzazione se sei l'unico proprietario",
	YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION:
		"Sei l'unico proprietario di un'organizzazione. Conferma che può restare senza proprietario prima di eliminare il tuo account",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER:
		"Non puoi lasciare l'organizzazione senza un proprietario",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER:
		"Non sei autorizzato a eliminare questo membro",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION:
		"Non sei autorizzato a invitare utenti in questa organizzazione",
	USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
		"L'utente è già stato invitato in questa organizzazione",
	INVITATION_NOT_FOUND: "Invito non trovato",
	YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION:
		"Non sei il destinatario dell'invito",
	EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
		"È necessario verificare l'indirizzo e-mail prima di accettare o rifiutare l'invito",
	EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
		"È necessario verificare l'indirizzo e-mail per visualizzare o elencare gli inviti dell'indirizzo e-mail della sessione",
	YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION:
		"Non sei autorizzato ad annullare questo invito",
	YOU_ARE_NOT_ALLOWED_TO_LIST_INVITATIONS:
		"Non sei autorizzato a elencare gli inviti di questa organizzazione",
	INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION:
		"Chi ha inviato l'invito non è più membro dell'organizzazione",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE:
		"Non sei autorizzato a invitare un utente con questo ruolo",
	FAILED_TO_RETRIEVE_INVITATION: "Impossibile ottenere l'invito",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS:
		"Hai raggiunto il numero massimo di team",
	UNABLE_TO_REMOVE_LAST_TEAM: "Impossibile rimuovere l'ultimo team",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER:
		"Non sei autorizzato ad aggiornare questo membro",
	ORGANIZATION_MEMBERSHIP_LIMIT_REACHED:
		"Limite di membri dell'organizzazione raggiunto",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION:
		"Non sei autorizzato a creare team in questa organizzazione",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_TEAMS_IN_THIS_ORGANIZATION:
		"Non sei autorizzato a eliminare team in questa organizzazione",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_TEAM:
		"Non sei autorizzato ad aggiornare questo team",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_TEAM:
		"Non sei autorizzato a eliminare questo team",
	INVITATION_LIMIT_REACHED: "Limite di inviti raggiunto",
	INVITATION_EMAIL_NOT_SENT:
		"Non è stato possibile inviare l'email di invito, quindi nessuno è stato invitato",
	TEAM_MEMBER_LIMIT_REACHED: "Limite di membri del team raggiunto",
	USER_IS_NOT_A_MEMBER_OF_THE_TEAM: "L'utente non è membro del team",
	YOU_CAN_NOT_ACCESS_THE_MEMBERS_OF_THIS_TEAM:
		"Non sei autorizzato a elencare i membri di questo team",
	YOU_DO_NOT_HAVE_AN_ACTIVE_TEAM: "Non hai un team attivo",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM_MEMBER:
		"Non sei autorizzato a creare un nuovo membro",
	YOU_ARE_NOT_ALLOWED_TO_REMOVE_A_TEAM_MEMBER:
		"Non sei autorizzato a rimuovere un membro del team",
	YOU_ARE_NOT_ALLOWED_TO_ACCESS_THIS_ORGANIZATION:
		"Non sei autorizzato ad accedere a questa organizzazione come proprietario",
	YOU_ARE_NOT_A_MEMBER_OF_THIS_ORGANIZATION:
		"Non sei membro di questa organizzazione",
	MISSING_AC_INSTANCE:
		"Il controllo degli accessi dinamico richiede un'istanza ac predefinita nel plugin di autenticazione del server. Consulta i log del server per maggiori informazioni",
	YOU_MUST_BE_IN_AN_ORGANIZATION_TO_CREATE_A_ROLE:
		"Devi far parte di un'organizzazione per creare un ruolo",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_ROLE: "Non sei autorizzato a creare un ruolo",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_A_ROLE:
		"Non sei autorizzato ad aggiornare un ruolo",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_A_ROLE:
		"Non sei autorizzato a eliminare un ruolo",
	YOU_ARE_NOT_ALLOWED_TO_READ_A_ROLE: "Non sei autorizzato a leggere un ruolo",
	YOU_ARE_NOT_ALLOWED_TO_LIST_A_ROLE: "Non sei autorizzato a elencare i ruoli",
	YOU_ARE_NOT_ALLOWED_TO_GET_A_ROLE: "Non sei autorizzato a ottenere un ruolo",
	TOO_MANY_ROLES: "Questa organizzazione ha troppi ruoli",
	TOO_MANY_MEMBER_ROLES: "Al membro sono assegnati troppi ruoli",
	PERMISSION_CHECK_LIMIT_EXCEEDED:
		"Troppi permessi richiesti in un'unica verifica",
	INVALID_PERMISSION_REQUEST: "Richiesta di verifica dei permessi non valida",
	INVALID_RESOURCE: "Il permesso fornito include una risorsa non valida",
	ROLE_NAME_IS_ALREADY_TAKEN: "Questo nome di ruolo è già in uso",
	INVALID_ROLE_NAME: "Il nome del ruolo non è valido",
	CANNOT_DELETE_A_PRE_DEFINED_ROLE:
		"Impossibile eliminare un ruolo predefinito",
	ROLE_IS_ASSIGNED_TO_MEMBERS:
		"Impossibile eliminare un ruolo assegnato a dei membri. Riassegna prima i membri a un altro ruolo",
	INVALID_TEAM_ID: "L'ID del team contiene un carattere riservato",
	// Admin plugin
	YOU_CANNOT_BAN_YOURSELF: "Non puoi bannare te stesso",
	YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE:
		"Non sei autorizzato a modificare il ruolo degli utenti",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_USERS: "Non sei autorizzato a creare utenti",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS:
		"Non sei autorizzato a elencare gli utenti",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS_SESSIONS:
		"Non sei autorizzato a elencare le sessioni degli utenti",
	YOU_ARE_NOT_ALLOWED_TO_BAN_USERS: "Non sei autorizzato a bannare utenti",
	YOU_ARE_NOT_ALLOWED_TO_IMPERSONATE_USERS:
		"Non sei autorizzato a impersonare utenti",
	YOU_ARE_NOT_ALLOWED_TO_REVOKE_USERS_SESSIONS:
		"Non sei autorizzato a revocare le sessioni degli utenti",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_USERS: "Non sei autorizzato a eliminare utenti",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PASSWORD:
		"Non sei autorizzato a impostare la password degli utenti",
	BANNED_USER: "Sei stato bannato da questa applicazione",
	YOU_ARE_NOT_ALLOWED_TO_GET_USER: "Non sei autorizzato a ottenere l'utente",
	NO_DATA_TO_UPDATE: "Nessun dato da aggiornare",
	TWO_FACTOR_CLAIM_CANNOT_BE_UPDATED:
		"Il blocco della verifica in due passaggi di un account non può essere impostato",
	TWO_FACTOR_ENABLED_MUST_BE_A_BOOLEAN:
		"twoFactorEnabled deve essere true o false",
	TWO_FACTOR_NEEDS_A_SECOND_STEP:
		"Questo account non ha nulla con cui completare un secondo passaggio. La verifica in due passaggi viene attivata dall'account stesso, oppure richiede codici inviati o una passkey.",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_USERS:
		"Non sei autorizzato ad aggiornare utenti",
	YOU_CANNOT_REMOVE_YOURSELF: "Non puoi rimuovere te stesso",
	YOU_ARE_NOT_ALLOWED_TO_SET_NON_EXISTENT_VALUE:
		"Non sei autorizzato a impostare un valore di ruolo inesistente",
	YOU_CANNOT_IMPERSONATE_ADMINS: "Non puoi impersonare gli amministratori",
	INVALID_ROLE_TYPE: "Tipo di ruolo non valido",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_EMAIL:
		"Non sei autorizzato ad aggiornare l'indirizzo e-mail degli utenti",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PHONE_NUMBER:
		"Non sei autorizzato ad aggiornare il numero di telefono degli utenti",
	PASSWORD_CANNOT_BE_UPDATED_VIA_UPDATE_USER:
		"La password non può essere aggiornata tramite update-user. Usa invece l'endpoint set-user-password",
	USER_ID_CANNOT_BE_UPDATED: "L'ID dell'utente non può essere aggiornato",
	// Phone number plugin
	INVALID_PHONE_NUMBER: "Numero di telefono non valido",
	PHONE_NUMBER_EXIST: "Il numero di telefono esiste già",
	PHONE_NUMBER_NOT_EXIST: "Il numero di telefono non è registrato",
	INVALID_PHONE_NUMBER_OR_PASSWORD: "Numero di telefono o password non validi",
	UNEXPECTED_ERROR: "Errore imprevisto",
	OTP_NOT_FOUND: "OTP non trovato",
	PHONE_NUMBER_NOT_VERIFIED: "Numero di telefono non verificato",
	PHONE_NUMBER_PENDING_VERIFICATION:
		"Il numero di telefono richiede una prova di proprietà dell'account",
	PHONE_NUMBER_CANNOT_BE_UPDATED:
		"Il numero di telefono non può essere aggiornato",
	PHONE_NUMBER_CANNOT_BE_SET:
		"Il numero di telefono può essere impostato solo verificandolo",
	SEND_OTP_NOT_IMPLEMENTED: "sendOTP non implementato",
	// Username plugin
	INVALID_USERNAME_OR_PASSWORD: "Nome utente o password non validi",
	USERNAME_IS_ALREADY_TAKEN: "Il nome utente è già in uso. Provane un altro.",
	USERNAME_TOO_SHORT: "Il nome utente è troppo corto",
	USERNAME_TOO_LONG: "Il nome utente è troppo lungo",
	INVALID_USERNAME: "Il nome utente non è valido",
	INVALID_DISPLAY_USERNAME: "Il nome utente visualizzato non è valido",
	USERNAME_IS_IMMUTABLE: "Il nome utente non può essere aggiornato",
	// Waitlist plugin
	INVITATION_REQUIRED: "È necessario un invito per registrarsi",
	INVALID_INVITATION: "L'invito non è valido o è scaduto",
	NOT_ALLOWED_TO_MANAGE_WAITLIST:
		"Non sei autorizzato a gestire la lista d'attesa",
	// Audit log plugin
	NOT_ALLOWED_TO_READ_AUDIT_LOG:
		"Non sei autorizzato a leggere queste voci del registro di audit",
	// Passkey plugin
	ORIGIN_NOT_CONFIGURED:
		"L'origine delle passkey non è configurata. Imposta l'opzione `origin` del plugin passkey o configura `baseURL`.",
	CHALLENGE_NOT_FOUND: "Challenge non trovata",
	SIGN_IN_DISABLED: "L'accesso con la sola passkey è disattivato",
	SETUP_NOT_STARTED:
		"Nessuna configurazione della verifica in due passaggi tramite passkey è in attesa di essere completata.",
	USER_VERIFICATION_REQUIRED:
		"Questo account ha la verifica in due passaggi attiva. Accedi con la tua password, oppure con una passkey che verifichi il tuo PIN, la tua impronta o il tuo volto.",
	PASSKEY_REMOVAL_PENDING:
		"Una passkey di questo account è in fase di rimozione e il database non l'ha confermata. Non conta più come passkey dell'account. Richiedi di nuovo la rimozione; nessun'altra passkey può essere rimossa finché non è completata.",
	PASSKEY_NOT_REMOVED:
		"Non è stato possibile rimuovere la passkey. Non è stato modificato nulla.",
	ONLY_SECOND_FACTOR:
		"Questa passkey è l'unico secondo fattore dell'account. Aggiungine un altro, oppure disattiva la verifica in due passaggi, prima di rimuoverla.",
	YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY:
		"Non sei autorizzato a registrare questa passkey",
	FAILED_TO_VERIFY_REGISTRATION: "Impossibile verificare la registrazione",
	PASSKEY_NOT_FOUND: "Passkey non trovata",
	AUTHENTICATION_FAILED: "Autenticazione non riuscita",
	UNABLE_TO_CREATE_SESSION: "Impossibile creare la sessione",
	FAILED_TO_UPDATE_PASSKEY: "Impossibile aggiornare la passkey",
	PREVIOUSLY_REGISTERED: "Già registrata",
	REGISTRATION_CANCELLED: "Registrazione annullata",
	AUTH_CANCELLED: "Autenticazione annullata",
	UNKNOWN_ERROR: "Si è verificato un errore",
	SESSION_REQUIRED:
		"La registrazione di una passkey richiede una sessione autenticata",
	RESOLVE_USER_REQUIRED:
		"La registrazione di una passkey richiede una sessione autenticata oppure una callback resolveUser quando requireSession è false",
	RESOLVED_USER_INVALID: "L'utente risolto non è valido",
	// Anonymous plugin
	INVALID_EMAIL_FORMAT:
		"L'indirizzo e-mail non è stato generato in un formato valido",
	COULD_NOT_CREATE_SESSION: "Impossibile creare la sessione",
	ANONYMOUS_USERS_CANNOT_SIGN_IN_AGAIN_ANONYMOUSLY:
		"Gli utenti anonimi non possono accedere di nuovo in modo anonimo",
	FAILED_TO_DELETE_ANONYMOUS_USER: "Impossibile eliminare l'utente anonimo",
	FAILED_TO_DELETE_ANONYMOUS_USER_SESSIONS:
		"Impossibile eliminare le sessioni dell'utente anonimo",
	USER_IS_NOT_ANONYMOUS: "L'utente non è anonimo",
	DELETE_ANONYMOUS_USER_DISABLED:
		"L'eliminazione degli utenti anonimi è disattivata",
	// Multi-session plugin
	INVALID_SESSION_TOKEN: "Token di sessione non valido",
	// Generic OAuth plugin
	INVALID_OAUTH_CONFIGURATION: "Configurazione OAuth non valida",
	TOKEN_URL_NOT_FOUND:
		"Configurazione OAuth non valida. URL del token non trovato.",
	PUSHED_AUTHORIZATION_REQUEST_FAILED:
		"La richiesta di autorizzazione push non è riuscita",
	USER_INFO_SUBJECT_MISMATCH:
		"La risposta UserInfo e il token ID indicano utenti diversi",
	// Device authorization plugin
	INVALID_DEVICE_CODE: "Codice del dispositivo non valido",
	EXPIRED_DEVICE_CODE: "Il codice del dispositivo è scaduto",
	EXPIRED_USER_CODE: "Il codice utente è scaduto",
	AUTHORIZATION_PENDING: "Autorizzazione in attesa",
	ACCESS_DENIED: "Accesso negato",
	INVALID_USER_CODE: "Codice utente non valido",
	DEVICE_CODE_ALREADY_PROCESSED: "Codice del dispositivo già elaborato",
	DEVICE_CODE_NOT_CLAIMED:
		"Il codice del dispositivo non è stato rivendicato da una sessione di verifica; chiama `GET /device` con lo `user_code` ad accesso effettuato prima di approvare o negare",
	POLLING_TOO_FREQUENTLY: "Polling troppo frequente",
	INVALID_DEVICE_CODE_STATUS: "Stato del codice del dispositivo non valido",
	AUTHENTICATION_REQUIRED: "Autenticazione richiesta",
	// Captcha plugin
	VERIFICATION_FAILED: "Verifica del captcha non riuscita",
	MISSING_RESPONSE: "Risposta CAPTCHA mancante",
	// OAuth popup plugin
	POPUP_SIGN_IN_FAILED: "Accesso tramite popup non riuscito",
	POPUP_BLOCKED: "Il popup di accesso è stato bloccato dal browser",
	POPUP_CLOSED: "Il popup di accesso è stato chiuso prima del completamento",
	POPUP_TIMEOUT: "Il popup di accesso è scaduto",
	// Have I Been Pwned plugin
	PASSWORD_COMPROMISED:
		"La password che hai inserito è stata compromessa. Scegli una password diversa.",
	// API key plugin
	INVALID_METADATA_TYPE: "metadata deve essere un oggetto o undefined",
	REFILL_AMOUNT_AND_INTERVAL_REQUIRED:
		"refillAmount è obbligatorio quando viene fornito refillInterval",
	REFILL_INTERVAL_AND_AMOUNT_REQUIRED:
		"refillInterval è obbligatorio quando viene fornito refillAmount",
	USER_BANNED: "L'utente è bannato",
	UNAUTHORIZED_SESSION: "Sessione non autorizzata o non valida",
	KEY_NOT_FOUND: "Chiave API non trovata",
	KEY_DISABLED: "La chiave API è disattivata",
	KEY_EXPIRED: "La chiave API è scaduta",
	USAGE_EXCEEDED: "La chiave API ha raggiunto il limite di utilizzo",
	KEY_NOT_RECOVERABLE: "La chiave API non è recuperabile",
	EXPIRES_IN_IS_TOO_SMALL:
		"expiresIn è inferiore al valore minimo predefinito.",
	EXPIRES_IN_IS_TOO_LARGE:
		"expiresIn è superiore al valore massimo predefinito.",
	INVALID_REMAINING: "Il valore di remaining è troppo grande o troppo piccolo.",
	INVALID_PREFIX_LENGTH:
		"La lunghezza del prefisso è troppo grande o troppo piccola.",
	INVALID_NAME_LENGTH:
		"La lunghezza del nome è troppo grande o troppo piccola.",
	METADATA_DISABLED: "metadata è disattivato.",
	RATE_LIMIT_EXCEEDED: "Limite di richieste superato.",
	RATE_LIMITED: "Limite di richieste superato.",
	NO_VALUES_TO_UPDATE: "Nessun valore da aggiornare.",
	KEY_DISABLED_EXPIRATION:
		"I valori di scadenza personalizzati delle chiavi sono disattivati.",
	INVALID_API_KEY: "Chiave API non valida.",
	INVALID_USER_ID_FROM_API_KEY:
		"L'ID dell'utente ricavato dalla chiave API non è valido.",
	INVALID_REFERENCE_ID_FROM_API_KEY:
		"L'ID di riferimento ricavato dalla chiave API non è valido.",
	INVALID_API_KEY_GETTER_RETURN_TYPE:
		"Il getter della chiave API ha restituito un tipo di chiave non valido. Era previsto string.",
	SERVER_ONLY_PROPERTY:
		"La proprietà che stai cercando di impostare può essere impostata solo dall'istanza di autenticazione del server.",
	FAILED_TO_UPDATE_API_KEY: "Impossibile aggiornare la chiave API",
	NAME_REQUIRED: "Il nome della chiave API è obbligatorio.",
	ORGANIZATION_ID_REQUIRED:
		"L'ID dell'organizzazione è obbligatorio per le chiavi API di proprietà di un'organizzazione.",
	USER_NOT_MEMBER_OF_ORGANIZATION:
		"Non sei membro dell'organizzazione proprietaria di questa chiave API.",
	INSUFFICIENT_API_KEY_PERMISSIONS:
		"Non sei autorizzato a eseguire questa azione sulle chiavi API dell'organizzazione.",
	NO_DEFAULT_API_KEY_CONFIGURATION_FOUND:
		"Nessuna configurazione api-key predefinita trovata.",
	ORGANIZATION_PLUGIN_REQUIRED:
		"Il plugin delle organizzazioni è obbligatorio per le chiavi API di proprietà di un'organizzazione. Installa e configura il plugin delle organizzazioni.",
	// CIBA plugin
	INVALID_SCOPE: "Lo scope richiesto deve includere 'openid'",
	RESOURCE_DROPS_OPENID:
		"Le risorse richieste non consentono lo scope 'openid'",
	UNAPPROVED_RESOURCE:
		"La risorsa richiesta non è stata approvata per questa richiesta",
	INVALID_BINDING_MESSAGE: "binding_message deve essere testo semplice",
	UNKNOWN_USER_ID: "Impossibile trovare l'utente identificato dall'hint",
	EXACTLY_ONE_HINT:
		"È richiesto esattamente uno tra login_hint, id_token_hint o login_hint_token",
	UNSUPPORTED_HINT: "È supportato solo login_hint",
	UNSUPPORTED_DELIVERY_MODE:
		"Il client non è registrato per una modalità di consegna supportata da questo server",
	NOTIFICATION_TOKEN_REQUIRED:
		"client_notification_token è obbligatorio per la consegna ping",
	INVALID_AUTH_REQ_ID: "auth_req_id non è valido o è già stato utilizzato",
	EXPIRED_AUTH_REQ_ID: "auth_req_id è scaduto",
	UNKNOWN_REQUEST:
		"Questa richiesta di accesso non è valida, è scaduta o è stata inviata a un altro account",
	SCOPE_NOT_REQUESTED:
		"Gli scope approvati devono essere tra gli scope richiesti",
	INVALID_AUTHORIZATION_DETAILS:
		"authorization_details è malformato, di un tipo non supportato o non valido per il suo tipo",
	AUTHORIZATION_DETAILS_ON_POLL:
		"authorization_details non è accettato durante il polling dell'endpoint del token",
	INVALID_ACTOR:
		"L'attore di questa richiesta non è un claim act RFC 8693 valido",
	UNSUPPORTED_ACR:
		'L\'acr, o "0" se non ne è indicato nessuno, non è presente in acrValuesSupported del provider',
	// SSO plugin
	SINGLE_LOGOUT_NOT_ENABLED: "Single Logout non è abilitato",
	INVALID_LOGOUT_RESPONSE: "LogoutResponse non valido",
	INVALID_LOGOUT_REQUEST: "LogoutRequest non valido",
	LOGOUT_FAILED_AT_IDP: "Logout non riuscito presso l'IdP",
	IDP_SLO_NOT_SUPPORTED: "L'IdP non supporta il Single Logout Service",
	SAML_PROVIDER_NOT_FOUND: "Provider SAML non trovato",
	CERT_SOURCE_MISSING:
		"samlConfig richiede un certificato di firma (cert o idpMetadata.cert) oppure un documento XML idpMetadata.metadata.",
	// SSO: provider registration and domain verification
	DOMAIN_VERIFIED: "Il dominio è già stato verificato",
	IDENTIFIER_TOO_LONG:
		"L'identificatore di verifica supera il limite di 63 caratteri di un'etichetta DNS",
	NO_PENDING_VERIFICATION: "Non c'è alcuna verifica del dominio in sospeso",
	DOMAIN_VERIFICATION_FAILED:
		"Impossibile verificare la proprietà del dominio. Riprova più tardi",
	INVALID_DOMAIN: "Dominio non valido",
	SSO_PROVIDER_CHANGED:
		"Il provider SSO è cambiato mentre la richiesta era in corso. Ricarica il provider e riprova",
	SSO_PROVIDER_MUTATION_REJECTED:
		"La modifica del provider SSO non è consentita",
	SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH:
		"I metadati del fornitore di servizi SAML devono richiedere asserzioni firmate",
	SAML_INVALID_SP_METADATA: "Metadati del fornitore di servizi SAML non validi",
	// SSO: managing a provider, and what a callback sends on as `error=`
	SSO_PROVIDER_REGISTRATION_DISABLED:
		"La registrazione dei provider SSO è disattivata",
	SSO_PROVIDER_LIMIT_REACHED: "Hai raggiunto il numero massimo di provider SSO",
	SSO_NOT_AN_ORGANIZATION_MEMBER: "Non sei membro dell'organizzazione",
	SSO_ORGANIZATION_ADMIN_REQUIRED:
		"Devi essere proprietario o amministratore dell'organizzazione per registrare provider SSO",
	SSO_PROVIDER_ID_RESERVED:
		"Questo ID provider è riservato e non può essere usato per un provider SSO",
	SSO_PROVIDER_ALREADY_EXISTS:
		"Esiste già un provider SSO con questo ID provider",
	SSO_PROVIDER_NOT_FOUND: "Provider SSO non trovato",
	SSO_DOMAIN_NOT_VERIFIED: "Il dominio del provider non è stato verificato",
	SSO_INVALID_PROVIDER: "Provider SSO non valido",
	SSO_PROVIDER_PRIVATE_ADDRESS:
		"Questo provider SSO si trova su una rete privata e non può essere utilizzato",
	SSO_PROVIDER_ORIGIN_NOT_ALLOWED:
		"Questo provider SSO ha un indirizzo che non è nell'elenco degli indirizzi consentiti",
	SSO_PROVIDER_ACCESS_DENIED: "Non hai accesso a questo provider",
	SSO_PROVIDER_HAS_LINKED_ACCOUNTS:
		"Impossibile modificare i campi di identità del provider SSO finché esistono account collegati",
	MISSING_USER_INFO:
		"Il provider di identità non ha inviato un ID utente né un indirizzo email",
	SSO_PROFILE_MAPPING_FAILED: "Impossibile mappare il profilo SSO",
	SSO_USER_RESOLUTION_FAILED: "Impossibile determinare l'utente SSO",
	// SIWE plugin
	SIWE_INVALID_NONCE:
		"SIWE getNonce deve restituire un nonce ERC-4361: da 8 a 250 caratteri alfanumerici.",
	UNAUTHORIZED_SIWE_MESSAGE_MISMATCH:
		"Non autorizzato: il messaggio SIWE non corrisponde al nonce, al dominio, all'indirizzo o all'ID della catena previsti",
	UNAUTHORIZED_INVALID_OR_EXPIRED_NONCE:
		"Non autorizzato: nonce non valido o scaduto",
	UNAUTHORIZED_SIWE_MESSAGE_EXPIRED:
		"Non autorizzato: il messaggio SIWE è scaduto",
	UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID:
		"Non autorizzato: il messaggio SIWE non è ancora valido",
	// DBSC plugin
	INVALID_REGISTRATION:
		"Registrazione della sessione legata al dispositivo non valida",
	SESSION_ALREADY_BOUND: "La sessione è già legata a un dispositivo",
	// OpsisID plugin
	OPSISID_UNAVAILABLE:
		"OpsisID non è raggiungibile o ha rifiutato la richiesta",
	WEBHOOK_NOT_CONFIGURED: "Nessun segreto webhook di OpsisID configurato",
	INVALID_WEBHOOK_SIGNATURE: "La firma del webhook di OpsisID non è valida",
	// Agent auth plugin
	INVALID_REQUEST:
		"Richiesta non corretta, campi obbligatori mancanti o tipi di parametro non validi",
	INVALID_JWT:
		"JWT non valido, scaduto o con verifica della firma non riuscita",
	AGENT_REVOKED: "L'agente è stato revocato",
	GRANT_REVOKED: "La concessione della funzionalità è stata revocata",
	AGENT_EXPIRED: "La sessione dell'agente è scaduta",
	ABSOLUTE_LIFETIME_EXCEEDED: "La durata massima dell'agente è terminata",
	AGENT_PENDING: "L'agente è ancora in attesa di approvazione",
	AGENT_REJECTED: "La registrazione dell'agente è stata rifiutata",
	AGENT_CLAIMED: "L'agente è stato rivendicato e non è più attivo",
	AGENT_NOT_EXPIRED: "L'agente non è in stato scaduto",
	HOST_REVOKED: "L'host è stato revocato",
	HOST_PENDING: "L'host è ancora in attesa di approvazione",
	UNAUTHORIZED: "Non sei autorizzato a eseguire questa operazione",
	INTERNAL_ERROR: "Il server non ha potuto completare la richiesta",
	UNSUPPORTED_MODE: "La modalità richiesta non è supportata da questo server",
	UNSUPPORTED_ALGORITHM:
		"L'algoritmo della chiave non è tra quelli supportati dal server",
	INVALID_CAPABILITIES:
		"Uno o più nomi di funzionalità richiesti non esistono o sono bloccati",
	AGENT_EXISTS: "Un agente con questa chiave pubblica è già registrato",
	ALREADY_GRANTED: "Tutte le funzionalità richieste sono già concesse",
	CAPABILITY_NOT_GRANTED:
		"L'agente non ha una concessione attiva per questa funzionalità",
	LIMIT_EXCEEDED:
		"La richiesta supera i limiti dell'agente per questa funzionalità",
	CAPABILITY_BLOCKED:
		"Una o più funzionalità richieste sono bloccate dai criteri del server",
	AGENT_NOT_FOUND: "Agente non trovato",
	HOST_NOT_FOUND: "Host non trovato",
	INVALID_PUBLIC_KEY:
		"La chiave pubblica non è valida o non è formata correttamente",
	JWT_REPLAY: "JWT già utilizzato",
	REQUEST_BINDING_MISMATCH: "Il vincolo della richiesta non corrisponde al JWT",
	HOST_EXPIRED: "L'host è scaduto",
	HOST_ALREADY_LINKED: "L'host è già collegato a un altro utente",
	HOST_KEY_PROOF_REQUIRED:
		"Questo endpoint richiede una prova della chiave dell'host (un host-key-proof+jwt firmato con la chiave) per registrare una chiave host. Aggiorna @entro-auth/agent e @entro-auth/agent-cli, che la inviano.",
	HOST_KEY_PROOF_INVALID:
		"La prova della chiave dell'host non è valida, è scaduta, è stata riutilizzata o non è vincolata a questa richiesta",
	HOST_NOT_PENDING_ENROLLMENT: "L'host non è in attesa di iscrizione",
	DYNAMIC_HOST_REGISTRATION_DISABLED:
		"La registrazione dinamica degli host è disattivata. Attivala passando `allowDynamicHostRegistration: true` a `agentAuth({...})`, oppure iscrivi in anticipo il tuo host tramite `POST /host/create` + `POST /host/enroll`. Vedi https://entroauth.com/docs/plugins/agent-auth",
	ENROLLMENT_TOKEN_INVALID: "Il token di iscrizione non è valido",
	ENROLLMENT_TOKEN_EXPIRED: "Il token di iscrizione è scaduto",
	CAPABILITY_REQUEST_NOT_FOUND: "Richiesta di funzionalità non trovata",
	CAPABILITY_REQUEST_ALREADY_RESOLVED:
		"La richiesta di funzionalità è già stata gestita",
	CAPABILITY_REQUEST_OWNER_MISMATCH:
		"La richiesta di funzionalità non appartiene a questo utente",
	FRESH_SESSION_REQUIRED:
		"Per questa operazione è necessaria una sessione di autenticazione recente. Esegui di nuovo l'autenticazione e riprova.",
	CAPABILITY_DENIED: "La richiesta di funzionalità è stata rifiutata",
	AGENT_LIMIT_REACHED:
		"È stato raggiunto il numero massimo di agenti attivi per utente",
	AUTONOMOUS_OWNER_REQUIRED:
		"Per gli agenti autonomi è necessario individuare un proprietario",
	CIBA_NOT_FOUND: "Richiesta di autenticazione CIBA non trovata",
	CIBA_EXPIRED: "La richiesta di autenticazione CIBA è scaduta",
	CIBA_ALREADY_RESOLVED:
		"La richiesta di autenticazione CIBA è già stata gestita",
	CIBA_SLOW_DOWN: "Interrogazioni troppo frequenti, rallenta",
	UNKNOWN_CAPABILITIES: "Uno o più nomi di funzionalità non sono riconosciuti",
	CAPABILITY_NOT_FOUND: "La funzionalità non esiste",
	AUTH_REQUIRED_FOR_CAPABILITIES:
		"Questo server richiede l'autenticazione per elencare le funzionalità. Collega prima un agente, poi riprova con il JWT dell'agente.",
	CONSTRAINT_VIOLATED:
		"Uno o più vincoli della funzionalità sono stati violati",
	EXECUTE_NOT_CONFIGURED:
		"Il server non ha configurato un gestore per l'esecuzione delle funzionalità",
	UNKNOWN_CONSTRAINT_OPERATOR:
		"Il vincolo contiene un operatore non riconosciuto",
	APPROVAL_EXPIRED: "La richiesta di approvazione è scaduta",
	WEBAUTHN_NOT_ENROLLED:
		"Nessuna passkey registrata. Registra una passkey prima di approvare funzionalità che richiedono la prova della presenza fisica.",
	WEBAUTHN_REQUIRED:
		"Questa approvazione richiede la prova della presenza fisica. Completa la challenge WebAuthn.",
	WEBAUTHN_VERIFICATION_FAILED: "Verifica WebAuthn non riuscita",

	// SAML identity provider plugin
	UNKNOWN_SERVICE_PROVIDER: "Service provider SAML sconosciuto",
	ACS_URL_NOT_ALLOWED:
		"L'AssertionConsumerServiceURL non è registrata per questo service provider",
	IDP_INITIATED_NOT_ALLOWED:
		"Questa applicazione non accetta accessi avviati dal provider di identità",
	INVALID_SAML_REQUEST: "Richiesta SAML non valida",
	UNSIGNED_SAML_REQUEST:
		"Questo service provider richiede AuthnRequest firmate",
	DUPLICATE_REQUEST_ID: "Questa AuthnRequest è già stata elaborata",
	RELAY_STATE_TOO_LONG: "RelayState supera la lunghezza consentita",
	PENDING_REQUEST_NOT_FOUND:
		"La richiesta di accesso SAML è scaduta o è già stata utilizzata",
	ACCOUNT_INACTIVE: "Il tuo account non è attivo",
	SESSION_NOT_ALLOWED:
		"Questo tipo di sessione non può essere usato per accedere ad altre applicazioni",
	REAUTHENTICATION_REQUIRED:
		"Questa applicazione richiede di accedere di nuovo",
	LOGOUT_NOT_SUPPORTED:
		"Questa applicazione non è configurata per il single logout",
	LOGOUT_STATE_NOT_FOUND:
		"La disconnessione è scaduta o è già stata completata",
	INVALID_RETURN_TO:
		"L'indirizzo di ritorno dopo la disconnessione non è consentito",
	REGISTRY_NOT_ALLOWED: "Non sei autorizzato a gestire i service provider SAML",
	INVALID_SERVICE_PROVIDER: "Configurazione del service provider non valida",
	SERVICE_PROVIDER_EXISTS:
		"Esiste già un service provider con questo id o entity ID",
	SERVICE_PROVIDER_NOT_FOUND: "Service provider non trovato",
	SERVICE_PROVIDER_IN_CODE:
		"Questo service provider è definito nel codice e non può essere gestito qui",
	INVALID_TENANT: "Tenant non valido",
	TENANT_EXISTS:
		"Questa organizzazione è già un tenant, oppure la chiave del tenant è già in uso",
	TENANT_NOT_FOUND: "Tenant non trovato",
	TENANT_HAS_SERVICE_PROVIDERS:
		"Questo tenant ha ancora dei service provider; rimuovili prima",
	TENANT_KEY_RETIRED:
		"Questa chiave del tenant apparteneva a un tenant eliminato e non può essere riutilizzata",
	INVALID_TENANT_SIGNING_KEY: "Chiave di firma non valida",
	TENANT_SIGNING_KEY_EXISTS:
		"Questo tenant ha già una prossima chiave di firma; attivala prima",
	TENANT_SIGNING_KEY_NOT_FOUND:
		"Questo tenant non ha alcuna chiave di firma in quello stato",
	TENANT_SIGNING_KEY_TOO_NEW:
		"La prossima chiave di firma non è pubblicata da abbastanza tempo per essere attivata",
	INVALID_SIGNING_KEY: "Chiave di firma non valida",
	SIGNING_KEY_EXISTS: "Esiste già una prossima chiave di firma; attivala prima",
	SIGNING_KEY_NOT_FOUND: "Non c'è alcuna chiave di firma in quello stato",
	SIGNING_KEY_TOO_NEW:
		"La prossima chiave di firma non è pubblicata da abbastanza tempo per essere attivata",
};

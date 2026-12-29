import type { TranslationDictionary } from "../types";

/**
 * Swedish translations
 */
export const sv: TranslationDictionary = {
	USER_NOT_FOUND: "Användare hittades inte",
	FAILED_TO_CREATE_USER: "Misslyckades med att skapa användare",
	FAILED_TO_CREATE_SESSION: "Misslyckades med att skapa session",
	FAILED_TO_UPDATE_USER: "Misslyckades med att uppdatera användare",
	FAILED_TO_DELETE_USER: "Misslyckades med att ta bort användare",
	FAILED_TO_GET_SESSION: "Misslyckades med att hämta session",
	INVALID_PASSWORD: "Ogiltigt lösenord",
	INVALID_EMAIL: "Ogiltig e-postadress",
	INVALID_EMAIL_OR_PASSWORD: "Ogiltig e-postadress eller lösenord",
	INVALID_USER: "Ogiltig användare",
	SOCIAL_ACCOUNT_ALREADY_LINKED: "Socialt konto redan länkat",
	PROVIDER_NOT_FOUND: "Leverantör hittades inte",
	INVALID_TOKEN: "Ogiltigt token",
	TOKEN_EXPIRED: "Token har gått ut",
	FAILED_TO_GET_USER_INFO: "Misslyckades med att hämta användarinformation",
	USER_EMAIL_NOT_FOUND: "Användarens e-postadress hittades inte",
	EMAIL_NOT_VERIFIED: "E-postadressen är inte verifierad",
	PASSWORD_TOO_SHORT: "Lösenordet är för kort",
	PASSWORD_TOO_LONG: "Lösenordet är för långt",
	USER_ALREADY_EXISTS: "Användaren finns redan",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
		"Användaren finns redan. Använd en annan e-postadress.",
	EMAIL_CAN_NOT_BE_UPDATED: "E-postadressen kan inte uppdateras",
	CREDENTIAL_ACCOUNT_NOT_FOUND: "Inloggningskontot hittades inte",
	SESSION_EXPIRED:
		"Sessionen har gått ut. Autentisera dig igen för att utföra denna åtgärd.",
	FAILED_TO_UNLINK_LAST_ACCOUNT:
		"Du kan inte ta bort länken till ditt sista konto",
	ACCOUNT_NOT_FOUND: "Kontot hittades inte",
	USER_ALREADY_HAS_PASSWORD:
		"Användaren har redan ett lösenord. Ange det för att ta bort kontot.",
	VERIFICATION_EMAIL_NOT_ENABLED: "Verifieringsmail är inte aktiverat",
	EMAIL_ALREADY_VERIFIED: "E-postadressen är redan verifierad",
	EMAIL_MISMATCH: "E-postadresserna stämmer inte överens",
	SESSION_NOT_FRESH: "Sessionen är inte aktuell",
	LINKED_ACCOUNT_ALREADY_EXISTS: "Det länkade kontot finns redan",
	VALIDATION_ERROR: "Valideringsfel",
	MISSING_FIELD: "Det här fältet är obligatoriskt",
	PASSWORD_ALREADY_SET: "Användaren har redan ett lösenord inställt",
	ID_TOKEN_NOT_SUPPORTED: "id_token stöds inte",
	INVALID_ID_TOKEN_NONCE: "id_token-nonce saknas, har gått ut eller är okänd",
	ID_TOKEN_NONCE_NOT_ENABLED:
		"Utfärdade id_token-nonces är inte aktiverade för den här leverantören",
	CHANGE_EMAIL_DISABLED: "Byte av e-postadress är inaktiverat",
	CROSS_SITE_NAVIGATION_LOGIN_BLOCKED:
		"Inloggning via navigering mellan webbplatser blockerades. Den här begäran verkar vara en CSRF-attack.",
	INVALID_ORIGIN: "Ogiltig origin",
	INVALID_CALLBACK_URL: "Ogiltig callbackURL",
	INVALID_REDIRECT_URL: "Ogiltig redirectURL",
	INVALID_ERROR_CALLBACK_URL: "Ogiltig errorCallbackURL",
	INVALID_NEW_USER_CALLBACK_URL: "Ogiltig newUserCallbackURL",
	MISSING_OR_NULL_ORIGIN: "Origin saknas eller är null",
	CALLBACK_URL_REQUIRED: "callbackURL krävs",
	FAILED_TO_CREATE_VERIFICATION: "Kunde inte skapa verifiering",
	FIELD_NOT_ALLOWED: "Fältet får inte anges",
	ASYNC_VALIDATION_NOT_SUPPORTED: "Asynkron validering stöds inte",
	METHOD_NOT_ALLOWED_DEFER_SESSION_REQUIRED:
		"POST-metoden kräver att deferSessionRefresh är aktiverat i sessionskonfigurationen",
	BODY_MUST_BE_AN_OBJECT: "Body måste vara ett objekt",
	TOO_MANY_REQUESTS: "För många förfrågningar. Försök igen senare.",
	// Email OTP plugin
	OTP_EXPIRED: "Koden har gått ut",
	INVALID_OTP: "Koden är ogiltig",
	TOO_MANY_ATTEMPTS: "För många försök",
	SEND_VERIFICATION_NOT_IMPLEMENTED:
		"Utskick av verifieringsmail är inte konfigurerat",
	INVALID_OTP_TYPE: "Ogiltig kodtyp",
	OTP_IS_HASHED: "Koden lagras hashad och kan inte returneras i klartext",
	CHANGE_EMAIL_WITH_OTP_DISABLED: "Byte av e-postadress med kod är inaktiverat",
	EMAIL_IS_THE_SAME: "E-postadressen är densamma",
	CURRENT_EMAIL_OTP_REQUIRED:
		"En kod krävs för att verifiera den nuvarande e-postadressen",
	EMAIL_ALREADY_IN_USE: "E-postadressen används redan",
	OTP_VERIFICATION_FAILED: "Koden kunde inte verifieras",
	// Two-factor plugin
	OTP_NOT_ENABLED: "Engångskoder är inte aktiverade",
	OTP_NOT_CONFIGURED: "Engångskoder är inte tillgängliga",
	OTP_HAS_EXPIRED: "Koden har gått ut",
	TOTP_NOT_ENABLED: "Autentiseringsappen är inte aktiverad",
	TOTP_ALREADY_ENABLED: "Autentiseringsappen är redan aktiverad",
	TOTP_NOT_CONFIGURED: "Autentiseringsappen är inte tillgänglig",
	PASSKEY_NOT_CONFIGURED: "Passkeys är inte tillgängliga som andra faktor",
	PASSKEY_NOT_REGISTERED: "Registrera en passkey först",
	SETUP_ALREADY_STARTED:
		"En annan konfiguration av tvåstegsverifiering startades samtidigt. Börja om.",
	SECOND_FACTOR_CHANGE_IN_PROGRESS:
		"En annan ändring av kontots passkeys eller tvåstegsverifiering är inte klar än. Försök igen.",
	SECOND_FACTOR_CHANGE_TIMED_OUT:
		"Den här ändringen av tvåstegsverifieringen tog för lång tid och avbröts. Kontrollera om den är aktiverad och börja sedan om.",
	TWO_FACTOR_NOT_ENABLED: "Tvåstegsverifiering är inte aktiverad",
	BACKUP_CODES_NOT_ENABLED: "Reservkoder är inte aktiverade",
	INVALID_BACKUP_CODE: "Reservkoden är ogiltig",
	INVALID_CODE: "Koden är ogiltig",
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: "För många försök. Begär en ny kod.",
	ACCOUNT_TEMPORARILY_LOCKED:
		"För många misslyckade försök. Ditt konto är tillfälligt låst. Försök igen senare.",
	INVALID_TWO_FACTOR_COOKIE:
		"Inloggningssteget är inte längre giltigt. Logga in igen.",
	FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE:
		"Det gick inte att ogiltigförklara tvåfaktorsutmaningen",
	SECOND_FACTOR_REQUIRED:
		"Det här kontot har tvåstegsverifiering aktiverad. Bekräfta i stället med en kod från det andra steget.",
	PROVIDER_NOT_LINKED:
		"Den här inloggningsmetoden är inte kopplad till kontot. Logga in på ett annat sätt och koppla den sedan från ditt konto.",
	// Organization plugin
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION:
		"Du får inte skapa en ny organisation",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS:
		"Du har nått det maximala antalet organisationer",
	ORGANIZATION_ALREADY_EXISTS: "Organisationen finns redan",
	ORGANIZATION_SLUG_ALREADY_TAKEN: "Organisationens slug är redan upptagen",
	ORGANIZATION_NOT_FOUND: "Organisationen hittades inte",
	ORGANIZATION_DELETION_DISABLED:
		"Borttagning av organisationer är inaktiverad",
	USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION:
		"Användaren är inte medlem i organisationen",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_ORGANIZATION:
		"Du får inte uppdatera den här organisationen",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_ORGANIZATION:
		"Du får inte ta bort den här organisationen",
	NO_ACTIVE_ORGANIZATION: "Ingen aktiv organisation",
	USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION:
		"Användaren är redan medlem i den här organisationen",
	MEMBER_NOT_FOUND: "Medlemmen hittades inte",
	ROLE_NOT_FOUND: "Rollen hittades inte",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM: "Du får inte skapa ett nytt team",
	TEAM_ALREADY_EXISTS: "Teamet finns redan",
	TEAM_NOT_FOUND: "Teamet hittades inte",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
		"Du kan inte lämna organisationen som enda ägare",
	YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION:
		"Du är den enda ägaren av en organisation. Bekräfta att den kan lämnas utan ägare innan du raderar ditt konto",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER:
		"Du kan inte lämna organisationen utan ägare",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER:
		"Du får inte ta bort den här medlemmen",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION:
		"Du får inte bjuda in användare till den här organisationen",
	USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
		"Användaren är redan inbjuden till den här organisationen",
	INVITATION_NOT_FOUND: "Inbjudan hittades inte",
	YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION:
		"Du är inte mottagaren av inbjudan",
	EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
		"E-postverifiering krävs innan inbjudan kan accepteras eller avvisas",
	EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
		"E-postverifiering krävs för att visa eller lista inbjudningar för sessionens e-postadress",
	YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION:
		"Du får inte återkalla den här inbjudan",
	YOU_ARE_NOT_ALLOWED_TO_LIST_INVITATIONS:
		"Du får inte lista inbjudningar för den här organisationen",
	INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION:
		"Den som bjöd in är inte längre medlem i organisationen",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE:
		"Du får inte bjuda in en användare med den här rollen",
	FAILED_TO_RETRIEVE_INVITATION: "Misslyckades med att hämta inbjudan",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS:
		"Du har nått det maximala antalet team",
	UNABLE_TO_REMOVE_LAST_TEAM: "Det sista teamet kan inte tas bort",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER:
		"Du får inte uppdatera den här medlemmen",
	ORGANIZATION_MEMBERSHIP_LIMIT_REACHED:
		"Organisationens medlemsgräns har nåtts",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION:
		"Du får inte skapa team i den här organisationen",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_TEAMS_IN_THIS_ORGANIZATION:
		"Du får inte ta bort team i den här organisationen",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_TEAM:
		"Du får inte uppdatera det här teamet",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_TEAM: "Du får inte ta bort det här teamet",
	INVITATION_LIMIT_REACHED: "Gränsen för inbjudningar har nåtts",
	INVITATION_EMAIL_NOT_SENT:
		"Inbjudningsmejlet kunde inte skickas, så ingen har bjudits in",
	TEAM_MEMBER_LIMIT_REACHED: "Teamets medlemsgräns har nåtts",
	USER_IS_NOT_A_MEMBER_OF_THE_TEAM: "Användaren är inte medlem i teamet",
	YOU_CAN_NOT_ACCESS_THE_MEMBERS_OF_THIS_TEAM:
		"Du får inte lista medlemmarna i det här teamet",
	YOU_DO_NOT_HAVE_AN_ACTIVE_TEAM: "Du har inget aktivt team",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM_MEMBER:
		"Du får inte skapa en ny medlem",
	YOU_ARE_NOT_ALLOWED_TO_REMOVE_A_TEAM_MEMBER:
		"Du får inte ta bort en teammedlem",
	YOU_ARE_NOT_ALLOWED_TO_ACCESS_THIS_ORGANIZATION:
		"Du får inte komma åt den här organisationen som ägare",
	YOU_ARE_NOT_A_MEMBER_OF_THIS_ORGANIZATION:
		"Du är inte medlem i den här organisationen",
	MISSING_AC_INSTANCE:
		"Dynamisk åtkomstkontroll kräver en fördefinierad ac-instans i serverns auth-plugin. Se serverloggarna för mer information",
	YOU_MUST_BE_IN_AN_ORGANIZATION_TO_CREATE_A_ROLE:
		"Du måste vara med i en organisation för att skapa en roll",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_ROLE: "Du får inte skapa en roll",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_A_ROLE: "Du får inte uppdatera en roll",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_A_ROLE: "Du får inte ta bort en roll",
	YOU_ARE_NOT_ALLOWED_TO_READ_A_ROLE: "Du får inte läsa en roll",
	YOU_ARE_NOT_ALLOWED_TO_LIST_A_ROLE: "Du får inte lista roller",
	YOU_ARE_NOT_ALLOWED_TO_GET_A_ROLE: "Du får inte hämta en roll",
	TOO_MANY_ROLES: "Den här organisationen har för många roller",
	TOO_MANY_MEMBER_ROLES: "Medlemmen har tilldelats för många roller",
	PERMISSION_CHECK_LIMIT_EXCEEDED:
		"För många behörigheter begärdes i en och samma kontroll",
	INVALID_PERMISSION_REQUEST: "Ogiltig begäran om behörighetskontroll",
	INVALID_RESOURCE: "Den angivna behörigheten innehåller en ogiltig resurs",
	ROLE_NAME_IS_ALREADY_TAKEN: "Det rollnamnet är redan upptaget",
	INVALID_ROLE_NAME: "Rollnamnet är ogiltigt",
	CANNOT_DELETE_A_PRE_DEFINED_ROLE: "En fördefinierad roll kan inte tas bort",
	ROLE_IS_ASSIGNED_TO_MEMBERS:
		"En roll som är tilldelad medlemmar kan inte tas bort. Tilldela först medlemmarna en annan roll",
	INVALID_TEAM_ID: "Team-id innehåller ett reserverat tecken",
	// Admin plugin
	YOU_CANNOT_BAN_YOURSELF: "Du kan inte spärra dig själv",
	YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE: "Du får inte ändra användares roll",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_USERS: "Du får inte skapa användare",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS: "Du får inte lista användare",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS_SESSIONS:
		"Du får inte lista användares sessioner",
	YOU_ARE_NOT_ALLOWED_TO_BAN_USERS: "Du får inte spärra användare",
	YOU_ARE_NOT_ALLOWED_TO_IMPERSONATE_USERS:
		"Du får inte utge dig för att vara andra användare",
	YOU_ARE_NOT_ALLOWED_TO_REVOKE_USERS_SESSIONS:
		"Du får inte återkalla användares sessioner",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_USERS: "Du får inte ta bort användare",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PASSWORD:
		"Du får inte ställa in användares lösenord",
	BANNED_USER: "Du har spärrats från den här applikationen",
	YOU_ARE_NOT_ALLOWED_TO_GET_USER: "Du får inte hämta användaren",
	NO_DATA_TO_UPDATE: "Inga data att uppdatera",
	TWO_FACTOR_CLAIM_CANNOT_BE_UPDATED:
		"Låset för ett kontos tvåstegsverifiering kan inte ställas in",
	TWO_FACTOR_ENABLED_MUST_BE_A_BOOLEAN:
		"twoFactorEnabled måste vara true eller false",
	TWO_FACTOR_NEEDS_A_SECOND_STEP:
		"Det här kontot har inget att göra ett andra steg med. Tvåstegsverifiering aktiveras av kontot självt, eller kräver skickade koder eller en passkey.",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_USERS: "Du får inte uppdatera användare",
	YOU_CANNOT_REMOVE_YOURSELF: "Du kan inte ta bort dig själv",
	YOU_ARE_NOT_ALLOWED_TO_SET_NON_EXISTENT_VALUE:
		"Du får inte ange ett rollvärde som inte finns",
	YOU_CANNOT_IMPERSONATE_ADMINS:
		"Du kan inte utge dig för att vara administratörer",
	INVALID_ROLE_TYPE: "Ogiltig rolltyp",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_EMAIL:
		"Du får inte uppdatera användares e-postadress",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PHONE_NUMBER:
		"Du får inte uppdatera användares telefonnummer",
	PASSWORD_CANNOT_BE_UPDATED_VIA_UPDATE_USER:
		"Lösenordet kan inte uppdateras via update-user. Använd i stället slutpunkten set-user-password",
	USER_ID_CANNOT_BE_UPDATED: "Användar-id kan inte uppdateras",
	// Phone number plugin
	INVALID_PHONE_NUMBER: "Ogiltigt telefonnummer",
	PHONE_NUMBER_EXIST: "Telefonnumret finns redan",
	PHONE_NUMBER_NOT_EXIST: "Telefonnumret är inte registrerat",
	INVALID_PHONE_NUMBER_OR_PASSWORD: "Ogiltigt telefonnummer eller lösenord",
	UNEXPECTED_ERROR: "Oväntat fel",
	OTP_NOT_FOUND: "OTP hittades inte",
	PHONE_NUMBER_NOT_VERIFIED: "Telefonnumret är inte verifierat",
	PHONE_NUMBER_PENDING_VERIFICATION:
		"Telefonnumret kräver bevis på ägarskap av kontot",
	PHONE_NUMBER_CANNOT_BE_UPDATED: "Telefonnumret kan inte uppdateras",
	PHONE_NUMBER_CANNOT_BE_SET:
		"Telefonnumret kan bara anges genom att verifiera det",
	SEND_OTP_NOT_IMPLEMENTED: "sendOTP är inte implementerat",
	// Username plugin
	INVALID_USERNAME_OR_PASSWORD: "Ogiltigt användarnamn eller lösenord",
	USERNAME_IS_ALREADY_TAKEN:
		"Användarnamnet är redan upptaget. Försök med ett annat.",
	USERNAME_TOO_SHORT: "Användarnamnet är för kort",
	USERNAME_TOO_LONG: "Användarnamnet är för långt",
	INVALID_USERNAME: "Användarnamnet är ogiltigt",
	INVALID_DISPLAY_USERNAME: "Användarnamnet som visas är ogiltigt",
	USERNAME_IS_IMMUTABLE: "Användarnamnet kan inte uppdateras",
	// Waitlist plugin
	INVITATION_REQUIRED: "En inbjudan krävs för att registrera sig",
	INVALID_INVITATION: "Inbjudan är ogiltig eller har gått ut",
	NOT_ALLOWED_TO_MANAGE_WAITLIST:
		"Du har inte behörighet att hantera väntelistan",
	// Audit log plugin
	NOT_ALLOWED_TO_READ_AUDIT_LOG:
		"Du har inte behörighet att läsa dessa poster i granskningsloggen",
	// Passkey plugin
	ORIGIN_NOT_CONFIGURED:
		"Passkey-origin är inte konfigurerad. Ange alternativet `origin` för passkey-pluginet eller konfigurera `baseURL`.",
	CHALLENGE_NOT_FOUND: "Utmaningen hittades inte",
	SIGN_IN_DISABLED: "Inloggning med enbart en passkey är inaktiverad",
	SETUP_NOT_STARTED:
		"Ingen konfiguration av tvåstegsverifiering med passkey väntar på att slutföras.",
	USER_VERIFICATION_REQUIRED:
		"Det här kontot har tvåstegsverifiering aktiverad. Logga in med ditt lösenord, eller med en passkey som kontrollerar din PIN-kod, ditt fingeravtryck eller ditt ansikte.",
	PASSKEY_REMOVAL_PENDING:
		"En passkey för det här kontot håller på att tas bort, och databasen har inte bekräftat det än. Den räknas inte längre som en av kontots passkeys. Begär borttagningen igen; ingen annan passkey kan tas bort förrän den är klar.",
	PASSKEY_NOT_REMOVED: "Passkeyn kunde inte tas bort. Ingenting har ändrats.",
	ONLY_SECOND_FACTOR:
		"Den här passkeyn är kontots enda andra faktor. Lägg till en till, eller stäng av tvåstegsverifiering, innan du tar bort den.",
	YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY:
		"Du får inte registrera den här passkeyn",
	FAILED_TO_VERIFY_REGISTRATION:
		"Misslyckades med att verifiera registreringen",
	PASSKEY_NOT_FOUND: "Passkeyn hittades inte",
	AUTHENTICATION_FAILED: "Autentiseringen misslyckades",
	UNABLE_TO_CREATE_SESSION: "Kunde inte skapa session",
	FAILED_TO_UPDATE_PASSKEY: "Misslyckades med att uppdatera passkey",
	PREVIOUSLY_REGISTERED: "Redan registrerad",
	REGISTRATION_CANCELLED: "Registreringen avbröts",
	AUTH_CANCELLED: "Autentiseringen avbröts",
	UNKNOWN_ERROR: "Något gick fel",
	SESSION_REQUIRED: "Registrering av passkey kräver en autentiserad session",
	RESOLVE_USER_REQUIRED:
		"Registrering av passkey kräver antingen en autentiserad session eller en resolveUser-callback när requireSession är false",
	RESOLVED_USER_INVALID: "Den uppslagna användaren är ogiltig",
	// Anonymous plugin
	INVALID_EMAIL_FORMAT: "E-postadressen genererades inte i ett giltigt format",
	COULD_NOT_CREATE_SESSION: "Kunde inte skapa session",
	ANONYMOUS_USERS_CANNOT_SIGN_IN_AGAIN_ANONYMOUSLY:
		"Anonyma användare kan inte logga in anonymt igen",
	FAILED_TO_DELETE_ANONYMOUS_USER:
		"Misslyckades med att ta bort anonym användare",
	FAILED_TO_DELETE_ANONYMOUS_USER_SESSIONS:
		"Misslyckades med att ta bort den anonyma användarens sessioner",
	USER_IS_NOT_ANONYMOUS: "Användaren är inte anonym",
	DELETE_ANONYMOUS_USER_DISABLED:
		"Borttagning av anonyma användare är inaktiverad",
	// Multi-session plugin
	INVALID_SESSION_TOKEN: "Ogiltigt sessionstoken",
	// Generic OAuth plugin
	INVALID_OAUTH_CONFIGURATION: "Ogiltig OAuth-konfiguration",
	TOKEN_URL_NOT_FOUND: "Ogiltig OAuth-konfiguration. Token-URL hittades inte.",
	PUSHED_AUTHORIZATION_REQUEST_FAILED:
		"Pushed authorization request misslyckades",
	USER_INFO_SUBJECT_MISMATCH:
		"UserInfo-svaret och ID-token anger olika användare",
	// Device authorization plugin
	INVALID_DEVICE_CODE: "Ogiltig enhetskod",
	EXPIRED_DEVICE_CODE: "Enhetskoden har gått ut",
	EXPIRED_USER_CODE: "Användarkoden har gått ut",
	AUTHORIZATION_PENDING: "Auktorisering väntar",
	ACCESS_DENIED: "Åtkomst nekad",
	INVALID_USER_CODE: "Ogiltig användarkod",
	DEVICE_CODE_ALREADY_PROCESSED: "Enhetskoden har redan behandlats",
	DEVICE_CODE_NOT_CLAIMED:
		"Enhetskoden har inte tagits i anspråk av en verifierande session; anropa `GET /device` med `user_code` som inloggad innan du godkänner eller nekar",
	POLLING_TOO_FREQUENTLY: "Avfrågningen sker för ofta",
	INVALID_DEVICE_CODE_STATUS: "Ogiltig status för enhetskoden",
	AUTHENTICATION_REQUIRED: "Autentisering krävs",
	// Captcha plugin
	VERIFICATION_FAILED: "Captcha-verifieringen misslyckades",
	MISSING_RESPONSE: "CAPTCHA-svar saknas",
	// OAuth popup plugin
	POPUP_SIGN_IN_FAILED: "Inloggning via popupfönster misslyckades",
	POPUP_BLOCKED: "Popupfönstret för inloggning blockerades av webbläsaren",
	POPUP_CLOSED:
		"Popupfönstret för inloggning stängdes innan inloggningen slutfördes",
	POPUP_TIMEOUT: "Tidsgränsen för popupfönstret för inloggning överskreds",
	// Have I Been Pwned plugin
	PASSWORD_COMPROMISED:
		"Lösenordet du angav har komprometterats. Välj ett annat lösenord.",
	// API key plugin
	INVALID_METADATA_TYPE: "metadata måste vara ett objekt eller undefined",
	REFILL_AMOUNT_AND_INTERVAL_REQUIRED:
		"refillAmount krävs när refillInterval anges",
	REFILL_INTERVAL_AND_AMOUNT_REQUIRED:
		"refillInterval krävs när refillAmount anges",
	USER_BANNED: "Användaren är spärrad",
	UNAUTHORIZED_SESSION: "Obehörig eller ogiltig session",
	KEY_NOT_FOUND: "API-nyckeln hittades inte",
	KEY_DISABLED: "API-nyckeln är inaktiverad",
	KEY_EXPIRED: "API-nyckeln har gått ut",
	USAGE_EXCEEDED: "API-nyckeln har nått sin användningsgräns",
	KEY_NOT_RECOVERABLE: "API-nyckeln kan inte återställas",
	EXPIRES_IN_IS_TOO_SMALL:
		"expiresIn är mindre än det fördefinierade minimivärdet.",
	EXPIRES_IN_IS_TOO_LARGE:
		"expiresIn är större än det fördefinierade maxvärdet.",
	INVALID_REMAINING:
		"Det återstående antalet är antingen för stort eller för litet.",
	INVALID_PREFIX_LENGTH: "Prefixlängden är antingen för stor eller för liten.",
	INVALID_NAME_LENGTH: "Namnlängden är antingen för stor eller för liten.",
	METADATA_DISABLED: "Metadata är inaktiverat.",
	RATE_LIMIT_EXCEEDED: "Anropsgränsen har överskridits.",
	RATE_LIMITED: "Anropsgränsen har överskridits.",
	NO_VALUES_TO_UPDATE: "Inga värden att uppdatera.",
	KEY_DISABLED_EXPIRATION:
		"Anpassade utgångsvärden för nycklar är inaktiverade.",
	INVALID_API_KEY: "Ogiltig API-nyckel.",
	INVALID_USER_ID_FROM_API_KEY: "Användar-id från API-nyckeln är ogiltigt.",
	INVALID_REFERENCE_ID_FROM_API_KEY:
		"Referens-id från API-nyckeln är ogiltigt.",
	INVALID_API_KEY_GETTER_RETURN_TYPE:
		"API-nyckelns getter returnerade en ogiltig nyckeltyp. Förväntade string.",
	SERVER_ONLY_PROPERTY:
		"Egenskapen du försöker ange kan bara anges från serverns auth-instans.",
	FAILED_TO_UPDATE_API_KEY: "Misslyckades med att uppdatera API-nyckel",
	NAME_REQUIRED: "API-nyckelns namn krävs.",
	ORGANIZATION_ID_REQUIRED:
		"Organisations-ID krävs för API-nycklar som ägs av en organisation.",
	USER_NOT_MEMBER_OF_ORGANIZATION:
		"Du är inte medlem i organisationen som äger den här API-nyckeln.",
	INSUFFICIENT_API_KEY_PERMISSIONS:
		"Du har inte behörighet att utföra den här åtgärden på organisationens API-nycklar.",
	NO_DEFAULT_API_KEY_CONFIGURATION_FOUND:
		"Ingen standardkonfiguration för api-key hittades.",
	ORGANIZATION_PLUGIN_REQUIRED:
		"Organization-pluginet krävs för API-nycklar som ägs av en organisation. Installera och konfigurera organization-pluginet.",
	// CIBA plugin
	INVALID_SCOPE: "Det begärda omfånget måste innehålla 'openid'",
	RESOURCE_DROPS_OPENID:
		"De begärda resurserna tillåter inte omfånget 'openid'",
	UNAPPROVED_RESOURCE:
		"Den begärda resursen godkändes inte för den här begäran",
	INVALID_BINDING_MESSAGE: "binding_message måste vara oformaterad text",
	UNKNOWN_USER_ID: "Användaren som anges av tipset hittades inte",
	EXACTLY_ONE_HINT:
		"Exakt en av login_hint, id_token_hint eller login_hint_token krävs",
	UNSUPPORTED_HINT: "Endast login_hint stöds",
	UNSUPPORTED_DELIVERY_MODE:
		"Klienten är inte registrerad för något leveransläge som den här servern stöder",
	NOTIFICATION_TOKEN_REQUIRED:
		"client_notification_token krävs för leverans via ping",
	INVALID_AUTH_REQ_ID: "auth_req_id är ogiltigt eller har redan använts",
	EXPIRED_AUTH_REQ_ID: "auth_req_id har gått ut",
	UNKNOWN_REQUEST:
		"Den här inloggningsbegäran är ogiltig, har gått ut eller skickades till ett annat konto",
	SCOPE_NOT_REQUESTED:
		"De godkända omfången måste finnas bland de begärda omfången",
	INVALID_AUTHORIZATION_DETAILS:
		"authorization_details är felaktigt utformade, av en typ som inte stöds eller ogiltiga för sin typ",
	AUTHORIZATION_DETAILS_ON_POLL:
		"authorization_details accepteras inte vid avfrågning av token-slutpunkten",
	INVALID_ACTOR:
		"Aktören för den här begäran är inte ett giltigt act-claim enligt RFC 8693",
	UNSUPPORTED_ACR:
		'acr, eller "0" när ingen anges, finns inte i leverantörens acrValuesSupported',
	// SSO plugin
	SINGLE_LOGOUT_NOT_ENABLED: "Single Logout är inte aktiverat",
	INVALID_LOGOUT_RESPONSE: "Ogiltig LogoutResponse",
	INVALID_LOGOUT_REQUEST: "Ogiltig LogoutRequest",
	LOGOUT_FAILED_AT_IDP: "Utloggningen misslyckades hos IdP",
	IDP_SLO_NOT_SUPPORTED: "IdP stöder inte Single Logout Service",
	SAML_PROVIDER_NOT_FOUND: "SAML-leverantör hittades inte",
	CERT_SOURCE_MISSING:
		"samlConfig kräver antingen ett signeringscertifikat (cert eller idpMetadata.cert) eller ett XML-dokument i idpMetadata.metadata.",
	// SSO: provider registration and domain verification
	DOMAIN_VERIFIED: "Domänen har redan verifierats",
	IDENTIFIER_TOO_LONG:
		"Verifieringsidentifieraren överskrider DNS-etikettens gräns på 63 tecken",
	NO_PENDING_VERIFICATION: "Det finns ingen väntande domänverifiering",
	DOMAIN_VERIFICATION_FAILED:
		"Det gick inte att verifiera ägandet av domänen. Försök igen senare",
	INVALID_DOMAIN: "Ogiltig domän",
	SSO_PROVIDER_CHANGED:
		"SSO-leverantören ändrades medan begäran behandlades. Läs in leverantören igen och försök på nytt",
	SSO_PROVIDER_MUTATION_REJECTED:
		"Ändring av SSO-leverantören är inte tillåten",
	SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH:
		"Metadata för SAML-tjänsteleverantören måste kräva signerade assertions",
	SAML_INVALID_SP_METADATA: "Ogiltiga metadata för SAML-tjänsteleverantören",
	// SSO: managing a provider, and what a callback sends on as `error=`
	SSO_PROVIDER_REGISTRATION_DISABLED:
		"Registrering av SSO-leverantörer är avstängd",
	SSO_PROVIDER_LIMIT_REACHED: "Du har nått det högsta antalet SSO-leverantörer",
	SSO_NOT_AN_ORGANIZATION_MEMBER: "Du är inte medlem i organisationen",
	SSO_ORGANIZATION_ADMIN_REQUIRED:
		"Du måste vara ägare eller administratör i organisationen för att registrera SSO-leverantörer",
	SSO_PROVIDER_ID_RESERVED:
		"Det här leverantörs-ID:t är reserverat och kan inte användas för en SSO-leverantör",
	SSO_PROVIDER_ALREADY_EXISTS:
		"Det finns redan en SSO-leverantör med det här leverantörs-ID:t",
	SSO_PROVIDER_NOT_FOUND: "SSO-leverantören hittades inte",
	SSO_DOMAIN_NOT_VERIFIED: "Leverantörens domän har inte verifierats",
	SSO_INVALID_PROVIDER: "Ogiltig SSO-leverantör",
	SSO_PROVIDER_PRIVATE_ADDRESS:
		"Den här SSO-leverantören finns i ett privat nätverk och kan inte användas",
	SSO_PROVIDER_ORIGIN_NOT_ALLOWED:
		"Den här SSO-leverantören har en adress som inte finns på listan över tillåtna adresser",
	SSO_PROVIDER_ACCESS_DENIED: "Du har inte åtkomst till den här leverantören",
	SSO_PROVIDER_HAS_LINKED_ACCOUNTS:
		"SSO-leverantörens identitetsfält kan inte ändras så länge det finns länkade konton",
	MISSING_USER_INFO:
		"Identitetsleverantören skickade varken användar-ID eller e-postadress",
	SSO_PROFILE_MAPPING_FAILED: "Det gick inte att mappa SSO-profilen",
	SSO_USER_RESOLUTION_FAILED: "Det gick inte att fastställa SSO-användaren",
	// SIWE plugin
	SIWE_INVALID_NONCE:
		"SIWE getNonce måste returnera en ERC-4361-nonce: 8–250 alfanumeriska tecken.",
	UNAUTHORIZED_SIWE_MESSAGE_MISMATCH:
		"Obehörig: SIWE-meddelandet matchar inte förväntad nonce, domän, adress eller kedje-ID",
	UNAUTHORIZED_INVALID_OR_EXPIRED_NONCE:
		"Obehörig: ogiltig eller utgången nonce",
	UNAUTHORIZED_SIWE_MESSAGE_EXPIRED: "Obehörig: SIWE-meddelandet har gått ut",
	UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID:
		"Obehörig: SIWE-meddelandet är inte giltigt ännu",
	// DBSC plugin
	INVALID_REGISTRATION: "Ogiltig registrering av enhetsbunden session",
	SESSION_ALREADY_BOUND: "Sessionen är redan bunden till en enhet",
	// OpsisID plugin
	OPSISID_UNAVAILABLE: "OpsisID kunde inte nås eller avvisade begäran",
	WEBHOOK_NOT_CONFIGURED: "Ingen webhookhemlighet för OpsisID är konfigurerad",
	INVALID_WEBHOOK_SIGNATURE: "OpsisID-webhookens signatur är ogiltig",
	// Agent auth plugin
	INVALID_REQUEST:
		"Felaktigt utformad begäran, obligatoriska fält saknas eller ogiltiga parametertyper",
	INVALID_JWT:
		"JWT är ogiltig, har gått ut eller har en signatur som inte kunde verifieras",
	AGENT_REVOKED: "Agenten har återkallats",
	GRANT_REVOKED: "Tilldelningen av förmågan har återkallats",
	AGENT_EXPIRED: "Agentens session har gått ut",
	ABSOLUTE_LIFETIME_EXCEEDED: "Agentens maximala livslängd har löpt ut",
	AGENT_PENDING: "Agenten väntar fortfarande på godkännande",
	AGENT_REJECTED: "Registreringen av agenten nekades",
	AGENT_CLAIMED: "Agenten har gjorts anspråk på och är inte längre aktiv",
	AGENT_NOT_EXPIRED: "Agenten är inte i ett utgånget tillstånd",
	HOST_REVOKED: "Värden har återkallats",
	HOST_PENDING: "Värden väntar fortfarande på godkännande",
	UNAUTHORIZED: "Du har inte behörighet att göra detta",
	INTERNAL_ERROR: "Servern kunde inte slutföra begäran",
	UNSUPPORTED_MODE: "Det begärda läget stöds inte av den här servern",
	UNSUPPORTED_ALGORITHM:
		"Nyckelalgoritmen ingår inte i de algoritmer som servern stöder",
	INVALID_CAPABILITIES:
		"Ett eller flera av de begärda förmågenamnen finns inte eller är blockerade",
	AGENT_EXISTS: "En agent med den här publika nyckeln är redan registrerad",
	ALREADY_GRANTED: "Alla begärda förmågor är redan tilldelade",
	CAPABILITY_NOT_GRANTED:
		"Agenten har ingen aktiv tilldelning för den här förmågan",
	LIMIT_EXCEEDED: "Begäran överskrider agentens gränser för den här förmågan",
	CAPABILITY_BLOCKED:
		"En eller flera av de begärda förmågorna är blockerade av serverns policy",
	AGENT_NOT_FOUND: "Agenten hittades inte",
	HOST_NOT_FOUND: "Värden hittades inte",
	INVALID_PUBLIC_KEY: "Den publika nyckeln är ogiltig eller felaktigt utformad",
	JWT_REPLAY: "JWT har redan använts",
	REQUEST_BINDING_MISMATCH: "Begärans bindning stämmer inte med JWT",
	HOST_EXPIRED: "Värden har gått ut",
	HOST_ALREADY_LINKED: "Värden är redan länkad till en annan användare",
	HOST_KEY_PROOF_REQUIRED:
		"Den här slutpunkten kräver ett värdnyckelbevis (en host-key-proof+jwt signerad med nyckeln) för att registrera en värdnyckel. Uppgradera @entro-auth/agent och @entro-auth/agent-cli, som skickar det.",
	HOST_KEY_PROOF_INVALID:
		"Värdnyckelbeviset är ogiltigt, har gått ut, har återanvänts eller är inte bundet till den här begäran",
	HOST_NOT_PENDING_ENROLLMENT:
		"Värden är inte i ett tillstånd med väntande registrering",
	DYNAMIC_HOST_REGISTRATION_DISABLED:
		"Dynamisk värdregistrering är inaktiverad. Aktivera den genom att skicka `allowDynamicHostRegistration: true` till `agentAuth({...})`, eller förregistrera din värd via `POST /host/create` + `POST /host/enroll`. Se https://entroauth.com/docs/plugins/agent-auth",
	ENROLLMENT_TOKEN_INVALID: "Registreringstoken är ogiltigt",
	ENROLLMENT_TOKEN_EXPIRED: "Registreringstoken har gått ut",
	CAPABILITY_REQUEST_NOT_FOUND: "Förfrågan om förmåga hittades inte",
	CAPABILITY_REQUEST_ALREADY_RESOLVED:
		"Förfrågan om förmåga har redan behandlats",
	CAPABILITY_REQUEST_OWNER_MISMATCH:
		"Förfrågan om förmåga tillhör inte den här användaren",
	FRESH_SESSION_REQUIRED:
		"Den här åtgärden kräver en färsk autentiseringssession. Autentisera dig igen och försök på nytt.",
	CAPABILITY_DENIED: "Förfrågan om förmåga nekades",
	AGENT_LIMIT_REACHED:
		"Det högsta antalet aktiva agenter per användare har uppnåtts",
	AUTONOMOUS_OWNER_REQUIRED:
		"Autonoma agenter kräver att en ägare kan fastställas",
	CIBA_NOT_FOUND: "CIBA-autentiseringsbegäran hittades inte",
	CIBA_EXPIRED: "CIBA-autentiseringsbegäran har gått ut",
	CIBA_ALREADY_RESOLVED: "CIBA-autentiseringsbegäran har redan behandlats",
	CIBA_SLOW_DOWN: "Förfrågningarna kommer för tätt, sakta ner",
	UNKNOWN_CAPABILITIES: "Ett eller flera förmågenamn känns inte igen",
	CAPABILITY_NOT_FOUND: "Förmågan finns inte",
	AUTH_REQUIRED_FOR_CAPABILITIES:
		"Den här servern kräver autentisering för att lista förmågor. Anslut först en agent och försök sedan igen med agentens JWT.",
	CONSTRAINT_VIOLATED: "En eller flera av förmågans begränsningar överträddes",
	EXECUTE_NOT_CONFIGURED:
		"Servern har ingen konfigurerad hanterare för körning av förmågor",
	UNKNOWN_CONSTRAINT_OPERATOR: "Begränsningen innehåller en okänd operator",
	APPROVAL_EXPIRED: "Begäran om godkännande har gått ut",
	WEBAUTHN_NOT_ENROLLED:
		"Inga passkeys är registrerade. Registrera en passkey innan du godkänner förmågor som kräver bevis på fysisk närvaro.",
	WEBAUTHN_REQUIRED:
		"Det här godkännandet kräver bevis på fysisk närvaro. Slutför WebAuthn-utmaningen.",
	WEBAUTHN_VERIFICATION_FAILED: "WebAuthn-verifieringen misslyckades",

	// SAML identity provider plugin
	UNKNOWN_SERVICE_PROVIDER: "Okänd SAML-tjänsteleverantör",
	ACS_URL_NOT_ALLOWED:
		"AssertionConsumerServiceURL är inte registrerad för den här tjänsteleverantören",
	IDP_INITIATED_NOT_ALLOWED:
		"Den här applikationen tar inte emot inloggning som startats från identitetsleverantören",
	INVALID_SAML_REQUEST: "Ogiltig SAML-begäran",
	UNSIGNED_SAML_REQUEST:
		"Den här tjänsteleverantören kräver signerade AuthnRequests",
	DUPLICATE_REQUEST_ID: "Den här AuthnRequest har redan behandlats",
	RELAY_STATE_TOO_LONG: "RelayState överskrider den tillåtna längden",
	PENDING_REQUEST_NOT_FOUND:
		"SAML-inloggningsbegäran har gått ut eller har redan använts",
	ACCOUNT_INACTIVE: "Ditt konto är inte aktivt",
	SESSION_NOT_ALLOWED:
		"Den här typen av session kan inte användas för att logga in i andra applikationer",
	REAUTHENTICATION_REQUIRED:
		"Den här applikationen kräver att du loggar in igen",
	LOGOUT_NOT_SUPPORTED:
		"Den här applikationen är inte konfigurerad för single logout",
	LOGOUT_STATE_NOT_FOUND: "Utloggningen har gått ut eller är redan slutförd",
	INVALID_RETURN_TO: "Returadressen efter utloggning är inte tillåten",
	REGISTRY_NOT_ALLOWED: "Du får inte hantera SAML-tjänsteleverantörer",
	INVALID_SERVICE_PROVIDER: "Ogiltig konfiguration för tjänsteleverantören",
	SERVICE_PROVIDER_EXISTS:
		"Det finns redan en tjänsteleverantör med detta id eller entity ID",
	SERVICE_PROVIDER_NOT_FOUND: "Tjänsteleverantören hittades inte",
	SERVICE_PROVIDER_IN_CODE:
		"Den här tjänsteleverantören är definierad i koden och kan inte hanteras här",
	INVALID_TENANT: "Ogiltig klient",
	TENANT_EXISTS:
		"Den här organisationen är redan en klient, eller så är klientnyckeln upptagen",
	TENANT_NOT_FOUND: "Klienten hittades inte",
	TENANT_HAS_SERVICE_PROVIDERS:
		"Den här klienten har fortfarande tjänsteleverantörer; ta bort dem först",
	TENANT_KEY_RETIRED:
		"Den här klientnyckeln tillhörde en borttagen klient och kan inte användas igen",
	INVALID_TENANT_SIGNING_KEY: "Ogiltig signeringsnyckel",
	TENANT_SIGNING_KEY_EXISTS:
		"Den här klienten har redan en nästa signeringsnyckel; aktivera den först",
	TENANT_SIGNING_KEY_NOT_FOUND:
		"Den här klienten har ingen signeringsnyckel i det tillståndet",
	TENANT_SIGNING_KEY_TOO_NEW:
		"Nästa signeringsnyckel har inte varit publicerad tillräckligt länge för att aktiveras",
	INVALID_SIGNING_KEY: "Ogiltig signeringsnyckel",
	SIGNING_KEY_EXISTS:
		"Det finns redan en nästa signeringsnyckel; aktivera den först",
	SIGNING_KEY_NOT_FOUND: "Det finns ingen signeringsnyckel i det tillståndet",
	SIGNING_KEY_TOO_NEW:
		"Nästa signeringsnyckel har inte varit publicerad tillräckligt länge för att aktiveras",
};

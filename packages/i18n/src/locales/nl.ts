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
	ID_TOKEN_NOT_SUPPORTED: "id_token wordt niet ondersteund",
	INVALID_ID_TOKEN_NONCE: "Ontbrekende, verlopen of onbekende id_token-nonce",
	ID_TOKEN_NONCE_NOT_ENABLED:
		"Uitgegeven id_token-nonces zijn niet ingeschakeld voor deze provider",
	CHANGE_EMAIL_DISABLED: "Het wijzigen van het e-mailadres is uitgeschakeld",
	CROSS_SITE_NAVIGATION_LOGIN_BLOCKED:
		"Aanmelding via cross-site-navigatie geblokkeerd. Dit verzoek lijkt een CSRF-aanval te zijn.",
	INVALID_ORIGIN: "Ongeldige origin",
	INVALID_CALLBACK_URL: "Ongeldige callbackURL",
	INVALID_REDIRECT_URL: "Ongeldige redirectURL",
	INVALID_ERROR_CALLBACK_URL: "Ongeldige errorCallbackURL",
	INVALID_NEW_USER_CALLBACK_URL: "Ongeldige newUserCallbackURL",
	MISSING_OR_NULL_ORIGIN: "Origin ontbreekt of is null",
	CALLBACK_URL_REQUIRED: "callbackURL is verplicht",
	FAILED_TO_CREATE_VERIFICATION: "Verificatie aanmaken mislukt",
	FIELD_NOT_ALLOWED: "Veld mag niet worden ingesteld",
	ASYNC_VALIDATION_NOT_SUPPORTED: "Asynchrone validatie wordt niet ondersteund",
	METHOD_NOT_ALLOWED_DEFER_SESSION_REQUIRED:
		"De POST-methode vereist dat deferSessionRefresh is ingeschakeld in de sessieconfiguratie",
	BODY_MUST_BE_AN_OBJECT: "Body moet een object zijn",
	TOO_MANY_REQUESTS: "Te veel verzoeken. Probeer het later opnieuw.",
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
	FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE:
		"Kan de tweefactoruitdaging niet ongeldig maken",
	SECOND_FACTOR_REQUIRED:
		"Dit account heeft tweestapsverificatie ingeschakeld. Bevestig in plaats daarvan met een code van de tweede stap.",
	PROVIDER_NOT_LINKED:
		"Deze aanmeldmethode is niet aan het account gekoppeld. Meld je op een andere manier aan en koppel deze daarna vanuit je account.",
	// Organization plugin
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION:
		"Je mag geen nieuwe organisatie aanmaken",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS:
		"Je hebt het maximale aantal organisaties bereikt",
	ORGANIZATION_ALREADY_EXISTS: "Organisatie bestaat al",
	ORGANIZATION_SLUG_ALREADY_TAKEN: "Organisatieslug is al in gebruik",
	ORGANIZATION_NOT_FOUND: "Organisatie niet gevonden",
	ORGANIZATION_DELETION_DISABLED:
		"Het verwijderen van organisaties is uitgeschakeld",
	USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION:
		"Gebruiker is geen lid van de organisatie",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_ORGANIZATION:
		"Je mag deze organisatie niet bijwerken",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_ORGANIZATION:
		"Je mag deze organisatie niet verwijderen",
	NO_ACTIVE_ORGANIZATION: "Geen actieve organisatie",
	USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION:
		"Gebruiker is al lid van deze organisatie",
	MEMBER_NOT_FOUND: "Lid niet gevonden",
	ROLE_NOT_FOUND: "Rol niet gevonden",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM: "Je mag geen nieuw team aanmaken",
	TEAM_ALREADY_EXISTS: "Team bestaat al",
	TEAM_NOT_FOUND: "Team niet gevonden",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
		"Je kunt de organisatie niet verlaten als enige eigenaar",
	YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION:
		"Je bent de enige eigenaar van een organisatie. Bevestig dat deze zonder eigenaar mag achterblijven voordat je je account verwijdert",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER:
		"Je kunt de organisatie niet zonder eigenaar achterlaten",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER: "Je mag dit lid niet verwijderen",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION:
		"Je mag geen gebruikers uitnodigen voor deze organisatie",
	USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
		"Gebruiker is al uitgenodigd voor deze organisatie",
	INVITATION_NOT_FOUND: "Uitnodiging niet gevonden",
	YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION:
		"Je bent niet de ontvanger van de uitnodiging",
	EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
		"E-mailverificatie vereist voordat de uitnodiging kan worden geaccepteerd of afgewezen",
	EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
		"E-mailverificatie vereist om uitnodigingen voor het e-mailadres van de sessie te bekijken of op te vragen",
	YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION:
		"Je mag deze uitnodiging niet annuleren",
	YOU_ARE_NOT_ALLOWED_TO_LIST_INVITATIONS:
		"Je mag de uitnodigingen van deze organisatie niet opvragen",
	INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION:
		"De uitnodiger is geen lid meer van de organisatie",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE:
		"Je mag geen gebruiker met deze rol uitnodigen",
	FAILED_TO_RETRIEVE_INVITATION: "Uitnodiging ophalen mislukt",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS:
		"Je hebt het maximale aantal teams bereikt",
	UNABLE_TO_REMOVE_LAST_TEAM: "Het laatste team kan niet worden verwijderd",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER: "Je mag dit lid niet bijwerken",
	ORGANIZATION_MEMBERSHIP_LIMIT_REACHED:
		"Ledenlimiet van de organisatie bereikt",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION:
		"Je mag geen teams aanmaken in deze organisatie",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_TEAMS_IN_THIS_ORGANIZATION:
		"Je mag geen teams verwijderen in deze organisatie",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_TEAM: "Je mag dit team niet bijwerken",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_TEAM: "Je mag dit team niet verwijderen",
	INVITATION_LIMIT_REACHED: "Uitnodigingslimiet bereikt",
	INVITATION_EMAIL_NOT_SENT:
		"De uitnodigingsmail kon niet worden verzonden, dus er is niemand uitgenodigd",
	TEAM_MEMBER_LIMIT_REACHED: "Ledenlimiet van het team bereikt",
	USER_IS_NOT_A_MEMBER_OF_THE_TEAM: "Gebruiker is geen lid van het team",
	YOU_CAN_NOT_ACCESS_THE_MEMBERS_OF_THIS_TEAM:
		"Je mag de leden van dit team niet opvragen",
	YOU_DO_NOT_HAVE_AN_ACTIVE_TEAM: "Je hebt geen actief team",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM_MEMBER:
		"Je mag geen nieuw lid aanmaken",
	YOU_ARE_NOT_ALLOWED_TO_REMOVE_A_TEAM_MEMBER:
		"Je mag geen teamlid verwijderen",
	YOU_ARE_NOT_ALLOWED_TO_ACCESS_THIS_ORGANIZATION:
		"Je hebt geen toegang tot deze organisatie als eigenaar",
	YOU_ARE_NOT_A_MEMBER_OF_THIS_ORGANIZATION:
		"Je bent geen lid van deze organisatie",
	MISSING_AC_INSTANCE:
		"Dynamische toegangscontrole vereist een vooraf gedefinieerde ac-instantie in de auth-plugin van de server. Raadpleeg de serverlogs voor meer informatie",
	YOU_MUST_BE_IN_AN_ORGANIZATION_TO_CREATE_A_ROLE:
		"Je moet in een organisatie zitten om een rol aan te maken",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_ROLE: "Je mag geen rol aanmaken",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_A_ROLE: "Je mag geen rol bijwerken",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_A_ROLE: "Je mag geen rol verwijderen",
	YOU_ARE_NOT_ALLOWED_TO_READ_A_ROLE: "Je mag geen rol lezen",
	YOU_ARE_NOT_ALLOWED_TO_LIST_A_ROLE: "Je mag geen rollen opvragen",
	YOU_ARE_NOT_ALLOWED_TO_GET_A_ROLE: "Je mag geen rol ophalen",
	TOO_MANY_ROLES: "Deze organisatie heeft te veel rollen",
	TOO_MANY_MEMBER_ROLES: "Aan dit lid zijn te veel rollen toegewezen",
	PERMISSION_CHECK_LIMIT_EXCEEDED: "Te veel rechten opgevraagd in één controle",
	INVALID_PERMISSION_REQUEST: "Ongeldig verzoek voor rechtencontrole",
	INVALID_RESOURCE: "De opgegeven machtiging bevat een ongeldige resource",
	ROLE_NAME_IS_ALREADY_TAKEN: "Die rolnaam is al in gebruik",
	INVALID_ROLE_NAME: "De rolnaam is ongeldig",
	CANNOT_DELETE_A_PRE_DEFINED_ROLE:
		"Een vooraf gedefinieerde rol kan niet worden verwijderd",
	ROLE_IS_ASSIGNED_TO_MEMBERS:
		"Een rol die aan leden is toegewezen, kan niet worden verwijderd. Wijs de leden eerst een andere rol toe",
	INVALID_TEAM_ID: "De team-id bevat een gereserveerd teken",
	// Admin plugin
	YOU_CANNOT_BAN_YOURSELF: "Je kunt jezelf niet blokkeren",
	YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE:
		"Je mag de rol van gebruikers niet wijzigen",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_USERS: "Je mag geen gebruikers aanmaken",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS: "Je mag geen gebruikers opvragen",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS_SESSIONS:
		"Je mag de sessies van gebruikers niet opvragen",
	YOU_ARE_NOT_ALLOWED_TO_BAN_USERS: "Je mag geen gebruikers blokkeren",
	YOU_ARE_NOT_ALLOWED_TO_IMPERSONATE_USERS:
		"Je mag je niet voordoen als andere gebruikers",
	YOU_ARE_NOT_ALLOWED_TO_REVOKE_USERS_SESSIONS:
		"Je mag de sessies van gebruikers niet intrekken",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_USERS: "Je mag geen gebruikers verwijderen",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PASSWORD:
		"Je mag het wachtwoord van gebruikers niet instellen",
	BANNED_USER: "Je bent geblokkeerd voor deze applicatie",
	YOU_ARE_NOT_ALLOWED_TO_GET_USER: "Je mag de gebruiker niet ophalen",
	NO_DATA_TO_UPDATE: "Geen gegevens om bij te werken",
	TWO_FACTOR_CLAIM_CANNOT_BE_UPDATED:
		"De vergrendeling van de tweestapsverificatie van een account kan niet worden ingesteld",
	TWO_FACTOR_ENABLED_MUST_BE_A_BOOLEAN:
		"twoFactorEnabled moet true of false zijn",
	TWO_FACTOR_NEEDS_A_SECOND_STEP:
		"Dit account heeft niets om een tweede stap mee uit te voeren. Tweestapsverificatie wordt door het account zelf ingeschakeld, of vereist verzonden codes of een passkey.",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_USERS: "Je mag geen gebruikers bijwerken",
	YOU_CANNOT_REMOVE_YOURSELF: "Je kunt jezelf niet verwijderen",
	YOU_ARE_NOT_ALLOWED_TO_SET_NON_EXISTENT_VALUE:
		"Je mag geen niet-bestaande rolwaarde instellen",
	YOU_CANNOT_IMPERSONATE_ADMINS: "Je kunt je niet voordoen als beheerders",
	INVALID_ROLE_TYPE: "Ongeldig roltype",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_EMAIL:
		"Je mag het e-mailadres van gebruikers niet bijwerken",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PHONE_NUMBER:
		"Je mag het telefoonnummer van gebruikers niet bijwerken",
	PASSWORD_CANNOT_BE_UPDATED_VIA_UPDATE_USER:
		"Het wachtwoord kan niet via update-user worden bijgewerkt. Gebruik in plaats daarvan het endpoint set-user-password",
	USER_ID_CANNOT_BE_UPDATED: "De gebruikers-id kan niet worden bijgewerkt",
	// Phone number plugin
	INVALID_PHONE_NUMBER: "Ongeldig telefoonnummer",
	PHONE_NUMBER_EXIST: "Telefoonnummer bestaat al",
	PHONE_NUMBER_NOT_EXIST: "Telefoonnummer is niet geregistreerd",
	INVALID_PHONE_NUMBER_OR_PASSWORD: "Ongeldig telefoonnummer of wachtwoord",
	UNEXPECTED_ERROR: "Onverwachte fout",
	OTP_NOT_FOUND: "OTP niet gevonden",
	PHONE_NUMBER_NOT_VERIFIED: "Telefoonnummer niet geverifieerd",
	PHONE_NUMBER_PENDING_VERIFICATION:
		"Telefoonnummer vereist bewijs van eigenaarschap van het account",
	PHONE_NUMBER_CANNOT_BE_UPDATED: "Telefoonnummer kan niet worden bijgewerkt",
	PHONE_NUMBER_CANNOT_BE_SET:
		"Het telefoonnummer kan alleen worden ingesteld door het te verifiëren",
	SEND_OTP_NOT_IMPLEMENTED: "sendOTP is niet geïmplementeerd",
	// Username plugin
	INVALID_USERNAME_OR_PASSWORD: "Ongeldige gebruikersnaam of wachtwoord",
	USERNAME_IS_ALREADY_TAKEN:
		"Gebruikersnaam is al in gebruik. Probeer een andere.",
	USERNAME_TOO_SHORT: "Gebruikersnaam is te kort",
	USERNAME_TOO_LONG: "Gebruikersnaam is te lang",
	INVALID_USERNAME: "Gebruikersnaam is ongeldig",
	INVALID_DISPLAY_USERNAME: "Weergegeven gebruikersnaam is ongeldig",
	USERNAME_IS_IMMUTABLE: "Gebruikersnaam kan niet worden bijgewerkt",
	// Waitlist plugin
	INVITATION_REQUIRED: "Er is een uitnodiging nodig om je te registreren",
	INVALID_INVITATION: "De uitnodiging is ongeldig of verlopen",
	NOT_ALLOWED_TO_MANAGE_WAITLIST: "Je mag de wachtlijst niet beheren",
	// Audit log plugin
	NOT_ALLOWED_TO_READ_AUDIT_LOG: "Je mag deze auditlogvermeldingen niet lezen",
	// Passkey plugin
	ORIGIN_NOT_CONFIGURED:
		"De passkey-origin is niet geconfigureerd. Stel de optie `origin` van de passkey-plugin in of configureer `baseURL`.",
	CHALLENGE_NOT_FOUND: "Challenge niet gevonden",
	SIGN_IN_DISABLED: "Aanmelden met alleen een passkey is uitgeschakeld",
	SETUP_NOT_STARTED:
		"Er is geen installatie van tweestapsverificatie met een passkey die nog moet worden afgerond.",
	USER_VERIFICATION_REQUIRED:
		"Dit account heeft tweestapsverificatie ingeschakeld. Meld je aan met je wachtwoord, of met een passkey die je pincode, vingerafdruk of gezicht controleert.",
	PASSKEY_REMOVAL_PENDING:
		"Een passkey van dit account wordt verwijderd, en de database heeft dat nog niet bevestigd. Deze telt niet meer als passkey van het account. Vraag die verwijdering opnieuw aan; er kan geen andere passkey worden verwijderd totdat dit is voltooid.",
	PASSKEY_NOT_REMOVED:
		"De passkey kon niet worden verwijderd. Er is niets gewijzigd.",
	ONLY_SECOND_FACTOR:
		"Deze passkey is de enige tweede factor van het account. Voeg er nog een toe, of schakel tweestapsverificatie uit, voordat je deze verwijdert.",
	YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY:
		"Je mag deze passkey niet registreren",
	FAILED_TO_VERIFY_REGISTRATION: "Registratie verifiëren mislukt",
	PASSKEY_NOT_FOUND: "Passkey niet gevonden",
	AUTHENTICATION_FAILED: "Authenticatie mislukt",
	UNABLE_TO_CREATE_SESSION: "Sessie aanmaken mislukt",
	FAILED_TO_UPDATE_PASSKEY: "Passkey bijwerken mislukt",
	PREVIOUSLY_REGISTERED: "Al eerder geregistreerd",
	REGISTRATION_CANCELLED: "Registratie geannuleerd",
	AUTH_CANCELLED: "Authenticatie geannuleerd",
	UNKNOWN_ERROR: "Er is iets misgegaan",
	SESSION_REQUIRED: "Passkey-registratie vereist een geauthenticeerde sessie",
	RESOLVE_USER_REQUIRED:
		"Passkey-registratie vereist een geauthenticeerde sessie of een resolveUser-callback wanneer requireSession false is",
	RESOLVED_USER_INVALID: "De opgezochte gebruiker is ongeldig",
	// Anonymous plugin
	INVALID_EMAIL_FORMAT: "E-mailadres is niet in een geldig formaat gegenereerd",
	COULD_NOT_CREATE_SESSION: "Sessie aanmaken mislukt",
	ANONYMOUS_USERS_CANNOT_SIGN_IN_AGAIN_ANONYMOUSLY:
		"Anonieme gebruikers kunnen zich niet opnieuw anoniem aanmelden",
	FAILED_TO_DELETE_ANONYMOUS_USER: "Anonieme gebruiker verwijderen mislukt",
	FAILED_TO_DELETE_ANONYMOUS_USER_SESSIONS:
		"Sessies van anonieme gebruiker verwijderen mislukt",
	USER_IS_NOT_ANONYMOUS: "Gebruiker is niet anoniem",
	DELETE_ANONYMOUS_USER_DISABLED:
		"Het verwijderen van anonieme gebruikers is uitgeschakeld",
	// Multi-session plugin
	INVALID_SESSION_TOKEN: "Ongeldig sessietoken",
	// Generic OAuth plugin
	INVALID_OAUTH_CONFIGURATION: "Ongeldige OAuth-configuratie",
	TOKEN_URL_NOT_FOUND: "Ongeldige OAuth-configuratie. Token-URL niet gevonden.",
	PUSHED_AUTHORIZATION_REQUEST_FAILED:
		"Het pushed authorization request is mislukt",
	USER_INFO_SUBJECT_MISMATCH:
		"De UserInfo-respons en het ID-token verwijzen naar verschillende gebruikers",
	// Device authorization plugin
	INVALID_DEVICE_CODE: "Ongeldige apparaatcode",
	EXPIRED_DEVICE_CODE: "De apparaatcode is verlopen",
	EXPIRED_USER_CODE: "De gebruikerscode is verlopen",
	AUTHORIZATION_PENDING: "Autorisatie in behandeling",
	ACCESS_DENIED: "Toegang geweigerd",
	INVALID_USER_CODE: "Ongeldige gebruikerscode",
	DEVICE_CODE_ALREADY_PROCESSED: "Apparaatcode is al verwerkt",
	DEVICE_CODE_NOT_CLAIMED:
		"De apparaatcode is niet geclaimd door een verifiërende sessie; roep `GET /device` aan met de `user_code` terwijl je bent aangemeld, voordat je goedkeurt of weigert",
	POLLING_TOO_FREQUENTLY: "Er wordt te vaak gepolld",
	INVALID_DEVICE_CODE_STATUS: "Ongeldige status van apparaatcode",
	AUTHENTICATION_REQUIRED: "Authenticatie vereist",
	// Captcha plugin
	VERIFICATION_FAILED: "Captcha-verificatie mislukt",
	MISSING_RESPONSE: "CAPTCHA-antwoord ontbreekt",
	// OAuth popup plugin
	POPUP_SIGN_IN_FAILED: "Aanmelden via pop-up mislukt",
	POPUP_BLOCKED: "De aanmeldpop-up is geblokkeerd door de browser",
	POPUP_CLOSED:
		"De aanmeldpop-up is gesloten voordat het aanmelden was voltooid",
	POPUP_TIMEOUT: "Time-out van de aanmeldpop-up",
	// Have I Been Pwned plugin
	PASSWORD_COMPROMISED:
		"Het ingevoerde wachtwoord is gecompromitteerd. Kies een ander wachtwoord.",
	// API key plugin
	INVALID_METADATA_TYPE: "metadata moet een object of undefined zijn",
	REFILL_AMOUNT_AND_INTERVAL_REQUIRED:
		"refillAmount is verplicht wanneer refillInterval is opgegeven",
	REFILL_INTERVAL_AND_AMOUNT_REQUIRED:
		"refillInterval is verplicht wanneer refillAmount is opgegeven",
	USER_BANNED: "Gebruiker is geblokkeerd",
	UNAUTHORIZED_SESSION: "Niet-geautoriseerde of ongeldige sessie",
	KEY_NOT_FOUND: "API-sleutel niet gevonden",
	KEY_DISABLED: "API-sleutel is uitgeschakeld",
	KEY_EXPIRED: "API-sleutel is verlopen",
	USAGE_EXCEEDED: "API-sleutel heeft de gebruikslimiet bereikt",
	KEY_NOT_RECOVERABLE: "API-sleutel kan niet worden hersteld",
	EXPIRES_IN_IS_TOO_SMALL:
		"expiresIn is kleiner dan de vooraf gedefinieerde minimumwaarde.",
	EXPIRES_IN_IS_TOO_LARGE:
		"expiresIn is groter dan de vooraf gedefinieerde maximumwaarde.",
	INVALID_REMAINING: "Het resterende aantal is te groot of te klein.",
	INVALID_PREFIX_LENGTH: "De lengte van het prefix is te groot of te klein.",
	INVALID_NAME_LENGTH: "De lengte van de naam is te groot of te klein.",
	METADATA_DISABLED: "Metadata is uitgeschakeld.",
	RATE_LIMIT_EXCEEDED: "Verzoeklimiet overschreden.",
	RATE_LIMITED: "Verzoeklimiet overschreden.",
	NO_VALUES_TO_UPDATE: "Geen waarden om bij te werken.",
	KEY_DISABLED_EXPIRATION:
		"Aangepaste verloopwaarden voor sleutels zijn uitgeschakeld.",
	INVALID_API_KEY: "Ongeldige API-sleutel.",
	INVALID_USER_ID_FROM_API_KEY:
		"De gebruikers-id uit de API-sleutel is ongeldig.",
	INVALID_REFERENCE_ID_FROM_API_KEY:
		"De referentie-id uit de API-sleutel is ongeldig.",
	INVALID_API_KEY_GETTER_RETURN_TYPE:
		"De getter van de API-sleutel gaf een ongeldig sleuteltype terug. Verwacht werd string.",
	SERVER_ONLY_PROPERTY:
		"De eigenschap die je probeert in te stellen, kan alleen vanuit de auth-instantie van de server worden ingesteld.",
	FAILED_TO_UPDATE_API_KEY: "API-sleutel bijwerken mislukt",
	NAME_REQUIRED: "De naam van de API-sleutel is verplicht.",
	ORGANIZATION_ID_REQUIRED:
		"Organisatie-ID is verplicht voor API-sleutels die eigendom zijn van een organisatie.",
	USER_NOT_MEMBER_OF_ORGANIZATION:
		"Je bent geen lid van de organisatie die eigenaar is van deze API-sleutel.",
	INSUFFICIENT_API_KEY_PERMISSIONS:
		"Je mag deze actie niet uitvoeren op API-sleutels van de organisatie.",
	NO_DEFAULT_API_KEY_CONFIGURATION_FOUND:
		"Geen standaardconfiguratie voor api-key gevonden.",
	ORGANIZATION_PLUGIN_REQUIRED:
		"De organization-plugin is verplicht voor API-sleutels die eigendom zijn van een organisatie. Installeer en configureer de organization-plugin.",
	// CIBA plugin
	INVALID_SCOPE: "De gevraagde scope moet 'openid' bevatten",
	RESOURCE_DROPS_OPENID:
		"De gevraagde resources staan de scope 'openid' niet toe",
	UNAPPROVED_RESOURCE:
		"De gevraagde resource is niet goedgekeurd voor dit verzoek",
	INVALID_BINDING_MESSAGE: "binding_message moet platte tekst zijn",
	UNKNOWN_USER_ID:
		"De gebruiker die door de hint wordt aangeduid, is niet gevonden",
	EXACTLY_ONE_HINT:
		"Precies één van login_hint, id_token_hint of login_hint_token is verplicht",
	UNSUPPORTED_HINT: "Alleen login_hint wordt ondersteund",
	UNSUPPORTED_DELIVERY_MODE:
		"De client is niet geregistreerd voor een aflevermodus die deze server ondersteunt",
	NOTIFICATION_TOKEN_REQUIRED:
		"client_notification_token is verplicht voor aflevering via ping",
	INVALID_AUTH_REQ_ID: "auth_req_id is ongeldig of is al gebruikt",
	EXPIRED_AUTH_REQ_ID: "auth_req_id is verlopen",
	UNKNOWN_REQUEST:
		"Dit aanmeldverzoek is ongeldig, verlopen of naar een ander account gestuurd",
	SCOPE_NOT_REQUESTED:
		"De goedgekeurde scopes moeten tot de gevraagde scopes behoren",
	INVALID_AUTHORIZATION_DETAILS:
		"authorization_details zijn onjuist opgemaakt, van een niet-ondersteund type of ongeldig voor hun type",
	AUTHORIZATION_DETAILS_ON_POLL:
		"authorization_details wordt niet geaccepteerd bij het pollen van het token-endpoint",
	INVALID_ACTOR:
		"De actor voor dit verzoek is geen geldige act-claim volgens RFC 8693",
	UNSUPPORTED_ACR:
		'De acr, of "0" als er geen is opgegeven, staat niet in de acrValuesSupported van de provider',
	// SSO plugin
	SINGLE_LOGOUT_NOT_ENABLED: "Single Logout is niet ingeschakeld",
	INVALID_LOGOUT_RESPONSE: "Ongeldige LogoutResponse",
	INVALID_LOGOUT_REQUEST: "Ongeldig LogoutRequest",
	LOGOUT_FAILED_AT_IDP: "Afmelden bij de IdP mislukt",
	IDP_SLO_NOT_SUPPORTED: "De IdP ondersteunt geen Single Logout Service",
	SAML_PROVIDER_NOT_FOUND: "SAML-provider niet gevonden",
	CERT_SOURCE_MISSING:
		"samlConfig vereist een ondertekeningscertificaat (cert of idpMetadata.cert) of een XML-document in idpMetadata.metadata.",
	// SSO: provider registration and domain verification
	DOMAIN_VERIFIED: "Het domein is al geverifieerd",
	IDENTIFIER_TOO_LONG:
		"De verificatie-identificatie overschrijdt de DNS-labellimiet van 63 tekens",
	NO_PENDING_VERIFICATION: "Er is geen domeinverificatie in behandeling",
	DOMAIN_VERIFICATION_FAILED:
		"Het eigendom van het domein kon niet worden geverifieerd. Probeer het later opnieuw",
	INVALID_DOMAIN: "Ongeldig domein",
	SSO_PROVIDER_CHANGED:
		"De SSO-provider is gewijzigd terwijl het verzoek werd verwerkt. Laad de provider opnieuw en probeer het nogmaals",
	SSO_PROVIDER_MUTATION_REJECTED:
		"Het wijzigen van de SSO-provider is niet toegestaan",
	SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH:
		"De metadata van de SAML-serviceprovider moet ondertekende assertions vereisen",
	SAML_INVALID_SP_METADATA: "Ongeldige metadata van de SAML-serviceprovider",
	// SSO: managing a provider, and what a callback sends on as `error=`
	SSO_PROVIDER_REGISTRATION_DISABLED:
		"Het registreren van SSO-providers is uitgeschakeld",
	SSO_PROVIDER_LIMIT_REACHED:
		"Je hebt het maximale aantal SSO-providers bereikt",
	SSO_NOT_AN_ORGANIZATION_MEMBER: "Je bent geen lid van de organisatie",
	SSO_ORGANIZATION_ADMIN_REQUIRED:
		"Je moet eigenaar of beheerder van de organisatie zijn om SSO-providers te registreren",
	SSO_PROVIDER_ID_RESERVED:
		"Deze provider-ID is gereserveerd en kan niet voor een SSO-provider worden gebruikt",
	SSO_PROVIDER_ALREADY_EXISTS:
		"Er bestaat al een SSO-provider met deze provider-ID",
	SSO_PROVIDER_NOT_FOUND: "SSO-provider niet gevonden",
	SSO_DOMAIN_NOT_VERIFIED: "Het domein van de provider is niet geverifieerd",
	SSO_INVALID_PROVIDER: "Ongeldige SSO-provider",
	SSO_PROVIDER_PRIVATE_ADDRESS:
		"Deze SSO-provider bevindt zich op een privénetwerk en kan niet worden gebruikt",
	SSO_PROVIDER_ORIGIN_NOT_ALLOWED:
		"Deze SSO-provider heeft een adres dat niet op de lijst met toegestane adressen staat",
	SSO_PROVIDER_ACCESS_DENIED: "Je hebt geen toegang tot deze provider",
	SSO_PROVIDER_HAS_LINKED_ACCOUNTS:
		"De identiteitsvelden van de SSO-provider kunnen niet worden gewijzigd zolang er gekoppelde accounts zijn",
	MISSING_USER_INFO:
		"De identiteitsprovider heeft geen gebruikers-ID of e-mailadres gestuurd",
	SSO_PROFILE_MAPPING_FAILED: "Het SSO-profiel kon niet worden toegewezen",
	SSO_USER_RESOLUTION_FAILED: "De SSO-gebruiker kon niet worden bepaald",
	// SIWE plugin
	SIWE_INVALID_NONCE:
		"SIWE getNonce moet een ERC-4361-nonce teruggeven: 8–250 alfanumerieke tekens.",
	UNAUTHORIZED_SIWE_MESSAGE_MISMATCH:
		"Niet geautoriseerd: het SIWE-bericht komt niet overeen met de verwachte nonce, het domein, het adres of de chain-ID",
	UNAUTHORIZED_INVALID_OR_EXPIRED_NONCE:
		"Niet geautoriseerd: ongeldige of verlopen nonce",
	UNAUTHORIZED_SIWE_MESSAGE_EXPIRED:
		"Niet geautoriseerd: het SIWE-bericht is verlopen",
	UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID:
		"Niet geautoriseerd: het SIWE-bericht is nog niet geldig",
	// DBSC plugin
	INVALID_REGISTRATION: "Ongeldige registratie van apparaatgebonden sessie",
	SESSION_ALREADY_BOUND: "De sessie is al aan een apparaat gebonden",
	// OpsisID plugin
	OPSISID_UNAVAILABLE:
		"OpsisID was niet bereikbaar of heeft het verzoek geweigerd",
	WEBHOOK_NOT_CONFIGURED: "Er is geen OpsisID-webhookgeheim ingesteld",
	INVALID_WEBHOOK_SIGNATURE:
		"De handtekening van de OpsisID-webhook is ongeldig",
	// Agent auth plugin
	INVALID_REQUEST:
		"Onjuist opgemaakt verzoek, ontbrekende verplichte velden of ongeldige parametertypen",
	INVALID_JWT: "JWT is ongeldig of verlopen, of de handtekening klopt niet",
	AGENT_REVOKED: "Agent is ingetrokken",
	GRANT_REVOKED: "De toekenning van de bevoegdheid is ingetrokken",
	AGENT_EXPIRED: "De sessie van de agent is verlopen",
	ABSOLUTE_LIFETIME_EXCEEDED:
		"De maximale levensduur van de agent is verstreken",
	AGENT_PENDING: "De agent wacht nog op goedkeuring",
	AGENT_REJECTED: "De registratie van de agent is geweigerd",
	AGENT_CLAIMED: "De agent is geclaimd en is niet meer actief",
	AGENT_NOT_EXPIRED: "De agent is niet in verlopen toestand",
	HOST_REVOKED: "Host is ingetrokken",
	HOST_PENDING: "De host wacht nog op goedkeuring",
	UNAUTHORIZED: "Je bent niet gemachtigd om dit te doen",
	INTERNAL_ERROR: "De server kon het verzoek niet voltooien",
	UNSUPPORTED_MODE:
		"De gevraagde modus wordt niet ondersteund door deze server",
	UNSUPPORTED_ALGORITHM:
		"Het sleutelalgoritme hoort niet bij de algoritmen die de server ondersteunt",
	INVALID_CAPABILITIES:
		"Een of meer gevraagde namen van bevoegdheden bestaan niet of zijn geblokkeerd",
	AGENT_EXISTS: "Er is al een agent met deze openbare sleutel geregistreerd",
	ALREADY_GRANTED: "Alle gevraagde bevoegdheden zijn al toegekend",
	CAPABILITY_NOT_GRANTED:
		"De agent heeft geen actieve toekenning voor deze bevoegdheid",
	LIMIT_EXCEEDED:
		"Het verzoek overschrijdt de limieten van de agent voor deze bevoegdheid",
	CAPABILITY_BLOCKED:
		"Een of meer gevraagde bevoegdheden zijn geblokkeerd door het serverbeleid",
	AGENT_NOT_FOUND: "Agent niet gevonden",
	HOST_NOT_FOUND: "Host niet gevonden",
	INVALID_PUBLIC_KEY: "De openbare sleutel is ongeldig of onjuist opgemaakt",
	JWT_REPLAY: "JWT is al gebruikt",
	REQUEST_BINDING_MISMATCH: "De verzoekbinding komt niet overeen met het JWT",
	HOST_EXPIRED: "De host is verlopen",
	HOST_ALREADY_LINKED: "De host is al aan een andere gebruiker gekoppeld",
	HOST_KEY_PROOF_REQUIRED:
		"Dit eindpunt heeft een hostsleutelbewijs nodig (een host-key-proof+jwt dat met de sleutel is ondertekend) om een hostsleutel te registreren. Werk @entro-auth/agent en @entro-auth/agent-cli bij, die het meesturen.",
	HOST_KEY_PROOF_INVALID:
		"Het hostsleutelbewijs is ongeldig, verlopen, hergebruikt of niet aan dit verzoek gebonden",
	HOST_NOT_PENDING_ENROLLMENT: "De host heeft geen openstaande inschrijving",
	DYNAMIC_HOST_REGISTRATION_DISABLED:
		"Dynamische hostregistratie is uitgeschakeld. Schakel dit in door `allowDynamicHostRegistration: true` door te geven aan `agentAuth({...})`, of schrijf je host vooraf in via `POST /host/create` + `POST /host/enroll`. Zie https://entroauth.com/docs/plugins/agent-auth",
	ENROLLMENT_TOKEN_INVALID: "Het inschrijvingstoken is ongeldig",
	ENROLLMENT_TOKEN_EXPIRED: "Het inschrijvingstoken is verlopen",
	CAPABILITY_REQUEST_NOT_FOUND: "Verzoek om bevoegdheid niet gevonden",
	CAPABILITY_REQUEST_ALREADY_RESOLVED:
		"Het verzoek om de bevoegdheid is al afgehandeld",
	CAPABILITY_REQUEST_OWNER_MISMATCH:
		"Het verzoek om de bevoegdheid is niet van deze gebruiker",
	FRESH_SESSION_REQUIRED:
		"Voor deze bewerking is een recente authenticatiesessie vereist. Authenticeer opnieuw en probeer het nog eens.",
	CAPABILITY_DENIED: "Het verzoek om de bevoegdheid is geweigerd",
	AGENT_LIMIT_REACHED:
		"Het maximale aantal actieve agents per gebruiker is bereikt",
	AUTONOMOUS_OWNER_REQUIRED:
		"Voor autonome agents moet een eigenaar kunnen worden bepaald",
	CIBA_NOT_FOUND: "CIBA-authenticatieverzoek niet gevonden",
	CIBA_EXPIRED: "Het CIBA-authenticatieverzoek is verlopen",
	CIBA_ALREADY_RESOLVED: "Het CIBA-authenticatieverzoek is al afgehandeld",
	CIBA_SLOW_DOWN: "Te vaak opgevraagd, doe het rustiger aan",
	UNKNOWN_CAPABILITIES:
		"Een of meer namen van bevoegdheden worden niet herkend",
	CAPABILITY_NOT_FOUND: "De bevoegdheid bestaat niet",
	AUTH_REQUIRED_FOR_CAPABILITIES:
		"Deze server vereist authenticatie om bevoegdheden weer te geven. Verbind eerst een agent en probeer het dan opnieuw met het JWT van de agent.",
	CONSTRAINT_VIOLATED:
		"Een of meer beperkingen van de bevoegdheid zijn geschonden",
	EXECUTE_NOT_CONFIGURED:
		"De server heeft geen handler geconfigureerd voor het uitvoeren van bevoegdheden",
	UNKNOWN_CONSTRAINT_OPERATOR: "De beperking bevat een onbekende operator",
	APPROVAL_EXPIRED: "Het goedkeuringsverzoek is verlopen",
	WEBAUTHN_NOT_ENROLLED:
		"Geen passkeys geregistreerd. Registreer een passkey voordat je bevoegdheden goedkeurt die een bewijs van fysieke aanwezigheid vereisen.",
	WEBAUTHN_REQUIRED:
		"Deze goedkeuring vereist een bewijs van fysieke aanwezigheid. Voltooi de WebAuthn-challenge.",
	WEBAUTHN_VERIFICATION_FAILED: "WebAuthn-verificatie mislukt",

	// SAML identity provider plugin
	UNKNOWN_SERVICE_PROVIDER: "Onbekende SAML-serviceprovider",
	ACS_URL_NOT_ALLOWED:
		"De AssertionConsumerServiceURL is niet geregistreerd voor deze serviceprovider",
	IDP_INITIATED_NOT_ALLOWED:
		"Deze applicatie accepteert geen aanmelding die door de identiteitsprovider is gestart",
	INVALID_SAML_REQUEST: "Ongeldig SAML-verzoek",
	UNSIGNED_SAML_REQUEST:
		"Deze serviceprovider vereist ondertekende AuthnRequests",
	DUPLICATE_REQUEST_ID: "Deze AuthnRequest is al verwerkt",
	RELAY_STATE_TOO_LONG: "RelayState overschrijdt de toegestane lengte",
	PENDING_REQUEST_NOT_FOUND:
		"Het SAML-aanmeldverzoek is verlopen of al gebruikt",
	ACCOUNT_INACTIVE: "Je account is niet actief",
	SESSION_NOT_ALLOWED:
		"Met dit soort sessie kun je niet inloggen bij andere applicaties",
	REAUTHENTICATION_REQUIRED: "Deze applicatie vereist dat je opnieuw inlogt",
	LOGOUT_NOT_SUPPORTED: "Deze applicatie is niet ingesteld voor single logout",
	LOGOUT_STATE_NOT_FOUND: "Het uitloggen is verlopen of al voltooid",
	INVALID_RETURN_TO: "Het retouradres na het uitloggen is niet toegestaan",
	REGISTRY_NOT_ALLOWED: "Je mag geen SAML-serviceproviders beheren",
	INVALID_SERVICE_PROVIDER: "Ongeldige configuratie van de serviceprovider",
	SERVICE_PROVIDER_EXISTS:
		"Er bestaat al een serviceprovider met dit id of deze entity ID",
	SERVICE_PROVIDER_NOT_FOUND: "Serviceprovider niet gevonden",
	SERVICE_PROVIDER_IN_CODE:
		"Deze serviceprovider is in de code gedefinieerd en kan hier niet worden beheerd",
	INVALID_TENANT: "Ongeldige tenant",
	TENANT_EXISTS:
		"Deze organisatie is al een tenant, of de tenantsleutel is al in gebruik",
	TENANT_NOT_FOUND: "Tenant niet gevonden",
	TENANT_HAS_SERVICE_PROVIDERS:
		"Deze tenant heeft nog serviceproviders; verwijder die eerst",
	TENANT_KEY_RETIRED:
		"Deze tenantsleutel hoorde bij een verwijderde tenant en kan niet opnieuw worden gebruikt",
	INVALID_TENANT_SIGNING_KEY: "Ongeldige ondertekeningssleutel",
	TENANT_SIGNING_KEY_EXISTS:
		"Deze tenant heeft al een volgende ondertekeningssleutel; activeer die eerst",
	TENANT_SIGNING_KEY_NOT_FOUND:
		"Deze tenant heeft geen ondertekeningssleutel in die toestand",
	TENANT_SIGNING_KEY_TOO_NEW:
		"De volgende ondertekeningssleutel is nog niet lang genoeg gepubliceerd om te activeren",
	INVALID_SIGNING_KEY: "Ongeldige ondertekeningssleutel",
	SIGNING_KEY_EXISTS:
		"Er is al een volgende ondertekeningssleutel; activeer die eerst",
	SIGNING_KEY_NOT_FOUND: "Er is geen ondertekeningssleutel in die toestand",
	SIGNING_KEY_TOO_NEW:
		"De volgende ondertekeningssleutel is nog niet lang genoeg gepubliceerd om te activeren",
};

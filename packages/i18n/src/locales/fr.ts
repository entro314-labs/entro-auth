import type { TranslationDictionary } from "../types";

/**
 * French translations
 */
export const fr: TranslationDictionary = {
	USER_NOT_FOUND: "Utilisateur non trouvé",
	FAILED_TO_CREATE_USER: "Échec de la création de l'utilisateur",
	FAILED_TO_CREATE_SESSION: "Échec de la création de la session",
	FAILED_TO_UPDATE_USER: "Échec de la mise à jour de l'utilisateur",
	FAILED_TO_DELETE_USER: "Échec de la suppression de l'utilisateur",
	FAILED_TO_GET_SESSION: "Échec de la récupération de la session",
	INVALID_PASSWORD: "Mot de passe invalide",
	INVALID_EMAIL: "Adresse e-mail invalide",
	INVALID_EMAIL_OR_PASSWORD: "Email ou mot de passe invalide",
	INVALID_USER: "Utilisateur invalide",
	SOCIAL_ACCOUNT_ALREADY_LINKED: "Compte social déjà lié",
	PROVIDER_NOT_FOUND: "Fournisseur non trouvé",
	INVALID_TOKEN: "Jeton invalide",
	TOKEN_EXPIRED: "Jeton expiré",
	FAILED_TO_GET_USER_INFO:
		"Échec de la récupération des informations utilisateur",
	USER_EMAIL_NOT_FOUND: "Adresse e-mail de l'utilisateur non trouvée",
	EMAIL_NOT_VERIFIED: "Adresse e-mail non vérifiée",
	PASSWORD_TOO_SHORT: "Mot de passe trop court",
	PASSWORD_TOO_LONG: "Mot de passe trop long",
	USER_ALREADY_EXISTS: "L'utilisateur existe déjà",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
		"L'utilisateur existe déjà. Utilisez une autre adresse e-mail.",
	EMAIL_CAN_NOT_BE_UPDATED: "L'adresse e-mail ne peut pas être mise à jour",
	CREDENTIAL_ACCOUNT_NOT_FOUND: "Compte de connexion non trouvé",
	SESSION_EXPIRED:
		"Session expirée. Veuillez vous reconnecter pour effectuer cette action.",
	FAILED_TO_UNLINK_LAST_ACCOUNT:
		"Vous ne pouvez pas dissocier votre dernier compte",
	ACCOUNT_NOT_FOUND: "Compte non trouvé",
	USER_ALREADY_HAS_PASSWORD:
		"L'utilisateur a déjà un mot de passe. Fournissez-le pour supprimer le compte.",
	VERIFICATION_EMAIL_NOT_ENABLED: "L'e-mail de vérification n'est pas activé",
	EMAIL_ALREADY_VERIFIED: "L'adresse e-mail est déjà vérifiée",
	EMAIL_MISMATCH: "Discordance d'adresses e-mail",
	SESSION_NOT_FRESH: "La session n'est pas récente",
	LINKED_ACCOUNT_ALREADY_EXISTS: "Le compte lié existe déjà",
	VALIDATION_ERROR: "Erreur de validation",
	MISSING_FIELD: "Ce champ est requis",
	PASSWORD_ALREADY_SET: "L'utilisateur a déjà un mot de passe défini",
	ID_TOKEN_NOT_SUPPORTED: "id_token non pris en charge",
	INVALID_ID_TOKEN_NONCE: "Nonce de l'id_token manquant, expiré ou inconnu",
	ID_TOKEN_NONCE_NOT_ENABLED:
		"Les nonces id_token émis ne sont pas activés pour ce fournisseur",
	CHANGE_EMAIL_DISABLED: "Le changement d'adresse e-mail est désactivé",
	CROSS_SITE_NAVIGATION_LOGIN_BLOCKED:
		"Connexion par navigation intersite bloquée. Cette requête semble être une attaque CSRF.",
	INVALID_ORIGIN: "Origine invalide",
	INVALID_CALLBACK_URL: "callbackURL invalide",
	INVALID_REDIRECT_URL: "redirectURL invalide",
	INVALID_ERROR_CALLBACK_URL: "errorCallbackURL invalide",
	INVALID_NEW_USER_CALLBACK_URL: "newUserCallbackURL invalide",
	MISSING_OR_NULL_ORIGIN: "Origin manquant ou null",
	CALLBACK_URL_REQUIRED: "callbackURL est requis",
	FAILED_TO_CREATE_VERIFICATION: "Impossible de créer la vérification",
	FIELD_NOT_ALLOWED: "Ce champ ne peut pas être défini",
	ASYNC_VALIDATION_NOT_SUPPORTED:
		"La validation asynchrone n'est pas prise en charge",
	METHOD_NOT_ALLOWED_DEFER_SESSION_REQUIRED:
		"La méthode POST nécessite que deferSessionRefresh soit activé dans la configuration de session",
	BODY_MUST_BE_AN_OBJECT: "Le corps doit être un objet",
	TOO_MANY_REQUESTS: "Trop de requêtes. Veuillez réessayer plus tard.",
	// Email OTP plugin
	OTP_EXPIRED: "Le code a expiré",
	INVALID_OTP: "Le code n'est pas valide",
	TOO_MANY_ATTEMPTS: "Trop de tentatives",
	SEND_VERIFICATION_NOT_IMPLEMENTED:
		"L'envoi des e-mails de vérification n'est pas configuré",
	INVALID_OTP_TYPE: "Type de code invalide",
	OTP_IS_HASHED:
		"Le code est stocké sous forme hachée et ne peut pas être renvoyé en clair",
	CHANGE_EMAIL_WITH_OTP_DISABLED:
		"Le changement d'adresse e-mail par code est désactivé",
	EMAIL_IS_THE_SAME: "L'adresse e-mail est identique",
	CURRENT_EMAIL_OTP_REQUIRED:
		"Un code est requis pour vérifier l'adresse e-mail actuelle",
	EMAIL_ALREADY_IN_USE: "Adresse e-mail déjà utilisée",
	OTP_VERIFICATION_FAILED: "Impossible de vérifier le code",
	// Two-factor plugin
	OTP_NOT_ENABLED: "Les codes à usage unique ne sont pas activés",
	OTP_NOT_CONFIGURED: "Les codes à usage unique ne sont pas disponibles",
	OTP_HAS_EXPIRED: "Le code a expiré",
	TOTP_NOT_ENABLED: "L'application d'authentification n'est pas activée",
	TOTP_ALREADY_ENABLED: "L'application d'authentification est déjà activée",
	TOTP_NOT_CONFIGURED: "L'application d'authentification n'est pas disponible",
	PASSKEY_NOT_CONFIGURED:
		"Les clés d'accès ne sont pas disponibles comme second facteur",
	PASSKEY_NOT_REGISTERED: "Veuillez d'abord enregistrer une clé d'accès",
	SETUP_ALREADY_STARTED:
		"Une autre configuration de la double authentification a été lancée en même temps. Veuillez recommencer.",
	SECOND_FACTOR_CHANGE_IN_PROGRESS:
		"Une autre modification des clés d'accès ou de la double authentification de ce compte n'est pas encore terminée. Veuillez réessayer.",
	SECOND_FACTOR_CHANGE_TIMED_OUT:
		"Cette modification de la double authentification a pris trop de temps et a été interrompue. Vérifiez si elle est activée, puis recommencez.",
	TWO_FACTOR_NOT_ENABLED: "La double authentification n'est pas activée",
	BACKUP_CODES_NOT_ENABLED: "Les codes de secours ne sont pas activés",
	INVALID_BACKUP_CODE: "Le code de secours n'est pas valide",
	INVALID_CODE: "Le code n'est pas valide",
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE:
		"Trop de tentatives. Veuillez demander un nouveau code.",
	ACCOUNT_TEMPORARILY_LOCKED:
		"Trop de tentatives échouées. Votre compte est temporairement verrouillé. Veuillez réessayer plus tard.",
	INVALID_TWO_FACTOR_COOKIE:
		"L'étape de connexion n'est plus valide. Veuillez vous reconnecter.",
	FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE:
		"Impossible d'invalider le défi à deux facteurs",
	SECOND_FACTOR_REQUIRED:
		"La double authentification est activée pour ce compte. Veuillez plutôt confirmer avec un code de la seconde étape.",
	PROVIDER_NOT_LINKED:
		"Cette méthode de connexion n'est pas liée au compte. Connectez-vous autrement, puis liez-la depuis votre compte.",
	// Organization plugin
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION:
		"Vous n'êtes pas autorisé à créer une nouvelle organisation",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS:
		"Vous avez atteint le nombre maximal d'organisations",
	ORGANIZATION_ALREADY_EXISTS: "L'organisation existe déjà",
	ORGANIZATION_SLUG_ALREADY_TAKEN: "Slug de l'organisation déjà utilisé",
	ORGANIZATION_NOT_FOUND: "Organisation non trouvée",
	ORGANIZATION_DELETION_DISABLED:
		"La suppression d'organisations est désactivée",
	USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION:
		"L'utilisateur n'est pas membre de l'organisation",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_ORGANIZATION:
		"Vous n'êtes pas autorisé à mettre à jour cette organisation",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_ORGANIZATION:
		"Vous n'êtes pas autorisé à supprimer cette organisation",
	NO_ACTIVE_ORGANIZATION: "Aucune organisation active",
	USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION:
		"L'utilisateur est déjà membre de cette organisation",
	MEMBER_NOT_FOUND: "Membre non trouvé",
	ROLE_NOT_FOUND: "Rôle non trouvé",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM:
		"Vous n'êtes pas autorisé à créer une nouvelle équipe",
	TEAM_ALREADY_EXISTS: "L'équipe existe déjà",
	TEAM_NOT_FOUND: "Équipe non trouvée",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
		"Vous ne pouvez pas quitter l'organisation en tant que seul propriétaire",
	YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION:
		"Vous êtes le seul propriétaire d'une organisation. Confirmez qu'elle peut rester sans propriétaire avant de supprimer votre compte",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER:
		"Vous ne pouvez pas laisser l'organisation sans propriétaire",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER:
		"Vous n'êtes pas autorisé à supprimer ce membre",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION:
		"Vous n'êtes pas autorisé à inviter des utilisateurs dans cette organisation",
	USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
		"L'utilisateur est déjà invité dans cette organisation",
	INVITATION_NOT_FOUND: "Invitation non trouvée",
	YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION:
		"Vous n'êtes pas le destinataire de l'invitation",
	EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
		"La vérification de l'adresse e-mail est requise avant d'accepter ou de refuser l'invitation",
	EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
		"La vérification de l'adresse e-mail est requise pour consulter ou lister les invitations de l'adresse e-mail de la session",
	YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION:
		"Vous n'êtes pas autorisé à annuler cette invitation",
	YOU_ARE_NOT_ALLOWED_TO_LIST_INVITATIONS:
		"Vous n'êtes pas autorisé à lister les invitations de cette organisation",
	INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION:
		"L'auteur de l'invitation n'est plus membre de l'organisation",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE:
		"Vous n'êtes pas autorisé à inviter un utilisateur avec ce rôle",
	FAILED_TO_RETRIEVE_INVITATION: "Échec de la récupération de l'invitation",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS:
		"Vous avez atteint le nombre maximal d'équipes",
	UNABLE_TO_REMOVE_LAST_TEAM: "Impossible de supprimer la dernière équipe",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER:
		"Vous n'êtes pas autorisé à mettre à jour ce membre",
	ORGANIZATION_MEMBERSHIP_LIMIT_REACHED:
		"Limite de membres de l'organisation atteinte",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION:
		"Vous n'êtes pas autorisé à créer des équipes dans cette organisation",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_TEAMS_IN_THIS_ORGANIZATION:
		"Vous n'êtes pas autorisé à supprimer des équipes dans cette organisation",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_TEAM:
		"Vous n'êtes pas autorisé à mettre à jour cette équipe",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_TEAM:
		"Vous n'êtes pas autorisé à supprimer cette équipe",
	INVITATION_LIMIT_REACHED: "Limite d'invitations atteinte",
	INVITATION_EMAIL_NOT_SENT:
		"L'e-mail d'invitation n'a pas pu être envoyé, personne n'a donc été invité",
	TEAM_MEMBER_LIMIT_REACHED: "Limite de membres de l'équipe atteinte",
	USER_IS_NOT_A_MEMBER_OF_THE_TEAM:
		"L'utilisateur n'est pas membre de l'équipe",
	YOU_CAN_NOT_ACCESS_THE_MEMBERS_OF_THIS_TEAM:
		"Vous n'êtes pas autorisé à lister les membres de cette équipe",
	YOU_DO_NOT_HAVE_AN_ACTIVE_TEAM: "Vous n'avez pas d'équipe active",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM_MEMBER:
		"Vous n'êtes pas autorisé à créer un nouveau membre",
	YOU_ARE_NOT_ALLOWED_TO_REMOVE_A_TEAM_MEMBER:
		"Vous n'êtes pas autorisé à retirer un membre de l'équipe",
	YOU_ARE_NOT_ALLOWED_TO_ACCESS_THIS_ORGANIZATION:
		"Vous n'êtes pas autorisé à accéder à cette organisation en tant que propriétaire",
	YOU_ARE_NOT_A_MEMBER_OF_THIS_ORGANIZATION:
		"Vous n'êtes pas membre de cette organisation",
	MISSING_AC_INSTANCE:
		"Le contrôle d'accès dynamique nécessite une instance ac prédéfinie dans le plugin d'authentification du serveur. Consultez les journaux du serveur pour plus d'informations",
	YOU_MUST_BE_IN_AN_ORGANIZATION_TO_CREATE_A_ROLE:
		"Vous devez faire partie d'une organisation pour créer un rôle",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_ROLE:
		"Vous n'êtes pas autorisé à créer un rôle",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_A_ROLE:
		"Vous n'êtes pas autorisé à mettre à jour un rôle",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_A_ROLE:
		"Vous n'êtes pas autorisé à supprimer un rôle",
	YOU_ARE_NOT_ALLOWED_TO_READ_A_ROLE: "Vous n'êtes pas autorisé à lire un rôle",
	YOU_ARE_NOT_ALLOWED_TO_LIST_A_ROLE:
		"Vous n'êtes pas autorisé à lister les rôles",
	YOU_ARE_NOT_ALLOWED_TO_GET_A_ROLE:
		"Vous n'êtes pas autorisé à obtenir un rôle",
	TOO_MANY_ROLES: "Cette organisation a trop de rôles",
	TOO_MANY_MEMBER_ROLES: "Trop de rôles sont attribués à ce membre",
	PERMISSION_CHECK_LIMIT_EXCEEDED:
		"Trop de permissions demandées dans une seule vérification",
	INVALID_PERMISSION_REQUEST:
		"Demande de vérification des permissions non valide",
	INVALID_RESOURCE: "L'autorisation fournie contient une ressource invalide",
	ROLE_NAME_IS_ALREADY_TAKEN: "Ce nom de rôle est déjà utilisé",
	INVALID_ROLE_NAME: "Le nom du rôle n'est pas valide",
	CANNOT_DELETE_A_PRE_DEFINED_ROLE: "Impossible de supprimer un rôle prédéfini",
	ROLE_IS_ASSIGNED_TO_MEMBERS:
		"Impossible de supprimer un rôle attribué à des membres. Veuillez d'abord réattribuer un autre rôle à ces membres",
	INVALID_TEAM_ID: "L'identifiant de l'équipe contient un caractère réservé",
	// Admin plugin
	YOU_CANNOT_BAN_YOURSELF: "Vous ne pouvez pas vous bannir vous-même",
	YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE:
		"Vous n'êtes pas autorisé à modifier le rôle des utilisateurs",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_USERS:
		"Vous n'êtes pas autorisé à créer des utilisateurs",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS:
		"Vous n'êtes pas autorisé à lister les utilisateurs",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS_SESSIONS:
		"Vous n'êtes pas autorisé à lister les sessions des utilisateurs",
	YOU_ARE_NOT_ALLOWED_TO_BAN_USERS:
		"Vous n'êtes pas autorisé à bannir des utilisateurs",
	YOU_ARE_NOT_ALLOWED_TO_IMPERSONATE_USERS:
		"Vous n'êtes pas autorisé à emprunter l'identité d'utilisateurs",
	YOU_ARE_NOT_ALLOWED_TO_REVOKE_USERS_SESSIONS:
		"Vous n'êtes pas autorisé à révoquer les sessions des utilisateurs",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_USERS:
		"Vous n'êtes pas autorisé à supprimer des utilisateurs",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PASSWORD:
		"Vous n'êtes pas autorisé à définir le mot de passe des utilisateurs",
	BANNED_USER: "Vous avez été banni de cette application",
	YOU_ARE_NOT_ALLOWED_TO_GET_USER:
		"Vous n'êtes pas autorisé à obtenir l'utilisateur",
	NO_DATA_TO_UPDATE: "Aucune donnée à mettre à jour",
	TWO_FACTOR_CLAIM_CANNOT_BE_UPDATED:
		"Le verrou de la double authentification d'un compte ne peut pas être défini",
	TWO_FACTOR_ENABLED_MUST_BE_A_BOOLEAN:
		"twoFactorEnabled doit être true ou false",
	TWO_FACTOR_NEEDS_A_SECOND_STEP:
		"Ce compte n'a aucun moyen d'effectuer une seconde étape. La double authentification est activée par le compte lui-même, ou nécessite des codes envoyés ou une clé d'accès.",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_USERS:
		"Vous n'êtes pas autorisé à mettre à jour des utilisateurs",
	YOU_CANNOT_REMOVE_YOURSELF: "Vous ne pouvez pas vous supprimer vous-même",
	YOU_ARE_NOT_ALLOWED_TO_SET_NON_EXISTENT_VALUE:
		"Vous n'êtes pas autorisé à définir une valeur de rôle inexistante",
	YOU_CANNOT_IMPERSONATE_ADMINS:
		"Vous ne pouvez pas emprunter l'identité d'administrateurs",
	INVALID_ROLE_TYPE: "Type de rôle invalide",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_EMAIL:
		"Vous n'êtes pas autorisé à mettre à jour l'adresse e-mail des utilisateurs",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PHONE_NUMBER:
		"Vous n'êtes pas autorisé à mettre à jour le numéro de téléphone des utilisateurs",
	PASSWORD_CANNOT_BE_UPDATED_VIA_UPDATE_USER:
		"Le mot de passe ne peut pas être mis à jour via update-user. Utilisez plutôt le point de terminaison set-user-password",
	USER_ID_CANNOT_BE_UPDATED:
		"L'identifiant de l'utilisateur ne peut pas être mis à jour",
	// Phone number plugin
	INVALID_PHONE_NUMBER: "Numéro de téléphone invalide",
	PHONE_NUMBER_EXIST: "Le numéro de téléphone existe déjà",
	PHONE_NUMBER_NOT_EXIST: "Le numéro de téléphone n'est pas enregistré",
	INVALID_PHONE_NUMBER_OR_PASSWORD:
		"Numéro de téléphone ou mot de passe invalide",
	UNEXPECTED_ERROR: "Erreur inattendue",
	OTP_NOT_FOUND: "OTP non trouvé",
	PHONE_NUMBER_NOT_VERIFIED: "Numéro de téléphone non vérifié",
	PHONE_NUMBER_PENDING_VERIFICATION:
		"Le numéro de téléphone nécessite une preuve de propriété du compte",
	PHONE_NUMBER_CANNOT_BE_UPDATED:
		"Le numéro de téléphone ne peut pas être mis à jour",
	PHONE_NUMBER_CANNOT_BE_SET:
		"Le numéro de téléphone ne peut être défini qu'en le vérifiant",
	SEND_OTP_NOT_IMPLEMENTED: "sendOTP non implémenté",
	// Username plugin
	INVALID_USERNAME_OR_PASSWORD: "Nom d'utilisateur ou mot de passe invalide",
	USERNAME_IS_ALREADY_TAKEN:
		"Le nom d'utilisateur est déjà utilisé. Veuillez en essayer un autre.",
	USERNAME_TOO_SHORT: "Le nom d'utilisateur est trop court",
	USERNAME_TOO_LONG: "Le nom d'utilisateur est trop long",
	INVALID_USERNAME: "Le nom d'utilisateur est invalide",
	INVALID_DISPLAY_USERNAME: "Le nom d'utilisateur affiché est invalide",
	USERNAME_IS_IMMUTABLE: "Le nom d'utilisateur ne peut pas être mis à jour",
	// Waitlist plugin
	INVITATION_REQUIRED: "Une invitation est requise pour s'inscrire",
	INVALID_INVITATION: "L'invitation n'est pas valide ou a expiré",
	NOT_ALLOWED_TO_MANAGE_WAITLIST:
		"Vous n'êtes pas autorisé à gérer la liste d'attente",
	// Audit log plugin
	NOT_ALLOWED_TO_READ_AUDIT_LOG:
		"Vous n'êtes pas autorisé à lire ces entrées du journal d'audit",
	// Passkey plugin
	ORIGIN_NOT_CONFIGURED:
		"L'origine des clés d'accès n'est pas configurée. Définissez l'option `origin` du plugin de clés d'accès ou configurez `baseURL`.",
	CHALLENGE_NOT_FOUND: "Challenge non trouvé",
	SIGN_IN_DISABLED: "La connexion avec une clé d'accès seule est désactivée",
	SETUP_NOT_STARTED:
		"Aucune configuration de la double authentification par clé d'accès n'est en attente de finalisation.",
	USER_VERIFICATION_REQUIRED:
		"La double authentification est activée pour ce compte. Connectez-vous avec votre mot de passe, ou avec une clé d'accès qui vérifie votre code PIN, votre empreinte digitale ou votre visage.",
	PASSKEY_REMOVAL_PENDING:
		"Une clé d'accès de ce compte est en cours de suppression, et la base de données ne l'a pas confirmée. Elle ne compte plus comme clé d'accès du compte. Demandez à nouveau cette suppression ; aucune autre clé d'accès ne peut être supprimée tant qu'elle n'est pas terminée.",
	PASSKEY_NOT_REMOVED:
		"La clé d'accès n'a pas pu être supprimée. Rien n'a été modifié.",
	ONLY_SECOND_FACTOR:
		"Cette clé d'accès est le seul second facteur du compte. Ajoutez-en un autre, ou désactivez la double authentification, avant de la supprimer.",
	YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY:
		"Vous n'êtes pas autorisé à enregistrer cette clé d'accès",
	FAILED_TO_VERIFY_REGISTRATION: "Échec de la vérification de l'enregistrement",
	PASSKEY_NOT_FOUND: "Clé d'accès non trouvée",
	AUTHENTICATION_FAILED: "Échec de l'authentification",
	UNABLE_TO_CREATE_SESSION: "Impossible de créer la session",
	FAILED_TO_UPDATE_PASSKEY: "Échec de la mise à jour de la clé d'accès",
	PREVIOUSLY_REGISTERED: "Déjà enregistrée",
	REGISTRATION_CANCELLED: "Enregistrement annulé",
	AUTH_CANCELLED: "Authentification annulée",
	UNKNOWN_ERROR: "Une erreur s'est produite",
	SESSION_REQUIRED:
		"L'enregistrement d'une clé d'accès nécessite une session authentifiée",
	RESOLVE_USER_REQUIRED:
		"L'enregistrement d'une clé d'accès nécessite soit une session authentifiée, soit un callback resolveUser lorsque requireSession est false",
	RESOLVED_USER_INVALID: "L'utilisateur résolu est invalide",
	// Anonymous plugin
	INVALID_EMAIL_FORMAT:
		"L'adresse e-mail n'a pas été générée dans un format valide",
	COULD_NOT_CREATE_SESSION: "Impossible de créer la session",
	ANONYMOUS_USERS_CANNOT_SIGN_IN_AGAIN_ANONYMOUSLY:
		"Les utilisateurs anonymes ne peuvent pas se reconnecter anonymement",
	FAILED_TO_DELETE_ANONYMOUS_USER:
		"Échec de la suppression de l'utilisateur anonyme",
	FAILED_TO_DELETE_ANONYMOUS_USER_SESSIONS:
		"Échec de la suppression des sessions de l'utilisateur anonyme",
	USER_IS_NOT_ANONYMOUS: "L'utilisateur n'est pas anonyme",
	DELETE_ANONYMOUS_USER_DISABLED:
		"La suppression des utilisateurs anonymes est désactivée",
	// Multi-session plugin
	INVALID_SESSION_TOKEN: "Jeton de session invalide",
	// Generic OAuth plugin
	INVALID_OAUTH_CONFIGURATION: "Configuration OAuth invalide",
	TOKEN_URL_NOT_FOUND:
		"Configuration OAuth invalide. URL du jeton non trouvée.",
	PUSHED_AUTHORIZATION_REQUEST_FAILED:
		"La demande d'autorisation poussée a échoué",
	USER_INFO_SUBJECT_MISMATCH:
		"La réponse UserInfo et le jeton d'identité désignent des utilisateurs différents",
	// Device authorization plugin
	INVALID_DEVICE_CODE: "Code d'appareil invalide",
	EXPIRED_DEVICE_CODE: "Le code d'appareil a expiré",
	EXPIRED_USER_CODE: "Le code utilisateur a expiré",
	AUTHORIZATION_PENDING: "Autorisation en attente",
	ACCESS_DENIED: "Accès refusé",
	INVALID_USER_CODE: "Code utilisateur invalide",
	DEVICE_CODE_ALREADY_PROCESSED: "Code d'appareil déjà traité",
	DEVICE_CODE_NOT_CLAIMED:
		"Le code d'appareil n'a pas été revendiqué par une session de vérification ; appelez `GET /device` avec le `user_code` en étant connecté avant d'approuver ou de refuser",
	POLLING_TOO_FREQUENTLY: "Interrogations trop fréquentes",
	INVALID_DEVICE_CODE_STATUS: "Statut du code d'appareil invalide",
	AUTHENTICATION_REQUIRED: "Authentification requise",
	// Captcha plugin
	VERIFICATION_FAILED: "Échec de la vérification du captcha",
	MISSING_RESPONSE: "Réponse CAPTCHA manquante",
	// OAuth popup plugin
	POPUP_SIGN_IN_FAILED: "Échec de la connexion par fenêtre pop-up",
	POPUP_BLOCKED:
		"La fenêtre pop-up de connexion a été bloquée par le navigateur",
	POPUP_CLOSED:
		"La fenêtre pop-up de connexion a été fermée avant la fin de la connexion",
	POPUP_TIMEOUT: "Le délai de la fenêtre pop-up de connexion a expiré",
	// Have I Been Pwned plugin
	PASSWORD_COMPROMISED:
		"Le mot de passe que vous avez saisi a été compromis. Veuillez choisir un autre mot de passe.",
	// API key plugin
	INVALID_METADATA_TYPE: "metadata doit être un objet ou undefined",
	REFILL_AMOUNT_AND_INTERVAL_REQUIRED:
		"refillAmount est requis lorsque refillInterval est fourni",
	REFILL_INTERVAL_AND_AMOUNT_REQUIRED:
		"refillInterval est requis lorsque refillAmount est fourni",
	USER_BANNED: "L'utilisateur est banni",
	UNAUTHORIZED_SESSION: "Session non autorisée ou invalide",
	KEY_NOT_FOUND: "Clé API non trouvée",
	KEY_DISABLED: "La clé API est désactivée",
	KEY_EXPIRED: "La clé API a expiré",
	USAGE_EXCEEDED: "La clé API a atteint sa limite d'utilisation",
	KEY_NOT_RECOVERABLE: "La clé API n'est pas récupérable",
	EXPIRES_IN_IS_TOO_SMALL:
		"expiresIn est inférieur à la valeur minimale prédéfinie.",
	EXPIRES_IN_IS_TOO_LARGE:
		"expiresIn est supérieur à la valeur maximale prédéfinie.",
	INVALID_REMAINING: "La valeur de remaining est trop grande ou trop petite.",
	INVALID_PREFIX_LENGTH:
		"La longueur du préfixe est trop grande ou trop petite.",
	INVALID_NAME_LENGTH: "La longueur du nom est trop grande ou trop petite.",
	METADATA_DISABLED: "metadata est désactivé.",
	RATE_LIMIT_EXCEEDED: "Limite de requêtes dépassée.",
	RATE_LIMITED: "Limite de requêtes dépassée.",
	NO_VALUES_TO_UPDATE: "Aucune valeur à mettre à jour.",
	KEY_DISABLED_EXPIRATION:
		"Les valeurs d'expiration personnalisées des clés sont désactivées.",
	INVALID_API_KEY: "Clé API invalide.",
	INVALID_USER_ID_FROM_API_KEY:
		"L'identifiant de l'utilisateur issu de la clé API est invalide.",
	INVALID_REFERENCE_ID_FROM_API_KEY:
		"L'identifiant de référence issu de la clé API est invalide.",
	INVALID_API_KEY_GETTER_RETURN_TYPE:
		"Le getter de clé API a renvoyé un type de clé invalide. Type string attendu.",
	SERVER_ONLY_PROPERTY:
		"La propriété que vous essayez de définir ne peut être définie que depuis l'instance d'authentification du serveur.",
	FAILED_TO_UPDATE_API_KEY: "Échec de la mise à jour de la clé API",
	NAME_REQUIRED: "Le nom de la clé API est requis.",
	ORGANIZATION_ID_REQUIRED:
		"L'ID de l'organisation est requis pour les clés API appartenant à une organisation.",
	USER_NOT_MEMBER_OF_ORGANIZATION:
		"Vous n'êtes pas membre de l'organisation propriétaire de cette clé API.",
	INSUFFICIENT_API_KEY_PERMISSIONS:
		"Vous n'êtes pas autorisé à effectuer cette action sur les clés API de l'organisation.",
	NO_DEFAULT_API_KEY_CONFIGURATION_FOUND:
		"Aucune configuration api-key par défaut trouvée.",
	ORGANIZATION_PLUGIN_REQUIRED:
		"Le plugin d'organisation est requis pour les clés API appartenant à une organisation. Veuillez installer et configurer le plugin d'organisation.",
	// CIBA plugin
	INVALID_SCOPE: "Le scope demandé doit inclure 'openid'",
	RESOURCE_DROPS_OPENID:
		"Les ressources demandées n'autorisent pas le scope 'openid'",
	UNAPPROVED_RESOURCE:
		"La ressource demandée n'a pas été approuvée pour cette demande",
	INVALID_BINDING_MESSAGE: "binding_message doit être du texte brut",
	UNKNOWN_USER_ID: "L'utilisateur identifié par le hint est introuvable",
	EXACTLY_ONE_HINT:
		"Exactement un parmi login_hint, id_token_hint ou login_hint_token est requis",
	UNSUPPORTED_HINT: "Seul login_hint est pris en charge",
	UNSUPPORTED_DELIVERY_MODE:
		"Le client n'est enregistré pour aucun mode de livraison pris en charge par ce serveur",
	NOTIFICATION_TOKEN_REQUIRED:
		"client_notification_token est requis pour la livraison ping",
	INVALID_AUTH_REQ_ID: "auth_req_id est invalide ou a déjà été utilisé",
	EXPIRED_AUTH_REQ_ID: "auth_req_id a expiré",
	UNKNOWN_REQUEST:
		"Cette demande de connexion est invalide, a expiré ou a été envoyée à un autre compte",
	SCOPE_NOT_REQUESTED:
		"Les scopes approuvés doivent figurer parmi les scopes demandés",
	INVALID_AUTHORIZATION_DETAILS:
		"authorization_details est mal formé, d'un type non pris en charge ou invalide pour son type",
	AUTHORIZATION_DETAILS_ON_POLL:
		"authorization_details n'est pas accepté lors de l'interrogation du point de terminaison de jeton",
	INVALID_ACTOR:
		"L'acteur de cette demande n'est pas un claim act RFC 8693 valide",
	UNSUPPORTED_ACR:
		"L'acr, ou \"0\" si aucun n'est indiqué, ne figure pas dans acrValuesSupported du fournisseur",
	// SSO plugin
	SINGLE_LOGOUT_NOT_ENABLED: "Single Logout n'est pas activé",
	INVALID_LOGOUT_RESPONSE: "LogoutResponse invalide",
	INVALID_LOGOUT_REQUEST: "LogoutRequest invalide",
	LOGOUT_FAILED_AT_IDP: "Échec de la déconnexion auprès de l'IdP",
	IDP_SLO_NOT_SUPPORTED:
		"L'IdP ne prend pas en charge le Single Logout Service",
	SAML_PROVIDER_NOT_FOUND: "Fournisseur SAML non trouvé",
	CERT_SOURCE_MISSING:
		"samlConfig nécessite soit un certificat de signature (cert ou idpMetadata.cert), soit un document XML idpMetadata.metadata.",
	// SSO: provider registration and domain verification
	DOMAIN_VERIFIED: "Le domaine a déjà été vérifié",
	IDENTIFIER_TOO_LONG:
		"L'identifiant de vérification dépasse la limite de 63 caractères d'un label DNS",
	NO_PENDING_VERIFICATION: "Aucune vérification de domaine n'est en attente",
	DOMAIN_VERIFICATION_FAILED:
		"Impossible de vérifier la propriété du domaine. Réessayez plus tard",
	INVALID_DOMAIN: "Domaine invalide",
	SSO_PROVIDER_CHANGED:
		"Le fournisseur SSO a changé pendant le traitement de la demande. Rechargez le fournisseur et réessayez",
	SSO_PROVIDER_MUTATION_REJECTED:
		"La modification du fournisseur SSO n'est pas autorisée",
	SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH:
		"Les métadonnées du fournisseur de services SAML doivent exiger des assertions signées",
	SAML_INVALID_SP_METADATA:
		"Métadonnées du fournisseur de services SAML invalides",
	// SSO: managing a provider, and what a callback sends on as `error=`
	SSO_PROVIDER_REGISTRATION_DISABLED:
		"L'enregistrement de fournisseurs SSO est désactivé",
	SSO_PROVIDER_LIMIT_REACHED:
		"Vous avez atteint le nombre maximal de fournisseurs SSO",
	SSO_NOT_AN_ORGANIZATION_MEMBER: "Vous n'êtes pas membre de l'organisation",
	SSO_ORGANIZATION_ADMIN_REQUIRED:
		"Vous devez être propriétaire ou administrateur de l'organisation pour enregistrer des fournisseurs SSO",
	SSO_PROVIDER_ID_RESERVED:
		"Cet identifiant de fournisseur est réservé et ne peut pas être utilisé pour un fournisseur SSO",
	SSO_PROVIDER_ALREADY_EXISTS:
		"Un fournisseur SSO avec cet identifiant existe déjà",
	SSO_PROVIDER_NOT_FOUND: "Fournisseur SSO non trouvé",
	SSO_DOMAIN_NOT_VERIFIED: "Le domaine du fournisseur n'a pas été vérifié",
	SSO_INVALID_PROVIDER: "Fournisseur SSO invalide",
	SSO_PROVIDER_PRIVATE_ADDRESS:
		"Ce fournisseur SSO se trouve sur un réseau privé et ne peut pas être utilisé",
	SSO_PROVIDER_ORIGIN_NOT_ALLOWED:
		"Ce fournisseur SSO a une adresse qui ne figure pas dans la liste des adresses autorisées",
	SSO_PROVIDER_ACCESS_DENIED: "Vous n'avez pas accès à ce fournisseur",
	SSO_PROVIDER_HAS_LINKED_ACCOUNTS:
		"Impossible de modifier les champs d'identité du fournisseur SSO tant que des comptes y sont liés",
	MISSING_USER_INFO:
		"Le fournisseur d'identité n'a envoyé ni identifiant d'utilisateur ni adresse e-mail",
	SSO_PROFILE_MAPPING_FAILED: "Impossible de faire correspondre le profil SSO",
	SSO_USER_RESOLUTION_FAILED: "Impossible de déterminer l'utilisateur SSO",
	// SIWE plugin
	SIWE_INVALID_NONCE:
		"SIWE getNonce doit renvoyer un nonce ERC-4361 : 8 à 250 caractères alphanumériques.",
	UNAUTHORIZED_SIWE_MESSAGE_MISMATCH:
		"Non autorisé : le message SIWE ne correspond pas au nonce, au domaine, à l'adresse ou à l'ID de chaîne attendus",
	UNAUTHORIZED_INVALID_OR_EXPIRED_NONCE:
		"Non autorisé : nonce invalide ou expiré",
	UNAUTHORIZED_SIWE_MESSAGE_EXPIRED: "Non autorisé : le message SIWE a expiré",
	UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID:
		"Non autorisé : le message SIWE n'est pas encore valide",
	// DBSC plugin
	INVALID_REGISTRATION: "Enregistrement de session liée à l'appareil invalide",
	SESSION_ALREADY_BOUND: "La session est déjà liée à un appareil",
	// OpsisID plugin
	OPSISID_UNAVAILABLE: "OpsisID est injoignable ou a refusé la requête",
	WEBHOOK_NOT_CONFIGURED: "Aucun secret de webhook OpsisID n'est configuré",
	INVALID_WEBHOOK_SIGNATURE: "La signature du webhook OpsisID est invalide",
	// Agent auth plugin
	INVALID_REQUEST:
		"Requête mal formée, champs obligatoires manquants ou types de paramètres invalides",
	INVALID_JWT:
		"Le JWT est invalide, a expiré ou la vérification de sa signature a échoué",
	AGENT_REVOKED: "L'agent a été révoqué",
	GRANT_REVOKED: "L'autorisation de la capacité a été révoquée",
	AGENT_EXPIRED: "La session de l'agent a expiré",
	ABSOLUTE_LIFETIME_EXCEEDED: "La durée de vie absolue de l'agent est écoulée",
	AGENT_PENDING: "L'agent est toujours en attente d'approbation",
	AGENT_REJECTED: "L'enregistrement de l'agent a été refusé",
	AGENT_CLAIMED: "L'agent a été revendiqué et n'est plus actif",
	AGENT_NOT_EXPIRED: "L'agent n'est pas dans un état expiré",
	HOST_REVOKED: "L'hôte a été révoqué",
	HOST_PENDING: "L'hôte est toujours en attente d'approbation",
	UNAUTHORIZED: "Vous n'êtes pas autorisé à effectuer cette action",
	INTERNAL_ERROR: "Le serveur n'a pas pu traiter la requête",
	UNSUPPORTED_MODE: "Le mode demandé n'est pas pris en charge par ce serveur",
	UNSUPPORTED_ALGORITHM:
		"L'algorithme de la clé ne fait pas partie de ceux pris en charge par le serveur",
	INVALID_CAPABILITIES:
		"Un ou plusieurs noms de capacités demandés n'existent pas ou sont bloqués",
	AGENT_EXISTS: "Un agent avec cette clé publique est déjà enregistré",
	ALREADY_GRANTED: "Toutes les capacités demandées sont déjà accordées",
	CAPABILITY_NOT_GRANTED:
		"L'agent n'a pas d'autorisation active pour cette capacité",
	LIMIT_EXCEEDED:
		"La requête dépasse les limites de l'agent pour cette capacité",
	CAPABILITY_BLOCKED:
		"Une ou plusieurs capacités demandées sont bloquées par la politique du serveur",
	AGENT_NOT_FOUND: "Agent non trouvé",
	HOST_NOT_FOUND: "Hôte non trouvé",
	INVALID_PUBLIC_KEY: "La clé publique est invalide ou mal formée",
	JWT_REPLAY: "Ce JWT a déjà été utilisé",
	REQUEST_BINDING_MISMATCH: "La liaison de la requête ne correspond pas au JWT",
	HOST_EXPIRED: "L'hôte a expiré",
	HOST_ALREADY_LINKED: "L'hôte est déjà lié à un autre utilisateur",
	HOST_KEY_PROOF_REQUIRED:
		"Ce point de terminaison exige une preuve de clé d'hôte (un host-key-proof+jwt signé par la clé) pour enregistrer une clé d'hôte. Mettez à jour @entro-auth/agent et @entro-auth/agent-cli, qui l'envoient.",
	HOST_KEY_PROOF_INVALID:
		"La preuve de clé d'hôte est invalide, expirée, rejouée ou n'est pas liée à cette requête",
	HOST_NOT_PENDING_ENROLLMENT: "L'hôte n'est pas en attente d'inscription",
	DYNAMIC_HOST_REGISTRATION_DISABLED:
		"L'enregistrement dynamique des hôtes est désactivé. Activez-le en passant `allowDynamicHostRegistration: true` à `agentAuth({...})`, ou préinscrivez votre hôte avec `POST /host/create` + `POST /host/enroll`. Consultez https://entroauth.com/docs/plugins/agent-auth",
	ENROLLMENT_TOKEN_INVALID: "Le jeton d'inscription est invalide",
	ENROLLMENT_TOKEN_EXPIRED: "Le jeton d'inscription a expiré",
	CAPABILITY_REQUEST_NOT_FOUND: "Demande de capacité non trouvée",
	CAPABILITY_REQUEST_ALREADY_RESOLVED:
		"La demande de capacité a déjà été traitée",
	CAPABILITY_REQUEST_OWNER_MISMATCH:
		"La demande de capacité n'appartient pas à cet utilisateur",
	FRESH_SESSION_REQUIRED:
		"Cette opération nécessite une session d'authentification récente. Veuillez vous réauthentifier et réessayer.",
	CAPABILITY_DENIED: "La demande de capacité a été refusée",
	AGENT_LIMIT_REACHED:
		"Le nombre maximal d'agents actifs par utilisateur est atteint",
	AUTONOMOUS_OWNER_REQUIRED:
		"Les agents autonomes nécessitent qu'un propriétaire soit déterminé",
	CIBA_NOT_FOUND: "Demande d'authentification CIBA non trouvée",
	CIBA_EXPIRED: "La demande d'authentification CIBA a expiré",
	CIBA_ALREADY_RESOLVED:
		"La demande d'authentification CIBA a déjà été traitée",
	CIBA_SLOW_DOWN: "Interrogations trop fréquentes, veuillez ralentir",
	UNKNOWN_CAPABILITIES:
		"Un ou plusieurs noms de capacités ne sont pas reconnus",
	CAPABILITY_NOT_FOUND: "La capacité n'existe pas",
	AUTH_REQUIRED_FOR_CAPABILITIES:
		"Ce serveur exige une authentification pour lister les capacités. Connectez d'abord un agent, puis réessayez avec le JWT de l'agent.",
	CONSTRAINT_VIOLATED:
		"Une ou plusieurs contraintes de capacité n'ont pas été respectées",
	EXECUTE_NOT_CONFIGURED:
		"Le serveur n'a pas configuré de gestionnaire d'exécution des capacités",
	UNKNOWN_CONSTRAINT_OPERATOR:
		"La contrainte contient un opérateur non reconnu",
	APPROVAL_EXPIRED: "La demande d'approbation a expiré",
	WEBAUTHN_NOT_ENROLLED:
		"Aucune clé d'accès enregistrée. Enregistrez une clé d'accès avant d'approuver des capacités qui exigent une preuve de présence physique.",
	WEBAUTHN_REQUIRED:
		"Cette approbation exige une preuve de présence physique. Relevez le défi WebAuthn.",
	WEBAUTHN_VERIFICATION_FAILED: "Échec de la vérification WebAuthn",

	// SAML identity provider plugin
	UNKNOWN_SERVICE_PROVIDER: "Fournisseur de services SAML inconnu",
	ACS_URL_NOT_ALLOWED:
		"L'AssertionConsumerServiceURL n'est pas enregistrée pour ce fournisseur de services",
	IDP_INITIATED_NOT_ALLOWED:
		"Cette application n'accepte pas les connexions lancées depuis le fournisseur d'identité",
	INVALID_SAML_REQUEST: "Requête SAML non valide",
	UNSIGNED_SAML_REQUEST:
		"Ce fournisseur de services exige des AuthnRequests signés",
	DUPLICATE_REQUEST_ID: "Cet AuthnRequest a déjà été traité",
	RELAY_STATE_TOO_LONG: "RelayState dépasse la longueur autorisée",
	PENDING_REQUEST_NOT_FOUND:
		"La demande de connexion SAML a expiré ou a déjà été utilisée",
	ACCOUNT_INACTIVE: "Votre compte n'est pas actif",
	SESSION_NOT_ALLOWED:
		"Ce type de session ne peut pas servir à se connecter à d'autres applications",
	REAUTHENTICATION_REQUIRED:
		"Cette application exige que vous vous reconnectiez",
	LOGOUT_NOT_SUPPORTED:
		"Cette application n'est pas configurée pour la déconnexion unique",
	LOGOUT_STATE_NOT_FOUND: "La déconnexion a expiré ou est déjà terminée",
	INVALID_RETURN_TO:
		"L'adresse de retour après la déconnexion n'est pas autorisée",
	REGISTRY_NOT_ALLOWED:
		"Vous n'êtes pas autorisé à gérer les fournisseurs de services SAML",
	INVALID_SERVICE_PROVIDER:
		"Configuration du fournisseur de services non valide",
	SERVICE_PROVIDER_EXISTS:
		"Un fournisseur de services avec cet id ou cet entity ID existe déjà",
	SERVICE_PROVIDER_NOT_FOUND: "Fournisseur de services introuvable",
	SERVICE_PROVIDER_IN_CODE:
		"Ce fournisseur de services est défini dans le code et ne peut pas être géré ici",
	INVALID_TENANT: "Locataire non valide",
	TENANT_EXISTS:
		"Cette organisation est déjà un locataire, ou la clé de locataire est déjà prise",
	TENANT_NOT_FOUND: "Locataire introuvable",
	TENANT_HAS_SERVICE_PROVIDERS:
		"Ce locataire a encore des fournisseurs de services ; supprimez-les d'abord",
	TENANT_KEY_RETIRED:
		"Cette clé de locataire appartenait à un locataire supprimé et ne peut pas être réutilisée",
	INVALID_TENANT_SIGNING_KEY: "Clé de signature non valide",
	TENANT_SIGNING_KEY_EXISTS:
		"Ce locataire a déjà une prochaine clé de signature ; activez-la d'abord",
	TENANT_SIGNING_KEY_NOT_FOUND:
		"Ce locataire n'a aucune clé de signature dans cet état",
	TENANT_SIGNING_KEY_TOO_NEW:
		"La prochaine clé de signature n'est pas publiée depuis assez longtemps pour être activée",
	INVALID_SIGNING_KEY: "Clé de signature non valide",
	SIGNING_KEY_EXISTS:
		"Il existe déjà une prochaine clé de signature ; activez-la d'abord",
	SIGNING_KEY_NOT_FOUND: "Il n'y a aucune clé de signature dans cet état",
	SIGNING_KEY_TOO_NEW:
		"La prochaine clé de signature n'est pas publiée depuis assez longtemps pour être activée",
};

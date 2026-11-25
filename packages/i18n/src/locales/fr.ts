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
	SECOND_FACTOR_REQUIRED:
		"La double authentification est activée pour ce compte. Veuillez plutôt confirmer avec un code de la seconde étape.",
};

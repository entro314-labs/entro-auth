import type { TranslationDictionary } from "../types";

/**
 * Spanish translations
 */
export const es: TranslationDictionary = {
	USER_NOT_FOUND: "Usuario no encontrado",
	FAILED_TO_CREATE_USER: "Error al crear el usuario",
	FAILED_TO_CREATE_SESSION: "Error al crear la sesión",
	FAILED_TO_UPDATE_USER: "Error al actualizar el usuario",
	FAILED_TO_DELETE_USER: "Error al eliminar el usuario",
	FAILED_TO_GET_SESSION: "Error al obtener la sesión",
	INVALID_PASSWORD: "Contraseña inválida",
	INVALID_EMAIL: "Correo electrónico inválido",
	INVALID_EMAIL_OR_PASSWORD: "Correo electrónico o contraseña inválidos",
	INVALID_USER: "Usuario inválido",
	SOCIAL_ACCOUNT_ALREADY_LINKED: "La cuenta social ya está vinculada",
	PROVIDER_NOT_FOUND: "Proveedor no encontrado",
	INVALID_TOKEN: "Token inválido",
	TOKEN_EXPIRED: "Token expirado",
	FAILED_TO_GET_USER_INFO: "Error al obtener la información del usuario",
	USER_EMAIL_NOT_FOUND: "Correo electrónico del usuario no encontrado",
	EMAIL_NOT_VERIFIED: "Correo electrónico no verificado",
	PASSWORD_TOO_SHORT: "Contraseña demasiado corta",
	PASSWORD_TOO_LONG: "Contraseña demasiado larga",
	USER_ALREADY_EXISTS: "El usuario ya existe",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
		"El usuario ya existe. Usa otro correo electrónico.",
	EMAIL_CAN_NOT_BE_UPDATED: "El correo electrónico no puede actualizarse",
	CREDENTIAL_ACCOUNT_NOT_FOUND: "Cuenta de credenciales no encontrada",
	SESSION_EXPIRED:
		"Sesión expirada. Vuelve a autenticarte para realizar esta acción.",
	FAILED_TO_UNLINK_LAST_ACCOUNT: "No puedes desvincular tu última cuenta",
	ACCOUNT_NOT_FOUND: "Cuenta no encontrada",
	USER_ALREADY_HAS_PASSWORD:
		"El usuario ya tiene una contraseña. Proporciónala para eliminar la cuenta.",
	VERIFICATION_EMAIL_NOT_ENABLED:
		"El correo de verificación no está habilitado",
	EMAIL_ALREADY_VERIFIED: "El correo electrónico ya está verificado",
	EMAIL_MISMATCH: "Los correos electrónicos no coinciden",
	SESSION_NOT_FRESH: "La sesión no es reciente",
	LINKED_ACCOUNT_ALREADY_EXISTS: "La cuenta vinculada ya existe",
	VALIDATION_ERROR: "Error de validación",
	MISSING_FIELD: "Este campo es requerido",
	PASSWORD_ALREADY_SET: "El usuario ya tiene una contraseña establecida",
	// Email OTP plugin
	OTP_EXPIRED: "El código ha caducado",
	INVALID_OTP: "El código no es válido",
	TOO_MANY_ATTEMPTS: "Demasiados intentos",
	SEND_VERIFICATION_NOT_IMPLEMENTED:
		"El envío de correos de verificación no está configurado",
	INVALID_OTP_TYPE: "Tipo de código no válido",
	OTP_IS_HASHED:
		"El código se guarda cifrado con hash y no se puede devolver en texto plano",
	CHANGE_EMAIL_WITH_OTP_DISABLED:
		"El cambio de correo electrónico con código está desactivado",
	EMAIL_IS_THE_SAME: "El correo electrónico es el mismo",
	CURRENT_EMAIL_OTP_REQUIRED:
		"Se necesita un código para verificar el correo electrónico actual",
	EMAIL_ALREADY_IN_USE: "El correo electrónico ya está en uso",
	OTP_VERIFICATION_FAILED: "No se pudo verificar el código",
	// Two-factor plugin
	OTP_NOT_ENABLED: "Los códigos de un solo uso no están activados",
	OTP_NOT_CONFIGURED: "Los códigos de un solo uso no están disponibles",
	OTP_HAS_EXPIRED: "El código ha caducado",
	TOTP_NOT_ENABLED: "La aplicación de autenticación no está activada",
	TOTP_ALREADY_ENABLED: "La aplicación de autenticación ya está activada",
	TOTP_NOT_CONFIGURED: "La aplicación de autenticación no está disponible",
	PASSKEY_NOT_CONFIGURED:
		"Las llaves de acceso no están disponibles como segundo factor",
	PASSKEY_NOT_REGISTERED: "Registra primero una llave de acceso",
	SETUP_ALREADY_STARTED:
		"Se inició otra configuración de la verificación en dos pasos al mismo tiempo. Empieza de nuevo.",
	SECOND_FACTOR_CHANGE_IN_PROGRESS:
		"Otro cambio en las llaves de acceso o en la verificación en dos pasos de esta cuenta aún no ha terminado. Inténtalo de nuevo.",
	SECOND_FACTOR_CHANGE_TIMED_OUT:
		"Este cambio en la verificación en dos pasos tardó demasiado y se detuvo. Comprueba si está activada y vuelve a empezar.",
	TWO_FACTOR_NOT_ENABLED: "La verificación en dos pasos no está activada",
	BACKUP_CODES_NOT_ENABLED: "Los códigos de respaldo no están activados",
	INVALID_BACKUP_CODE: "El código de respaldo no es válido",
	INVALID_CODE: "El código no es válido",
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE:
		"Demasiados intentos. Solicita un código nuevo.",
	ACCOUNT_TEMPORARILY_LOCKED:
		"Demasiados intentos fallidos. Tu cuenta está bloqueada temporalmente. Inténtalo de nuevo más tarde.",
	INVALID_TWO_FACTOR_COOKIE:
		"El paso de inicio de sesión ya no es válido. Vuelve a iniciar sesión.",
	SECOND_FACTOR_REQUIRED:
		"Esta cuenta tiene activada la verificación en dos pasos. Confirma con un código del segundo paso.",
};

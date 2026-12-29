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
	ID_TOKEN_NOT_SUPPORTED: "id_token no admitido",
	INVALID_ID_TOKEN_NONCE: "Nonce de id_token ausente, caducado o desconocido",
	ID_TOKEN_NONCE_NOT_ENABLED:
		"Los nonces de id_token emitidos no están habilitados para este proveedor",
	CHANGE_EMAIL_DISABLED: "El cambio de correo electrónico está desactivado",
	CROSS_SITE_NAVIGATION_LOGIN_BLOCKED:
		"Inicio de sesión por navegación entre sitios bloqueado. Esta solicitud parece ser un ataque CSRF.",
	INVALID_ORIGIN: "Origen inválido",
	INVALID_CALLBACK_URL: "callbackURL inválido",
	INVALID_REDIRECT_URL: "redirectURL inválido",
	INVALID_ERROR_CALLBACK_URL: "errorCallbackURL inválido",
	INVALID_NEW_USER_CALLBACK_URL: "newUserCallbackURL inválido",
	MISSING_OR_NULL_ORIGIN: "Origin ausente o null",
	CALLBACK_URL_REQUIRED: "callbackURL es requerido",
	FAILED_TO_CREATE_VERIFICATION: "No se pudo crear la verificación",
	FIELD_NOT_ALLOWED: "No se permite establecer este campo",
	ASYNC_VALIDATION_NOT_SUPPORTED: "La validación asíncrona no se admite",
	METHOD_NOT_ALLOWED_DEFER_SESSION_REQUIRED:
		"El método POST requiere que deferSessionRefresh esté habilitado en la configuración de sesión",
	BODY_MUST_BE_AN_OBJECT: "El cuerpo debe ser un objeto",
	TOO_MANY_REQUESTS: "Demasiadas solicitudes. Inténtalo de nuevo más tarde.",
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
	FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE:
		"No se pudo invalidar el desafío de dos factores",
	SECOND_FACTOR_REQUIRED:
		"Esta cuenta tiene activada la verificación en dos pasos. Confirma con un código del segundo paso.",
	PROVIDER_NOT_LINKED:
		"Este método de inicio de sesión no está vinculado a la cuenta. Inicia sesión de otra forma y vincúlalo después desde tu cuenta.",
	// Organization plugin
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION:
		"No tienes permiso para crear una nueva organización",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS:
		"Has alcanzado el número máximo de organizaciones",
	ORGANIZATION_ALREADY_EXISTS: "La organización ya existe",
	ORGANIZATION_SLUG_ALREADY_TAKEN: "El slug de la organización ya está en uso",
	ORGANIZATION_NOT_FOUND: "Organización no encontrada",
	ORGANIZATION_DELETION_DISABLED:
		"La eliminación de organizaciones está deshabilitada",
	USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION:
		"El usuario no es miembro de la organización",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_ORGANIZATION:
		"No tienes permiso para actualizar esta organización",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_ORGANIZATION:
		"No tienes permiso para eliminar esta organización",
	NO_ACTIVE_ORGANIZATION: "No hay ninguna organización activa",
	USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION:
		"El usuario ya es miembro de esta organización",
	MEMBER_NOT_FOUND: "Miembro no encontrado",
	ROLE_NOT_FOUND: "Rol no encontrado",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM:
		"No tienes permiso para crear un nuevo equipo",
	TEAM_ALREADY_EXISTS: "El equipo ya existe",
	TEAM_NOT_FOUND: "Equipo no encontrado",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
		"No puedes abandonar la organización si eres el único propietario",
	YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION:
		"Eres el único propietario de una organización. Confirma que puede quedarse sin propietario antes de eliminar tu cuenta",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER:
		"No puedes dejar la organización sin un propietario",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER:
		"No tienes permiso para eliminar a este miembro",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION:
		"No tienes permiso para invitar usuarios a esta organización",
	USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
		"El usuario ya está invitado a esta organización",
	INVITATION_NOT_FOUND: "Invitación no encontrada",
	YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION:
		"No eres el destinatario de la invitación",
	EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
		"Se requiere verificar el correo electrónico antes de aceptar o rechazar la invitación",
	EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
		"Se requiere verificar el correo electrónico para ver o listar las invitaciones del correo electrónico de la sesión",
	YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION:
		"No tienes permiso para cancelar esta invitación",
	YOU_ARE_NOT_ALLOWED_TO_LIST_INVITATIONS:
		"No tienes permiso para listar las invitaciones de esta organización",
	INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION:
		"Quien envió la invitación ya no es miembro de la organización",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE:
		"No tienes permiso para invitar a un usuario con este rol",
	FAILED_TO_RETRIEVE_INVITATION: "Error al obtener la invitación",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS:
		"Has alcanzado el número máximo de equipos",
	UNABLE_TO_REMOVE_LAST_TEAM: "No se puede eliminar el último equipo",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER:
		"No tienes permiso para actualizar a este miembro",
	ORGANIZATION_MEMBERSHIP_LIMIT_REACHED:
		"Límite de miembros de la organización alcanzado",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION:
		"No tienes permiso para crear equipos en esta organización",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_TEAMS_IN_THIS_ORGANIZATION:
		"No tienes permiso para eliminar equipos en esta organización",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_TEAM:
		"No tienes permiso para actualizar este equipo",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_TEAM:
		"No tienes permiso para eliminar este equipo",
	INVITATION_LIMIT_REACHED: "Límite de invitaciones alcanzado",
	INVITATION_EMAIL_NOT_SENT:
		"No se pudo enviar el correo de invitación, así que no se invitó a nadie",
	TEAM_MEMBER_LIMIT_REACHED: "Límite de miembros del equipo alcanzado",
	USER_IS_NOT_A_MEMBER_OF_THE_TEAM: "El usuario no es miembro del equipo",
	YOU_CAN_NOT_ACCESS_THE_MEMBERS_OF_THIS_TEAM:
		"No tienes permiso para listar los miembros de este equipo",
	YOU_DO_NOT_HAVE_AN_ACTIVE_TEAM: "No tienes un equipo activo",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM_MEMBER:
		"No tienes permiso para crear un nuevo miembro",
	YOU_ARE_NOT_ALLOWED_TO_REMOVE_A_TEAM_MEMBER:
		"No tienes permiso para eliminar a un miembro del equipo",
	YOU_ARE_NOT_ALLOWED_TO_ACCESS_THIS_ORGANIZATION:
		"No tienes permiso para acceder a esta organización como propietario",
	YOU_ARE_NOT_A_MEMBER_OF_THIS_ORGANIZATION:
		"No eres miembro de esta organización",
	MISSING_AC_INSTANCE:
		"El control de acceso dinámico requiere una instancia ac predefinida en el plugin de autenticación del servidor. Consulta los registros del servidor para obtener más información",
	YOU_MUST_BE_IN_AN_ORGANIZATION_TO_CREATE_A_ROLE:
		"Debes pertenecer a una organización para crear un rol",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_ROLE: "No tienes permiso para crear un rol",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_A_ROLE:
		"No tienes permiso para actualizar un rol",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_A_ROLE:
		"No tienes permiso para eliminar un rol",
	YOU_ARE_NOT_ALLOWED_TO_READ_A_ROLE: "No tienes permiso para leer un rol",
	YOU_ARE_NOT_ALLOWED_TO_LIST_A_ROLE: "No tienes permiso para listar roles",
	YOU_ARE_NOT_ALLOWED_TO_GET_A_ROLE: "No tienes permiso para obtener un rol",
	TOO_MANY_ROLES: "Esta organización tiene demasiados roles",
	TOO_MANY_MEMBER_ROLES: "El miembro tiene demasiados roles asignados",
	PERMISSION_CHECK_LIMIT_EXCEEDED:
		"Se solicitaron demasiados permisos en una sola comprobación",
	INVALID_PERMISSION_REQUEST: "Solicitud de comprobación de permisos no válida",
	INVALID_RESOURCE: "El permiso proporcionado incluye un recurso inválido",
	ROLE_NAME_IS_ALREADY_TAKEN: "Ese nombre de rol ya está en uso",
	INVALID_ROLE_NAME: "El nombre del rol no es válido",
	CANNOT_DELETE_A_PRE_DEFINED_ROLE: "No se puede eliminar un rol predefinido",
	ROLE_IS_ASSIGNED_TO_MEMBERS:
		"No se puede eliminar un rol asignado a miembros. Reasigna primero los miembros a otro rol",
	INVALID_TEAM_ID: "El ID del equipo contiene un carácter reservado",
	// Admin plugin
	YOU_CANNOT_BAN_YOURSELF: "No puedes banearte a ti mismo",
	YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE:
		"No tienes permiso para cambiar el rol de los usuarios",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_USERS: "No tienes permiso para crear usuarios",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS: "No tienes permiso para listar usuarios",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS_SESSIONS:
		"No tienes permiso para listar las sesiones de los usuarios",
	YOU_ARE_NOT_ALLOWED_TO_BAN_USERS: "No tienes permiso para banear usuarios",
	YOU_ARE_NOT_ALLOWED_TO_IMPERSONATE_USERS:
		"No tienes permiso para suplantar a usuarios",
	YOU_ARE_NOT_ALLOWED_TO_REVOKE_USERS_SESSIONS:
		"No tienes permiso para revocar las sesiones de los usuarios",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_USERS:
		"No tienes permiso para eliminar usuarios",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PASSWORD:
		"No tienes permiso para establecer la contraseña de los usuarios",
	BANNED_USER: "Has sido baneado de esta aplicación",
	YOU_ARE_NOT_ALLOWED_TO_GET_USER: "No tienes permiso para obtener el usuario",
	NO_DATA_TO_UPDATE: "No hay datos que actualizar",
	TWO_FACTOR_CLAIM_CANNOT_BE_UPDATED:
		"El bloqueo de la verificación en dos pasos de una cuenta no se puede establecer",
	TWO_FACTOR_ENABLED_MUST_BE_A_BOOLEAN:
		"twoFactorEnabled debe ser true o false",
	TWO_FACTOR_NEEDS_A_SECOND_STEP:
		"Esta cuenta no tiene con qué completar un segundo paso. La verificación en dos pasos la activa la propia cuenta, o requiere códigos enviados o una llave de acceso.",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_USERS:
		"No tienes permiso para actualizar usuarios",
	YOU_CANNOT_REMOVE_YOURSELF: "No puedes eliminarte a ti mismo",
	YOU_ARE_NOT_ALLOWED_TO_SET_NON_EXISTENT_VALUE:
		"No tienes permiso para establecer un valor de rol inexistente",
	YOU_CANNOT_IMPERSONATE_ADMINS: "No puedes suplantar a administradores",
	INVALID_ROLE_TYPE: "Tipo de rol inválido",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_EMAIL:
		"No tienes permiso para actualizar el correo electrónico de los usuarios",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PHONE_NUMBER:
		"No tienes permiso para actualizar el número de teléfono de los usuarios",
	PASSWORD_CANNOT_BE_UPDATED_VIA_UPDATE_USER:
		"La contraseña no puede actualizarse mediante update-user. Usa en su lugar el endpoint set-user-password",
	USER_ID_CANNOT_BE_UPDATED: "El ID del usuario no puede actualizarse",
	// Phone number plugin
	INVALID_PHONE_NUMBER: "Número de teléfono inválido",
	PHONE_NUMBER_EXIST: "El número de teléfono ya existe",
	PHONE_NUMBER_NOT_EXIST: "El número de teléfono no está registrado",
	INVALID_PHONE_NUMBER_OR_PASSWORD: "Número de teléfono o contraseña inválidos",
	UNEXPECTED_ERROR: "Error inesperado",
	OTP_NOT_FOUND: "OTP no encontrado",
	PHONE_NUMBER_NOT_VERIFIED: "Número de teléfono no verificado",
	PHONE_NUMBER_PENDING_VERIFICATION:
		"El número de teléfono requiere una prueba de propiedad de la cuenta",
	PHONE_NUMBER_CANNOT_BE_UPDATED: "El número de teléfono no puede actualizarse",
	PHONE_NUMBER_CANNOT_BE_SET:
		"El número de teléfono solo puede establecerse verificándolo",
	SEND_OTP_NOT_IMPLEMENTED: "sendOTP no implementado",
	// Username plugin
	INVALID_USERNAME_OR_PASSWORD: "Nombre de usuario o contraseña inválidos",
	USERNAME_IS_ALREADY_TAKEN:
		"El nombre de usuario ya está en uso. Prueba con otro.",
	USERNAME_TOO_SHORT: "El nombre de usuario es demasiado corto",
	USERNAME_TOO_LONG: "El nombre de usuario es demasiado largo",
	INVALID_USERNAME: "El nombre de usuario es inválido",
	INVALID_DISPLAY_USERNAME: "El nombre de usuario para mostrar es inválido",
	USERNAME_IS_IMMUTABLE: "El nombre de usuario no puede actualizarse",
	// Waitlist plugin
	INVITATION_REQUIRED: "Se requiere una invitación para registrarse",
	INVALID_INVITATION: "La invitación no es válida o ha caducado",
	NOT_ALLOWED_TO_MANAGE_WAITLIST:
		"No tienes permiso para gestionar la lista de espera",
	// Audit log plugin
	NOT_ALLOWED_TO_READ_AUDIT_LOG:
		"No tienes permiso para leer estas entradas del registro de auditoría",
	// Passkey plugin
	ORIGIN_NOT_CONFIGURED:
		"El origen de las llaves de acceso no está configurado. Establece la opción `origin` del plugin de llaves de acceso o configura `baseURL`.",
	CHALLENGE_NOT_FOUND: "Desafío no encontrado",
	SIGN_IN_DISABLED:
		"El inicio de sesión solo con una llave de acceso está desactivado",
	SETUP_NOT_STARTED:
		"No hay ninguna configuración de la verificación en dos pasos con llave de acceso pendiente de completar.",
	USER_VERIFICATION_REQUIRED:
		"Esta cuenta tiene activada la verificación en dos pasos. Inicia sesión con tu contraseña, o con una llave de acceso que compruebe tu PIN, tu huella o tu rostro.",
	PASSKEY_REMOVAL_PENDING:
		"Se está eliminando una llave de acceso de esta cuenta y la base de datos no lo ha confirmado. Ya no cuenta como llave de acceso de la cuenta. Vuelve a solicitar esa eliminación; no se puede eliminar ninguna otra llave de acceso hasta que termine.",
	PASSKEY_NOT_REMOVED:
		"No se pudo eliminar la llave de acceso. No se ha cambiado nada.",
	ONLY_SECOND_FACTOR:
		"Esta llave de acceso es el único segundo factor de la cuenta. Añade otro, o desactiva la verificación en dos pasos, antes de eliminarla.",
	YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY:
		"No tienes permiso para registrar esta llave de acceso",
	FAILED_TO_VERIFY_REGISTRATION: "Error al verificar el registro",
	PASSKEY_NOT_FOUND: "Llave de acceso no encontrada",
	AUTHENTICATION_FAILED: "Error de autenticación",
	UNABLE_TO_CREATE_SESSION: "No se pudo crear la sesión",
	FAILED_TO_UPDATE_PASSKEY: "Error al actualizar la llave de acceso",
	PREVIOUSLY_REGISTERED: "Ya registrada",
	REGISTRATION_CANCELLED: "Registro cancelado",
	AUTH_CANCELLED: "Autenticación cancelada",
	UNKNOWN_ERROR: "Algo salió mal",
	SESSION_REQUIRED:
		"El registro de una llave de acceso requiere una sesión autenticada",
	RESOLVE_USER_REQUIRED:
		"El registro de una llave de acceso requiere una sesión autenticada o un callback resolveUser cuando requireSession es false",
	RESOLVED_USER_INVALID: "El usuario resuelto es inválido",
	// Anonymous plugin
	INVALID_EMAIL_FORMAT:
		"El correo electrónico no se generó en un formato válido",
	COULD_NOT_CREATE_SESSION: "No se pudo crear la sesión",
	ANONYMOUS_USERS_CANNOT_SIGN_IN_AGAIN_ANONYMOUSLY:
		"Los usuarios anónimos no pueden volver a iniciar sesión de forma anónima",
	FAILED_TO_DELETE_ANONYMOUS_USER: "Error al eliminar el usuario anónimo",
	FAILED_TO_DELETE_ANONYMOUS_USER_SESSIONS:
		"Error al eliminar las sesiones del usuario anónimo",
	USER_IS_NOT_ANONYMOUS: "El usuario no es anónimo",
	DELETE_ANONYMOUS_USER_DISABLED:
		"La eliminación de usuarios anónimos está desactivada",
	// Multi-session plugin
	INVALID_SESSION_TOKEN: "Token de sesión inválido",
	// Generic OAuth plugin
	INVALID_OAUTH_CONFIGURATION: "Configuración de OAuth inválida",
	TOKEN_URL_NOT_FOUND:
		"Configuración de OAuth inválida. URL del token no encontrada.",
	PUSHED_AUTHORIZATION_REQUEST_FAILED:
		"La solicitud de autorización push ha fallado",
	USER_INFO_SUBJECT_MISMATCH:
		"La respuesta de UserInfo y el token de ID identifican a usuarios distintos",
	// Device authorization plugin
	INVALID_DEVICE_CODE: "Código de dispositivo inválido",
	EXPIRED_DEVICE_CODE: "El código de dispositivo ha caducado",
	EXPIRED_USER_CODE: "El código de usuario ha caducado",
	AUTHORIZATION_PENDING: "Autorización pendiente",
	ACCESS_DENIED: "Acceso denegado",
	INVALID_USER_CODE: "Código de usuario inválido",
	DEVICE_CODE_ALREADY_PROCESSED: "Código de dispositivo ya procesado",
	DEVICE_CODE_NOT_CLAIMED:
		"El código de dispositivo no ha sido reclamado por una sesión de verificación; llama a `GET /device` con el `user_code` con la sesión iniciada antes de aprobar o denegar",
	POLLING_TOO_FREQUENTLY: "Sondeo demasiado frecuente",
	INVALID_DEVICE_CODE_STATUS: "Estado del código de dispositivo inválido",
	AUTHENTICATION_REQUIRED: "Autenticación requerida",
	// Captcha plugin
	VERIFICATION_FAILED: "Error en la verificación del captcha",
	MISSING_RESPONSE: "Falta la respuesta del CAPTCHA",
	// OAuth popup plugin
	POPUP_SIGN_IN_FAILED: "Error al iniciar sesión mediante ventana emergente",
	POPUP_BLOCKED:
		"El navegador bloqueó la ventana emergente de inicio de sesión",
	POPUP_CLOSED:
		"La ventana emergente de inicio de sesión se cerró antes de completarse",
	POPUP_TIMEOUT:
		"La ventana emergente de inicio de sesión agotó el tiempo de espera",
	// Have I Been Pwned plugin
	PASSWORD_COMPROMISED:
		"La contraseña que has introducido ha sido comprometida. Elige una contraseña diferente.",
	// API key plugin
	INVALID_METADATA_TYPE: "metadata debe ser un objeto o undefined",
	REFILL_AMOUNT_AND_INTERVAL_REQUIRED:
		"refillAmount es requerido cuando se proporciona refillInterval",
	REFILL_INTERVAL_AND_AMOUNT_REQUIRED:
		"refillInterval es requerido cuando se proporciona refillAmount",
	USER_BANNED: "El usuario está baneado",
	UNAUTHORIZED_SESSION: "Sesión no autorizada o inválida",
	KEY_NOT_FOUND: "Clave de API no encontrada",
	KEY_DISABLED: "La clave de API está desactivada",
	KEY_EXPIRED: "La clave de API ha caducado",
	USAGE_EXCEEDED: "La clave de API ha alcanzado su límite de uso",
	KEY_NOT_RECOVERABLE: "La clave de API no se puede recuperar",
	EXPIRES_IN_IS_TOO_SMALL:
		"expiresIn es menor que el valor mínimo predefinido.",
	EXPIRES_IN_IS_TOO_LARGE:
		"expiresIn es mayor que el valor máximo predefinido.",
	INVALID_REMAINING:
		"El valor de remaining es demasiado grande o demasiado pequeño.",
	INVALID_PREFIX_LENGTH:
		"La longitud del prefijo es demasiado grande o demasiado pequeña.",
	INVALID_NAME_LENGTH:
		"La longitud del nombre es demasiado grande o demasiado pequeña.",
	METADATA_DISABLED: "metadata está desactivado.",
	RATE_LIMIT_EXCEEDED: "Límite de solicitudes superado.",
	RATE_LIMITED: "Límite de solicitudes superado.",
	NO_VALUES_TO_UPDATE: "No hay valores que actualizar.",
	KEY_DISABLED_EXPIRATION:
		"Los valores personalizados de caducidad de las claves están desactivados.",
	INVALID_API_KEY: "Clave de API inválida.",
	INVALID_USER_ID_FROM_API_KEY:
		"El ID de usuario obtenido de la clave de API es inválido.",
	INVALID_REFERENCE_ID_FROM_API_KEY:
		"El ID de referencia obtenido de la clave de API es inválido.",
	INVALID_API_KEY_GETTER_RETURN_TYPE:
		"El getter de la clave de API devolvió un tipo de clave inválido. Se esperaba string.",
	SERVER_ONLY_PROPERTY:
		"La propiedad que intentas establecer solo puede establecerse desde la instancia de autenticación del servidor.",
	FAILED_TO_UPDATE_API_KEY: "Error al actualizar la clave de API",
	NAME_REQUIRED: "El nombre de la clave de API es requerido.",
	ORGANIZATION_ID_REQUIRED:
		"El ID de la organización es requerido para las claves de API que pertenecen a una organización.",
	USER_NOT_MEMBER_OF_ORGANIZATION:
		"No eres miembro de la organización propietaria de esta clave de API.",
	INSUFFICIENT_API_KEY_PERMISSIONS:
		"No tienes permiso para realizar esta acción en las claves de API de la organización.",
	NO_DEFAULT_API_KEY_CONFIGURATION_FOUND:
		"No se encontró ninguna configuración predeterminada de api-key.",
	ORGANIZATION_PLUGIN_REQUIRED:
		"El plugin de organización es requerido para las claves de API que pertenecen a una organización. Instala y configura el plugin de organización.",
	// CIBA plugin
	INVALID_SCOPE: "El scope solicitado debe incluir 'openid'",
	RESOURCE_DROPS_OPENID:
		"Los recursos solicitados no permiten el scope 'openid'",
	UNAPPROVED_RESOURCE:
		"El recurso solicitado no fue aprobado para esta solicitud",
	INVALID_BINDING_MESSAGE: "binding_message debe ser texto plano",
	UNKNOWN_USER_ID: "No se pudo encontrar al usuario identificado por el hint",
	EXACTLY_ONE_HINT:
		"Se requiere exactamente uno de login_hint, id_token_hint o login_hint_token",
	UNSUPPORTED_HINT: "Solo se admite login_hint",
	UNSUPPORTED_DELIVERY_MODE:
		"El cliente no está registrado para ningún modo de entrega que este servidor admita",
	NOTIFICATION_TOKEN_REQUIRED:
		"client_notification_token es requerido para la entrega ping",
	INVALID_AUTH_REQ_ID: "auth_req_id es inválido o ya se ha utilizado",
	EXPIRED_AUTH_REQ_ID: "auth_req_id ha caducado",
	UNKNOWN_REQUEST:
		"Esta solicitud de inicio de sesión no es válida, ha caducado o se envió a otra cuenta",
	SCOPE_NOT_REQUESTED:
		"Los scopes aprobados deben estar entre los scopes solicitados",
	INVALID_AUTHORIZATION_DETAILS:
		"authorization_details tiene un formato incorrecto, es de un tipo no admitido o no es válido para su tipo",
	AUTHORIZATION_DETAILS_ON_POLL:
		"authorization_details no se acepta al sondear el endpoint de token",
	INVALID_ACTOR:
		"El actor de esta solicitud no es un claim act RFC 8693 válido",
	UNSUPPORTED_ACR:
		'El acr, o "0" cuando no se indica ninguno, no está en acrValuesSupported del proveedor',
	// SSO plugin
	SINGLE_LOGOUT_NOT_ENABLED: "Single Logout no está habilitado",
	INVALID_LOGOUT_RESPONSE: "LogoutResponse inválido",
	INVALID_LOGOUT_REQUEST: "LogoutRequest inválido",
	LOGOUT_FAILED_AT_IDP: "Error al cerrar sesión en el IdP",
	IDP_SLO_NOT_SUPPORTED: "El IdP no admite Single Logout Service",
	SAML_PROVIDER_NOT_FOUND: "Proveedor SAML no encontrado",
	CERT_SOURCE_MISSING:
		"samlConfig requiere un certificado de firma (cert o idpMetadata.cert) o un documento XML idpMetadata.metadata.",
	// SSO: provider registration and domain verification
	DOMAIN_VERIFIED: "El dominio ya ha sido verificado",
	IDENTIFIER_TOO_LONG:
		"El identificador de verificación supera el límite de 63 caracteres de una etiqueta DNS",
	NO_PENDING_VERIFICATION: "No hay ninguna verificación de dominio pendiente",
	DOMAIN_VERIFICATION_FAILED:
		"No se pudo verificar la propiedad del dominio. Inténtalo de nuevo más tarde",
	INVALID_DOMAIN: "Dominio inválido",
	SSO_PROVIDER_CHANGED:
		"El proveedor de SSO cambió mientras la solicitud estaba en curso. Vuelve a cargar el proveedor e inténtalo de nuevo",
	SSO_PROVIDER_MUTATION_REJECTED: "No se permite modificar el proveedor de SSO",
	SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH:
		"Los metadatos del proveedor de servicios SAML deben exigir aserciones firmadas",
	SAML_INVALID_SP_METADATA:
		"Metadatos del proveedor de servicios SAML inválidos",
	// SSO: managing a provider, and what a callback sends on as `error=`
	SSO_PROVIDER_REGISTRATION_DISABLED:
		"El registro de proveedores de SSO está desactivado",
	SSO_PROVIDER_LIMIT_REACHED:
		"Has alcanzado el número máximo de proveedores de SSO",
	SSO_NOT_AN_ORGANIZATION_MEMBER: "No eres miembro de la organización",
	SSO_ORGANIZATION_ADMIN_REQUIRED:
		"Debes ser propietario o administrador de la organización para registrar proveedores de SSO",
	SSO_PROVIDER_ID_RESERVED:
		"Este identificador de proveedor está reservado y no puede usarse para un proveedor de SSO",
	SSO_PROVIDER_ALREADY_EXISTS:
		"Ya existe un proveedor de SSO con este identificador",
	SSO_PROVIDER_NOT_FOUND: "Proveedor de SSO no encontrado",
	SSO_DOMAIN_NOT_VERIFIED: "El dominio del proveedor no ha sido verificado",
	SSO_INVALID_PROVIDER: "Proveedor de SSO inválido",
	SSO_PROVIDER_PRIVATE_ADDRESS:
		"Este proveedor de SSO está en una red privada y no se puede usar",
	SSO_PROVIDER_ORIGIN_NOT_ALLOWED:
		"Este proveedor de SSO tiene una dirección que no está en la lista de direcciones permitidas",
	SSO_PROVIDER_ACCESS_DENIED: "No tienes acceso a este proveedor",
	SSO_PROVIDER_HAS_LINKED_ACCOUNTS:
		"No se pueden cambiar los campos de identidad del proveedor de SSO mientras existan cuentas vinculadas",
	MISSING_USER_INFO:
		"El proveedor de identidad no envió un identificador de usuario ni una dirección de correo electrónico",
	SSO_PROFILE_MAPPING_FAILED: "No se pudo asignar el perfil de SSO",
	SSO_USER_RESOLUTION_FAILED: "No se pudo determinar el usuario de SSO",
	// SIWE plugin
	SIWE_INVALID_NONCE:
		"SIWE getNonce debe devolver un nonce ERC-4361: de 8 a 250 caracteres alfanuméricos.",
	UNAUTHORIZED_SIWE_MESSAGE_MISMATCH:
		"No autorizado: el mensaje SIWE no coincide con el nonce, el dominio, la dirección o el ID de cadena esperados",
	UNAUTHORIZED_INVALID_OR_EXPIRED_NONCE:
		"No autorizado: nonce no válido o caducado",
	UNAUTHORIZED_SIWE_MESSAGE_EXPIRED:
		"No autorizado: el mensaje SIWE ha caducado",
	UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID:
		"No autorizado: el mensaje SIWE aún no es válido",
	// DBSC plugin
	INVALID_REGISTRATION: "Registro de sesión vinculada al dispositivo no válido",
	SESSION_ALREADY_BOUND: "La sesión ya está vinculada a un dispositivo",
	// OpsisID plugin
	OPSISID_UNAVAILABLE:
		"No se pudo contactar con OpsisID o rechazó la solicitud",
	WEBHOOK_NOT_CONFIGURED:
		"No hay ningún secreto de webhook de OpsisID configurado",
	INVALID_WEBHOOK_SIGNATURE: "La firma del webhook de OpsisID no es válida",
	// Agent auth plugin
	INVALID_REQUEST:
		"Solicitud mal formada, campos obligatorios ausentes o tipos de parámetros no válidos",
	INVALID_JWT: "El JWT no es válido, ha caducado o la firma ha fallado",
	AGENT_REVOKED: "El agente ha sido revocado",
	GRANT_REVOKED: "El permiso de la capacidad ha sido revocado",
	AGENT_EXPIRED: "La sesión del agente ha expirado",
	ABSOLUTE_LIFETIME_EXCEEDED: "La vida útil absoluta del agente ha terminado",
	AGENT_PENDING: "El agente todavía está pendiente de aprobación",
	AGENT_REJECTED: "Se ha denegado el registro del agente",
	AGENT_CLAIMED: "El agente ha sido reclamado y ya no está activo",
	AGENT_NOT_EXPIRED: "El agente no está en estado expirado",
	HOST_REVOKED: "El host ha sido revocado",
	HOST_PENDING: "El host todavía está pendiente de aprobación",
	UNAUTHORIZED: "No tienes autorización para hacer esto",
	INTERNAL_ERROR: "El servidor no pudo completar la solicitud",
	UNSUPPORTED_MODE: "Este servidor no admite el modo solicitado",
	UNSUPPORTED_ALGORITHM:
		"El algoritmo de la clave no está entre los que admite el servidor",
	INVALID_CAPABILITIES:
		"Uno o varios de los nombres de capacidad solicitados no existen o están bloqueados",
	AGENT_EXISTS: "Ya hay un agente registrado con esta clave pública",
	ALREADY_GRANTED: "Todas las capacidades solicitadas ya están concedidas",
	CAPABILITY_NOT_GRANTED:
		"El agente no tiene un permiso activo para esta capacidad",
	LIMIT_EXCEEDED:
		"La solicitud supera los límites del agente para esta capacidad",
	CAPABILITY_BLOCKED:
		"La política del servidor bloquea una o varias de las capacidades solicitadas",
	AGENT_NOT_FOUND: "Agente no encontrado",
	HOST_NOT_FOUND: "Host no encontrado",
	INVALID_PUBLIC_KEY: "La clave pública no es válida o está mal formada",
	JWT_REPLAY: "El JWT ya se ha utilizado",
	REQUEST_BINDING_MISMATCH:
		"La vinculación de la solicitud no coincide con el JWT",
	HOST_EXPIRED: "El host ha expirado",
	HOST_ALREADY_LINKED: "El host ya está vinculado a otro usuario",
	HOST_KEY_PROOF_REQUIRED:
		"Este endpoint necesita una prueba de clave de host (un host-key-proof+jwt firmado con la clave) para registrar una clave de host. Actualiza @entro-auth/agent y @entro-auth/agent-cli, que la envían.",
	HOST_KEY_PROOF_INVALID:
		"La prueba de clave de host no es válida, ha caducado, se ha reutilizado o no está vinculada a esta solicitud",
	HOST_NOT_PENDING_ENROLLMENT:
		"El host no está en estado de inscripción pendiente",
	DYNAMIC_HOST_REGISTRATION_DISABLED:
		"El registro dinámico de hosts está desactivado. Actívalo pasando `allowDynamicHostRegistration: true` a `agentAuth({...})`, o inscribe previamente tu host con `POST /host/create` + `POST /host/enroll`. Consulta https://entroauth.com/docs/plugins/agent-auth",
	ENROLLMENT_TOKEN_INVALID: "El token de inscripción no es válido",
	ENROLLMENT_TOKEN_EXPIRED: "El token de inscripción ha expirado",
	CAPABILITY_REQUEST_NOT_FOUND: "Solicitud de capacidad no encontrada",
	CAPABILITY_REQUEST_ALREADY_RESOLVED:
		"La solicitud de capacidad ya se ha resuelto",
	CAPABILITY_REQUEST_OWNER_MISMATCH:
		"La solicitud de capacidad no pertenece a este usuario",
	FRESH_SESSION_REQUIRED:
		"Esta operación requiere una sesión de autenticación reciente. Vuelve a autenticarte e inténtalo de nuevo.",
	CAPABILITY_DENIED: "Se ha denegado la solicitud de capacidad",
	AGENT_LIMIT_REACHED:
		"Se ha alcanzado el número máximo de agentes activos por usuario",
	AUTONOMOUS_OWNER_REQUIRED:
		"Los agentes autónomos requieren que se determine un propietario",
	CIBA_NOT_FOUND: "Solicitud de autenticación CIBA no encontrada",
	CIBA_EXPIRED: "La solicitud de autenticación CIBA ha expirado",
	CIBA_ALREADY_RESOLVED: "La solicitud de autenticación CIBA ya se ha resuelto",
	CIBA_SLOW_DOWN: "Consultas demasiado frecuentes, reduce la frecuencia",
	UNKNOWN_CAPABILITIES: "No se reconocen uno o varios nombres de capacidad",
	CAPABILITY_NOT_FOUND: "La capacidad no existe",
	AUTH_REQUIRED_FOR_CAPABILITIES:
		"Este servidor requiere autenticación para listar las capacidades. Conecta primero un agente y vuelve a intentarlo con el JWT del agente.",
	CONSTRAINT_VIOLATED:
		"Se han incumplido una o varias restricciones de la capacidad",
	EXECUTE_NOT_CONFIGURED:
		"El servidor no tiene configurado un controlador de ejecución de capacidades",
	UNKNOWN_CONSTRAINT_OPERATOR:
		"La restricción contiene un operador no reconocido",
	APPROVAL_EXPIRED: "La solicitud de aprobación ha expirado",
	WEBAUTHN_NOT_ENROLLED:
		"No hay llaves de acceso registradas. Registra una llave de acceso antes de aprobar capacidades que requieren una prueba de presencia física.",
	WEBAUTHN_REQUIRED:
		"Esta aprobación requiere una prueba de presencia física. Completa el desafío WebAuthn.",
	WEBAUTHN_VERIFICATION_FAILED: "Error en la verificación WebAuthn",

	// SAML identity provider plugin
	UNKNOWN_SERVICE_PROVIDER: "Proveedor de servicios SAML desconocido",
	ACS_URL_NOT_ALLOWED:
		"La AssertionConsumerServiceURL no está registrada para este proveedor de servicios",
	IDP_INITIATED_NOT_ALLOWED:
		"Esta aplicación no acepta inicios de sesión iniciados desde el proveedor de identidad",
	INVALID_SAML_REQUEST: "Solicitud SAML no válida",
	UNSIGNED_SAML_REQUEST:
		"Este proveedor de servicios exige AuthnRequests firmados",
	DUPLICATE_REQUEST_ID: "Este AuthnRequest ya se ha procesado",
	RELAY_STATE_TOO_LONG: "RelayState supera la longitud permitida",
	PENDING_REQUEST_NOT_FOUND:
		"La solicitud de inicio de sesión SAML ha caducado o ya se ha utilizado",
	ACCOUNT_INACTIVE: "Tu cuenta no está activa",
	SESSION_NOT_ALLOWED:
		"Este tipo de sesión no puede usarse para iniciar sesión en otras aplicaciones",
	REAUTHENTICATION_REQUIRED:
		"Esta aplicación exige que vuelvas a iniciar sesión",
	LOGOUT_NOT_SUPPORTED:
		"Esta aplicación no está configurada para el cierre de sesión único",
	LOGOUT_STATE_NOT_FOUND:
		"El cierre de sesión ha caducado o ya se ha completado",
	INVALID_RETURN_TO:
		"La dirección de retorno tras el cierre de sesión no está permitida",
	REGISTRY_NOT_ALLOWED:
		"No tienes permiso para gestionar proveedores de servicios SAML",
	INVALID_SERVICE_PROVIDER:
		"Configuración del proveedor de servicios no válida",
	SERVICE_PROVIDER_EXISTS:
		"Ya existe un proveedor de servicios con este id o entity ID",
	SERVICE_PROVIDER_NOT_FOUND: "Proveedor de servicios no encontrado",
	SERVICE_PROVIDER_IN_CODE:
		"Este proveedor de servicios está definido en el código y no puede gestionarse aquí",
	INVALID_TENANT: "Inquilino no válido",
	TENANT_EXISTS:
		"Esta organización ya es un inquilino o la clave de inquilino está en uso",
	TENANT_NOT_FOUND: "Inquilino no encontrado",
	TENANT_HAS_SERVICE_PROVIDERS:
		"Este inquilino todavía tiene proveedores de servicios; elimínalos primero",
	TENANT_KEY_RETIRED:
		"Esta clave de inquilino pertenecía a un inquilino eliminado y no puede volver a usarse",
	INVALID_TENANT_SIGNING_KEY: "Clave de firma no válida",
	TENANT_SIGNING_KEY_EXISTS:
		"Este inquilino ya tiene una siguiente clave de firma; actívala primero",
	TENANT_SIGNING_KEY_NOT_FOUND:
		"Este inquilino no tiene ninguna clave de firma en ese estado",
	TENANT_SIGNING_KEY_TOO_NEW:
		"La siguiente clave de firma no lleva publicada el tiempo suficiente para activarla",
	INVALID_SIGNING_KEY: "Clave de firma no válida",
	SIGNING_KEY_EXISTS:
		"Ya existe una siguiente clave de firma; actívala primero",
	SIGNING_KEY_NOT_FOUND: "No hay ninguna clave de firma en ese estado",
	SIGNING_KEY_TOO_NEW:
		"La siguiente clave de firma no lleva publicada el tiempo suficiente para activarla",
};

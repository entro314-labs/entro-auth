import type { TranslationDictionary } from "../types";

/**
 * Portuguese translations
 */
export const pt: TranslationDictionary = {
	USER_NOT_FOUND: "Usuário não encontrado",
	FAILED_TO_CREATE_USER: "Falha ao criar usuário",
	FAILED_TO_CREATE_SESSION: "Falha ao criar sessão",
	FAILED_TO_UPDATE_USER: "Falha ao atualizar usuário",
	FAILED_TO_DELETE_USER: "Falha ao excluir usuário",
	FAILED_TO_GET_SESSION: "Falha ao obter sessão",
	INVALID_PASSWORD: "Senha inválida",
	INVALID_EMAIL: "E-mail inválido",
	INVALID_EMAIL_OR_PASSWORD: "E-mail ou senha inválidos",
	INVALID_USER: "Usuário inválido",
	SOCIAL_ACCOUNT_ALREADY_LINKED: "Conta social já vinculada",
	PROVIDER_NOT_FOUND: "Provedor não encontrado",
	INVALID_TOKEN: "Token inválido",
	TOKEN_EXPIRED: "Token expirado",
	FAILED_TO_GET_USER_INFO: "Falha ao obter informações do usuário",
	USER_EMAIL_NOT_FOUND: "E-mail do usuário não encontrado",
	EMAIL_NOT_VERIFIED: "E-mail não verificado",
	PASSWORD_TOO_SHORT: "Senha muito curta",
	PASSWORD_TOO_LONG: "Senha muito longa",
	USER_ALREADY_EXISTS: "Usuário já existe",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Usuário já existe. Use outro e-mail.",
	EMAIL_CAN_NOT_BE_UPDATED: "O e-mail não pode ser atualizado",
	CREDENTIAL_ACCOUNT_NOT_FOUND: "Conta de credencial não encontrada",
	SESSION_EXPIRED:
		"Sessão expirada. Autentique-se novamente para realizar esta ação.",
	FAILED_TO_UNLINK_LAST_ACCOUNT: "Você não pode desvincular sua última conta",
	ACCOUNT_NOT_FOUND: "Conta não encontrada",
	USER_ALREADY_HAS_PASSWORD:
		"Usuário já tem uma senha. Forneça-a para excluir a conta.",
	VERIFICATION_EMAIL_NOT_ENABLED: "E-mail de verificação não está habilitado",
	EMAIL_ALREADY_VERIFIED: "E-mail já está verificado",
	EMAIL_MISMATCH: "E-mails não correspondem",
	SESSION_NOT_FRESH: "Sessão não está recente",
	LINKED_ACCOUNT_ALREADY_EXISTS: "Conta vinculada já existe",
	VALIDATION_ERROR: "Erro de validação",
	MISSING_FIELD: "Este campo é obrigatório",
	PASSWORD_ALREADY_SET: "Usuário já tem uma senha definida",
	// Email OTP plugin
	OTP_EXPIRED: "O código expirou",
	INVALID_OTP: "O código não é válido",
	TOO_MANY_ATTEMPTS: "Muitas tentativas",
	// Two-factor plugin
	OTP_NOT_ENABLED: "Os códigos de uso único não estão ativados",
	OTP_NOT_CONFIGURED: "Os códigos de uso único não estão disponíveis",
	OTP_HAS_EXPIRED: "O código expirou",
	TOTP_NOT_ENABLED: "O aplicativo autenticador não está ativado",
	TOTP_ALREADY_ENABLED: "O aplicativo autenticador já está ativado",
	TOTP_NOT_CONFIGURED: "O aplicativo autenticador não está disponível",
	PASSKEY_NOT_CONFIGURED:
		"As chaves de acesso não estão disponíveis como segundo fator",
	PASSKEY_NOT_REGISTERED: "Registre primeiro uma chave de acesso",
	SETUP_ALREADY_STARTED:
		"Outra configuração da verificação em duas etapas foi iniciada ao mesmo tempo. Comece de novo.",
	SECOND_FACTOR_CHANGE_IN_PROGRESS:
		"Outra alteração nas chaves de acesso ou na verificação em duas etapas desta conta ainda não terminou. Tente novamente.",
	SECOND_FACTOR_CHANGE_TIMED_OUT:
		"Esta alteração na verificação em duas etapas demorou demais e foi interrompida. Verifique se ela está ativada e comece de novo.",
	TWO_FACTOR_NOT_ENABLED: "A verificação em duas etapas não está ativada",
	BACKUP_CODES_NOT_ENABLED: "Os códigos de backup não estão ativados",
	INVALID_BACKUP_CODE: "O código de backup não é válido",
	INVALID_CODE: "O código não é válido",
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE:
		"Muitas tentativas. Solicite um novo código.",
	ACCOUNT_TEMPORARILY_LOCKED:
		"Muitas tentativas sem sucesso. Sua conta está temporariamente bloqueada. Tente novamente mais tarde.",
	INVALID_TWO_FACTOR_COOKIE:
		"A etapa de login não é mais válida. Entre novamente.",
	SECOND_FACTOR_REQUIRED:
		"Esta conta tem a verificação em duas etapas ativada. Confirme com um código da segunda etapa.",
};

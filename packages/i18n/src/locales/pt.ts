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
	ID_TOKEN_NOT_SUPPORTED: "id_token não suportado",
	INVALID_ID_TOKEN_NONCE: "Nonce do id_token ausente, expirado ou desconhecido",
	ID_TOKEN_NONCE_NOT_ENABLED:
		"Os nonces de id_token emitidos não estão habilitados para este provedor",
	CHANGE_EMAIL_DISABLED: "A alteração de e-mail está desativada",
	CROSS_SITE_NAVIGATION_LOGIN_BLOCKED:
		"Login por navegação entre sites bloqueado. Esta solicitação parece ser um ataque CSRF.",
	INVALID_ORIGIN: "Origem inválida",
	INVALID_CALLBACK_URL: "callbackURL inválido",
	INVALID_REDIRECT_URL: "redirectURL inválido",
	INVALID_ERROR_CALLBACK_URL: "errorCallbackURL inválido",
	INVALID_NEW_USER_CALLBACK_URL: "newUserCallbackURL inválido",
	MISSING_OR_NULL_ORIGIN: "Origin ausente ou null",
	CALLBACK_URL_REQUIRED: "callbackURL é obrigatório",
	FAILED_TO_CREATE_VERIFICATION: "Não foi possível criar a verificação",
	FIELD_NOT_ALLOWED: "Não é permitido definir este campo",
	ASYNC_VALIDATION_NOT_SUPPORTED: "A validação assíncrona não é suportada",
	METHOD_NOT_ALLOWED_DEFER_SESSION_REQUIRED:
		"O método POST requer que deferSessionRefresh esteja habilitado na configuração de sessão",
	BODY_MUST_BE_AN_OBJECT: "O corpo deve ser um objeto",
	TOO_MANY_REQUESTS: "Muitas solicitações. Tente novamente mais tarde.",
	// Email OTP plugin
	OTP_EXPIRED: "O código expirou",
	INVALID_OTP: "O código não é válido",
	TOO_MANY_ATTEMPTS: "Muitas tentativas",
	SEND_VERIFICATION_NOT_IMPLEMENTED:
		"O envio de e-mails de verificação não está configurado",
	INVALID_OTP_TYPE: "Tipo de código inválido",
	OTP_IS_HASHED:
		"O código é armazenado com hash e não pode ser retornado em texto simples",
	CHANGE_EMAIL_WITH_OTP_DISABLED:
		"A alteração de e-mail por código está desativada",
	EMAIL_IS_THE_SAME: "O e-mail é o mesmo",
	CURRENT_EMAIL_OTP_REQUIRED:
		"É necessário um código para verificar o e-mail atual",
	EMAIL_ALREADY_IN_USE: "E-mail já em uso",
	OTP_VERIFICATION_FAILED: "Não foi possível verificar o código",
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
	FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE:
		"Não foi possível invalidar o desafio de dois fatores",
	SECOND_FACTOR_REQUIRED:
		"Esta conta tem a verificação em duas etapas ativada. Confirme com um código da segunda etapa.",
	PROVIDER_NOT_LINKED:
		"Este método de login não está vinculado à conta. Entre de outra forma e depois vincule-o na sua conta.",
	// Organization plugin
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION:
		"Você não tem permissão para criar uma nova organização",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS:
		"Você atingiu o número máximo de organizações",
	ORGANIZATION_ALREADY_EXISTS: "Organização já existe",
	ORGANIZATION_SLUG_ALREADY_TAKEN: "Slug da organização já em uso",
	ORGANIZATION_NOT_FOUND: "Organização não encontrada",
	ORGANIZATION_DELETION_DISABLED: "A exclusão de organizações está desativada",
	USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION:
		"Usuário não é membro da organização",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_ORGANIZATION:
		"Você não tem permissão para atualizar esta organização",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_ORGANIZATION:
		"Você não tem permissão para excluir esta organização",
	NO_ACTIVE_ORGANIZATION: "Nenhuma organização ativa",
	USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION:
		"Usuário já é membro desta organização",
	MEMBER_NOT_FOUND: "Membro não encontrado",
	ROLE_NOT_FOUND: "Função não encontrada",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM:
		"Você não tem permissão para criar uma nova equipe",
	TEAM_ALREADY_EXISTS: "Equipe já existe",
	TEAM_NOT_FOUND: "Equipe não encontrada",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
		"Você não pode sair da organização sendo o único proprietário",
	YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION:
		"Você é o único proprietário de uma organização. Confirme que ela pode ficar sem proprietário antes de excluir sua conta",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER:
		"Você não pode deixar a organização sem um proprietário",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER:
		"Você não tem permissão para excluir este membro",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION:
		"Você não tem permissão para convidar usuários para esta organização",
	USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
		"Usuário já foi convidado para esta organização",
	INVITATION_NOT_FOUND: "Convite não encontrado",
	YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION:
		"Você não é o destinatário do convite",
	EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
		"É necessário verificar o e-mail antes de aceitar ou recusar o convite",
	EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
		"É necessário verificar o e-mail para ver ou listar os convites do e-mail da sessão",
	YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION:
		"Você não tem permissão para cancelar este convite",
	YOU_ARE_NOT_ALLOWED_TO_LIST_INVITATIONS:
		"Você não tem permissão para listar os convites desta organização",
	INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION:
		"Quem enviou o convite não é mais membro da organização",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE:
		"Você não tem permissão para convidar um usuário com esta função",
	FAILED_TO_RETRIEVE_INVITATION: "Falha ao obter convite",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS:
		"Você atingiu o número máximo de equipes",
	UNABLE_TO_REMOVE_LAST_TEAM: "Não é possível remover a última equipe",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER:
		"Você não tem permissão para atualizar este membro",
	ORGANIZATION_MEMBERSHIP_LIMIT_REACHED:
		"Limite de membros da organização atingido",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION:
		"Você não tem permissão para criar equipes nesta organização",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_TEAMS_IN_THIS_ORGANIZATION:
		"Você não tem permissão para excluir equipes nesta organização",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_TEAM:
		"Você não tem permissão para atualizar esta equipe",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_TEAM:
		"Você não tem permissão para excluir esta equipe",
	INVITATION_LIMIT_REACHED: "Limite de convites atingido",
	INVITATION_EMAIL_NOT_SENT:
		"Não foi possível enviar o e-mail de convite, portanto ninguém foi convidado",
	TEAM_MEMBER_LIMIT_REACHED: "Limite de membros da equipe atingido",
	USER_IS_NOT_A_MEMBER_OF_THE_TEAM: "Usuário não é membro da equipe",
	YOU_CAN_NOT_ACCESS_THE_MEMBERS_OF_THIS_TEAM:
		"Você não tem permissão para listar os membros desta equipe",
	YOU_DO_NOT_HAVE_AN_ACTIVE_TEAM: "Você não tem uma equipe ativa",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM_MEMBER:
		"Você não tem permissão para criar um novo membro",
	YOU_ARE_NOT_ALLOWED_TO_REMOVE_A_TEAM_MEMBER:
		"Você não tem permissão para remover um membro da equipe",
	YOU_ARE_NOT_ALLOWED_TO_ACCESS_THIS_ORGANIZATION:
		"Você não tem permissão para acessar esta organização como proprietário",
	YOU_ARE_NOT_A_MEMBER_OF_THIS_ORGANIZATION:
		"Você não é membro desta organização",
	MISSING_AC_INSTANCE:
		"O controle de acesso dinâmico requer uma instância ac predefinida no plugin de autenticação do servidor. Consulte os logs do servidor para mais informações",
	YOU_MUST_BE_IN_AN_ORGANIZATION_TO_CREATE_A_ROLE:
		"Você precisa estar em uma organização para criar uma função",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_ROLE:
		"Você não tem permissão para criar uma função",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_A_ROLE:
		"Você não tem permissão para atualizar uma função",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_A_ROLE:
		"Você não tem permissão para excluir uma função",
	YOU_ARE_NOT_ALLOWED_TO_READ_A_ROLE:
		"Você não tem permissão para ler uma função",
	YOU_ARE_NOT_ALLOWED_TO_LIST_A_ROLE:
		"Você não tem permissão para listar funções",
	YOU_ARE_NOT_ALLOWED_TO_GET_A_ROLE:
		"Você não tem permissão para obter uma função",
	TOO_MANY_ROLES: "Esta organização tem funções demais",
	TOO_MANY_MEMBER_ROLES: "O membro tem funções demais atribuídas",
	PERMISSION_CHECK_LIMIT_EXCEEDED:
		"Foram solicitadas permissões demais em uma única verificação",
	INVALID_PERMISSION_REQUEST:
		"Solicitação de verificação de permissões inválida",
	INVALID_RESOURCE: "A permissão fornecida inclui um recurso inválido",
	ROLE_NAME_IS_ALREADY_TAKEN: "Esse nome de função já está em uso",
	INVALID_ROLE_NAME: "O nome da função não é válido",
	CANNOT_DELETE_A_PRE_DEFINED_ROLE:
		"Não é possível excluir uma função predefinida",
	ROLE_IS_ASSIGNED_TO_MEMBERS:
		"Não é possível excluir uma função atribuída a membros. Reatribua primeiro os membros a outra função",
	INVALID_TEAM_ID: "O ID da equipe contém um caractere reservado",
	// Admin plugin
	YOU_CANNOT_BAN_YOURSELF: "Você não pode banir a si mesmo",
	YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE:
		"Você não tem permissão para alterar a função dos usuários",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_USERS:
		"Você não tem permissão para criar usuários",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS:
		"Você não tem permissão para listar usuários",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS_SESSIONS:
		"Você não tem permissão para listar as sessões dos usuários",
	YOU_ARE_NOT_ALLOWED_TO_BAN_USERS:
		"Você não tem permissão para banir usuários",
	YOU_ARE_NOT_ALLOWED_TO_IMPERSONATE_USERS:
		"Você não tem permissão para personificar usuários",
	YOU_ARE_NOT_ALLOWED_TO_REVOKE_USERS_SESSIONS:
		"Você não tem permissão para revogar as sessões dos usuários",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_USERS:
		"Você não tem permissão para excluir usuários",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PASSWORD:
		"Você não tem permissão para definir a senha dos usuários",
	BANNED_USER: "Você foi banido deste aplicativo",
	YOU_ARE_NOT_ALLOWED_TO_GET_USER:
		"Você não tem permissão para obter o usuário",
	NO_DATA_TO_UPDATE: "Nenhum dado para atualizar",
	TWO_FACTOR_CLAIM_CANNOT_BE_UPDATED:
		"O bloqueio da verificação em duas etapas de uma conta não pode ser definido",
	TWO_FACTOR_ENABLED_MUST_BE_A_BOOLEAN:
		"twoFactorEnabled deve ser true ou false",
	TWO_FACTOR_NEEDS_A_SECOND_STEP:
		"Esta conta não tem como realizar uma segunda etapa. A verificação em duas etapas é ativada pela própria conta, ou requer códigos enviados ou uma chave de acesso.",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_USERS:
		"Você não tem permissão para atualizar usuários",
	YOU_CANNOT_REMOVE_YOURSELF: "Você não pode remover a si mesmo",
	YOU_ARE_NOT_ALLOWED_TO_SET_NON_EXISTENT_VALUE:
		"Você não tem permissão para definir um valor de função inexistente",
	YOU_CANNOT_IMPERSONATE_ADMINS: "Você não pode personificar administradores",
	INVALID_ROLE_TYPE: "Tipo de função inválido",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_EMAIL:
		"Você não tem permissão para atualizar o e-mail dos usuários",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PHONE_NUMBER:
		"Você não tem permissão para atualizar o número de telefone dos usuários",
	PASSWORD_CANNOT_BE_UPDATED_VIA_UPDATE_USER:
		"A senha não pode ser atualizada por update-user. Use o endpoint set-user-password",
	USER_ID_CANNOT_BE_UPDATED: "O ID do usuário não pode ser atualizado",
	// Phone number plugin
	INVALID_PHONE_NUMBER: "Número de telefone inválido",
	PHONE_NUMBER_EXIST: "Número de telefone já existe",
	PHONE_NUMBER_NOT_EXIST: "Número de telefone não está cadastrado",
	INVALID_PHONE_NUMBER_OR_PASSWORD: "Número de telefone ou senha inválidos",
	UNEXPECTED_ERROR: "Erro inesperado",
	OTP_NOT_FOUND: "OTP não encontrado",
	PHONE_NUMBER_NOT_VERIFIED: "Número de telefone não verificado",
	PHONE_NUMBER_PENDING_VERIFICATION:
		"O número de telefone requer comprovação de propriedade da conta",
	PHONE_NUMBER_CANNOT_BE_UPDATED:
		"O número de telefone não pode ser atualizado",
	PHONE_NUMBER_CANNOT_BE_SET:
		"O número de telefone só pode ser definido por meio de verificação",
	SEND_OTP_NOT_IMPLEMENTED: "sendOTP não implementado",
	// Username plugin
	INVALID_USERNAME_OR_PASSWORD: "Nome de usuário ou senha inválidos",
	USERNAME_IS_ALREADY_TAKEN: "O nome de usuário já está em uso. Tente outro.",
	USERNAME_TOO_SHORT: "O nome de usuário é muito curto",
	USERNAME_TOO_LONG: "O nome de usuário é muito longo",
	INVALID_USERNAME: "O nome de usuário é inválido",
	INVALID_DISPLAY_USERNAME: "O nome de usuário de exibição é inválido",
	USERNAME_IS_IMMUTABLE: "O nome de usuário não pode ser atualizado",
	// Waitlist plugin
	INVITATION_REQUIRED: "É necessário um convite para se cadastrar",
	INVALID_INVITATION: "O convite não é válido ou expirou",
	NOT_ALLOWED_TO_MANAGE_WAITLIST:
		"Você não tem permissão para gerenciar a lista de espera",
	// Audit log plugin
	NOT_ALLOWED_TO_READ_AUDIT_LOG:
		"Você não tem permissão para ler estas entradas do registro de auditoria",
	// Passkey plugin
	ORIGIN_NOT_CONFIGURED:
		"A origem das chaves de acesso não está configurada. Defina a opção `origin` do plugin de chaves de acesso ou configure `baseURL`.",
	CHALLENGE_NOT_FOUND: "Desafio não encontrado",
	SIGN_IN_DISABLED: "O login apenas com uma chave de acesso está desativado",
	SETUP_NOT_STARTED:
		"Nenhuma configuração da verificação em duas etapas por chave de acesso está aguardando conclusão.",
	USER_VERIFICATION_REQUIRED:
		"Esta conta tem a verificação em duas etapas ativada. Entre com sua senha, ou com uma chave de acesso que verifique seu PIN, sua impressão digital ou seu rosto.",
	PASSKEY_REMOVAL_PENDING:
		"Uma chave de acesso desta conta está sendo removida, e o banco de dados não confirmou a remoção. Ela não conta mais como chave de acesso da conta. Solicite essa remoção novamente; nenhuma outra chave de acesso pode ser removida até que ela seja concluída.",
	PASSKEY_NOT_REMOVED:
		"Não foi possível remover a chave de acesso. Nada foi alterado.",
	ONLY_SECOND_FACTOR:
		"Esta chave de acesso é o único segundo fator da conta. Adicione outro, ou desative a verificação em duas etapas, antes de removê-la.",
	YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY:
		"Você não tem permissão para registrar esta chave de acesso",
	FAILED_TO_VERIFY_REGISTRATION: "Falha ao verificar registro",
	PASSKEY_NOT_FOUND: "Chave de acesso não encontrada",
	AUTHENTICATION_FAILED: "Falha na autenticação",
	UNABLE_TO_CREATE_SESSION: "Não foi possível criar a sessão",
	FAILED_TO_UPDATE_PASSKEY: "Falha ao atualizar chave de acesso",
	PREVIOUSLY_REGISTERED: "Já registrada",
	REGISTRATION_CANCELLED: "Registro cancelado",
	AUTH_CANCELLED: "Autenticação cancelada",
	UNKNOWN_ERROR: "Algo deu errado",
	SESSION_REQUIRED:
		"O registro de uma chave de acesso requer uma sessão autenticada",
	RESOLVE_USER_REQUIRED:
		"O registro de uma chave de acesso requer uma sessão autenticada ou um callback resolveUser quando requireSession é false",
	RESOLVED_USER_INVALID: "O usuário resolvido é inválido",
	// Anonymous plugin
	INVALID_EMAIL_FORMAT: "O e-mail não foi gerado em um formato válido",
	COULD_NOT_CREATE_SESSION: "Não foi possível criar a sessão",
	ANONYMOUS_USERS_CANNOT_SIGN_IN_AGAIN_ANONYMOUSLY:
		"Usuários anônimos não podem entrar novamente de forma anônima",
	FAILED_TO_DELETE_ANONYMOUS_USER: "Falha ao excluir usuário anônimo",
	FAILED_TO_DELETE_ANONYMOUS_USER_SESSIONS:
		"Falha ao excluir sessões do usuário anônimo",
	USER_IS_NOT_ANONYMOUS: "Usuário não é anônimo",
	DELETE_ANONYMOUS_USER_DISABLED:
		"A exclusão de usuários anônimos está desativada",
	// Multi-session plugin
	INVALID_SESSION_TOKEN: "Token de sessão inválido",
	// Generic OAuth plugin
	INVALID_OAUTH_CONFIGURATION: "Configuração de OAuth inválida",
	TOKEN_URL_NOT_FOUND:
		"Configuração de OAuth inválida. URL do token não encontrada.",
	PUSHED_AUTHORIZATION_REQUEST_FAILED:
		"A solicitação de autorização por push falhou",
	USER_INFO_SUBJECT_MISMATCH:
		"A resposta UserInfo e o token de ID identificam usuários diferentes",
	// Device authorization plugin
	INVALID_DEVICE_CODE: "Código de dispositivo inválido",
	EXPIRED_DEVICE_CODE: "O código de dispositivo expirou",
	EXPIRED_USER_CODE: "O código de usuário expirou",
	AUTHORIZATION_PENDING: "Autorização pendente",
	ACCESS_DENIED: "Acesso negado",
	INVALID_USER_CODE: "Código de usuário inválido",
	DEVICE_CODE_ALREADY_PROCESSED: "Código de dispositivo já processado",
	DEVICE_CODE_NOT_CLAIMED:
		"O código de dispositivo não foi reivindicado por uma sessão de verificação; chame `GET /device` com o `user_code` enquanto estiver conectado antes de aprovar ou negar",
	POLLING_TOO_FREQUENTLY: "Polling muito frequente",
	INVALID_DEVICE_CODE_STATUS: "Status do código de dispositivo inválido",
	AUTHENTICATION_REQUIRED: "Autenticação necessária",
	// Captcha plugin
	VERIFICATION_FAILED: "Falha na verificação do captcha",
	MISSING_RESPONSE: "Resposta do CAPTCHA ausente",
	// OAuth popup plugin
	POPUP_SIGN_IN_FAILED: "Falha no login por pop-up",
	POPUP_BLOCKED: "O pop-up de login foi bloqueado pelo navegador",
	POPUP_CLOSED: "O pop-up de login foi fechado antes da conclusão",
	POPUP_TIMEOUT: "O pop-up de login expirou",
	// Have I Been Pwned plugin
	PASSWORD_COMPROMISED:
		"A senha que você digitou foi comprometida. Escolha uma senha diferente.",
	// API key plugin
	INVALID_METADATA_TYPE: "metadata deve ser um objeto ou undefined",
	REFILL_AMOUNT_AND_INTERVAL_REQUIRED:
		"refillAmount é obrigatório quando refillInterval é fornecido",
	REFILL_INTERVAL_AND_AMOUNT_REQUIRED:
		"refillInterval é obrigatório quando refillAmount é fornecido",
	USER_BANNED: "Usuário está banido",
	UNAUTHORIZED_SESSION: "Sessão não autorizada ou inválida",
	KEY_NOT_FOUND: "Chave de API não encontrada",
	KEY_DISABLED: "A chave de API está desativada",
	KEY_EXPIRED: "A chave de API expirou",
	USAGE_EXCEEDED: "A chave de API atingiu seu limite de uso",
	KEY_NOT_RECOVERABLE: "A chave de API não pode ser recuperada",
	EXPIRES_IN_IS_TOO_SMALL: "expiresIn é menor que o valor mínimo predefinido.",
	EXPIRES_IN_IS_TOO_LARGE: "expiresIn é maior que o valor máximo predefinido.",
	INVALID_REMAINING: "O valor de remaining é muito grande ou muito pequeno.",
	INVALID_PREFIX_LENGTH:
		"O comprimento do prefixo é muito grande ou muito pequeno.",
	INVALID_NAME_LENGTH: "O comprimento do nome é muito grande ou muito pequeno.",
	METADATA_DISABLED: "metadata está desativado.",
	RATE_LIMIT_EXCEEDED: "Limite de solicitações excedido.",
	RATE_LIMITED: "Limite de solicitações excedido.",
	NO_VALUES_TO_UPDATE: "Nenhum valor para atualizar.",
	KEY_DISABLED_EXPIRATION:
		"Os valores personalizados de expiração das chaves estão desativados.",
	INVALID_API_KEY: "Chave de API inválida.",
	INVALID_USER_ID_FROM_API_KEY:
		"O ID do usuário obtido da chave de API é inválido.",
	INVALID_REFERENCE_ID_FROM_API_KEY:
		"O ID de referência obtido da chave de API é inválido.",
	INVALID_API_KEY_GETTER_RETURN_TYPE:
		"O getter da chave de API retornou um tipo de chave inválido. Era esperado string.",
	SERVER_ONLY_PROPERTY:
		"A propriedade que você está tentando definir só pode ser definida pela instância de autenticação do servidor.",
	FAILED_TO_UPDATE_API_KEY: "Falha ao atualizar chave de API",
	NAME_REQUIRED: "O nome da chave de API é obrigatório.",
	ORGANIZATION_ID_REQUIRED:
		"O ID da organização é obrigatório para chaves de API pertencentes a uma organização.",
	USER_NOT_MEMBER_OF_ORGANIZATION:
		"Você não é membro da organização proprietária desta chave de API.",
	INSUFFICIENT_API_KEY_PERMISSIONS:
		"Você não tem permissão para realizar esta ação nas chaves de API da organização.",
	NO_DEFAULT_API_KEY_CONFIGURATION_FOUND:
		"Nenhuma configuração padrão de api-key encontrada.",
	ORGANIZATION_PLUGIN_REQUIRED:
		"O plugin de organização é obrigatório para chaves de API pertencentes a uma organização. Instale e configure o plugin de organização.",
	// CIBA plugin
	INVALID_SCOPE: "O scope solicitado deve incluir 'openid'",
	RESOURCE_DROPS_OPENID:
		"Os recursos solicitados não permitem o scope 'openid'",
	UNAPPROVED_RESOURCE:
		"O recurso solicitado não foi aprovado para esta solicitação",
	INVALID_BINDING_MESSAGE: "binding_message deve ser texto simples",
	UNKNOWN_USER_ID: "O usuário identificado pelo hint não foi encontrado",
	EXACTLY_ONE_HINT:
		"É obrigatório exatamente um entre login_hint, id_token_hint ou login_hint_token",
	UNSUPPORTED_HINT: "Apenas login_hint é suportado",
	UNSUPPORTED_DELIVERY_MODE:
		"O cliente não está registrado para um modo de entrega suportado por este servidor",
	NOTIFICATION_TOKEN_REQUIRED:
		"client_notification_token é obrigatório para a entrega ping",
	INVALID_AUTH_REQ_ID: "auth_req_id é inválido ou já foi utilizado",
	EXPIRED_AUTH_REQ_ID: "auth_req_id expirou",
	UNKNOWN_REQUEST:
		"Esta solicitação de login é inválida, expirou ou foi enviada para outra conta",
	SCOPE_NOT_REQUESTED:
		"Os scopes aprovados devem estar entre os scopes solicitados",
	INVALID_AUTHORIZATION_DETAILS:
		"authorization_details está malformado, é de um tipo não suportado ou é inválido para o seu tipo",
	AUTHORIZATION_DETAILS_ON_POLL:
		"authorization_details não é aceito durante o polling do endpoint de token",
	INVALID_ACTOR: "O ator desta solicitação não é um claim act RFC 8693 válido",
	UNSUPPORTED_ACR:
		'O acr, ou "0" quando nenhum é informado, não está em acrValuesSupported do provedor',
	// SSO plugin
	SINGLE_LOGOUT_NOT_ENABLED: "Single Logout não está habilitado",
	INVALID_LOGOUT_RESPONSE: "LogoutResponse inválido",
	INVALID_LOGOUT_REQUEST: "LogoutRequest inválido",
	LOGOUT_FAILED_AT_IDP: "Falha no logout no IdP",
	IDP_SLO_NOT_SUPPORTED: "O IdP não suporta Single Logout Service",
	SAML_PROVIDER_NOT_FOUND: "Provedor SAML não encontrado",
	CERT_SOURCE_MISSING:
		"samlConfig requer um certificado de assinatura (cert ou idpMetadata.cert) ou um documento XML idpMetadata.metadata.",
	// SSO: provider registration and domain verification
	DOMAIN_VERIFIED: "O domínio já foi verificado",
	IDENTIFIER_TOO_LONG:
		"O identificador de verificação excede o limite de 63 caracteres de um rótulo DNS",
	NO_PENDING_VERIFICATION: "Não há verificação de domínio pendente",
	DOMAIN_VERIFICATION_FAILED:
		"Não foi possível verificar a propriedade do domínio. Tente novamente mais tarde",
	INVALID_DOMAIN: "Domínio inválido",
	SSO_PROVIDER_CHANGED:
		"O provedor de SSO mudou enquanto a solicitação estava em andamento. Recarregue o provedor e tente novamente",
	SSO_PROVIDER_MUTATION_REJECTED:
		"A alteração do provedor de SSO não é permitida",
	SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH:
		"Os metadados do provedor de serviços SAML devem exigir asserções assinadas",
	SAML_INVALID_SP_METADATA: "Metadados do provedor de serviços SAML inválidos",
	// SSO: managing a provider, and what a callback sends on as `error=`
	SSO_PROVIDER_REGISTRATION_DISABLED:
		"O registro de provedores de SSO está desativado",
	SSO_PROVIDER_LIMIT_REACHED:
		"Você atingiu o número máximo de provedores de SSO",
	SSO_NOT_AN_ORGANIZATION_MEMBER: "Você não é membro da organização",
	SSO_ORGANIZATION_ADMIN_REQUIRED:
		"Você precisa ser proprietário ou administrador da organização para registrar provedores de SSO",
	SSO_PROVIDER_ID_RESERVED:
		"Este ID de provedor é reservado e não pode ser usado para um provedor de SSO",
	SSO_PROVIDER_ALREADY_EXISTS:
		"Já existe um provedor de SSO com este ID de provedor",
	SSO_PROVIDER_NOT_FOUND: "Provedor de SSO não encontrado",
	SSO_DOMAIN_NOT_VERIFIED: "O domínio do provedor não foi verificado",
	SSO_INVALID_PROVIDER: "Provedor de SSO inválido",
	SSO_PROVIDER_PRIVATE_ADDRESS:
		"Este provedor de SSO está em uma rede privada e não pode ser usado",
	SSO_PROVIDER_ORIGIN_NOT_ALLOWED:
		"Este provedor de SSO tem um endereço que não está na lista de endereços permitidos",
	SSO_PROVIDER_ACCESS_DENIED: "Você não tem acesso a este provedor",
	SSO_PROVIDER_HAS_LINKED_ACCOUNTS:
		"Não é possível alterar os campos de identidade do provedor de SSO enquanto existirem contas vinculadas",
	MISSING_USER_INFO:
		"O provedor de identidade não enviou um ID de usuário nem um endereço de e-mail",
	SSO_PROFILE_MAPPING_FAILED: "Não foi possível mapear o perfil de SSO",
	SSO_USER_RESOLUTION_FAILED: "Não foi possível determinar o usuário de SSO",
	// SIWE plugin
	SIWE_INVALID_NONCE:
		"SIWE getNonce deve retornar um nonce ERC-4361: de 8 a 250 caracteres alfanuméricos.",
	UNAUTHORIZED_SIWE_MESSAGE_MISMATCH:
		"Não autorizado: a mensagem SIWE não corresponde ao nonce, domínio, endereço ou ID de cadeia esperados",
	UNAUTHORIZED_INVALID_OR_EXPIRED_NONCE:
		"Não autorizado: nonce inválido ou expirado",
	UNAUTHORIZED_SIWE_MESSAGE_EXPIRED: "Não autorizado: a mensagem SIWE expirou",
	UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID:
		"Não autorizado: a mensagem SIWE ainda não é válida",
	// DBSC plugin
	INVALID_REGISTRATION: "Registro de sessão vinculada ao dispositivo inválido",
	SESSION_ALREADY_BOUND: "A sessão já está vinculada a um dispositivo",
	// OpsisID plugin
	OPSISID_UNAVAILABLE:
		"Não foi possível contatar o OpsisID ou ele recusou a solicitação",
	WEBHOOK_NOT_CONFIGURED:
		"Nenhum segredo de webhook do OpsisID está configurado",
	INVALID_WEBHOOK_SIGNATURE: "A assinatura do webhook do OpsisID é inválida",
	// Agent auth plugin
	INVALID_REQUEST:
		"Solicitação malformada, campos obrigatórios ausentes ou tipos de parâmetros inválidos",
	INVALID_JWT:
		"O JWT é inválido, expirou ou a verificação da assinatura falhou",
	AGENT_REVOKED: "O agente foi revogado",
	GRANT_REVOKED: "A concessão da capacidade foi revogada",
	AGENT_EXPIRED: "A sessão do agente expirou",
	ABSOLUTE_LIFETIME_EXCEEDED: "O tempo de vida absoluto do agente se esgotou",
	AGENT_PENDING: "O agente ainda está aguardando aprovação",
	AGENT_REJECTED: "O registro do agente foi negado",
	AGENT_CLAIMED: "O agente foi reivindicado e não está mais ativo",
	AGENT_NOT_EXPIRED: "O agente não está em estado expirado",
	HOST_REVOKED: "O host foi revogado",
	HOST_PENDING: "O host ainda está aguardando aprovação",
	UNAUTHORIZED: "Você não tem autorização para fazer isso",
	INTERNAL_ERROR: "O servidor não conseguiu concluir a solicitação",
	UNSUPPORTED_MODE: "O modo solicitado não é compatível com este servidor",
	UNSUPPORTED_ALGORITHM:
		"O algoritmo da chave não está entre os aceitos pelo servidor",
	INVALID_CAPABILITIES:
		"Um ou mais nomes de capacidade solicitados não existem ou estão bloqueados",
	AGENT_EXISTS: "Já existe um agente registrado com esta chave pública",
	ALREADY_GRANTED: "Todas as capacidades solicitadas já foram concedidas",
	CAPABILITY_NOT_GRANTED:
		"O agente não tem uma concessão ativa para esta capacidade",
	LIMIT_EXCEEDED:
		"A solicitação excede os limites do agente para esta capacidade",
	CAPABILITY_BLOCKED:
		"Uma ou mais capacidades solicitadas estão bloqueadas pela política do servidor",
	AGENT_NOT_FOUND: "Agente não encontrado",
	HOST_NOT_FOUND: "Host não encontrado",
	INVALID_PUBLIC_KEY: "A chave pública é inválida ou está malformada",
	JWT_REPLAY: "O JWT já foi usado",
	REQUEST_BINDING_MISMATCH:
		"A vinculação da solicitação não corresponde ao JWT",
	HOST_EXPIRED: "O host expirou",
	HOST_ALREADY_LINKED: "O host já está vinculado a outro usuário",
	HOST_KEY_PROOF_REQUIRED:
		"Este endpoint precisa de uma prova de chave de host (um host-key-proof+jwt assinado pela chave) para registrar uma chave de host. Atualize @entro-auth/agent e @entro-auth/agent-cli, que a enviam.",
	HOST_KEY_PROOF_INVALID:
		"A prova de chave de host é inválida, expirou, foi reutilizada ou não está vinculada a esta solicitação",
	HOST_NOT_PENDING_ENROLLMENT:
		"O host não está em estado de inscrição pendente",
	DYNAMIC_HOST_REGISTRATION_DISABLED:
		"O registro dinâmico de hosts está desativado. Ative-o passando `allowDynamicHostRegistration: true` para `agentAuth({...})`, ou faça a pré-inscrição do seu host com `POST /host/create` + `POST /host/enroll`. Consulte https://entroauth.com/docs/plugins/agent-auth",
	ENROLLMENT_TOKEN_INVALID: "O token de inscrição é inválido",
	ENROLLMENT_TOKEN_EXPIRED: "O token de inscrição expirou",
	CAPABILITY_REQUEST_NOT_FOUND: "Solicitação de capacidade não encontrada",
	CAPABILITY_REQUEST_ALREADY_RESOLVED:
		"A solicitação de capacidade já foi resolvida",
	CAPABILITY_REQUEST_OWNER_MISMATCH:
		"A solicitação de capacidade não pertence a este usuário",
	FRESH_SESSION_REQUIRED:
		"Esta operação exige uma sessão de autenticação recente. Autentique-se novamente e tente outra vez.",
	CAPABILITY_DENIED: "A solicitação de capacidade foi negada",
	AGENT_LIMIT_REACHED: "Número máximo de agentes ativos por usuário atingido",
	AUTONOMOUS_OWNER_REQUIRED:
		"Agentes autônomos exigem que um proprietário seja identificado",
	CIBA_NOT_FOUND: "Solicitação de autenticação CIBA não encontrada",
	CIBA_EXPIRED: "A solicitação de autenticação CIBA expirou",
	CIBA_ALREADY_RESOLVED: "A solicitação de autenticação CIBA já foi resolvida",
	CIBA_SLOW_DOWN: "Consultas frequentes demais, diminua o ritmo",
	UNKNOWN_CAPABILITIES: "Um ou mais nomes de capacidade não são reconhecidos",
	CAPABILITY_NOT_FOUND: "A capacidade não existe",
	AUTH_REQUIRED_FOR_CAPABILITIES:
		"Este servidor exige autenticação para listar as capacidades. Conecte primeiro um agente e tente novamente com o JWT do agente.",
	CONSTRAINT_VIOLATED: "Uma ou mais restrições de capacidade foram violadas",
	EXECUTE_NOT_CONFIGURED:
		"O servidor não configurou um manipulador de execução de capacidades",
	UNKNOWN_CONSTRAINT_OPERATOR: "A restrição contém um operador não reconhecido",
	APPROVAL_EXPIRED: "A solicitação de aprovação expirou",
	WEBAUTHN_NOT_ENROLLED:
		"Nenhuma chave de acesso registrada. Registre uma chave de acesso antes de aprovar capacidades que exigem prova de presença física.",
	WEBAUTHN_REQUIRED:
		"Esta aprovação exige prova de presença física. Conclua o desafio WebAuthn.",
	WEBAUTHN_VERIFICATION_FAILED: "Falha na verificação WebAuthn",

	// SAML identity provider plugin
	UNKNOWN_SERVICE_PROVIDER: "Provedor de serviços SAML desconhecido",
	ACS_URL_NOT_ALLOWED:
		"A AssertionConsumerServiceURL não está registrada para este provedor de serviços",
	IDP_INITIATED_NOT_ALLOWED:
		"Este aplicativo não aceita logins iniciados pelo provedor de identidade",
	INVALID_SAML_REQUEST: "Solicitação SAML inválida",
	UNSIGNED_SAML_REQUEST:
		"Este provedor de serviços exige AuthnRequests assinados",
	DUPLICATE_REQUEST_ID: "Este AuthnRequest já foi processado",
	RELAY_STATE_TOO_LONG: "RelayState excede o comprimento permitido",
	PENDING_REQUEST_NOT_FOUND:
		"A solicitação de login SAML expirou ou já foi usada",
	ACCOUNT_INACTIVE: "Sua conta não está ativa",
	SESSION_NOT_ALLOWED:
		"Este tipo de sessão não pode ser usado para entrar em outros aplicativos",
	REAUTHENTICATION_REQUIRED: "Este aplicativo exige que você entre novamente",
	LOGOUT_NOT_SUPPORTED:
		"Este aplicativo não está configurado para logout único",
	LOGOUT_STATE_NOT_FOUND: "O logout expirou ou já foi concluído",
	INVALID_RETURN_TO: "O endereço de retorno após o logout não é permitido",
	REGISTRY_NOT_ALLOWED:
		"Você não tem permissão para gerenciar provedores de serviços SAML",
	INVALID_SERVICE_PROVIDER: "Configuração do provedor de serviços inválida",
	SERVICE_PROVIDER_EXISTS:
		"Já existe um provedor de serviços com este id ou entity ID",
	SERVICE_PROVIDER_NOT_FOUND: "Provedor de serviços não encontrado",
	SERVICE_PROVIDER_IN_CODE:
		"Este provedor de serviços é definido no código e não pode ser gerenciado aqui",
	INVALID_TENANT: "Locatário inválido",
	TENANT_EXISTS:
		"Esta organização já é um locatário, ou a chave do locatário já está em uso",
	TENANT_NOT_FOUND: "Locatário não encontrado",
	TENANT_HAS_SERVICE_PROVIDERS:
		"Este locatário ainda tem provedores de serviços; remova-os primeiro",
	TENANT_KEY_RETIRED:
		"Esta chave de locatário pertencia a um locatário excluído e não pode ser usada novamente",
	INVALID_TENANT_SIGNING_KEY: "Chave de assinatura inválida",
	TENANT_SIGNING_KEY_EXISTS:
		"Este locatário já tem uma próxima chave de assinatura; ative-a primeiro",
	TENANT_SIGNING_KEY_NOT_FOUND:
		"Este locatário não tem chave de assinatura nesse estado",
	TENANT_SIGNING_KEY_TOO_NEW:
		"A próxima chave de assinatura não está publicada há tempo suficiente para ser ativada",
	INVALID_SIGNING_KEY: "Chave de assinatura inválida",
	SIGNING_KEY_EXISTS:
		"Já existe uma próxima chave de assinatura; ative-a primeiro",
	SIGNING_KEY_NOT_FOUND: "Não há chave de assinatura nesse estado",
	SIGNING_KEY_TOO_NEW:
		"A próxima chave de assinatura não está publicada há tempo suficiente para ser ativada",
};

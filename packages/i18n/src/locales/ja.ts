import type { TranslationDictionary } from "../types";

/**
 * Japanese translations
 */
export const ja: TranslationDictionary = {
	USER_NOT_FOUND: "ユーザーが見つかりません",
	FAILED_TO_CREATE_USER: "ユーザーの作成に失敗しました",
	FAILED_TO_CREATE_SESSION: "セッションの作成に失敗しました",
	FAILED_TO_UPDATE_USER: "ユーザーの更新に失敗しました",
	FAILED_TO_DELETE_USER: "ユーザーの削除に失敗しました",
	FAILED_TO_GET_SESSION: "セッションの取得に失敗しました",
	INVALID_PASSWORD: "パスワードが無効です",
	INVALID_EMAIL: "メールアドレスが無効です",
	INVALID_EMAIL_OR_PASSWORD: "メールアドレスまたはパスワードが無効です",
	INVALID_USER: "ユーザーが無効です",
	SOCIAL_ACCOUNT_ALREADY_LINKED: "ソーシャルアカウントはすでに連携されています",
	PROVIDER_NOT_FOUND: "プロバイダーが見つかりません",
	INVALID_TOKEN: "トークンが無効です",
	TOKEN_EXPIRED: "トークンの有効期限が切れています",
	FAILED_TO_GET_USER_INFO: "ユーザー情報の取得に失敗しました",
	USER_EMAIL_NOT_FOUND: "ユーザーのメールアドレスが見つかりません",
	EMAIL_NOT_VERIFIED: "メールアドレスが確認されていません",
	PASSWORD_TOO_SHORT: "パスワードが短すぎます",
	PASSWORD_TOO_LONG: "パスワードが長すぎます",
	USER_ALREADY_EXISTS: "ユーザーはすでに存在します",
	USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL:
		"ユーザーはすでに存在します。別のメールアドレスをご使用ください。",
	EMAIL_CAN_NOT_BE_UPDATED: "メールアドレスは更新できません",
	CREDENTIAL_ACCOUNT_NOT_FOUND: "認証アカウントが見つかりません",
	SESSION_EXPIRED:
		"セッションの有効期限が切れています。このアクションを実行するには再認証してください。",
	FAILED_TO_UNLINK_LAST_ACCOUNT:
		"最後のアカウントの連携を解除することはできません",
	ACCOUNT_NOT_FOUND: "アカウントが見つかりません",
	USER_ALREADY_HAS_PASSWORD:
		"ユーザーにはすでにパスワードが設定されています。アカウントを削除するにはパスワードを入力してください。",
	VERIFICATION_EMAIL_NOT_ENABLED: "確認メールが有効化されていません",
	EMAIL_ALREADY_VERIFIED: "メールアドレスはすでに確認済みです",
	EMAIL_MISMATCH: "メールアドレスが一致しません",
	SESSION_NOT_FRESH: "セッションが最新ではありません",
	LINKED_ACCOUNT_ALREADY_EXISTS: "連携アカウントはすでに存在します",
	VALIDATION_ERROR: "バリデーションエラー",
	MISSING_FIELD: "このフィールドは必須です",
	PASSWORD_ALREADY_SET: "ユーザーにはすでにパスワードが設定されています",
	ID_TOKEN_NOT_SUPPORTED: "id_token はサポートされていません",
	INVALID_ID_TOKEN_NONCE:
		"id_token の nonce が存在しないか、有効期限切れか、不明です",
	ID_TOKEN_NONCE_NOT_ENABLED:
		"このプロバイダーでは id_token nonce の発行が有効になっていません",
	CHANGE_EMAIL_DISABLED: "メールアドレスの変更は無効になっています",
	CROSS_SITE_NAVIGATION_LOGIN_BLOCKED:
		"クロスサイトナビゲーションによるログインがブロックされました。このリクエストは CSRF 攻撃の可能性があります。",
	INVALID_ORIGIN: "オリジンが無効です",
	INVALID_CALLBACK_URL: "callbackURL が無効です",
	INVALID_REDIRECT_URL: "redirectURL が無効です",
	INVALID_ERROR_CALLBACK_URL: "errorCallbackURL が無効です",
	INVALID_NEW_USER_CALLBACK_URL: "newUserCallbackURL が無効です",
	MISSING_OR_NULL_ORIGIN: "Origin がないか null です",
	CALLBACK_URL_REQUIRED: "callbackURL は必須です",
	FAILED_TO_CREATE_VERIFICATION: "検証情報を作成できません",
	FIELD_NOT_ALLOWED: "このフィールドは設定できません",
	ASYNC_VALIDATION_NOT_SUPPORTED:
		"非同期バリデーションはサポートされていません",
	METHOD_NOT_ALLOWED_DEFER_SESSION_REQUIRED:
		"POST メソッドを使用するには、セッション設定で deferSessionRefresh を有効にする必要があります",
	BODY_MUST_BE_AN_OBJECT: "ボディはオブジェクトである必要があります",
	TOO_MANY_REQUESTS:
		"リクエストが多すぎます。しばらくしてからもう一度お試しください。",
	// Email OTP plugin
	OTP_EXPIRED: "コードの有効期限が切れています",
	INVALID_OTP: "コードが正しくありません",
	TOO_MANY_ATTEMPTS: "試行回数が多すぎます",
	SEND_VERIFICATION_NOT_IMPLEMENTED: "確認メールの送信が設定されていません",
	INVALID_OTP_TYPE: "コードの種類が無効です",
	OTP_IS_HASHED: "コードはハッシュ化して保存されているため、平文では返せません",
	CHANGE_EMAIL_WITH_OTP_DISABLED:
		"コードによるメールアドレスの変更は無効になっています",
	EMAIL_IS_THE_SAME: "メールアドレスが同じです",
	CURRENT_EMAIL_OTP_REQUIRED:
		"現在のメールアドレスを確認するにはコードが必要です",
	EMAIL_ALREADY_IN_USE: "このメールアドレスは既に使用されています",
	OTP_VERIFICATION_FAILED: "コードを確認できませんでした",
	// Two-factor plugin
	OTP_NOT_ENABLED: "ワンタイムコードは有効になっていません",
	OTP_NOT_CONFIGURED: "ワンタイムコードは利用できません",
	OTP_HAS_EXPIRED: "コードの有効期限が切れています",
	TOTP_NOT_ENABLED: "認証アプリは有効になっていません",
	TOTP_ALREADY_ENABLED: "認証アプリはすでに有効になっています",
	TOTP_NOT_CONFIGURED: "認証アプリは利用できません",
	PASSKEY_NOT_CONFIGURED: "パスキーは第 2 要素として利用できません",
	PASSKEY_NOT_REGISTERED: "先にパスキーを登録してください",
	SETUP_ALREADY_STARTED:
		"別の 2 段階認証の設定が同時に開始されました。最初からやり直してください。",
	SECOND_FACTOR_CHANGE_IN_PROGRESS:
		"このアカウントのパスキーまたは 2 段階認証に対する別の変更がまだ完了していません。もう一度お試しください。",
	SECOND_FACTOR_CHANGE_TIMED_OUT:
		"2 段階認証の変更に時間がかかりすぎたため中止されました。有効になっているか確認してから、やり直してください。",
	TWO_FACTOR_NOT_ENABLED: "2 段階認証は有効になっていません",
	BACKUP_CODES_NOT_ENABLED: "バックアップコードは有効になっていません",
	INVALID_BACKUP_CODE: "バックアップコードが正しくありません",
	INVALID_CODE: "コードが正しくありません",
	TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE:
		"試行回数が多すぎます。新しいコードをリクエストしてください。",
	ACCOUNT_TEMPORARILY_LOCKED:
		"認証の失敗が多すぎます。アカウントは一時的にロックされています。しばらくしてからもう一度お試しください。",
	INVALID_TWO_FACTOR_COOKIE:
		"ログインの手順が無効になりました。もう一度ログインしてください。",
	FAILED_TO_INVALIDATE_TWO_FACTOR_CHALLENGE:
		"二要素認証のチャレンジを無効化できませんでした",
	SECOND_FACTOR_REQUIRED:
		"このアカウントは 2 段階認証が有効です。代わりに 2 段階目のコードで確認してください。",
	PROVIDER_NOT_LINKED:
		"このサインイン方法はアカウントに連携されていません。別の方法でサインインしてから、アカウントで連携してください。",
	// Organization plugin
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_ORGANIZATION:
		"新しい組織を作成する権限がありません",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS:
		"組織数の上限に達しました",
	ORGANIZATION_ALREADY_EXISTS: "組織はすでに存在します",
	ORGANIZATION_SLUG_ALREADY_TAKEN: "組織のスラッグはすでに使用されています",
	ORGANIZATION_NOT_FOUND: "組織が見つかりません",
	ORGANIZATION_DELETION_DISABLED: "組織の削除は無効になっています",
	USER_IS_NOT_A_MEMBER_OF_THE_ORGANIZATION:
		"ユーザーは組織のメンバーではありません",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_ORGANIZATION:
		"この組織を更新する権限がありません",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_ORGANIZATION:
		"この組織を削除する権限がありません",
	NO_ACTIVE_ORGANIZATION: "アクティブな組織がありません",
	USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION:
		"ユーザーはすでにこの組織のメンバーです",
	MEMBER_NOT_FOUND: "メンバーが見つかりません",
	ROLE_NOT_FOUND: "ロールが見つかりません",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM:
		"新しいチームを作成する権限がありません",
	TEAM_ALREADY_EXISTS: "チームはすでに存在します",
	TEAM_NOT_FOUND: "チームが見つかりません",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_AS_THE_ONLY_OWNER:
		"唯一のオーナーであるため、組織を退出できません",
	YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION:
		"唯一のオーナーになっている組織があります。アカウントを削除する前に、その組織にオーナーがいなくなることを確認してください",
	YOU_CANNOT_LEAVE_THE_ORGANIZATION_WITHOUT_AN_OWNER:
		"オーナーを残さずに組織を退出することはできません",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_MEMBER:
		"このメンバーを削除する権限がありません",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION:
		"この組織にユーザーを招待する権限がありません",
	USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION:
		"ユーザーはすでにこの組織に招待されています",
	INVITATION_NOT_FOUND: "招待が見つかりません",
	YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION: "この招待の宛先ではありません",
	EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
		"招待を承諾または拒否する前に、メールアドレスの確認が必要です",
	EMAIL_VERIFICATION_REQUIRED_FOR_INVITATION:
		"セッションのメールアドレス宛ての招待を表示または一覧表示するには、メールアドレスの確認が必要です",
	YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION:
		"この招待をキャンセルする権限がありません",
	YOU_ARE_NOT_ALLOWED_TO_LIST_INVITATIONS:
		"この組織の招待を一覧表示する権限がありません",
	INVITER_IS_NO_LONGER_A_MEMBER_OF_THE_ORGANIZATION:
		"招待者はもう組織のメンバーではありません",
	YOU_ARE_NOT_ALLOWED_TO_INVITE_USER_WITH_THIS_ROLE:
		"このロールでユーザーを招待する権限がありません",
	FAILED_TO_RETRIEVE_INVITATION: "招待の取得に失敗しました",
	YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_TEAMS: "チーム数の上限に達しました",
	UNABLE_TO_REMOVE_LAST_TEAM: "最後のチームは削除できません",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_MEMBER:
		"このメンバーを更新する権限がありません",
	ORGANIZATION_MEMBERSHIP_LIMIT_REACHED: "組織のメンバー数の上限に達しました",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_TEAMS_IN_THIS_ORGANIZATION:
		"この組織でチームを作成する権限がありません",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_TEAMS_IN_THIS_ORGANIZATION:
		"この組織でチームを削除する権限がありません",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_THIS_TEAM:
		"このチームを更新する権限がありません",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_THIS_TEAM:
		"このチームを削除する権限がありません",
	INVITATION_LIMIT_REACHED: "招待数の上限に達しました",
	INVITATION_EMAIL_NOT_SENT:
		"招待メールを送信できなかったため、誰も招待されていません",
	TEAM_MEMBER_LIMIT_REACHED: "チームのメンバー数の上限に達しました",
	USER_IS_NOT_A_MEMBER_OF_THE_TEAM: "ユーザーはチームのメンバーではありません",
	YOU_CAN_NOT_ACCESS_THE_MEMBERS_OF_THIS_TEAM:
		"このチームのメンバーを一覧表示する権限がありません",
	YOU_DO_NOT_HAVE_AN_ACTIVE_TEAM: "アクティブなチームがありません",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_NEW_TEAM_MEMBER:
		"新しいメンバーを作成する権限がありません",
	YOU_ARE_NOT_ALLOWED_TO_REMOVE_A_TEAM_MEMBER:
		"チームのメンバーを削除する権限がありません",
	YOU_ARE_NOT_ALLOWED_TO_ACCESS_THIS_ORGANIZATION:
		"オーナーとしてこの組織にアクセスする権限がありません",
	YOU_ARE_NOT_A_MEMBER_OF_THIS_ORGANIZATION: "この組織のメンバーではありません",
	MISSING_AC_INSTANCE:
		"動的アクセス制御を使用するには、サーバー側の認証プラグインに定義済みの ac インスタンスが必要です。詳細はサーバーログを確認してください",
	YOU_MUST_BE_IN_AN_ORGANIZATION_TO_CREATE_A_ROLE:
		"ロールを作成するには、組織に所属している必要があります",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_A_ROLE: "ロールを作成する権限がありません",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_A_ROLE: "ロールを更新する権限がありません",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_A_ROLE: "ロールを削除する権限がありません",
	YOU_ARE_NOT_ALLOWED_TO_READ_A_ROLE: "ロールを読み取る権限がありません",
	YOU_ARE_NOT_ALLOWED_TO_LIST_A_ROLE: "ロールを一覧表示する権限がありません",
	YOU_ARE_NOT_ALLOWED_TO_GET_A_ROLE: "ロールを取得する権限がありません",
	TOO_MANY_ROLES: "この組織のロールが多すぎます",
	TOO_MANY_MEMBER_ROLES: "このメンバーには割り当てられたロールが多すぎます",
	PERMISSION_CHECK_LIMIT_EXCEEDED: "1 回の確認で要求された権限が多すぎます",
	INVALID_PERMISSION_REQUEST: "権限確認のリクエストが無効です",
	INVALID_RESOURCE: "指定された権限に無効なリソースが含まれています",
	ROLE_NAME_IS_ALREADY_TAKEN: "そのロール名はすでに使用されています",
	INVALID_ROLE_NAME: "ロール名が無効です",
	CANNOT_DELETE_A_PRE_DEFINED_ROLE: "定義済みのロールは削除できません",
	ROLE_IS_ASSIGNED_TO_MEMBERS:
		"メンバーに割り当てられているロールは削除できません。先にメンバーを別のロールに割り当て直してください",
	INVALID_TEAM_ID: "チーム ID に予約文字が含まれています",
	// Admin plugin
	YOU_CANNOT_BAN_YOURSELF: "自分自身を利用停止にすることはできません",
	YOU_ARE_NOT_ALLOWED_TO_CHANGE_USERS_ROLE:
		"ユーザーのロールを変更する権限がありません",
	YOU_ARE_NOT_ALLOWED_TO_CREATE_USERS: "ユーザーを作成する権限がありません",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS: "ユーザーを一覧表示する権限がありません",
	YOU_ARE_NOT_ALLOWED_TO_LIST_USERS_SESSIONS:
		"ユーザーのセッションを一覧表示する権限がありません",
	YOU_ARE_NOT_ALLOWED_TO_BAN_USERS: "ユーザーを利用停止にする権限がありません",
	YOU_ARE_NOT_ALLOWED_TO_IMPERSONATE_USERS:
		"ユーザーになりすます権限がありません",
	YOU_ARE_NOT_ALLOWED_TO_REVOKE_USERS_SESSIONS:
		"ユーザーのセッションを取り消す権限がありません",
	YOU_ARE_NOT_ALLOWED_TO_DELETE_USERS: "ユーザーを削除する権限がありません",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PASSWORD:
		"ユーザーのパスワードを設定する権限がありません",
	BANNED_USER: "このアプリケーションの利用が停止されています",
	YOU_ARE_NOT_ALLOWED_TO_GET_USER: "ユーザーを取得する権限がありません",
	NO_DATA_TO_UPDATE: "更新するデータがありません",
	TWO_FACTOR_CLAIM_CANNOT_BE_UPDATED:
		"アカウントの 2 段階認証のロックは設定できません",
	TWO_FACTOR_ENABLED_MUST_BE_A_BOOLEAN:
		"twoFactorEnabled は true または false である必要があります",
	TWO_FACTOR_NEEDS_A_SECOND_STEP:
		"このアカウントには 2 段階目に使える手段がありません。2 段階認証はアカウント自身が有効にするか、送信されるコードまたはパスキーが必要です。",
	YOU_ARE_NOT_ALLOWED_TO_UPDATE_USERS: "ユーザーを更新する権限がありません",
	YOU_CANNOT_REMOVE_YOURSELF: "自分自身を削除することはできません",
	YOU_ARE_NOT_ALLOWED_TO_SET_NON_EXISTENT_VALUE:
		"存在しないロール値を設定する権限がありません",
	YOU_CANNOT_IMPERSONATE_ADMINS: "管理者になりすますことはできません",
	INVALID_ROLE_TYPE: "ロールの種類が無効です",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_EMAIL:
		"ユーザーのメールアドレスを更新する権限がありません",
	YOU_ARE_NOT_ALLOWED_TO_SET_USERS_PHONE_NUMBER:
		"ユーザーの電話番号を更新する権限がありません",
	PASSWORD_CANNOT_BE_UPDATED_VIA_UPDATE_USER:
		"update-user ではパスワードを更新できません。代わりに set-user-password エンドポイントを使用してください",
	USER_ID_CANNOT_BE_UPDATED: "ユーザー ID は更新できません",
	// Phone number plugin
	INVALID_PHONE_NUMBER: "電話番号が無効です",
	PHONE_NUMBER_EXIST: "電話番号はすでに存在します",
	PHONE_NUMBER_NOT_EXIST: "電話番号が登録されていません",
	INVALID_PHONE_NUMBER_OR_PASSWORD: "電話番号またはパスワードが無効です",
	UNEXPECTED_ERROR: "予期しないエラー",
	OTP_NOT_FOUND: "OTP が見つかりません",
	PHONE_NUMBER_NOT_VERIFIED: "電話番号が確認されていません",
	PHONE_NUMBER_PENDING_VERIFICATION:
		"電話番号にはアカウント所有権の証明が必要です",
	PHONE_NUMBER_CANNOT_BE_UPDATED: "電話番号は更新できません",
	PHONE_NUMBER_CANNOT_BE_SET: "電話番号は確認によってのみ設定できます",
	SEND_OTP_NOT_IMPLEMENTED: "sendOTP が実装されていません",
	// Username plugin
	INVALID_USERNAME_OR_PASSWORD: "ユーザー名またはパスワードが無効です",
	USERNAME_IS_ALREADY_TAKEN:
		"ユーザー名はすでに使用されています。別のユーザー名をお試しください。",
	USERNAME_TOO_SHORT: "ユーザー名が短すぎます",
	USERNAME_TOO_LONG: "ユーザー名が長すぎます",
	INVALID_USERNAME: "ユーザー名が無効です",
	INVALID_DISPLAY_USERNAME: "表示ユーザー名が無効です",
	USERNAME_IS_IMMUTABLE: "ユーザー名は更新できません",
	// Waitlist plugin
	INVITATION_REQUIRED: "登録するには招待が必要です",
	INVALID_INVITATION: "招待が無効か、有効期限が切れています",
	NOT_ALLOWED_TO_MANAGE_WAITLIST:
		"ウェイティングリストを管理する権限がありません",
	// Audit log plugin
	NOT_ALLOWED_TO_READ_AUDIT_LOG:
		"これらの監査ログのエントリを読む権限がありません",
	// Passkey plugin
	ORIGIN_NOT_CONFIGURED:
		"パスキーのオリジンが設定されていません。パスキープラグインの `origin` オプションを設定するか、`baseURL` を設定してください。",
	CHALLENGE_NOT_FOUND: "チャレンジが見つかりません",
	SIGN_IN_DISABLED: "パスキーのみでのログインは無効になっています",
	SETUP_NOT_STARTED: "完了待ちのパスキーによる 2 段階認証の設定はありません。",
	USER_VERIFICATION_REQUIRED:
		"このアカウントは 2 段階認証が有効です。パスワードでログインするか、PIN、指紋、または顔を確認するパスキーでログインしてください。",
	PASSKEY_REMOVAL_PENDING:
		"このアカウントのパスキーの 1 つが削除処理中で、データベースでの確認がまだ完了していません。このパスキーはもうアカウントのパスキーとして扱われません。完了するまで他のパスキーは削除できないため、その削除をもう一度リクエストしてください。",
	PASSKEY_NOT_REMOVED:
		"パスキーを削除できませんでした。何も変更されていません。",
	ONLY_SECOND_FACTOR:
		"このパスキーはアカウントの唯一の第 2 要素です。削除する前に、別の第 2 要素を追加するか、2 段階認証を無効にしてください。",
	YOU_ARE_NOT_ALLOWED_TO_REGISTER_THIS_PASSKEY:
		"このパスキーを登録する権限がありません",
	FAILED_TO_VERIFY_REGISTRATION: "登録の検証に失敗しました",
	PASSKEY_NOT_FOUND: "パスキーが見つかりません",
	AUTHENTICATION_FAILED: "認証に失敗しました",
	UNABLE_TO_CREATE_SESSION: "セッションを作成できません",
	FAILED_TO_UPDATE_PASSKEY: "パスキーの更新に失敗しました",
	PREVIOUSLY_REGISTERED: "すでに登録済みです",
	REGISTRATION_CANCELLED: "登録がキャンセルされました",
	AUTH_CANCELLED: "認証がキャンセルされました",
	UNKNOWN_ERROR: "問題が発生しました",
	SESSION_REQUIRED: "パスキーの登録には認証済みのセッションが必要です",
	RESOLVE_USER_REQUIRED:
		"requireSession が false の場合、パスキーの登録には認証済みのセッションまたは resolveUser コールバックが必要です",
	RESOLVED_USER_INVALID: "解決されたユーザーが無効です",
	// Anonymous plugin
	INVALID_EMAIL_FORMAT: "メールアドレスが有効な形式で生成されませんでした",
	COULD_NOT_CREATE_SESSION: "セッションを作成できませんでした",
	ANONYMOUS_USERS_CANNOT_SIGN_IN_AGAIN_ANONYMOUSLY:
		"匿名ユーザーは再度匿名でログインできません",
	FAILED_TO_DELETE_ANONYMOUS_USER: "匿名ユーザーの削除に失敗しました",
	FAILED_TO_DELETE_ANONYMOUS_USER_SESSIONS:
		"匿名ユーザーのセッションの削除に失敗しました",
	USER_IS_NOT_ANONYMOUS: "ユーザーは匿名ではありません",
	DELETE_ANONYMOUS_USER_DISABLED: "匿名ユーザーの削除は無効になっています",
	// Multi-session plugin
	INVALID_SESSION_TOKEN: "セッショントークンが無効です",
	// Generic OAuth plugin
	INVALID_OAUTH_CONFIGURATION: "OAuth 設定が無効です",
	TOKEN_URL_NOT_FOUND: "OAuth 設定が無効です。トークン URL が見つかりません。",
	PUSHED_AUTHORIZATION_REQUEST_FAILED: "プッシュ認可リクエストに失敗しました",
	USER_INFO_SUBJECT_MISMATCH:
		"UserInfo レスポンスと ID トークンが異なるユーザーを示しています",
	// Device authorization plugin
	INVALID_DEVICE_CODE: "デバイスコードが無効です",
	EXPIRED_DEVICE_CODE: "デバイスコードの有効期限が切れています",
	EXPIRED_USER_CODE: "ユーザーコードの有効期限が切れています",
	AUTHORIZATION_PENDING: "認可待ちです",
	ACCESS_DENIED: "アクセスが拒否されました",
	INVALID_USER_CODE: "ユーザーコードが無効です",
	DEVICE_CODE_ALREADY_PROCESSED: "デバイスコードはすでに処理されています",
	DEVICE_CODE_NOT_CLAIMED:
		"デバイスコードが検証セッションにまだ紐付けられていないため、承認または拒否する前に、ログインした状態で `user_code` を指定して `GET /device` を呼び出してください",
	POLLING_TOO_FREQUENTLY: "ポーリングの頻度が高すぎます",
	INVALID_DEVICE_CODE_STATUS: "デバイスコードのステータスが無効です",
	AUTHENTICATION_REQUIRED: "認証が必要です",
	// Captcha plugin
	VERIFICATION_FAILED: "Captcha の検証に失敗しました",
	MISSING_RESPONSE: "CAPTCHA レスポンスがありません",
	// OAuth popup plugin
	POPUP_SIGN_IN_FAILED: "ポップアップでのログインに失敗しました",
	POPUP_BLOCKED:
		"ログイン用のポップアップがブラウザーによってブロックされました",
	POPUP_CLOSED: "ログイン用のポップアップが完了前に閉じられました",
	POPUP_TIMEOUT: "ログイン用のポップアップがタイムアウトしました",
	// Have I Been Pwned plugin
	PASSWORD_COMPROMISED:
		"入力されたパスワードは漏えいしています。別のパスワードを選択してください。",
	// API key plugin
	INVALID_METADATA_TYPE:
		"metadata はオブジェクトまたは undefined である必要があります",
	REFILL_AMOUNT_AND_INTERVAL_REQUIRED:
		"refillInterval を指定する場合、refillAmount は必須です",
	REFILL_INTERVAL_AND_AMOUNT_REQUIRED:
		"refillAmount を指定する場合、refillInterval は必須です",
	USER_BANNED: "ユーザーは利用停止になっています",
	UNAUTHORIZED_SESSION: "セッションが認可されていないか、無効です",
	KEY_NOT_FOUND: "API キーが見つかりません",
	KEY_DISABLED: "API キーは無効になっています",
	KEY_EXPIRED: "API キーの有効期限が切れています",
	USAGE_EXCEEDED: "API キーが使用上限に達しました",
	KEY_NOT_RECOVERABLE: "API キーは復元できません",
	EXPIRES_IN_IS_TOO_SMALL: "expiresIn が定義済みの最小値を下回っています。",
	EXPIRES_IN_IS_TOO_LARGE: "expiresIn が定義済みの最大値を上回っています。",
	INVALID_REMAINING: "残り回数が大きすぎるか、小さすぎます。",
	INVALID_PREFIX_LENGTH: "プレフィックスの長さが長すぎるか、短すぎます。",
	INVALID_NAME_LENGTH: "名前の長さが長すぎるか、短すぎます。",
	METADATA_DISABLED: "metadata は無効になっています。",
	RATE_LIMIT_EXCEEDED: "レート制限を超えました。",
	RATE_LIMITED: "レート制限を超えました。",
	NO_VALUES_TO_UPDATE: "更新する値がありません。",
	KEY_DISABLED_EXPIRATION: "キーの有効期限のカスタム値は無効になっています。",
	INVALID_API_KEY: "API キーが無効です。",
	INVALID_USER_ID_FROM_API_KEY: "API キーから取得したユーザー ID が無効です。",
	INVALID_REFERENCE_ID_FROM_API_KEY: "API キーから取得した参照 ID が無効です。",
	INVALID_API_KEY_GETTER_RETURN_TYPE:
		"API キーのゲッターが無効な型のキーを返しました。string である必要があります。",
	SERVER_ONLY_PROPERTY:
		"設定しようとしているプロパティは、サーバーの認証インスタンスからのみ設定できます。",
	FAILED_TO_UPDATE_API_KEY: "API キーの更新に失敗しました",
	NAME_REQUIRED: "API キーの名前は必須です。",
	ORGANIZATION_ID_REQUIRED: "組織が所有する API キーには組織 ID が必須です。",
	USER_NOT_MEMBER_OF_ORGANIZATION:
		"この API キーを所有する組織のメンバーではありません。",
	INSUFFICIENT_API_KEY_PERMISSIONS:
		"組織の API キーに対してこのアクションを実行する権限がありません。",
	NO_DEFAULT_API_KEY_CONFIGURATION_FOUND:
		"デフォルトの api-key 設定が見つかりません。",
	ORGANIZATION_PLUGIN_REQUIRED:
		"組織が所有する API キーには組織プラグインが必要です。組織プラグインをインストールして設定してください。",
	// CIBA plugin
	INVALID_SCOPE:
		"リクエストされたスコープには 'openid' が含まれている必要があります",
	RESOURCE_DROPS_OPENID:
		"リクエストされたリソースでは 'openid' スコープが許可されていません",
	UNAPPROVED_RESOURCE:
		"リクエストされたリソースは、このリクエストでは承認されていません",
	INVALID_BINDING_MESSAGE:
		"binding_message はプレーンテキストである必要があります",
	UNKNOWN_USER_ID: "ヒントで指定されたユーザーが見つかりませんでした",
	EXACTLY_ONE_HINT:
		"login_hint、id_token_hint、login_hint_token のいずれか 1 つだけを指定する必要があります",
	UNSUPPORTED_HINT: "login_hint のみサポートされています",
	UNSUPPORTED_DELIVERY_MODE:
		"クライアントは、このサーバーがサポートする配信モードで登録されていません",
	NOTIFICATION_TOKEN_REQUIRED:
		"ping 配信には client_notification_token が必須です",
	INVALID_AUTH_REQ_ID: "auth_req_id が無効か、すでに使用されています",
	EXPIRED_AUTH_REQ_ID: "auth_req_id の有効期限が切れています",
	UNKNOWN_REQUEST:
		"このログインリクエストは無効か、有効期限が切れているか、別のアカウントに送信されたものです",
	SCOPE_NOT_REQUESTED:
		"承認されたスコープは、リクエストされたスコープに含まれている必要があります",
	INVALID_AUTHORIZATION_DETAILS:
		"authorization_details の形式が正しくないか、サポートされていない種類であるか、その種類に対して無効です",
	AUTHORIZATION_DETAILS_ON_POLL:
		"トークンエンドポイントのポーリング時には authorization_details は受け付けられません",
	INVALID_ACTOR:
		"このリクエストのアクターは、有効な RFC 8693 の act クレームではありません",
	UNSUPPORTED_ACR:
		'acr（指定がない場合は "0"）がプロバイダーの acrValuesSupported に含まれていません',
	// SSO plugin
	SINGLE_LOGOUT_NOT_ENABLED: "シングルログアウトは有効になっていません",
	INVALID_LOGOUT_RESPONSE: "LogoutResponse が無効です",
	INVALID_LOGOUT_REQUEST: "LogoutRequest が無効です",
	LOGOUT_FAILED_AT_IDP: "IdP でのログアウトに失敗しました",
	IDP_SLO_NOT_SUPPORTED:
		"IdP はシングルログアウトサービスをサポートしていません",
	SAML_PROVIDER_NOT_FOUND: "SAML プロバイダーが見つかりません",
	CERT_SOURCE_MISSING:
		"samlConfig には、署名証明書（cert または idpMetadata.cert）か、idpMetadata.metadata の XML ドキュメントのいずれかが必要です。",
	// SSO: provider registration and domain verification
	DOMAIN_VERIFIED: "ドメインはすでに確認済みです",
	IDENTIFIER_TOO_LONG:
		"確認用の識別子が DNS ラベルの上限である 63 文字を超えています",
	NO_PENDING_VERIFICATION: "保留中のドメイン確認はありません",
	DOMAIN_VERIFICATION_FAILED:
		"ドメインの所有権を確認できませんでした。しばらくしてからもう一度お試しください",
	INVALID_DOMAIN: "ドメインが無効です",
	SSO_PROVIDER_CHANGED:
		"リクエストの処理中に SSO プロバイダーが変更されました。プロバイダーを再読み込みして、もう一度お試しください",
	SSO_PROVIDER_MUTATION_REJECTED: "SSO プロバイダーの変更は許可されていません",
	SAML_SP_METADATA_ASSERTION_SIGNATURE_MISMATCH:
		"SAML サービスプロバイダーのメタデータは、署名付きアサーションを必須にする必要があります",
	SAML_INVALID_SP_METADATA: "SAML サービスプロバイダーのメタデータが無効です",
	// SSO: managing a provider, and what a callback sends on as `error=`
	SSO_PROVIDER_REGISTRATION_DISABLED:
		"SSO プロバイダーの登録は無効になっています",
	SSO_PROVIDER_LIMIT_REACHED: "SSO プロバイダーの上限数に達しました",
	SSO_NOT_AN_ORGANIZATION_MEMBER: "この組織のメンバーではありません",
	SSO_ORGANIZATION_ADMIN_REQUIRED:
		"SSO プロバイダーを登録するには、組織のオーナーまたは管理者である必要があります",
	SSO_PROVIDER_ID_RESERVED:
		"このプロバイダー ID は予約されており、SSO プロバイダーには使用できません",
	SSO_PROVIDER_ALREADY_EXISTS:
		"このプロバイダー ID の SSO プロバイダーはすでに存在します",
	SSO_PROVIDER_NOT_FOUND: "SSO プロバイダーが見つかりません",
	SSO_DOMAIN_NOT_VERIFIED: "プロバイダーのドメインが確認されていません",
	SSO_INVALID_PROVIDER: "SSO プロバイダーが無効です",
	SSO_PROVIDER_PRIVATE_ADDRESS:
		"この SSO プロバイダーはプライベートネットワーク上にあるため使用できません",
	SSO_PROVIDER_ORIGIN_NOT_ALLOWED:
		"この SSO プロバイダーには、許可されたアドレスの一覧にないアドレスがあります",
	SSO_PROVIDER_ACCESS_DENIED: "このプロバイダーへのアクセス権がありません",
	SSO_PROVIDER_HAS_LINKED_ACCOUNTS:
		"リンクされたアカウントがある間は、SSO プロバイダーの識別フィールドを変更できません",
	MISSING_USER_INFO:
		"ID プロバイダーからユーザー ID もメールアドレスも送信されませんでした",
	SSO_PROFILE_MAPPING_FAILED: "SSO プロフィールをマッピングできませんでした",
	SSO_USER_RESOLUTION_FAILED: "SSO ユーザーを特定できませんでした",
	// SIWE plugin
	SIWE_INVALID_NONCE:
		"SIWE getNonce は ERC-4361 の nonce（8〜250 文字の英数字）を返す必要があります。",
	UNAUTHORIZED_SIWE_MESSAGE_MISMATCH:
		"認証されていません: SIWE メッセージが想定された nonce、ドメイン、アドレス、またはチェーン ID と一致しません",
	UNAUTHORIZED_INVALID_OR_EXPIRED_NONCE:
		"認証されていません: nonce が無効か期限切れです",
	UNAUTHORIZED_SIWE_MESSAGE_EXPIRED:
		"認証されていません: SIWE メッセージの有効期限が切れています",
	UNAUTHORIZED_SIWE_MESSAGE_NOT_YET_VALID:
		"認証されていません: SIWE メッセージはまだ有効ではありません",
	// DBSC plugin
	INVALID_REGISTRATION: "デバイスに紐付いたセッションの登録が無効です",
	SESSION_ALREADY_BOUND: "セッションはすでにデバイスに紐付けられています",
	// OpsisID plugin
	OPSISID_UNAVAILABLE: "OpsisID に接続できないか、リクエストが拒否されました",
	WEBHOOK_NOT_CONFIGURED: "OpsisID の Webhook シークレットが設定されていません",
	INVALID_WEBHOOK_SIGNATURE: "OpsisID の Webhook 署名が無効です",
	// Agent auth plugin
	INVALID_REQUEST:
		"リクエストの形式が正しくないか、必須フィールドが不足しているか、パラメータの型が無効です",
	INVALID_JWT: "JWT が無効か、有効期限切れか、署名の検証に失敗しました",
	AGENT_REVOKED: "エージェントは失効されています",
	GRANT_REVOKED: "ケイパビリティの権限付与は取り消されています",
	AGENT_EXPIRED: "エージェントのセッションの有効期限が切れています",
	ABSOLUTE_LIFETIME_EXCEEDED: "エージェントの最大有効期間が経過しました",
	AGENT_PENDING: "エージェントはまだ承認待ちです",
	AGENT_REJECTED: "エージェントの登録は拒否されました",
	AGENT_CLAIMED: "エージェントは引き継がれたため、現在は有効ではありません",
	AGENT_NOT_EXPIRED: "エージェントは有効期限切れの状態ではありません",
	HOST_REVOKED: "ホストは失効されています",
	HOST_PENDING: "ホストはまだ承認待ちです",
	UNAUTHORIZED: "この操作を行う権限がありません",
	INTERNAL_ERROR: "サーバーはリクエストを完了できませんでした",
	UNSUPPORTED_MODE: "指定されたモードはこのサーバーではサポートされていません",
	UNSUPPORTED_ALGORITHM:
		"鍵のアルゴリズムは、サーバーがサポートするアルゴリズムに含まれていません",
	INVALID_CAPABILITIES:
		"指定されたケイパビリティ名の中に、存在しないかブロックされているものがあります",
	AGENT_EXISTS: "この公開鍵を持つエージェントはすでに登録されています",
	ALREADY_GRANTED: "リクエストされたケイパビリティはすべて付与済みです",
	CAPABILITY_NOT_GRANTED:
		"エージェントには、このケイパビリティに対する有効な権限付与がありません",
	LIMIT_EXCEEDED:
		"リクエストが、このケイパビリティに対するエージェントの上限を超えています",
	CAPABILITY_BLOCKED:
		"リクエストされたケイパビリティの中に、サーバーのポリシーでブロックされているものがあります",
	AGENT_NOT_FOUND: "エージェントが見つかりません",
	HOST_NOT_FOUND: "ホストが見つかりません",
	INVALID_PUBLIC_KEY: "公開鍵が無効か、形式が正しくありません",
	JWT_REPLAY: "この JWT はすでに使用されています",
	REQUEST_BINDING_MISMATCH: "リクエストのバインディングが JWT と一致しません",
	HOST_EXPIRED: "ホストの有効期限が切れています",
	HOST_ALREADY_LINKED: "ホストはすでに別のユーザーにリンクされています",
	HOST_KEY_PROOF_REQUIRED:
		"このエンドポイントでホスト鍵を登録するには、ホスト鍵の所有証明（その鍵で署名した host-key-proof+jwt）が必要です。この証明を送信する @entro-auth/agent と @entro-auth/agent-cli をアップグレードしてください。",
	HOST_KEY_PROOF_INVALID:
		"ホスト鍵の所有証明が無効か、有効期限切れか、再利用されているか、このリクエストに紐付けられていません",
	HOST_NOT_PENDING_ENROLLMENT: "ホストは登録待ちの状態ではありません",
	DYNAMIC_HOST_REGISTRATION_DISABLED:
		"ホストの動的登録は無効になっています。`agentAuth({...})` に `allowDynamicHostRegistration: true` を渡して有効にするか、`POST /host/create` と `POST /host/enroll` でホストを事前登録してください。https://entroauth.com/docs/plugins/agent-auth を参照してください",
	ENROLLMENT_TOKEN_INVALID: "登録トークンが無効です",
	ENROLLMENT_TOKEN_EXPIRED: "登録トークンの有効期限が切れています",
	CAPABILITY_REQUEST_NOT_FOUND: "ケイパビリティのリクエストが見つかりません",
	CAPABILITY_REQUEST_ALREADY_RESOLVED:
		"ケイパビリティのリクエストはすでに処理されています",
	CAPABILITY_REQUEST_OWNER_MISMATCH:
		"ケイパビリティのリクエストはこのユーザーのものではありません",
	FRESH_SESSION_REQUIRED:
		"この操作には、新しい認証セッションが必要です。再認証してから、もう一度お試しください。",
	CAPABILITY_DENIED: "ケイパビリティのリクエストは拒否されました",
	AGENT_LIMIT_REACHED: "ユーザーごとの有効なエージェント数の上限に達しました",
	AUTONOMOUS_OWNER_REQUIRED:
		"自律型エージェントには、所有者を特定できる必要があります",
	CIBA_NOT_FOUND: "CIBA 認証リクエストが見つかりません",
	CIBA_EXPIRED: "CIBA 認証リクエストの有効期限が切れています",
	CIBA_ALREADY_RESOLVED: "CIBA 認証リクエストはすでに処理されています",
	CIBA_SLOW_DOWN: "ポーリングの頻度が高すぎます。間隔を空けてください",
	UNKNOWN_CAPABILITIES: "認識できないケイパビリティ名があります",
	CAPABILITY_NOT_FOUND: "ケイパビリティが存在しません",
	AUTH_REQUIRED_FOR_CAPABILITIES:
		"このサーバーでは、ケイパビリティを一覧表示するには認証が必要です。先にエージェントを接続してから、エージェントの JWT を使って再試行してください。",
	CONSTRAINT_VIOLATED: "ケイパビリティの制約に違反しています",
	EXECUTE_NOT_CONFIGURED:
		"サーバーにケイパビリティの実行ハンドラーが設定されていません",
	UNKNOWN_CONSTRAINT_OPERATOR: "制約に認識できない演算子が含まれています",
	APPROVAL_EXPIRED: "承認リクエストの有効期限が切れています",
	WEBAUTHN_NOT_ENROLLED:
		"パスキーが登録されていません。本人がその場にいることの証明が必要なケイパビリティを承認する前に、パスキーを登録してください。",
	WEBAUTHN_REQUIRED:
		"この承認には、本人がその場にいることの証明が必要です。WebAuthn チャレンジを完了してください。",
	WEBAUTHN_VERIFICATION_FAILED: "WebAuthn の検証に失敗しました",

	// SAML identity provider plugin
	UNKNOWN_SERVICE_PROVIDER: "不明な SAML サービスプロバイダーです",
	ACS_URL_NOT_ALLOWED:
		"AssertionConsumerServiceURL はこのサービスプロバイダーに登録されていません",
	IDP_INITIATED_NOT_ALLOWED:
		"このアプリケーションは、ID プロバイダーから開始されたサインインを受け付けません",
	INVALID_SAML_REQUEST: "SAML リクエストが無効です",
	UNSIGNED_SAML_REQUEST:
		"このサービスプロバイダーは署名付きの AuthnRequest を必要とします",
	DUPLICATE_REQUEST_ID: "この AuthnRequest はすでに処理されています",
	RELAY_STATE_TOO_LONG: "RelayState が許可された長さを超えています",
	PENDING_REQUEST_NOT_FOUND:
		"SAML サインインリクエストの有効期限が切れているか、すでに使用されています",
	ACCOUNT_INACTIVE: "アカウントが有効ではありません",
	SESSION_NOT_ALLOWED:
		"この種類のセッションは、他のアプリケーションへのサインインには使用できません",
	REAUTHENTICATION_REQUIRED:
		"このアプリケーションでは、もう一度サインインする必要があります",
	LOGOUT_NOT_SUPPORTED:
		"このアプリケーションはシングルログアウト用に設定されていません",
	LOGOUT_STATE_NOT_FOUND:
		"ログアウトの有効期限が切れているか、すでに完了しています",
	INVALID_RETURN_TO: "ログアウト後の戻り先アドレスは許可されていません",
	REGISTRY_NOT_ALLOWED: "SAML サービスプロバイダーを管理する権限がありません",
	INVALID_SERVICE_PROVIDER: "サービスプロバイダーの設定が無効です",
	SERVICE_PROVIDER_EXISTS:
		"この id または entity ID のサービスプロバイダーはすでに存在します",
	SERVICE_PROVIDER_NOT_FOUND: "サービスプロバイダーが見つかりません",
	SERVICE_PROVIDER_IN_CODE:
		"このサービスプロバイダーはコードで定義されているため、ここでは管理できません",
	INVALID_TENANT: "テナントが無効です",
	TENANT_EXISTS:
		"この組織はすでにテナントであるか、テナントキーが使用されています",
	TENANT_NOT_FOUND: "テナントが見つかりません",
	TENANT_HAS_SERVICE_PROVIDERS:
		"このテナントにはまだサービスプロバイダーがあります。先に削除してください",
	TENANT_KEY_RETIRED:
		"このテナントキーは削除済みのテナントのものであり、再利用できません",
	INVALID_TENANT_SIGNING_KEY: "署名キーが無効です",
	TENANT_SIGNING_KEY_EXISTS:
		"このテナントにはすでに次の署名キーがあります。先に有効化してください",
	TENANT_SIGNING_KEY_NOT_FOUND:
		"このテナントには、その状態の署名キーがありません",
	TENANT_SIGNING_KEY_TOO_NEW:
		"次の署名キーは、有効化できるほど長く公開されていません",
	INVALID_SIGNING_KEY: "署名キーが無効です",
	SIGNING_KEY_EXISTS: "次の署名キーがすでにあります。先に有効化してください",
	SIGNING_KEY_NOT_FOUND: "その状態の署名キーはありません",
	SIGNING_KEY_TOO_NEW: "次の署名キーは、有効化できるほど長く公開されていません",
};

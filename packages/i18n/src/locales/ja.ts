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
	SECOND_FACTOR_REQUIRED:
		"このアカウントは 2 段階認証が有効です。代わりに 2 段階目のコードで確認してください。",
};

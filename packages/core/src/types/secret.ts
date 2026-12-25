export interface SecretConfig {
	/** Map of version number → secret value */
	keys: Map<number, string>;
	/** Version that encrypts and signs new values (first entry in secrets array) */
	currentVersion: number;
	/** Legacy secret (ENTRO_AUTH_SECRET): reads bare-hex payloads and verifies values signed before `secrets` */
	legacySecret?: string;
}

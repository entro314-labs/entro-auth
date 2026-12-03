import { base64Url } from "@entro314labs/entro-auth-core/utils/base64";
import { createHash } from "@entro314labs/entro-auth-core/utils/hash";
export const defaultKeyHasher = async (token: string) => {
	const hash = await createHash("SHA-256").digest(
		new TextEncoder().encode(token),
	);
	const hashed = base64Url.encode(new Uint8Array(hash), {
		padding: false,
	});
	return hashed;
};

import { base64Url } from "@entro-auth/core/utils/base64";
import { createHash } from "@entro-auth/core/utils/hash";

export const defaultKeyHasher = async (otp: string) => {
	const hash = await createHash("SHA-256").digest(
		new TextEncoder().encode(otp),
	);
	const hashed = base64Url.encode(new Uint8Array(hash), {
		padding: false,
	});
	return hashed;
};

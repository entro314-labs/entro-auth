import { base64Url } from "@entro314labs/entro-auth-core/utils/base64";
import { createHash } from "@entro314labs/entro-auth-core/utils/hash";

export function toOTPIdentifier(
	type: "email-verification" | "sign-in" | "forget-password" | "change-email",
	email: string,
) {
	return `${type}-otp-${email}`;
}

export const defaultKeyHasher = async (otp: string) => {
	const hash = await createHash("SHA-256").digest(
		new TextEncoder().encode(otp),
	);
	const hashed = base64Url.encode(new Uint8Array(hash), {
		padding: false,
	});
	return hashed;
};

export function splitAtLastColon(input: string): [string, string] {
	const idx = input.lastIndexOf(":");
	if (idx === -1) {
		return [input, ""];
	}
	return [input.slice(0, idx), input.slice(idx + 1)];
}

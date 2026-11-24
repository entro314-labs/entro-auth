import type { AuthResult } from "./contract";

/** What every call of an Entro Auth client resolves with. */
export interface ClientResponse<Data> {
	data: Data | null;
	error: { message?: string | undefined; statusText?: string } | null;
}

/** What a sign-in call answers with, as far as the handlers read it. */
export interface SignInData {
	user?: { name: string; email: string; image?: string | null | undefined };
}

/** The data of a client call, or its error thrown for the block to show. */
export function unwrap<Data>(response: ClientResponse<Data>): Data | null {
	if (response.error) {
		throw new Error(
			response.error.message || response.error.statusText || "Request failed",
		);
	}
	return response.data;
}

/** The account a sign-in call resolved to. */
export function toResult(data: SignInData | null): AuthResult {
	const user = data?.user;
	if (!user) return {};
	return {
		account: {
			name: user.name,
			email: user.email,
			...(user.image ? { photo: user.image } : {}),
		},
	};
}

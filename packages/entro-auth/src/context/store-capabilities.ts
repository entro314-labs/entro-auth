import type { EntroAuthOptions } from "@entro314labs/entro-auth-core";

export function hasServerSessionStore(options: EntroAuthOptions): boolean {
	return !!options.database || !!options.secondaryStorage;
}

export function hasServerAccountStore(options: EntroAuthOptions): boolean {
	return !!options.database;
}

export function shouldBindAccountCookieToSessionUser(
	options: EntroAuthOptions,
): boolean {
	return hasServerAccountStore(options);
}

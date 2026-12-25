declare module "cloudflare:workers" {
	/** The D1 databases vitest.workers.config.ts binds: DB0, DB1 and on. */
	export const env: Record<string, import("@entro-auth/core").D1Database>;
}

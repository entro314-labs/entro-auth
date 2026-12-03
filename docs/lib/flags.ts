/**
 * Feature flags, read from build-time environment variables. Each is off unless set to "true".
 *
 * - `NEXT_PUBLIC_ASK_AI_ENABLED`: the Ask AI chat in the docs (its trigger, panel and `/api/docs/chat`).
 *   Needs `ANTHROPIC_API_KEY` on the server when on.
 */
export const flags = {
	askAi: process.env.NEXT_PUBLIC_ASK_AI_ENABLED === "true",
} as const;

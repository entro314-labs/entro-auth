import { POST as chat } from "@/lib/ai-chat/route";
import { flags } from "@/lib/flags";

/** Ask AI answers only when NEXT_PUBLIC_ASK_AI_ENABLED is "true" (lib/flags.ts); otherwise it does not exist. */
export async function POST(request: Request) {
	if (!flags.askAi) return new Response("Not found", { status: 404 });
	return chat(request);
}

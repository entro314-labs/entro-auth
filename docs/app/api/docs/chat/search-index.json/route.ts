import { getSearchIndex } from "@/lib/ai-chat/route";
import { flags } from "@/lib/flags";

export const dynamic = "force-static";

/**
 * The pages Ask AI searches, as JSON. The production build saves this response (scripts/export-build-output.ts), and
 * the deployed Worker's `getSearchIndex()` reads that copy instead of the docs page modules it does not carry. Like
 * the chat, it does not exist while Ask AI is off.
 */
export async function GET() {
	if (!flags.askAi) return new Response("Not found", { status: 404 });
	return Response.json(await getSearchIndex());
}

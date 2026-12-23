import type { IncomingHttpHeaders } from "node:http";
import { toNodeHandler as toNode } from "@entro-auth/call/node";
import type { Auth } from "../types";

export const toNodeHandler = (
	auth:
		| {
				handler: Auth["handler"];
		  }
		| Auth["handler"],
) => {
	const handler = "handler" in auth ? auth.handler : auth;
	return toNode(async (request) => {
		const response = await handler(request);
		if (response.status === 413 && request.body) {
			// Ending the response in the middle of an upload can stall a Node
			// client that is still writing. What is left of the body is read and
			// thrown away for up to a second, so the connection can be used again.
			try {
				await request.body.pipeTo(new WritableStream(), {
					signal: AbortSignal.timeout(1_000),
					preventCancel: true,
				});
			} catch {
				// A locked, stalled or failed stream cannot be emptied: the
				// connection is closed instead of reused.
				const closing = new Response(response.body, response);
				closing.headers.set("connection", "close");
				return closing;
			}
		}
		return response;
	});
};

export function fromNodeHeaders(nodeHeaders: IncomingHttpHeaders): Headers {
	const webHeaders = new Headers();
	for (const [key, value] of Object.entries(nodeHeaders)) {
		if (value !== undefined) {
			if (Array.isArray(value)) {
				value.forEach((v) => webHeaders.append(key, v));
			} else {
				webHeaders.set(key, value);
			}
		}
	}
	return webHeaders;
}

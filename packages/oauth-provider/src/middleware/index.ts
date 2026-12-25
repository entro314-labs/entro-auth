import { isRecord } from "@entro-auth/core/utils/is-record";
import { APIError, createAuthMiddleware } from "entro-auth/api";
import type { OAuthOptions, Scope } from "../types";
import { verifyOAuthQueryParams } from "../utils";

export const publicSessionMiddleware = (opts: OAuthOptions<Scope[]>) =>
	createAuthMiddleware(async (ctx) => {
		if (!opts.allowPublicClientPrelogin) {
			throw new APIError("BAD_REQUEST");
		}
		const body = isRecord(ctx.body) ? ctx.body : {};
		// A missing query carries no signature, so it fails the check below.
		const query = typeof body.oauth_query === "string" ? body.oauth_query : "";
		const isValid = await verifyOAuthQueryParams(
			query,
			ctx.context.secretConfig,
		);
		if (!isValid) {
			throw new APIError("UNAUTHORIZED", {
				error: "invalid_signature",
			});
		}
		// The signed query authorizes a lookup of its own client only.
		if (new URLSearchParams(query).get("client_id") !== body.client_id) {
			throw new APIError("UNAUTHORIZED", {
				error: "invalid_client",
				error_description: "client_id does not match the signed oauth_query",
			});
		}
	});

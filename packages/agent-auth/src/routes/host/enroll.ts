import { createAuthEndpoint } from "@entro-auth/core/api";
import * as z from "zod";
import { TABLE } from "../../constants";
import { emit } from "../../emit";
import { agentError, AGENT_AUTH_ERROR_CODES as ERR } from "../../errors";
import type { AgentHost, ResolvedAgentAuthOptions } from "../../types";
import { hashToken } from "../../utils/approval";
import { parseCapabilityIds } from "../../utils/capabilities";
import type { JtiCacheStore } from "../../utils/jti-cache";
import { findHostByKey, hostKeyThumbprint } from "../_helpers";
import { submittedHostKey } from "../_host-key-proof";

export function enrollHost(
	opts: ResolvedAgentAuthOptions,
	jtiCache?: JtiCacheStore,
) {
	return createAuthEndpoint(
		"/host/enroll",
		{
			method: "POST",
			// A JWT is checked against the raw body: the router parses a copy.
			cloneRequest: true,
			body: z.object({
				token: z.string().meta({
					description: "One-time enrollment token received from the dashboard.",
				}),
				public_key: z
					.record(
						z.string(),
						z.union([z.string(), z.boolean(), z.array(z.string())]).optional(),
					)
					.optional()
					.meta({
						description:
							"Host public key as JWK. Optional beside proof, and must be the key the proof carries; without a proof it is refused.",
					}),
				proof: z.string().optional().meta({
					description:
						"Host key proof: a host-key-proof+jwt signed by the host key, carrying it in host_public_key, with nonce set to the enrollment token.",
				}),
				name: z.string().optional().meta({
					description: "Override the host name set during provisioning.",
				}),
			}),
			metadata: {
				openapi: {
					description:
						"Enroll a device as a host using a one-time enrollment token (§3.2).",
				},
			},
		},
		async (ctx) => {
			const { token, public_key: bodyPublicKey, proof, name } = ctx.body;

			const tokenHash = await hashToken(token);

			const hosts = await ctx.context.adapter.findMany<AgentHost>({
				model: TABLE.host,
				where: [{ field: "enrollmentTokenHash", value: tokenHash }],
			});

			const host = hosts[0] ?? null;
			if (!host) {
				throw agentError("UNAUTHORIZED", ERR.ENROLLMENT_TOKEN_INVALID);
			}

			if (host.status !== "pending_enrollment") {
				throw agentError("BAD_REQUEST", ERR.HOST_NOT_PENDING_ENROLLMENT);
			}

			if (
				host.enrollmentTokenExpiresAt &&
				new Date(host.enrollmentTokenExpiresAt) <= new Date()
			) {
				throw agentError("UNAUTHORIZED", ERR.ENROLLMENT_TOKEN_EXPIRED);
			}

			// The key, proven to be held by the device that has the token.
			const publicKey = await submittedHostKey(ctx, opts, jtiCache, {
				proof,
				publicKey: bodyPublicKey,
				nonce: token,
			});
			if (!publicKey) {
				throw agentError("BAD_REQUEST", ERR.HOST_KEY_PROOF_REQUIRED);
			}

			const now = new Date();
			// The host's key thumbprint, computed here (never the client's `kid`).
			const kid = await hostKeyThumbprint(publicKey);
			const expiresAt =
				opts.agentSessionTTL > 0
					? new Date(now.getTime() + opts.agentSessionTTL * 1000)
					: null;

			// A key another host holds is never linked here, owned or not: an
			// unowned host becomes a user's only through an approval.
			const existing = await findHostByKey(ctx.context.adapter, publicKey);
			if (existing && existing.id !== host.id) {
				throw agentError("CONFLICT", ERR.HOST_ALREADY_LINKED);
			}

			const update: Record<string, unknown> = {
				publicKey: JSON.stringify(publicKey),
				kid,
				status: "active",
				activatedAt: now,
				expiresAt,
				enrollmentTokenHash: null,
				enrollmentTokenExpiresAt: null,
				updatedAt: now,
			};

			if (name) {
				update.name = name;
			}

			await ctx.context.adapter.update({
				model: TABLE.host,
				where: [{ field: "id", value: host.id }],
				update,
			});

			emit(
				opts,
				{
					type: "host.enrolled",
					hostId: host.id,
					actorType: "system",
					metadata: { name: name ?? host.name },
				},
				ctx,
			);

			return ctx.json({
				hostId: host.id,
				name: name ?? host.name,
				default_capabilities: parseCapabilityIds(host.defaultCapabilities),
				status: "active",
			});
		},
	);
}

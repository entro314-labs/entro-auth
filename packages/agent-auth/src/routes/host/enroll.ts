import { createAuthEndpoint } from "@entro-auth/core/api";
import * as z from "zod";
import { TABLE } from "../../constants";
import { emit } from "../../emit";
import { agentError, AGENT_AUTH_ERROR_CODES as ERR } from "../../errors";
import type { Agent, AgentHost, ResolvedAgentAuthOptions } from "../../types";
import { hashToken } from "../../utils/approval";
import { parseCapabilityIds } from "../../utils/capabilities";
import {
	claimAutonomousAgents,
	findHostByKey,
	hostKeyThumbprint,
	validateKeyAlgorithm,
} from "../_helpers";

export function enrollHost(opts: ResolvedAgentAuthOptions) {
	return createAuthEndpoint(
		"/host/enroll",
		{
			method: "POST",
			body: z.object({
				token: z.string().meta({
					description: "One-time enrollment token received from the dashboard.",
				}),
				public_key: z
					.record(
						z.string(),
						z.union([z.string(), z.boolean(), z.array(z.string())]).optional(),
					)
					.meta({
						description:
							"Host public key as JWK, generated on the device: Ed25519, or another algorithm the server's allowedKeyAlgorithms lists.",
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
			const { token, public_key: publicKey, name } = ctx.body;

			validateKeyAlgorithm(publicKey, opts.allowedKeyAlgorithms);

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

			const now = new Date();
			// The host's key thumbprint, computed here (never the client's `kid`).
			const kid = await hostKeyThumbprint(publicKey);
			const expiresAt =
				opts.agentSessionTTL > 0
					? new Date(now.getTime() + opts.agentSessionTTL * 1000)
					: null;

			const existing = await findHostByKey(ctx.context.adapter, publicKey);
			if (existing && existing.id !== host.id) {
				if (existing.status === "revoked") {
					throw agentError("FORBIDDEN", ERR.HOST_REVOKED);
				}
				if (existing.userId && existing.userId !== host.userId) {
					throw agentError("CONFLICT", ERR.HOST_ALREADY_LINKED);
				}
				if (!existing.userId && host.userId) {
					await claimAutonomousAgents(ctx.context.adapter, opts, ctx, {
						hostId: existing.id,
						userId: host.userId,
					});
					await opts.onHostClaimed?.({
						ctx,
						hostId: existing.id,
						userId: host.userId,
						previousUserId: null,
					});
				}

				await ctx.context.adapter.update({
					model: TABLE.host,
					where: [{ field: "id", value: existing.id }],
					update: {
						name: name ?? host.name ?? existing.name,
						userId: existing.userId ?? host.userId,
						publicKey: JSON.stringify(publicKey),
						kid,
						status: "active",
						activatedAt: now,
						expiresAt,
						enrollmentTokenHash: null,
						enrollmentTokenExpiresAt: null,
						updatedAt: now,
					},
				});

				if (!existing.userId && host.userId) {
					const hostAgents = await ctx.context.adapter.findMany<Agent>({
						model: TABLE.agent,
						where: [{ field: "hostId", value: existing.id }],
					});
					for (const agent of hostAgents) {
						if (agent.status === "claimed") continue;
						await ctx.context.adapter.update({
							model: TABLE.agent,
							where: [{ field: "id", value: agent.id }],
							update: { userId: host.userId, updatedAt: now },
						});
					}
				}

				await ctx.context.adapter.update({
					model: TABLE.host,
					where: [{ field: "id", value: host.id }],
					update: {
						status: "rejected",
						enrollmentTokenHash: null,
						enrollmentTokenExpiresAt: null,
						updatedAt: now,
					},
				});

				return ctx.json({
					hostId: existing.id,
					name: name ?? host.name ?? existing.name,
					default_capabilities: parseCapabilityIds(
						existing.defaultCapabilities,
					),
					status: "active",
				});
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

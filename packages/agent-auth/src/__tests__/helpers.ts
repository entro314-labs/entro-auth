import {
	calculateJwkThumbprint,
	exportJWK,
	generateKeyPair,
	importJWK,
	SignJWT,
} from "jose";
import { expect, vi } from "vitest";
import { agentAuthClient } from "../client";
import { agentAuth as _agentAuth } from "../index";
import type { AgentAuthOptions, AgentJWK } from "../types";

export const agentAuth = (opts?: AgentAuthOptions) => _agentAuth(opts);
export const agentAuthClientPlugin = () => agentAuthClient();

export const BASE = "http://localhost:3000";
export const API = `${BASE}/api/auth`;

/**
 * A request a JWT is made for: `path` under {@link API} (it may carry a
 * query), its method, and the exact body string sent.
 */
export interface BoundRequest {
	path: string;
	/** @default "POST" with a body, "GET" without */
	method?: string;
	body?: string;
}

async function sha256(text: string): Promise<string> {
	const digest = await globalThis.crypto.subtle.digest(
		"SHA-256",
		new TextEncoder().encode(text),
	);
	let binary = "";
	for (const b of new Uint8Array(digest)) binary += String.fromCharCode(b);
	return btoa(binary)
		.replace(/\+/g, "-")
		.replace(/\//g, "_")
		.replace(/=+$/, "");
}

/**
 * The binding claims a current client puts in a host or agent JWT for
 * `request`: `htu` (endpoint URL without query), `htm`, `ath` (digest of the
 * body) and `htq` (digest of the query string).
 */
export async function requestBinding(
	request: BoundRequest,
): Promise<Record<string, string>> {
	const url = new URL(`${API}${request.path}`);
	return {
		htu: `${url.origin}${url.pathname}`,
		htm: request.method ?? (request.body === undefined ? "GET" : "POST"),
		ath: await sha256(request.body ?? ""),
		htq: await sha256(url.search.replace(/^\?/, "")),
	};
}

export type TestKeyAlgorithm =
	| "Ed25519"
	| "P-256"
	| "ML-DSA-44"
	| "ML-DSA-65"
	| "ML-DSA-87";

export async function generateTestKeypair(
	algorithm: TestKeyAlgorithm = "Ed25519",
): Promise<{
	publicKey: AgentJWK;
	privateKey: AgentJWK;
}> {
	const { publicKey, privateKey } =
		algorithm === "Ed25519"
			? await generateKeyPair("EdDSA", { crv: "Ed25519", extractable: true })
			: algorithm === "P-256"
				? await generateKeyPair("ES256", { extractable: true })
				: await generateKeyPair(algorithm, { extractable: true });
	const keypair = {
		publicKey: (await exportJWK(publicKey)) as AgentJWK,
		privateKey: (await exportJWK(privateKey)) as AgentJWK,
	};
	privateKeys.set(
		await computeThumbprint(keypair.publicKey),
		keypair.privateKey,
	);
	return keypair;
}

/** The signed-in user's id, for binding a host key proof to them. */
export async function userIdOf(
	handler: (req: Request) => Promise<Response>,
	cookie: string,
): Promise<string> {
	const session = await json<{ user: { id: string } }>(
		await handler(
			new Request(`${API}/get-session`, { method: "GET", headers: { cookie } }),
		),
	);
	return session.user.id;
}

/**
 * Private keys of the keypairs this module generated, by public key
 * thumbprint, so `authedPost` can prove possession of a host key the way the
 * device holding it would.
 */
const privateKeys = new Map<string, AgentJWK>();

/**
 * A host key proof (`typ: "host-key-proof+jwt"`) for `keypair`, bound to
 * `nonce`: the signed-in user's id for /host/create and /host/update, the
 * enrollment token for /host/enroll, the current key's thumbprint for
 * /host/rotate-key.
 */
export async function hostKeyProof(
	keypair: { publicKey: AgentJWK; privateKey: AgentJWK },
	nonce: string,
	overrides: {
		audience?: string;
		issuer?: string;
		expiresInSeconds?: number;
		typ?: string;
		jti?: string;
		/** The endpoint the proof is for. @default `${API}/host/create` */
		htu?: string;
	} = {},
): Promise<string> {
	const alg =
		keypair.privateKey.kty === "AKP"
			? String(keypair.privateKey.alg)
			: keypair.privateKey.kty === "EC"
				? "ES256"
				: keypair.privateKey.kty === "RSA"
					? "RS256"
					: "EdDSA";
	return new SignJWT({
		host_public_key: keypair.publicKey,
		nonce,
		htu: overrides.htu ?? `${API}/host/create`,
		htm: "POST",
	})
		.setProtectedHeader({ alg, typ: overrides.typ ?? "host-key-proof+jwt" })
		.setIssuer(overrides.issuer ?? (await computeThumbprint(keypair.publicKey)))
		.setAudience(overrides.audience ?? BASE)
		.setIssuedAt()
		.setExpirationTime(`${overrides.expiresInSeconds ?? 60}s`)
		.setJti(overrides.jti ?? globalThis.crypto.randomUUID())
		.sign(await importJWK(keypair.privateKey, alg));
}

export async function signTestJWT(opts: {
	privateKey: AgentJWK;
	subject: string;
	audience: string;
	typ?: "host+jwt" | "agent+jwt";
	issuer?: string;
	expiresInSeconds?: number;
	capabilities?: string[];
	additionalClaims?: Record<string, unknown>;
	kid?: string;
	/** The request the JWT is for; without it the JWT carries no binding. */
	request?: BoundRequest;
}): Promise<string> {
	// An ML-DSA (`AKP`) key names its algorithm; an EC test key is P-256, and
	// every other test key is Ed25519.
	const alg =
		opts.privateKey.kty === "AKP"
			? String(opts.privateKey.alg)
			: opts.privateKey.kty === "EC"
				? "ES256"
				: "EdDSA";
	const key = await importJWK(opts.privateKey, alg);
	const builder = new SignJWT({
		...(opts.capabilities ? { capabilities: opts.capabilities } : {}),
		...(opts.request ? await requestBinding(opts.request) : {}),
		...opts.additionalClaims,
	})
		.setProtectedHeader({
			alg,
			typ: opts.typ ?? "agent+jwt",
			...(opts.kid ? { kid: opts.kid } : {}),
		})
		.setSubject(opts.subject)
		.setAudience(opts.audience)
		.setIssuedAt()
		.setExpirationTime(`${opts.expiresInSeconds ?? 60}s`)
		.setJti(globalThis.crypto.randomUUID());

	if (opts.issuer) {
		builder.setIssuer(opts.issuer);
	}

	return builder.sign(key);
}

export async function createHostJWT(
	hostPrivateKey: AgentJWK,
	hostPublicKey: AgentJWK,
	agentPublicKey: AgentJWK,
	hostId?: string,
	request?: BoundRequest,
): Promise<string> {
	const id = hostId ?? "new-host";
	return signTestJWT({
		privateKey: hostPrivateKey,
		subject: id,
		issuer: id,
		typ: "host+jwt",
		audience: BASE,
		request,
		additionalClaims: {
			host_public_key: hostPublicKey,
			agent_public_key: agentPublicKey,
		},
	});
}

export async function createAgentJWT(
	agentPrivateKey: AgentJWK,
	agentId: string,
	opts?: {
		capabilities?: string[];
		expiresInSeconds?: number;
		additionalClaims?: Record<string, unknown>;
		/** The request the JWT is for; without it the JWT carries no binding. */
		request?: BoundRequest;
	},
): Promise<string> {
	return signTestJWT({
		privateKey: agentPrivateKey,
		subject: agentId,
		audience: BASE,
		...opts,
	});
}

export async function json<T = unknown>(res: Response): Promise<T> {
	return res.json() as Promise<T>;
}

export function createTestClient(
	authHandler: (req: Request) => Promise<Response>,
) {
	function api(path: string, init?: RequestInit): Promise<Response> {
		return authHandler(
			new Request(`${API}${path}`, {
				...init,
				headers: {
					"content-type": "application/json",
					...(init?.headers as Record<string, string> | undefined),
				},
			}),
		);
	}

	/**
	 * A signed-in client's POST. On /host/create and /host/update, a body
	 * with a `public_key` this module generated and no `proof` gets the proof
	 * the device holding that key would send, bound to the signed-in user.
	 * Use `api` to send a bare key.
	 */
	async function authedPost(
		path: string,
		body: unknown,
		cookie: string,
		extraHeaders?: Record<string, string>,
	): Promise<Response> {
		let sent = body;
		if (
			(path === "/host/create" || path === "/host/update") &&
			body &&
			typeof body === "object" &&
			"public_key" in body &&
			!("proof" in body) &&
			body.public_key &&
			typeof body.public_key === "object"
		) {
			const publicKey = body.public_key as AgentJWK;
			// A malformed key has no thumbprint and so no registered private key.
			const thumbprint = await computeThumbprint(publicKey).catch(() => null);
			const privateKey = thumbprint ? privateKeys.get(thumbprint) : undefined;
			if (privateKey) {
				const session = await json<{ user: { id: string } } | null>(
					await api("/get-session", { method: "GET", headers: { cookie } }),
				);
				if (session) {
					sent = {
						...body,
						proof: await hostKeyProof(
							{ publicKey, privateKey },
							session.user.id,
							{ htu: `${API}${path}` },
						),
					};
				}
			}
		}
		return api(path, {
			method: "POST",
			headers: { cookie, ...extraHeaders },
			body: JSON.stringify(sent),
		});
	}

	function authedGet(
		path: string,
		cookie: string,
		extraHeaders?: Record<string, string>,
	): Promise<Response> {
		return api(path, {
			method: "GET",
			headers: { cookie, ...extraHeaders },
		});
	}

	/**
	 * A POST with a JWT made for exactly this request: `jwt` receives the
	 * path, method and the body string sent, as a client signs it.
	 */
	async function jwtPost(
		path: string,
		body: unknown,
		jwt: (request: BoundRequest) => Promise<string>,
		extraHeaders?: Record<string, string>,
	): Promise<Response> {
		const sent = JSON.stringify(body);
		return api(path, {
			method: "POST",
			headers: {
				authorization: `Bearer ${await jwt({ path, method: "POST", body: sent })}`,
				...extraHeaders,
			},
			body: sent,
		});
	}

	/** A GET with a JWT made for exactly this request (`path` with its query). */
	async function jwtGet(
		path: string,
		jwt: (request: BoundRequest) => Promise<string>,
		extraHeaders?: Record<string, string>,
	): Promise<Response> {
		return api(path, {
			method: "GET",
			headers: {
				authorization: `Bearer ${await jwt({ path, method: "GET" })}`,
				...extraHeaders,
			},
		});
	}

	async function registerAgentViaHost(opts: {
		hostKeypair: { publicKey: AgentJWK; privateKey: AgentJWK };
		agentKeypair: { publicKey: AgentJWK; privateKey: AgentJWK };
		hostId: string;
		name?: string;
		capabilities?: string[];
		mode?: "delegated" | "autonomous";
	}): Promise<{ agentId: string; body: Record<string, unknown> }> {
		const res = await jwtPost(
			"/agent/register",
			{
				name: opts.name ?? "Test Agent",
				capabilities: opts.capabilities,
				mode: opts.mode ?? "delegated",
			},
			(request) =>
				createHostJWT(
					opts.hostKeypair.privateKey,
					opts.hostKeypair.publicKey,
					opts.agentKeypair.publicKey,
					opts.hostId,
					request,
				),
		);
		const body = await json<Record<string, unknown>>(res);
		if (!res.ok) {
			throw new Error(`registerAgentViaHost failed: ${JSON.stringify(body)}`);
		}
		return { agentId: body.agent_id as string, body };
	}

	return { api, authedPost, authedGet, jwtPost, jwtGet, registerAgentViaHost };
}

/**
 * Assert that a response carries a spec-compliant error body.
 * Handles Entro Auth's inconsistent status propagation by checking
 * both the response status and the body's `error` field.
 */
export async function expectError(
	res: Response,
	errorCode: string,
	expectedStatus?: number,
): Promise<Record<string, unknown>> {
	const body = await json<Record<string, unknown>>(res);
	if (expectedStatus) {
		expect(res.status).toBe(expectedStatus);
	} else {
		expect(res.ok).toBe(false);
	}
	expect(body.error).toBe(errorCode);
	return body;
}

/**
 * Compute the JWK thumbprint for a public key, matching
 * how the system derives host IDs from keys.
 */
export async function computeThumbprint(publicKey: AgentJWK): Promise<string> {
	return calculateJwkThumbprint(
		publicKey as Parameters<typeof calculateJwkThumbprint>[0],
	);
}

/**
 * Creates a host whose key the server reads from a JWKS URL serving
 * `hostKeypair`'s public key (fetch is mocked), then registers an agent with a
 * host JWT signed by that key. Returns the registration response.
 */
/**
 * A host whose keys come from a JWKS URL, owned by `userId`, written straight
 * to the database: setting a JWKS URL through the API takes proof that it
 * serves a key the caller holds, so tests of what happens to the keys it
 * serves later start from a stored row.
 */
export async function insertJwksHost(
	adapter: {
		create: <T>(args: {
			model: string;
			data: Record<string, unknown>;
		}) => Promise<T>;
	},
	opts: { userId: string; jwksUrl: string },
): Promise<string> {
	const now = new Date();
	const row = await adapter.create<{ id: string }>({
		model: "agentHost",
		data: {
			name: "JWKS host",
			userId: opts.userId,
			publicKey: "",
			kid: null,
			jwksUrl: opts.jwksUrl,
			defaultCapabilities: [],
			status: "active",
			activatedAt: now,
			createdAt: now,
			updatedAt: now,
		},
	});
	return row.id;
}

export async function registerAgentViaJwksHost(opts: {
	client: ReturnType<typeof createTestClient>;
	adapter: Parameters<typeof insertJwksHost>[0];
	userId: string;
	hostKeypair: { publicKey: AgentJWK; privateKey: AgentJWK };
	capabilities?: string[];
}): Promise<Response> {
	const kid = await computeThumbprint(opts.hostKeypair.publicKey);
	const jwksUrl = "https://host.example.com/.well-known/jwks.json";
	vi.spyOn(globalThis, "fetch").mockImplementation(
		async () =>
			new Response(
				JSON.stringify({ keys: [{ ...opts.hostKeypair.publicKey, kid }] }),
				{ status: 200 },
			),
	);
	const hostId = await insertJwksHost(opts.adapter, {
		userId: opts.userId,
		jwksUrl,
	});

	const agentPublicKey = (await generateTestKeypair()).publicKey;
	return opts.client.jwtPost(
		"/agent/register",
		{ name: "Agent", capabilities: opts.capabilities ?? [] },
		(request) =>
			signTestJWT({
				privateKey: opts.hostKeypair.privateKey,
				subject: hostId,
				issuer: hostId,
				typ: "host+jwt",
				audience: BASE,
				kid,
				request,
				additionalClaims: { agent_public_key: agentPublicKey },
			}),
	);
}

/**
 * A host key rotation as the SDK sends it: a host JWT signed by the current
 * key, bound to /host/rotate-key and its body and naming the new key's
 * thumbprint, and a proof signed by the new key naming that JWT's jti.
 * `body` replaces the body the JWT is signed for (given the proof).
 */
export async function rotateHostKeyBody(opts: {
	current: { publicKey: AgentJWK; privateKey: AgentJWK };
	iss: string;
	next: { publicKey: AgentJWK; privateKey: AgentJWK };
	body?: (proof: string) => Record<string, unknown>;
}): Promise<{ authorization: string; body: string }> {
	const jti = globalThis.crypto.randomUUID();
	const proof = await hostKeyProof(opts.next, jti, {
		htu: `${API}/host/rotate-key`,
	});
	const body = JSON.stringify(opts.body ? opts.body(proof) : { proof });
	const hostJWT = await new SignJWT({
		...(await requestBinding({ path: "/host/rotate-key", body })),
		new_key_thumbprint: await computeThumbprint(opts.next.publicKey),
	})
		.setProtectedHeader({ alg: "EdDSA", typ: "host+jwt" })
		.setIssuer(opts.iss)
		.setSubject(opts.iss)
		.setAudience(BASE)
		.setIssuedAt()
		.setExpirationTime("60s")
		.setJti(jti)
		.sign(await importJWK(opts.current.privateKey, "EdDSA"));
	return { authorization: `Bearer ${hostJWT}`, body };
}

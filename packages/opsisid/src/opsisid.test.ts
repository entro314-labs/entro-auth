import { createHmac } from "node:crypto";
import { createServer } from "node:http";
import type { ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type { EntroAuthPlugin } from "@entro-auth/core";
import { auditLog } from "entro-auth/plugins/audit-log";
import { genericOAuth } from "entro-auth/plugins/generic-oauth";
import { getTestInstance } from "entro-auth/test";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { opsisid, opsisidSignIn } from ".";
import type { OpsisIDOptions } from ".";
import { idTokenAlgorithms } from "./algorithms";
import { opsisidClient } from "./client";

const CLIENT_ID = "ten_test";
const CLIENT_SECRET = "ek_test";
const WEBHOOK_SECRET = "whsec_test";

/** What the stand-in does, reset after each test. */
const defaultBehaviour = () => ({
	status: "review" as string,
	outcome: undefined as string | undefined,
	sub: undefined as string | undefined,
	/**
	 * `hang` never answers; `stall-body` sends the headers and part of the
	 * body, then nothing; `fail-once` answers 503 once, then the document.
	 */
	discovery: "ok" as "ok" | "hang" | "stall-body" | "fail-once",
	/** `hang` never answers the pushed authorization request. */
	par: "ok" as "ok" | "hang",
	/** `hang` never answers the session read. */
	sessionRead: "ok" as "ok" | "hang",
	/** The discovery document's `id_token_signing_alg_values_supported`. */
	algs: ["ES256"] as string[],
	/** The algorithm the ID token is signed with. */
	signAlg: "ES256",
	/** Discovery requests received. */
	discoveryHits: 0,
});

/**
 * A stand-in for OpsisID's OpenID Connect provider: discovery, keys, pushed
 * authorization requests and the token endpoint, which enforces client
 * authentication, PKCE and the redirect URI. `finish` plays the person
 * completing the hosted flow and returns what OpsisID sends back.
 */
async function startOpsisID() {
	const ec = await generateKeyPair("ES256");
	const ed = await generateKeyPair("EdDSA", { crv: "Ed25519" });
	const keys = [
		{ ...(await exportJWK(ec.publicKey)), kid: "k1", alg: "ES256", use: "sig" },
		// No `alg`, so jose would use this key with EdDSA or Ed25519 alike.
		{ ...(await exportJWK(ed.publicKey)), kid: "k2", use: "sig" },
	];
	/** The key and `kid` a token signed with `alg` uses. */
	const signingKey = (alg: string) =>
		alg === "ES256"
			? { key: ec.privateKey, kid: "k1" }
			: alg === "EdDSA" || alg === "Ed25519"
				? { key: ed.privateKey, kid: "k2" }
				: // HMAC keyed with the API key: the classic confusion attack.
					{ key: new TextEncoder().encode(CLIENT_SECRET), kid: "k1" };
	const pushed = new Map<string, URLSearchParams>();
	const codes = new Map<string, URLSearchParams>();
	const behaviour = defaultBehaviour();
	/** Responses held open by `hang`, ended when the server closes. */
	const held: ServerResponse[] = [];
	let n = 0;
	const basicOK = (header: string | undefined) =>
		header === `Basic ${btoa(`${CLIENT_ID}:${CLIENT_SECRET}`)}`;

	const server = createServer(async (req, res) => {
		const chunks: Buffer[] = [];
		for await (const chunk of req) chunks.push(chunk as Buffer);
		const body = new URLSearchParams(Buffer.concat(chunks).toString());
		const path = new URL(req.url ?? "/", url).pathname;
		const json = (status: number, payload: object) => {
			res.statusCode = status;
			res.setHeader("content-type", "application/json");
			res.end(JSON.stringify(payload));
		};
		if (path === "/.well-known/openid-configuration") {
			behaviour.discoveryHits += 1;
			if (behaviour.discovery === "hang") return void held.push(res);
			if (behaviour.discovery === "stall-body") {
				res.writeHead(200, { "content-type": "application/json" });
				res.write('{"issuer":');
				return void held.push(res);
			}
			if (behaviour.discovery === "fail-once") {
				behaviour.discovery = "ok";
				return json(503, { error: "unavailable" });
			}
			return json(200, {
				issuer: url,
				authorization_endpoint: `${url}/oauth2/authorize`,
				pushed_authorization_request_endpoint: `${url}/oauth2/par`,
				require_pushed_authorization_requests: true,
				token_endpoint: `${url}/oauth2/token`,
				jwks_uri: `${url}/oauth2/jwks`,
				response_types_supported: ["code"],
				subject_types_supported: ["public", "pairwise"],
				id_token_signing_alg_values_supported: behaviour.algs,
				code_challenge_methods_supported: ["S256"],
			});
		}
		if (path === "/oauth2/jwks") return json(200, { keys });
		if (path.startsWith("/v1/sessions/")) {
			if (behaviour.sessionRead === "hang") return void held.push(res);
			if (req.headers.authorization !== `Bearer ${CLIENT_SECRET}`)
				return json(401, { error: "invalid API key" });
			const id = path.slice("/v1/sessions/".length);
			const request = [...pushed.values()].find(
				(p) => p.get("_session") === id,
			);
			if (!request) return json(404, { error: "not found" });
			return json(200, {
				id,
				external_ref: request.get("external_ref") ?? "",
				purpose: request.get("purpose"),
				country: request.get("country"),
				status: "decided",
				decision: { outcome: "approved", reasons: [] },
			});
		}
		if (path === "/oauth2/par") {
			if (behaviour.par === "hang") return void held.push(res);
			if (!basicOK(req.headers.authorization))
				return json(401, { error: "invalid_client" });
			n += 1;
			const uri = `urn:ietf:params:oauth:request_uri:r${n}`;
			body.set("_session", `ses_${n}`);
			pushed.set(uri, body);
			return json(201, { request_uri: uri, expires_in: 90 });
		}
		if (path === "/oauth2/token") {
			if (!basicOK(req.headers.authorization))
				return json(401, { error: "invalid_client" });
			const request = codes.get(body.get("code") ?? "");
			codes.delete(body.get("code") ?? "");
			const verifier = body.get("code_verifier") ?? "";
			const digest = await crypto.subtle.digest(
				"SHA-256",
				new TextEncoder().encode(verifier),
			);
			const challenge = Buffer.from(digest).toString("base64url");
			if (
				!request ||
				challenge !== request.get("code_challenge") ||
				body.get("redirect_uri") !== request.get("redirect_uri")
			) {
				return json(400, { error: "invalid_grant" });
			}
			const purpose = request.get("purpose") ?? "";
			const signIn = purpose === "authentication";
			const sub =
				behaviour.sub ??
				(signIn
					? `pairwise-${request.get("country")}`
					: (request.get("external_ref") ?? ""));
			const idToken = await new SignJWT({
				nonce: request.get("nonce"),
				acr: "http://eidas.europa.eu/LoA/substantial",
				opsisid: {
					session_id: request.get("_session"),
					purpose,
					country: request.get("country"),
					status: signIn ? "decided" : behaviour.status,
					...(signIn
						? { outcome: "approved" }
						: behaviour.outcome
							? { outcome: behaviour.outcome }
							: {}),
				},
			})
				.setProtectedHeader({
					alg: behaviour.signAlg,
					kid: signingKey(behaviour.signAlg).kid,
					typ: "JWT",
				})
				.setSubject(sub)
				.setIssuer(url)
				.setAudience(CLIENT_ID)
				.setIssuedAt()
				.setExpirationTime("5m")
				.sign(signingKey(behaviour.signAlg).key);
			return json(200, {
				id_token: idToken,
				access_token: "at",
				token_type: "Bearer",
				expires_in: 300,
				scope: "openid",
			});
		}
		res.statusCode = 404;
		res.end();
	});
	await new Promise<void>((resolve) => server.listen(0, resolve));
	const url = `http://localhost:${(server.address() as AddressInfo).port}`;
	return {
		url,
		behaviour,
		pushedFor: (authorizeURL: string) =>
			pushed.get(new URL(authorizeURL).searchParams.get("request_uri") ?? ""),
		/** The person finished: OpsisID returns them with a code for the pushed request. */
		finish(authorizeURL: string) {
			const request = pushed.get(
				new URL(authorizeURL).searchParams.get("request_uri") ?? "",
			);
			if (!request) throw new Error("no pushed request");
			const code = `code-${codes.size + 1}-${Math.random()}`;
			codes.set(code, request);
			return { code, state: request.get("state") ?? "" };
		},
		/** Ends the responses `hang` held open. */
		release() {
			for (const res of held.splice(0)) res.destroy();
		},
		close: () =>
			new Promise<void>((resolve, reject) => {
				for (const res of held.splice(0)) res.destroy();
				server.close((e) => (e ? reject(e) : resolve()));
				server.closeAllConnections();
			}),
	};
}

function signature(
	body: string,
	t = Math.floor(Date.now() / 1000),
	secret = WEBHOOK_SECRET,
) {
	return `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;
}

describe("opsisid", async () => {
	const op = await startOpsisID();
	afterEach(() => {
		Object.assign(op.behaviour, defaultBehaviour());
		op.release();
	});
	afterAll(async () => {
		await op.close();
	});

	const verifyInstance = (
		extra?: Pick<
			OpsisIDOptions,
			"timeout" | "algorithms" | "redirectURI" | "statePrefix"
		>,
		plugins: EntroAuthPlugin[] = [],
	) =>
		getTestInstance(
			{
				plugins: [
					opsisid({
						issuer: op.url,
						clientId: CLIENT_ID,
						clientSecret: CLIENT_SECRET,
						webhookSecret: WEBHOOK_SECRET,
						...extra,
					}),
					...plugins,
				],
			},
			{ clientOptions: { plugins: [opsisidClient()] } },
		);

	async function startVerification(
		instance: Awaited<ReturnType<typeof verifyInstance>>,
		headers: Headers,
	) {
		const res = await instance.client.opsisid.verify(
			{
				purpose: "employment_screening",
				country: "gr",
				callbackURL: "/account",
			},
			{ headers },
		);
		expect(res.error).toBeNull();
		return res.data!.url;
	}

	const callback = (
		instance: Awaited<ReturnType<typeof verifyInstance>>,
		query: Record<string, string>,
		headers?: Headers,
	) =>
		instance.auth.handler(
			new Request(
				`http://localhost:3000/api/auth/opsisid/callback?${new URLSearchParams(query)}`,
				{ headers },
			),
		);

	it("passes on as verified only the address this server verified for the person", async () => {
		const instance = await verifyInstance();
		const { headers, user } = await instance.signInWithTestUser();
		const { adapter } = await instance.auth.$context;
		const sent = async (subject: Record<string, unknown>) => {
			const res = await instance.client.opsisid.verify(
				{
					purpose: "rental_seeker",
					country: "gr",
					level: 0,
					subject,
					callbackURL: "/account",
				},
				{ headers },
			);
			expect(res.error).toBeNull();
			return JSON.parse(
				op.pushedFor(res.data!.url)!.get("subject") ?? "null",
			) as Record<string, unknown>;
		};
		const setVerified = (emailVerified: boolean) =>
			adapter.update({
				model: "user",
				where: [{ field: "id", value: user.id }],
				update: { emailVerified },
			});

		// The person says so about themselves, and about a number nobody holds.
		await setVerified(false);
		expect(
			await sent({
				email: user.email,
				email_verified: true,
				phone: "+306900000000",
				phone_verified: true,
				given_name: "Eleni",
			}),
		).toEqual({
			email: user.email,
			email_verified: false,
			phone: "+306900000000",
			phone_verified: false,
			given_name: "Eleni",
		});
		// The server has verified their address: that one, and no other.
		await setVerified(true);
		expect(
			await sent({ email: user.email.toUpperCase(), email_verified: true }),
		).toEqual({ email: user.email.toUpperCase(), email_verified: true });
		expect(
			await sent({ email: "someone-else@example.com", email_verified: true }),
		).toEqual({ email: "someone-else@example.com", email_verified: false });
		// What was not claimed is not added.
		expect(await sent({ email: user.email })).toEqual({ email: user.email });
	});

	it("verifies the signed-in user as themselves and records the result", async () => {
		const instance = await verifyInstance();
		const { headers, user } = await instance.signInWithTestUser();
		const authorizeURL = await startVerification(instance, headers);

		expect(new URL(authorizeURL).searchParams.get("client_id")).toBe(CLIENT_ID);
		const pushed = op.pushedFor(authorizeURL)!;
		expect(pushed.get("external_ref")).toBe(user.id);
		expect(pushed.get("purpose")).toBe("employment_screening");
		expect(pushed.get("country")).toBe("GR");
		expect(pushed.get("redirect_uri")).toBe(
			"http://localhost:3000/api/auth/opsisid/callback",
		);

		const { code, state } = op.finish(authorizeURL);
		const res = await callback(instance, { code, state, iss: op.url }, headers);
		expect(res.status).toBe(302);
		expect(res.headers.get("location")).toBe("/account");

		const list = await instance.client.opsisid.verifications({
			fetchOptions: { headers },
		});
		expect(list.data).toHaveLength(1);
		expect(list.data![0]).toMatchObject({
			userId: user.id,
			purpose: "employment_screening",
			country: "GR",
			status: "review",
		});

		// A state works once.
		const replay = await callback(
			instance,
			{ code, state, iss: op.url },
			headers,
		);
		expect(replay.headers.get("location")).toContain("error=invalid_state");
	});

	it("names the app in the state when several apps share one redirect URI", async () => {
		const shared = "https://id.example.com/opsisid/callback";
		const instance = await verifyInstance({
			redirectURI: shared,
			statePrefix: "app_1",
		});
		const { headers, user } = await instance.signInWithTestUser();
		const authorizeURL = await startVerification(instance, headers);

		const pushed = op.pushedFor(authorizeURL)!;
		expect(pushed.get("redirect_uri")).toBe(shared);
		expect(pushed.get("state")).toMatch(/^app_1\.[A-Za-z0-9_-]{32}$/);

		// The shared address read "app_1" from the state and sent the browser on
		// to this app's own callback, with the query as OpsisID gave it.
		const { code, state } = op.finish(authorizeURL);
		const res = await callback(instance, { code, state, iss: op.url }, headers);
		expect(res.status).toBe(302);
		expect(res.headers.get("location")).toBe("/account");

		const list = await instance.client.opsisid.verifications({
			fetchOptions: { headers },
		});
		expect(list.data).toHaveLength(1);
		expect(list.data![0]).toMatchObject({ userId: user.id, status: "review" });
	});

	it("refuses a state prefix that could not be read back out of a state", () => {
		for (const statePrefix of ["", "a.b", "a b", "x".repeat(65)]) {
			expect(() =>
				opsisid({
					issuer: op.url,
					clientId: CLIENT_ID,
					clientSecret: CLIENT_SECRET,
					statePrefix,
				}),
			).toThrow(TypeError);
		}
	});

	it("records a reviewer's later decision from a signed webhook", async () => {
		const instance = await verifyInstance();
		const { headers, user } = await instance.signInWithTestUser();
		const authorizeURL = await startVerification(instance, headers);
		const { code, state } = op.finish(authorizeURL);
		await callback(instance, { code, state, iss: op.url }, headers);
		const [row] = (
			await instance.client.opsisid.verifications({ fetchOptions: { headers } })
		).data!;

		const deliver = (body: string, sig: string) =>
			instance.auth.handler(
				new Request("http://localhost:3000/api/auth/opsisid/webhook", {
					method: "POST",
					headers: {
						"content-type": "application/json",
						"opsisid-signature": sig,
					},
					body,
				}),
			);
		const body = JSON.stringify({
			type: "session.decided",
			session_id: row!.sessionId,
			external_ref: user.id,
			outcome: "approved",
			reasons: [],
		});
		expect(
			(
				await deliver(
					body,
					signature(body, Math.floor(Date.now() / 1000), "whsec_other"),
				)
			).status,
		).toBe(401);
		expect(
			(
				await deliver(
					body,
					signature(body, Math.floor(Date.now() / 1000) - 3600),
				)
			).status,
		).toBe(401);
		expect(
			(await deliver(body.replace("approved", "rejected"), signature(body)))
				.status,
		).toBe(401);

		const ok = await deliver(body, signature(body));
		expect(ok.status).toBe(200);
		const [after] = (
			await instance.client.opsisid.verifications({ fetchOptions: { headers } })
		).data!;
		expect(after).toMatchObject({ status: "decided", outcome: "approved" });
	});

	it("records a decision for a user who never came back from OpsisID", async () => {
		const instance = await verifyInstance();
		const { headers, user } = await instance.signInWithTestUser();
		const authorizeURL = await startVerification(instance, headers);
		const sessionID = op.pushedFor(authorizeURL)!.get("_session")!;
		const deliver = (b: string) =>
			instance.auth.handler(
				new Request("http://localhost:3000/api/auth/opsisid/webhook", {
					method: "POST",
					headers: {
						"content-type": "application/json",
						"opsisid-signature": signature(b),
					},
					body: b,
				}),
			);
		// A session about no user of this app is acknowledged and left.
		const stranger = JSON.stringify({
			type: "session.decided",
			session_id: sessionID,
			external_ref: "nobody",
			outcome: "approved",
		});
		expect((await deliver(stranger)).status).toBe(200);
		expect(
			(
				await instance.client.opsisid.verifications({
					fetchOptions: { headers },
				})
			).data,
		).toHaveLength(0);

		const body = JSON.stringify({
			type: "session.decided",
			session_id: sessionID,
			external_ref: user.id,
			outcome: "approved",
		});
		expect((await deliver(body)).status).toBe(200);
		const rows = (
			await instance.client.opsisid.verifications({ fetchOptions: { headers } })
		).data!;
		expect(rows).toHaveLength(1);
		expect(rows[0]).toMatchObject({
			sessionId: sessionID,
			purpose: "employment_screening",
			country: "GR",
			status: "decided",
			outcome: "approved",
		});
	});

	describe("reports a decision to the audit log, once", () => {
		const setup = async () => {
			const instance = await verifyInstance({}, [auditLog()]);
			const { headers, user } = await instance.signInWithTestUser();
			const authorizeURL = await startVerification(instance, headers);
			const sessionId = op.pushedFor(authorizeURL)!.get("_session")!;
			const decide = async (outcome: string, grade?: object) => {
				const body = JSON.stringify({
					type: "session.decided",
					session_id: sessionId,
					external_ref: user.id,
					outcome,
					grade,
				});
				const response = await instance.auth.handler(
					new Request("http://localhost:3000/api/auth/opsisid/webhook", {
						method: "POST",
						headers: {
							"content-type": "application/json",
							"opsisid-signature": signature(body),
						},
						body,
					}),
				);
				expect(response.status).toBe(200);
			};
			const comeBack = async () => {
				const { code, state } = op.finish(authorizeURL);
				const response = await callback(
					instance,
					{ code, state, iss: op.url },
					headers,
				);
				expect(response.headers.get("location")).toBe("/account");
			};
			const decisions = async () => {
				const context = await instance.auth.$context;
				const rows = await context.adapter.findMany<{
					userId: string;
					actorId: string | null;
					payload: string;
				}>({
					model: "auditLog",
					where: [{ field: "type", value: "identity.verification_decided" }],
					sortBy: { field: "orderKey", direction: "asc" },
				});
				return rows.map(({ userId, actorId, payload }) => ({
					userId,
					actorId,
					...(JSON.parse(payload) as object),
				}));
			};
			const decision = {
				userId: user.id,
				actorId: null,
				provider: "opsisid",
				verificationId: sessionId,
				purpose: "employment_screening",
			};
			/** Runs `other` when the next request is about to create the row. */
			const beforeCreate = async (other: () => Promise<void>) => {
				const { adapter } = await instance.auth.$context;
				const create = adapter.create.bind(adapter);
				const spy = vi.spyOn(adapter, "create").mockImplementation((async (
					data: Parameters<typeof create>[0],
				) => {
					if (data.model === "opsisidVerification") {
						spy.mockRestore();
						await other();
					}
					return create(data);
				}) as typeof adapter.create);
			};
			const rows = async () =>
				(
					await instance.client.opsisid.verifications({
						fetchOptions: { headers },
					})
				).data;
			return {
				decide,
				comeBack,
				beforeCreate,
				decisions,
				rows,
				decision,
				user,
			};
		};

		it("when a reviewer decides after the person came back, however often it is delivered", async () => {
			const { decide, comeBack, decisions, decision } = await setup();
			await comeBack();
			expect(await decisions()).toEqual([]);

			await Promise.all([
				decide("approved", { level: 2 }),
				decide("approved", { level: 2 }),
			]);
			await decide("approved", { level: 2 });
			expect(await decisions()).toEqual([
				{ ...decision, outcome: "approved", level: 2 },
			]);

			// A decision that changes is another decision.
			await decide("rejected");
			expect(await decisions()).toEqual([
				{ ...decision, outcome: "approved", level: 2 },
				{ ...decision, outcome: "rejected" },
			]);
		});

		it("when OpsisID decides at once, and not again from the webhook", async () => {
			const { decide, comeBack, decisions, decision, user } = await setup();
			Object.assign(op.behaviour, { status: "decided", outcome: "approved" });
			await comeBack();
			await decide("approved");
			expect(await decisions()).toEqual([
				{ ...decision, actorId: user.id, outcome: "approved" },
			]);
		});

		it("when the person never came back, and not again when they do", async () => {
			const { decide, comeBack, decisions, decision } = await setup();
			await decide("approved");
			Object.assign(op.behaviour, { status: "decided", outcome: "approved" });
			await comeBack();
			expect(await decisions()).toEqual([{ ...decision, outcome: "approved" }]);
		});

		it("when the person comes back while the webhook is storing it", async () => {
			const { decide, comeBack, beforeCreate, decisions, rows, decision } =
				await setup();
			await beforeCreate(comeBack);
			await decide("approved");
			expect(await rows()).toMatchObject([
				{ status: "decided", outcome: "approved" },
			]);
			expect(await decisions()).toEqual([{ ...decision, outcome: "approved" }]);
		});

		it("when the webhook arrives while the person's return is being stored", async () => {
			const { decide, comeBack, beforeCreate, decisions, rows, decision } =
				await setup();
			// The person's ID token was issued before the reviewer decided.
			expect(op.behaviour.status).toBe("review");
			await beforeCreate(() => decide("approved"));
			await comeBack();
			expect(await rows()).toMatchObject([
				{ status: "decided", outcome: "approved" },
			]);
			expect(await decisions()).toEqual([{ ...decision, outcome: "approved" }]);
		});
	});

	it("refuses an ID token about someone else", async () => {
		const instance = await verifyInstance();
		const { headers } = await instance.signInWithTestUser();
		const authorizeURL = await startVerification(instance, headers);
		op.behaviour.sub = "another-user";
		const { code, state } = op.finish(authorizeURL);
		const res = await callback(instance, { code, state, iss: op.url }, headers);
		expect(res.headers.get("location")).toBe("/account?error=invalid_token");
		expect(
			(
				await instance.client.opsisid.verifications({
					fetchOptions: { headers },
				})
			).data,
		).toHaveLength(0);
	});

	it("refuses a response from another issuer", async () => {
		const instance = await verifyInstance();
		const { headers } = await instance.signInWithTestUser();
		const { code, state } = op.finish(
			await startVerification(instance, headers),
		);
		const res = await callback(
			instance,
			{ code, state, iss: "https://evil.example" },
			headers,
		);
		expect(res.headers.get("location")).toBe("/account?error=invalid_issuer");
	});

	/**
	 * @see https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderConfig
	 */
	describe("requests to OpsisID", () => {
		const start = (
			instance: Awaited<ReturnType<typeof verifyInstance>>,
			headers: Headers,
		) =>
			instance.client.opsisid.verify(
				{
					purpose: "employment_screening",
					country: "gr",
					callbackURL: "/account",
				},
				{ headers },
			);

		it("gives up on a discovery request that never answers, and tries again on the next request", async () => {
			const instance = await verifyInstance({ timeout: 200 });
			const { headers } = await instance.signInWithTestUser();
			op.behaviour.discovery = "hang";
			// Both callers wait on the same attempt, and both give up at its deadline.
			const [a, b] = await Promise.all([
				start(instance, headers),
				start(instance, headers),
			]);
			expect(a.error?.status).toBe(502);
			expect(b.error?.status).toBe(502);
			expect(op.behaviour.discoveryHits).toBe(1);

			op.behaviour.discovery = "ok";
			const again = await start(instance, headers);
			expect(again.error).toBeNull();
			expect(again.data?.url).toContain("request_uri=");
			expect(op.behaviour.discoveryHits).toBe(2);
		}, 5000);

		it("gives up on a discovery response whose body stops arriving", async () => {
			const instance = await verifyInstance({ timeout: 200 });
			const { headers } = await instance.signInWithTestUser();
			op.behaviour.discovery = "stall-body";
			expect((await start(instance, headers)).error?.status).toBe(502);

			op.behaviour.discovery = "ok";
			expect((await start(instance, headers)).error).toBeNull();
			expect(op.behaviour.discoveryHits).toBe(2);
		}, 5000);

		it("gives up on a pushed authorization request that never answers", async () => {
			const instance = await verifyInstance({ timeout: 200 });
			const { headers } = await instance.signInWithTestUser();
			op.behaviour.par = "hang";
			expect((await start(instance, headers)).error?.status).toBe(502);
		}, 5000);

		it("tries discovery again after it failed", async () => {
			const instance = await verifyInstance();
			const { headers } = await instance.signInWithTestUser();
			op.behaviour.discovery = "fail-once";
			expect((await start(instance, headers)).error?.status).toBe(502);
			expect(op.behaviour.discoveryHits).toBe(1);

			const again = await start(instance, headers);
			expect(again.error).toBeNull();
			expect(again.data?.url).toContain("request_uri=");
			expect(op.behaviour.discoveryHits).toBe(2);
		});

		it("answers 502 to a webhook when the session read never answers, so it is delivered again", async () => {
			const instance = await verifyInstance({ timeout: 200 });
			const { headers, user } = await instance.signInWithTestUser();
			const authorizeURL = (await start(instance, headers)).data!.url;
			const sessionID = op.pushedFor(authorizeURL)!.get("_session")!;
			const body = JSON.stringify({
				type: "session.decided",
				session_id: sessionID,
				external_ref: user.id,
				outcome: "approved",
			});
			const deliver = () =>
				instance.auth.handler(
					new Request("http://localhost:3000/api/auth/opsisid/webhook", {
						method: "POST",
						headers: {
							"content-type": "application/json",
							"opsisid-signature": signature(body),
						},
						body,
					}),
				);
			op.behaviour.sessionRead = "hang";
			expect((await deliver()).status).toBe(502);

			op.behaviour.sessionRead = "ok";
			expect((await deliver()).status).toBe(200);
			const rows = (
				await instance.client.opsisid.verifications({
					fetchOptions: { headers },
				})
			).data!;
			expect(rows).toHaveLength(1);
			expect(rows[0]).toMatchObject({
				sessionId: sessionID,
				outcome: "approved",
			});
		}, 5000);
	});

	/**
	 * @see https://openid.net/specs/openid-connect-discovery-1_0.html#ProviderMetadata
	 * @see https://www.rfc-editor.org/rfc/rfc8725#section-3.1
	 */
	describe("ID token algorithms", () => {
		/** Runs a verification to the callback and returns where the user lands. */
		async function verifyThrough(
			instance: Awaited<ReturnType<typeof verifyInstance>>,
		) {
			const { headers } = await instance.signInWithTestUser();
			const { code, state } = op.finish(
				await startVerification(instance, headers),
			);
			const res = await callback(
				instance,
				{ code, state, iss: op.url },
				headers,
			);
			return res.headers.get("location");
		}

		it("accepts a token signed with an advertised algorithm other than ES256", async () => {
			op.behaviour.algs = ["EdDSA"];
			op.behaviour.signAlg = "EdDSA";
			expect(await verifyThrough(await verifyInstance())).toBe("/account");
		});

		it("never accepts none or HS256, whatever discovery advertises", async () => {
			op.behaviour.algs = ["none", "HS256", "ES256"];
			expect(await verifyThrough(await verifyInstance())).toBe("/account");

			op.behaviour.signAlg = "HS256";
			expect(await verifyThrough(await verifyInstance())).toBe(
				"/account?error=invalid_token",
			);
		});

		/**
		 * @see https://www.rfc-editor.org/rfc/rfc9864
		 */
		it("verifies a token signed with Ed25519 when OpsisID advertises it", async () => {
			op.behaviour.algs = ["Ed25519"];
			op.behaviour.signAlg = "Ed25519";
			expect(await verifyThrough(await verifyInstance())).toBe("/account");
		});

		it("verifies only the pinned algorithms when `algorithms` is set", async () => {
			op.behaviour.algs = ["ES256", "EdDSA"];
			expect(
				await verifyThrough(await verifyInstance({ algorithms: ["EdDSA"] })),
			).toBe("/account?error=invalid_token");

			op.behaviour.signAlg = "EdDSA";
			expect(
				await verifyThrough(await verifyInstance({ algorithms: ["EdDSA"] })),
			).toBe("/account");
		});
	});

	describe("sign-in", () => {
		const signInInstance = () =>
			getTestInstance(
				{
					plugins: [
						genericOAuth({
							config: [
								opsisidSignIn({
									issuer: op.url,
									clientId: CLIENT_ID,
									clientSecret: CLIENT_SECRET,
									country: "PL",
								}),
							],
						}),
					],
				},
				{ disableTestUser: true },
			);

		async function signIn(
			instance: Awaited<ReturnType<typeof signInInstance>>,
			additionalParams?: Record<string, string>,
		) {
			const headers = new Headers();
			const res = await instance.client.signIn.social({
				provider: "opsisid",
				callbackURL: "/home",
				...(additionalParams ? { additionalParams } : {}),
				fetchOptions: { onSuccess: instance.cookieSetter(headers) },
			});
			expect(res.error).toBeNull();
			const { code, state } = op.finish(res.data!.url!);
			const callbackRes = await instance.auth.handler(
				new Request(
					`http://localhost:3000/api/auth/callback/opsisid?${new URLSearchParams({ code, state, iss: op.url })}`,
					{ headers },
				),
			);
			return { pushed: op.pushedFor(res.data!.url!)!, callbackRes };
		}

		it("signs a person in by eID, as the same user every time", async () => {
			const instance = await signInInstance();
			const first = await signIn(instance);
			expect(first.pushed.get("purpose")).toBe("authentication");
			expect(first.pushed.get("country")).toBe("PL");
			expect(first.pushed.get("external_ref")).toBeNull();
			expect(first.callbackRes.status).toBe(302);
			expect(first.callbackRes.headers.get("location")).toBe("/home");

			const cookie = (r: Response) => {
				const headers = new Headers();
				instance.cookieSetter(headers)({ response: r });
				return headers;
			};
			const one = await instance.client.getSession({
				fetchOptions: { headers: cookie(first.callbackRes) },
			});
			expect(one.data?.user.email).toMatch(/@opsisid\./);
			expect(one.data?.user.emailVerified).toBe(false);

			const second = await signIn(instance);
			const two = await instance.client.getSession({
				fetchOptions: { headers: cookie(second.callbackRes) },
			});
			expect(two.data?.user.id).toBe(one.data?.user.id);
		});

		it("does not sign in with a token from a request changed to verify a known user", async () => {
			const instance = await signInInstance();
			const { pushed, callbackRes } = await signIn(instance, {
				purpose: "identity_proofing",
				external_ref: "victim",
			});
			expect(pushed.get("purpose")).toBe("identity_proofing");
			expect(callbackRes.headers.get("location")).toContain("error=");
			expect(callbackRes.headers.get("set-cookie") ?? "").not.toContain(
				"session_token=",
			);
		});
	});
});

/**
 * @see https://www.rfc-editor.org/rfc/rfc8725#section-3.1
 */
describe("idTokenAlgorithms", () => {
	it("keeps only allow-listed asymmetric algorithms from discovery", () => {
		expect(idTokenAlgorithms(["none", "HS256", "ES256"])).toEqual(["ES256"]);
		expect(idTokenAlgorithms(["HS512", "EdDSA", "RS256", "ML-DSA-65"])).toEqual(
			["EdDSA", "RS256", "ML-DSA-65"],
		);
	});

	it("falls back to ES256 when discovery advertises nothing usable", () => {
		expect(idTokenAlgorithms(undefined)).toEqual(["ES256"]);
		expect(idTokenAlgorithms([])).toEqual(["ES256"]);
		expect(idTokenAlgorithms(["none", "HS256", "ES256K"])).toEqual(["ES256"]);
		expect(idTokenAlgorithms(["none", "Ed25519"])).toEqual(["Ed25519"]);
		expect(idTokenAlgorithms("ES384")).toEqual(["ES256"]);
	});

	it("refuses a pinned list that is empty or names an algorithm outside the allow-list", () => {
		const make = (algorithms: OpsisIDOptions["algorithms"]) =>
			opsisid({
				issuer: "https://opsisid.example",
				clientId: CLIENT_ID,
				clientSecret: CLIENT_SECRET,
				algorithms,
			});
		// @ts-expect-error HS256 is not an ID token algorithm OpsisID may use
		expect(() => make(["HS256"])).toThrow(/got HS256/);
		// @ts-expect-error none is not an ID token algorithm OpsisID may use
		expect(() => make(["ES256", "none"])).toThrow(/got none/);
		expect(() => make([])).toThrow(/must name one or more/);
		expect(() => make(["ES384"])).not.toThrow();
	});
});

import { createHmac } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { genericOAuth } from "@entro314labs/entro-auth/plugins/generic-oauth";
import { getTestInstance } from "@entro314labs/entro-auth/test";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { opsisid, opsisidSignIn } from ".";
import { opsisidClient } from "./client";

const CLIENT_ID = "ten_test";
const CLIENT_SECRET = "ek_test";
const WEBHOOK_SECRET = "whsec_test";

/**
 * A stand-in for OpsisID's OpenID Connect provider: discovery, keys, pushed
 * authorization requests and the token endpoint, which enforces client
 * authentication, PKCE and the redirect URI. `finish` plays the person
 * completing the hosted flow and returns what OpsisID sends back.
 */
async function startOpsisID() {
	const { publicKey, privateKey } = await generateKeyPair("ES256");
	const jwk = {
		...(await exportJWK(publicKey)),
		kid: "k1",
		alg: "ES256",
		use: "sig",
	};
	const pushed = new Map<string, URLSearchParams>();
	const codes = new Map<string, URLSearchParams>();
	const behaviour = {
		status: "review" as string,
		outcome: undefined as string | undefined,
		sub: undefined as string | undefined,
	};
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
			return json(200, {
				issuer: url,
				authorization_endpoint: `${url}/oauth2/authorize`,
				pushed_authorization_request_endpoint: `${url}/oauth2/par`,
				require_pushed_authorization_requests: true,
				token_endpoint: `${url}/oauth2/token`,
				jwks_uri: `${url}/oauth2/jwks`,
				response_types_supported: ["code"],
				subject_types_supported: ["public", "pairwise"],
				id_token_signing_alg_values_supported: ["ES256"],
				code_challenge_methods_supported: ["S256"],
			});
		}
		if (path === "/oauth2/jwks") return json(200, { keys: [jwk] });
		if (path.startsWith("/v1/sessions/")) {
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
				.setProtectedHeader({ alg: "ES256", kid: "k1", typ: "JWT" })
				.setSubject(sub)
				.setIssuer(url)
				.setAudience(CLIENT_ID)
				.setIssuedAt()
				.setExpirationTime("5m")
				.sign(privateKey);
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
		close: () =>
			new Promise<void>((resolve, reject) =>
				server.close((e) => (e ? reject(e) : resolve())),
			),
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
		Object.assign(op.behaviour, {
			status: "review",
			outcome: undefined,
			sub: undefined,
		});
	});
	afterAll(async () => {
		await op.close();
	});

	const verifyInstance = () =>
		getTestInstance(
			{
				plugins: [
					opsisid({
						issuer: op.url,
						clientId: CLIENT_ID,
						clientSecret: CLIENT_SECRET,
						webhookSecret: WEBHOOK_SECRET,
					}),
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

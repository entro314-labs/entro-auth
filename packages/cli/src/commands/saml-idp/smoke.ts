import { deflateRawSync } from "node:zlib";
import { base64 } from "@entro-auth/core/utils/base64";
import {
	escapeXml,
	MAX_METADATA_BYTES,
	newSamlId,
	readLimited,
	verifyEnvelopedSignature,
} from "@entro-auth/saml-idp/tools";
import * as z from "zod";
import { decodeBase64, decodeUtf8, inputError, reasonOf } from "./input";
import { createReport } from "./report";
import { checkUrl, createFetch, getMetadata } from "./request";
import {
	child,
	children,
	metadataUrl,
	NS,
	parseXml,
	readIdpMetadata,
	shortUrn,
} from "./saml";

const optionsSchema = z.object({
	sp: z.string(),
	acs: z.string(),
	basePath: z.string(),
	allowPrivate: z.boolean().default(false),
});

/** Never contacted: it stands for someone the identity provider does not know. */
const STRANGER = "https://stranger.example";

const instant = (at = Date.now()) =>
	new Date(at).toISOString().replace(/\.\d+Z$/, "Z");

/** The error code on the identity provider's error page. */
const codeOf = (html: string) => /<code>([A-Z_]+)<\/code>/.exec(html)?.[1];

interface Answer {
	status: number;
	headers: Headers;
	body: string;
}

const describeAnswer = ({ status, body }: Answer) =>
	[`HTTP ${status}`, codeOf(body)].filter(Boolean).join(" ");

/** Ends a check: the message says what was found instead. */
function ensure(condition: boolean, found: string): asserts condition {
	if (!condition) throw new Error(found);
}

function ensureRefused(answer: Answer, code?: string): void {
	ensure(
		answer.status === 400 && (!code || codeOf(answer.body) === code),
		`expected HTTP 400 ${code ?? ""}, got ${describeAnswer(answer)}`,
	);
	ensure(
		!answer.body.includes(STRANGER),
		"the error page repeats what the request said",
	);
}

/** Sends a running identity provider requests it must refuse, and a few it must not. */
export async function smoke(idp: string, rawOptions: unknown) {
	const { sp, acs, basePath, allowPrivate } = optionsSchema.parse(rawOptions);
	if (!URL.canParse(acs)) throw inputError(`--acs is not a URL: ${acs}`);
	const report = createReport();
	const url = metadataUrl(checkUrl(idp, allowPrivate), basePath);
	const published = await getMetadata(url, allowPrivate);
	const metadata = readIdpMetadata(published.xml);
	const sso = metadata.sso.find(({ binding }) =>
		binding.endsWith(":HTTP-Redirect"),
	)?.location;
	if (!sso || !URL.canParse(sso))
		throw inputError("the metadata has no SSO URL for HTTP-Redirect");
	// These requests go to the server named on the command line, not to one its answer names.
	if (new URL(sso).origin !== url.origin)
		throw inputError(
			`the metadata of ${url.origin} names an SSO URL on another host, ${sso}: run this against that host if it is yours`,
		);
	report.section("Target", { Metadata: url.href, SSO: sso, SP: sp, ACS: acs });

	const fetchAnswer = createFetch(allowPrivate);
	const send = async (to: string, init: RequestInit = {}): Promise<Answer> => {
		const response = await fetchAnswer(to, {
			...init,
			signal: AbortSignal.timeout(15_000),
		});
		return {
			status: response.status,
			headers: response.headers,
			body: await readLimited(response, MAX_METADATA_BYTES),
		};
	};
	const request = ({
		id = newSamlId(),
		issuer = sp,
		acsUrl = acs,
		issuedAt = instant(),
		attributes = "",
		content = "",
	} = {}) =>
		`<samlp:AuthnRequest xmlns:samlp="${NS.samlp}" xmlns:saml="${NS.saml}" ID="${id}" Version="2.0" IssueInstant="${issuedAt}"` +
		` Destination="${escapeXml(sso)}" AssertionConsumerServiceURL="${escapeXml(acsUrl)}"${attributes}>` +
		`<saml:Issuer>${escapeXml(issuer)}</saml:Issuer>${content}</samlp:AuthnRequest>`;
	const redirect = (xml: string, more = "") =>
		send(
			`${sso}?SAMLRequest=${encodeURIComponent(deflateRawSync(xml).toString("base64"))}${more}`,
		);
	const check = async (name: string, run: () => Promise<void> | void) => {
		try {
			await run();
			report.pass(name);
		} catch (e) {
			report.fail(`${name}: ${reasonOf(e)}`);
		}
	};

	await check("the metadata is not kept by shared caches", () => {
		const cache = published.headers.get("cache-control") ?? "missing";
		const vary = published.headers.get("vary") ?? "missing";
		ensure(cache.startsWith("private"), `Cache-Control is ${cache}`);
		ensure(/\bhost\b/i.test(vary), `Vary is ${vary}`);
	});
	await check(
		"an unknown service provider is refused on a locked-down page",
		async () => {
			const answer = await redirect(
				request({ issuer: `${STRANGER}/sp`, acsUrl: `${STRANGER}/acs` }),
			);
			ensureRefused(answer, "UNKNOWN_SERVICE_PROVIDER");
			const header = (name: string) => answer.headers.get(name) ?? "";
			const policy = header("content-security-policy");
			ensure(
				policy.includes("default-src 'none'") &&
					policy.includes("form-action 'none'"),
				`Content-Security-Policy is ${policy || "missing"}`,
			);
			ensure(
				header("x-frame-options") === "DENY" &&
					header("cache-control") === "no-store",
				"the page may be framed or cached",
			);
		},
	);

	const accepted = await redirect(request());
	if (accepted.status !== 302) {
		const why: Record<string, string> = {
			UNKNOWN_SERVICE_PROVIDER: `${sp} is not a service provider there`,
			ACS_URL_NOT_ALLOWED: `${acs} is not one of its ACS URLs there`,
			UNSIGNED_SAML_REQUEST:
				"it must sign its requests, and this command has no key to sign them with",
		};
		report.fail(
			`a valid request of --sp was not accepted: ${why[codeOf(accepted.body) ?? ""] ?? describeAnswer(accepted)}. The other checks need one that is`,
		);
		return { report };
	}
	report.pass("a valid request is sent on to the login page");

	await check("an ACS URL that is not registered is refused", async () =>
		ensureRefused(
			await redirect(request({ acsUrl: `${STRANGER}/acs` })),
			"ACS_URL_NOT_ALLOWED",
		),
	);
	await check("a request sent twice is refused the second time", async () => {
		const xml = request();
		const first = await redirect(xml);
		ensure(first.status === 302, `the first got ${describeAnswer(first)}`);
		ensureRefused(await redirect(xml), "DUPLICATE_REQUEST_ID");
	});
	await check(
		"a repeated parameter is refused, also when encoded",
		async () => {
			ensureRefused(await redirect(request(), "&RelayState=a&RelayState=b"));
			ensureRefused(await redirect(request(), "&RelayState=a&Relay%53tate=b"));
		},
	);
	await check("a RelayState over 4096 bytes is refused", async () =>
		ensureRefused(
			await redirect(request(), `&RelayState=${"x".repeat(4097)}`),
			"RELAY_STATE_TOO_LONG",
		),
	);
	await check("a RelayState of 200 bytes is accepted", async () => {
		const answer = await redirect(request(), `&RelayState=${"x".repeat(200)}`);
		ensure(answer.status === 302, `got ${describeAnswer(answer)}`);
	});
	const invalid = {
		"with a DOCTYPE and an entity": `<!DOCTYPE x [<!ENTITY e "x">]>${request()}`,
		"with an element the schema does not know": request({
			content: "<samlp:Unknown/>",
		}),
		"from 20 minutes ago": request({
			issuedAt: instant(Date.now() - 1_200_000),
		}),
		"whose time has no time zone": request({
			issuedAt: instant().slice(0, -1),
		}),
		"that is a LogoutRequest": `<samlp:LogoutRequest xmlns:samlp="${NS.samlp}" xmlns:saml="${NS.saml}" ID="${newSamlId()}" Version="2.0" IssueInstant="${instant()}"><saml:Issuer>${escapeXml(sp)}</saml:Issuer><saml:NameID>x</saml:NameID></samlp:LogoutRequest>`,
		"that inflates to 5 MB": `<a>${" ".repeat(5_000_000)}</a>`,
	};
	for (const [what, xml] of Object.entries(invalid))
		await check(`a request ${what} is refused`, async () =>
			ensureRefused(await redirect(xml), "INVALID_SAML_REQUEST"),
		);

	await check(
		"IsPassive without a session is answered with a signed NoPassive, and no assertion",
		async () => {
			const id = newSamlId();
			const { status, body } = await redirect(
				request({ id, attributes: ' IsPassive="true"' }),
			);
			const sent = /name="SAMLResponse" value="([^"]+)"/.exec(body)?.[1];
			ensure(
				status === 200 && sent !== undefined,
				`no Response, but ${describeAnswer({ status, body, headers: new Headers() })}`,
			);
			ensure(
				body.includes(`<form method="post" action="${escapeXml(acs)}"`),
				"the Response is not sent to --acs",
			);
			const xml = decodeUtf8(
				decodeBase64(sent, "the Response"),
				"the Response",
			);
			const doc = parseXml(xml, MAX_METADATA_BYTES);
			const response = doc.documentElement;
			const top = child(
				child(response, NS.samlp, "Status"),
				NS.samlp,
				"StatusCode",
			);
			const code = child(top, NS.samlp, "StatusCode")?.getAttribute("Value");
			ensure(
				shortUrn(code ?? "") === "NoPassive",
				`the status is ${code ?? "missing"}`,
			);
			ensure(
				response.getAttribute("InResponseTo") === id,
				"it does not answer the request",
			);
			ensure(
				!children(response, NS.saml, "Assertion").length &&
					!children(response, NS.saml, "EncryptedAssertion").length,
				"it has an assertion",
			);
			const signature = verifyEnvelopedSignature(
				xml,
				doc,
				response,
				metadata.signingCertificates,
				{ allowSha1: true },
			);
			ensure(
				signature.valid === true,
				`its signature does not verify with the metadata's certificates: ${signature.problem ?? "it is not signed"}`,
			);
		},
	);
	await check(
		"a request over HTTP-POST continues on the identity provider's own page, once",
		async () => {
			const posted = await send(sso, {
				method: "POST",
				headers: {
					"content-type": "application/x-www-form-urlencoded",
					origin: new URL(acs).origin,
				},
				body: new URLSearchParams({
					SAMLRequest: base64.encode(request()),
				}).toString(),
			});
			const next = posted.headers.get("location") ?? "";
			ensure(
				posted.status === 303 && next.startsWith(`${sso}?cid=`),
				`got ${describeAnswer(posted)} ${next}`,
			);
			const first = await send(next);
			ensure(first.status === 302, `then ${describeAnswer(first)}`);
			ensureRefused(await send(next));
		},
	);
	await check("a malformed resume link is refused", async () =>
		ensureRefused(
			await send(`${sso.replace(/\/sso(\/[^/]+)?$/, "")}/resume?rid=../../etc`),
		),
	);
	return { report };
}

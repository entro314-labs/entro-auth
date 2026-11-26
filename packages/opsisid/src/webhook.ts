/** How far a webhook's timestamp may be from now, in seconds. */
const TOLERANCE_SECONDS = 300;

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> | null {
	if (hex.length % 2 !== 0 || !/^[0-9a-f]*$/i.test(hex)) return null;
	const out = new Uint8Array(new ArrayBuffer(hex.length / 2));
	for (let i = 0; i < out.length; i++) {
		out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
	}
	return out;
}

/**
 * Checks an `Opsisid-Signature` header: `t=<unix seconds>,v1=<hex HMAC-SHA256
 * of "t.body">`, keyed with the workspace's webhook secret. A timestamp more
 * than five minutes away from `now` fails, so a captured delivery cannot be
 * replayed later.
 */
export async function verifyWebhookSignature(
	secret: string,
	header: string | null,
	body: string,
	now: Date = new Date(),
): Promise<boolean> {
	if (!header) return false;
	const parts = new Map(
		header.split(",").map((part) => {
			const at = part.indexOf("=");
			return [part.slice(0, at).trim(), part.slice(at + 1).trim()] as const;
		}),
	);
	const t = Number(parts.get("t"));
	const signature = hexToBytes(parts.get("v1") ?? "");
	if (!Number.isInteger(t) || !signature || signature.length !== 32)
		return false;
	if (Math.abs(now.getTime() / 1000 - t) > TOLERANCE_SECONDS) return false;
	const encoder = new TextEncoder();
	const key = await globalThis.crypto.subtle.importKey(
		"raw",
		encoder.encode(secret),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["verify"],
	);
	// verify compares in constant time.
	return globalThis.crypto.subtle.verify(
		"HMAC",
		key,
		signature,
		encoder.encode(`${t}.${body}`),
	);
}

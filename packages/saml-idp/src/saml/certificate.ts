// A minimal self-signed X.509 v3 certificate for an RSA key (the IdP's, or a tenant's, D-058).
// node:crypto can't create certificates, so this encodes one in DER itself. Used by the CLI's
// `keygen` and by the plugin when it generates a tenant's key; it runs on Node and workerd.
import { createPublicKey, randomBytes, sign } from "node:crypto";
import type { KeyObject } from "node:crypto";
import { base64 } from "@entro-auth/core/utils/base64";

// --- DER ------------------------------------------------------------------------------

const bytes = (...values: number[]) => Uint8Array.from(values);
const ascii = (text: string) => new TextEncoder().encode(text);
function concat(...parts: Uint8Array[]): Uint8Array {
	const out = new Uint8Array(
		parts.reduce((total, part) => total + part.length, 0),
	);
	let offset = 0;
	for (const part of parts) {
		out.set(part, offset);
		offset += part.length;
	}
	return out;
}

function len(n: number): Uint8Array {
	if (n < 0x80) return bytes(n);
	const digits: number[] = [];
	for (let v = n; v > 0; v >>= 8) digits.unshift(v & 0xff);
	return bytes(0x80 | digits.length, ...digits);
}
const tlv = (tag: number, body: Uint8Array) =>
	concat(bytes(tag), len(body.length), body);
const seq = (...items: Uint8Array[]) => tlv(0x30, concat(...items));
const set = (...items: Uint8Array[]) => tlv(0x31, concat(...items));
const explicit = (n: number, body: Uint8Array) => tlv(0xa0 + n, body);
const nul = () => bytes(0x05, 0x00);
const bool = (v: boolean) => tlv(0x01, bytes(v ? 0xff : 0x00));
const octets = (b: Uint8Array) => tlv(0x04, b);
const bits = (b: Uint8Array) => tlv(0x03, concat(bytes(0), b));
const utf8 = (s: string) => tlv(0x0c, ascii(s));

function int(b: Uint8Array): Uint8Array {
	let v = b;
	while (v.length > 1 && v[0] === 0 && (v[1] ?? 0) < 0x80) v = v.subarray(1);
	if ((v[0] ?? 0) >= 0x80) v = concat(bytes(0), v);
	return tlv(0x02, v);
}

function oid(dotted: string): Uint8Array {
	const [a = 0, b = 0, ...rest] = dotted.split(".").map(Number);
	const out = [40 * a + b];
	for (const n of rest) {
		const chunk: number[] = [n & 0x7f];
		for (let v = n >> 7; v > 0; v >>= 7) chunk.unshift((v & 0x7f) | 0x80);
		out.push(...chunk);
	}
	return tlv(0x06, Uint8Array.from(out));
}

function time(d: Date): Uint8Array {
	const s = d.toISOString().replace(/[-:T]/g, "").slice(0, 14); // YYYYMMDDHHMMSS
	// RFC 5280 §4.1.2.5: UTCTime through 2049, GeneralizedTime from 2050.
	return d.getUTCFullYear() < 2050
		? tlv(0x17, ascii(`${s.slice(2)}Z`))
		: tlv(0x18, ascii(`${s}Z`));
}

const SHA256_RSA = seq(oid("1.2.840.113549.1.1.11"), nul());

export function selfSignedCertificate(
	key: KeyObject,
	o: { commonName: string; days: number; now?: Date },
): string {
	const now = o.now ?? new Date();
	const serial = randomBytes(16);
	serial[0] = ((serial[0] ?? 0) & 0x7f) | 0x40; // positive, 16 significant bytes
	// RFC 5280 ub-common-name: at most 64 characters, which strict parsers enforce.
	const name = seq(
		set(
			seq(oid("2.5.4.3"), utf8(Array.from(o.commonName).slice(0, 64).join(""))),
		),
	);
	const spki = createPublicKey(key).export({ type: "spki", format: "der" });
	const extensions = explicit(
		3,
		seq(
			// basicConstraints (critical): not a CA
			seq(oid("2.5.29.19"), bool(true), octets(seq())),
			// keyUsage (critical): digitalSignature
			seq(oid("2.5.29.15"), bool(true), octets(tlv(0x03, bytes(0x07, 0x80)))),
		),
	);
	const tbs = seq(
		explicit(0, int(bytes(2))), // v3
		int(serial),
		SHA256_RSA,
		name,
		seq(
			time(new Date(now.getTime() - 5 * 60_000)),
			time(new Date(now.getTime() + o.days * 86_400_000)),
		),
		name,
		spki,
		extensions,
	);
	const cert = seq(tbs, SHA256_RSA, bits(sign("sha256", tbs, key)));
	return `-----BEGIN CERTIFICATE-----\n${(base64.encode(cert).match(/.{1,64}/g) ?? []).join("\n")}\n-----END CERTIFICATE-----\n`;
}

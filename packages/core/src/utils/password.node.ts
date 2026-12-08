import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { hex } from "./hex";

const config = {
	N: 16384,
	r: 16,
	p: 1,
	dkLen: 64,
};

function generateKey(password: string, salt: string): Promise<Uint8Array> {
	return new Promise((resolve, reject) => {
		scrypt(
			password.normalize("NFKC"),
			salt,
			config.dkLen,
			{
				N: config.N,
				r: config.r,
				p: config.p,
				maxmem: 128 * config.N * config.r * 2,
			},
			(err, key) => {
				if (err) reject(err);
				else resolve(key);
			},
		);
	});
}

export async function hashPassword(password: string): Promise<string> {
	const salt = hex.encode(randomBytes(16));
	const key = await generateKey(password, salt);
	return `${salt}:${hex.encode(key)}`;
}

export async function verifyPassword(
	hash: string,
	password: string,
): Promise<boolean> {
	const [salt, key] = hash.split(":");
	if (!salt || !key) {
		throw new Error("Invalid password hash");
	}
	const targetKey = await generateKey(password, salt);
	const actual = new TextEncoder().encode(hex.encode(targetKey));
	const expected = new TextEncoder().encode(key);
	if (actual.byteLength !== expected.byteLength) {
		return false;
	}
	return timingSafeEqual(actual, expected);
}

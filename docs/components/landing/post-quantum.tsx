import { Code } from "@/components/docs/highlight";

const jwtConfig = `jwt({
  jwks: {
    keyPairConfig: { alg: "EdDSA" },
    keyPairConfigs: [{ alg: "ML-DSA-65" }],
  },
})`;

/** Sizes from the passkey docs: an ES256 public key is about 100 bytes, an ML-DSA-44 one about 1.8 KB. */
const sizes = [
	{ label: "ES256 public key", bytes: 100, note: "about 100 bytes" },
	{ label: "ML-DSA-44 public key", bytes: 1800, note: "about 1.8 KB" },
];

/**
 * The post-quantum band: dark (it sets data-theme="dark" on itself, so Iris's dark tokens apply inside), the JWT
 * config that publishes an ML-DSA key beside EdDSA, and key sizes drawn to scale.
 */
export function PostQuantum() {
	return (
		<section
			data-theme="dark"
			className="relative isolate overflow-hidden bg-page text-ink"
		>
			<div
				className="grid-paper absolute inset-0 -z-1 opacity-60"
				aria-hidden="true"
			/>
			<div className="mx-auto grid max-w-[1120px] grid-cols-[1fr_1.05fr] items-center gap-14 px-8 py-24 max-[900px]:grid-cols-1 max-[900px]:gap-10 max-[900px]:px-5 max-[900px]:py-16">
				<div className="grid content-start gap-6">
					<p className="voice text-micro tracking-[0.1em] text-record uppercase">
						01 · Post-quantum
					</p>
					<h2 className="display text-[56px] max-[900px]:text-[38px]">
						Sign with ML‑DSA today.
					</h2>
					<p className="max-w-[48ch] text-[17px] leading-[1.6] text-ink-2">
						ML-DSA (RFC 9964) is a post-quantum signature. Entro Auth signs JWTs
						with it and publishes the key beside your EdDSA key, so the services
						that verify your tokens can move over one at a time. Passkeys offer
						it first where the server can verify it.
					</p>
					<p className="voice text-code-sm text-ink-3">
						Node.js 24.7+ · Deno 2.8.2+ · Cloudflare Workers with
						webcrypto_modern_algorithms
					</p>
				</div>
				<div className="grid gap-5">
					<Code code={jwtConfig} lang="ts" title="auth.ts" />
					<div className="grid gap-3 rounded-card border border-line bg-surface p-5">
						<p className="voice text-micro tracking-[0.08em] text-ink-3 uppercase">
							Passkey public key, to scale
						</p>
						{sizes.map((size) => (
							<div key={size.label} className="grid gap-1.5">
								<div className="flex items-baseline justify-between gap-3 text-sm">
									<span className="text-ink">{size.label}</span>
									<span className="voice text-code-sm text-ink-2">
										{size.note}
									</span>
								</div>
								<div className="h-2.5 overflow-hidden rounded-full bg-inset">
									<div
										className={
											size.bytes > 1000
												? "h-full rounded-full bg-accent"
												: "h-full rounded-full bg-record"
										}
										style={{ width: `${(size.bytes / 1800) * 100}%` }}
									/>
								</div>
							</div>
						))}
					</div>
				</div>
			</div>
		</section>
	);
}

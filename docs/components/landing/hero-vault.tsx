"use client";

import { RotateCcw } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";

import { VaultDoor } from "@/components/landing/vault-door";

/**
 * Wraps the hero's four-leaf vault door with a quiet replay control so visitors who read the
 * left-hand copy first can re-run the mechanical unbolting sequence at any time.
 */
export function HeroVault({ children }: { children: ReactNode }) {
	const [run, setRun] = useState(0);
	return (
		<div className="grid gap-2.5">
			<VaultDoor key={run}>{children}</VaultDoor>
			<div className="flex items-center justify-between gap-3 px-2">
				<span className="voice text-micro tracking-[0.08em] text-ink-3 uppercase">
					4-leaf vault · opens onto live auth stream
				</span>
				<button
					type="button"
					onClick={() => setRun((n) => n + 1)}
					className="voice inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line-strong bg-surface px-3 py-1 text-micro tracking-[0.08em] text-ink-2 uppercase transition-colors duration-fast hover:border-ink-3 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
				>
					<RotateCcw size={11} aria-hidden="true" />
					Replay unlock
				</button>
			</div>
		</div>
	);
}

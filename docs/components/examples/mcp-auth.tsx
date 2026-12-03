"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

import { EntroMark } from "@/components/brand/entro-mark";

import { ExampleCard } from "./example-card";
import type { CardCopy } from "./example-card";
import { Packet } from "./packet";
import type { TimelineState } from "./use-hover-timeline";
import { fadeAt, riseAt } from "./variants";
import { Verdict } from "./verdict";

/** Node positions on the stage, px: the MCP client, your app as authorization server, the MCP server. */
const N = {
	client: [84, 88],
	auth: [240, 146],
	resource: [396, 88],
} as const satisfies Record<string, [number, number]>;
/** What each step does, shown under the nodes as it happens. */
const STEPS = [
	"401 · see /.well-known/oauth-protected-resource",
	"client_id is the URL of its metadata document",
	"The person approves the client",
	"Token bound to resource …/mcp",
	"tools/call · 200",
] as const;
const AT = { start: 0.15, step: 0.5, travel: 0.42, verdict: 2.8 };
const DURATION_MS = 3500;
const at = (i: number) => AT.start + i * AT.step;
const mutable = (p: readonly [number, number]): [number, number] => [
	p[0],
	p[1],
];

function Node({
	at: x,
	y,
	label,
	lit,
	children,
}: {
	at: number;
	y: number;
	label: string;
	lit: number;
	children: ReactNode;
}) {
	return (
		<div
			className="absolute -mt-6 -ml-6 flex flex-col items-center"
			style={{ left: x, top: y }}
		>
			<div className="relative grid size-12 place-items-center rounded-full bg-[oklch(0.24_0.005_265)] shadow-[inset_0_1px_0_oklch(1_0_0/0.06),0_0_0_1px_oklch(0_0_0/0.45),0_8px_18px_oklch(0_0_0/0.35)]">
				<motion.span
					variants={fadeAt(lit, 0.2)}
					className="absolute -inset-1 rounded-full shadow-[0_0_0_1.5px_var(--accent),0_0_12px_var(--accent)]"
				/>
				{children}
			</div>
			<span className="voice mt-1.5 text-[10px] whitespace-nowrap text-ink-3">
				{label}
			</span>
		</div>
	);
}

function McpAuth({ active, reduced }: TimelineState) {
	return (
		<motion.div
			className="absolute inset-0"
			initial={reduced ? false : "idle"}
			animate={active ? "active" : "idle"}
		>
			<svg
				viewBox="0 0 480 240"
				className="absolute inset-0 size-full"
				fill="none"
				stroke="var(--line-strong)"
				strokeDasharray="2 4"
			>
				<path d={`M${N.client[0]} ${N.client[1]}H${N.resource[0]}`} />
				<path d={`M${N.client[0]} ${N.client[1]}L${N.auth[0]} ${N.auth[1]}`} />
			</svg>
			<Packet
				from={mutable(N.client)}
				to={mutable(N.resource)}
				at={at(0)}
				travel={AT.travel}
			/>
			<Packet
				from={mutable(N.client)}
				to={mutable(N.auth)}
				at={at(1)}
				travel={AT.travel}
			/>
			<Packet
				from={mutable(N.auth)}
				to={mutable(N.client)}
				at={at(3)}
				travel={AT.travel}
			/>
			<Packet
				from={mutable(N.client)}
				to={mutable(N.resource)}
				at={at(4)}
				travel={AT.travel}
			/>

			<Node at={N.client[0]} y={N.client[1]} label="MCP client" lit={at(0)}>
				<svg
					viewBox="0 0 24 24"
					className="size-5"
					fill="none"
					stroke="var(--ink-2)"
					strokeWidth={1.6}
					strokeLinecap="round"
					strokeLinejoin="round"
				>
					<rect x={5} y={8} width={14} height={11} rx={3} />
					<path d="M12 8V5M9.5 13h.01M14.5 13h.01" />
				</svg>
			</Node>
			<Node at={N.auth[0]} y={N.auth[1]} label="your app" lit={at(2)}>
				<EntroMark size={18} />
			</Node>
			<Node
				at={N.resource[0]}
				y={N.resource[1]}
				label="api.example.com/mcp"
				lit={at(4) + AT.travel}
			>
				<span className="voice text-[11px] text-ink-2">MCP</span>
			</Node>

			{/* The metadata document the client is known by. */}
			<motion.span
				variants={riseAt(at(1) + 0.2, 4)}
				className="voice absolute top-[136px] left-[22px] rounded-full bg-accent-tint px-2 py-0.5 text-[10px] text-accent-ink shadow-[inset_0_0_0_1px_color-mix(in_oklch,var(--accent)_40%,transparent)]"
			>
				client.example/mcp.json
			</motion.span>

			<div className="voice absolute top-[26px] left-1/2 h-4 w-[360px] -translate-x-1/2 text-center text-[10.5px] text-ink-2">
				{STEPS.map((s, i) => (
					<motion.p
						key={s}
						className="absolute inset-0"
						variants={{
							idle: { opacity: 0, transition: { duration: 0.1 } },
							active:
								i === STEPS.length - 1
									? { opacity: 1, transition: { delay: at(i), duration: 0.2 } }
									: {
											opacity: [0, 1, 1, 0],
											transition: {
												delay: at(i),
												duration: AT.step,
												times: [0, 0.15, 0.85, 1],
											},
										},
						}}
					>
						{s}
					</motion.p>
				))}
			</div>

			<Verdict
				at={AT.verdict}
				className="absolute bottom-5 left-1/2 -translate-x-1/2"
			>
				No dynamic registration · client known by its URL
			</Verdict>
		</motion.div>
	);
}

/** The MCP study: a client discovers the authorization server, is known by its metadata URL, and calls a tool. */
export function McpAuthCard(copy: CardCopy) {
	return (
		<ExampleCard
			index="18"
			title="Authorization for MCP servers"
			description="An MCP client discovers your app from the server's metadata, is known by the URL of its metadata document, and gets a token bound to that server."
			href="/docs/plugins/mcp"
			{...copy}
			duration={DURATION_MS}
		>
			{(state) => <McpAuth {...state} />}
		</ExampleCard>
	);
}

"use client";

import { RotateCw } from "lucide-react";
import { useId, useState } from "react";
import type { KeyboardEvent } from "react";

import { Button } from "../button/button";
import { JsonViewer } from "../json-viewer/json-viewer";
import { cn } from "../lib/utils";

export interface WebhookDelivery {
	id: string;
	/** The event sent, such as "session.decided". */
	event: string;
	/** The response status code, or `null` when the endpoint never answered. */
	status: number | null;
	latencyMs?: number;
	/** When it was sent, already formatted, such as "09:41:12". */
	time: string;
	/** Which attempt this was, from 1. */
	attempt?: number;
	payload: unknown;
	/** The start of the response body. */
	response?: string;
}

export interface WebhookLogProps {
	deliveries: WebhookDelivery[];
	/** The endpoint, shown in the header. */
	endpoint?: string;
	/** Sends a delivery's payload again. A returned promise keeps the button busy until it settles. */
	onReplay?: (id: string) => void | Promise<void>;
	label?: string;
	className?: string;
}

/** A status code as words and a tone: 2xx succeeded, anything else failed, no answer timed out. */
function outcome(status: number | null) {
	if (status === null) return { text: "Timed out", ok: false };
	if (status >= 200 && status < 300) return { text: `${status} OK`, ok: true };
	return { text: `${status} Failed`, ok: false };
}

/**
 * Webhook deliveries to one endpoint: each attempt with its status, latency and time, and the one
 * you choose opened beside the list with its payload, the response and a Replay button.
 */
export function WebhookLog({
	deliveries,
	endpoint,
	onReplay,
	label = "Webhook deliveries",
	className,
}: WebhookLogProps) {
	const uid = useId();
	const [selected, setSelected] = useState(deliveries[0]?.id ?? null);
	const [replaying, setReplaying] = useState<string | null>(null);
	const current = deliveries.find((delivery) => delivery.id === selected);
	const failed = deliveries.filter(
		(delivery) => !outcome(delivery.status).ok,
	).length;

	const replay = async (id: string) => {
		if (!onReplay) return;
		setReplaying(id);
		try {
			await onReplay(id);
		} finally {
			setReplaying(null);
		}
	};

	const onListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
		const index = deliveries.findIndex((delivery) => delivery.id === selected);
		const step =
			event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
		if (!step) return;
		event.preventDefault();
		const next =
			deliveries[Math.min(Math.max(0, index + step), deliveries.length - 1)];
		if (!next) return;
		setSelected(next.id);
		document.getElementById(`${uid}-${next.id}`)?.focus();
	};

	return (
		<section
			aria-label={label}
			className={cn(
				"grid min-w-0 overflow-hidden rounded-card border border-line bg-surface font-body text-ink shadow-card",
				className,
			)}
		>
			<div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line-soft px-4 py-3">
				<span className="min-w-0 truncate font-mono text-label">
					{endpoint ?? label}
				</span>
				<span className="text-xs text-ink-2 tabular-nums">
					{deliveries.length} deliveries · {failed} failed
				</span>
			</div>
			<div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
				<div
					role="listbox"
					aria-label={label}
					tabIndex={-1}
					onKeyDown={onListKeyDown}
					className="max-h-96 overflow-y-auto border-line-soft p-1.5 md:border-r"
				>
					{deliveries.map((delivery) => {
						const result = outcome(delivery.status);
						const isSelected = delivery.id === selected;
						return (
							<div
								key={delivery.id}
								id={`${uid}-${delivery.id}`}
								role="option"
								aria-selected={isSelected}
								tabIndex={isSelected ? 0 : -1}
								onClick={() => setSelected(delivery.id)}
								onKeyDown={(event) => {
									if (event.key === "Enter" || event.key === " ") {
										event.preventDefault();
										setSelected(delivery.id);
									}
								}}
								className={cn(
									"grid cursor-pointer grid-cols-[6.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 rounded-control px-2.5 py-2 text-xs transition-[background-color] duration-fast ease-standard outline-none hover:bg-hover focus-visible:bg-hover motion-reduce:transition-none",
									isSelected && "bg-hover",
								)}
							>
								<span className="inline-flex items-center gap-1.5 font-medium tabular-nums">
									<span
										aria-hidden="true"
										className={cn(
											"size-1.5 rounded-full",
											result.ok ? "bg-green" : "bg-red",
										)}
									/>
									<span className={result.ok ? "text-ink" : "text-red"}>
										{result.text}
									</span>
								</span>
								<span className="truncate font-mono text-ink">
									{delivery.event}
								</span>
								<span className="text-ink-2 tabular-nums">{delivery.time}</span>
								<span />
								<span className="text-ink-2 tabular-nums">
									{delivery.latencyMs !== undefined
										? `${delivery.latencyMs} ms`
										: "no response"}
									{delivery.attempt && delivery.attempt > 1
										? ` · attempt ${delivery.attempt}`
										: ""}
								</span>
							</div>
						);
					})}
				</div>
				{current ? (
					<div className="grid min-w-0 content-start gap-3 border-t border-line-soft p-4 md:border-t-0">
						<div className="flex flex-wrap items-center justify-between gap-2">
							<span className="grid min-w-0">
								<span className="truncate font-mono text-label">
									{current.event}
								</span>
								<span className="text-xs text-ink-2">
									{outcome(current.status).text}
									{current.latencyMs !== undefined
										? ` in ${current.latencyMs} ms`
										: ""}{" "}
									· {current.time}
								</span>
							</span>
							{onReplay ? (
								<Button
									size="sm"
									variant="secondary"
									loading={replaying === current.id}
									onClick={() => {
										void replay(current.id);
									}}
								>
									<RotateCw size={14} strokeWidth={1.8} aria-hidden="true" />
									Replay
								</Button>
							) : null}
						</div>
						<div className="grid gap-1.5">
							<span className="text-xs font-medium text-ink-2">Payload</span>
							<JsonViewer
								key={current.id}
								data={current.payload}
								rootName="payload"
								defaultExpandDepth={2}
								searchable={false}
							/>
						</div>
						{current.response !== undefined ? (
							<div className="grid gap-1.5">
								<span className="text-xs font-medium text-ink-2">Response</span>
								<pre className="m-0 max-h-32 overflow-auto rounded-control border border-line-soft bg-inset p-2.5 font-mono text-xs whitespace-pre-wrap text-ink">
									{current.response || "Empty body"}
								</pre>
							</div>
						) : null}
					</div>
				) : (
					<p className="m-0 p-6 text-center text-sm text-ink-2">
						No deliveries yet.
					</p>
				)}
			</div>
		</section>
	);
}

export default WebhookLog;

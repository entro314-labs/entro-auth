"use client";

import { KeyRound } from "lucide-react";

import { AlertDialog } from "../alert-dialog/alert-dialog";
import { Button } from "../button/button";
import { CopyField } from "../copy-field/copy-field";
import { cn } from "../lib/utils";

export interface ApiKeyFieldProps {
	/** What the key is for, such as "docs-bot@agent". */
	name: string;
	/**
	 * The full key, only right after it was created. It is shown once; after `onSaved` drop it and
	 * the field shows the prefix from then on.
	 */
	secret?: string;
	/** The start of the key, kept to recognise it later, such as "nd_live_7Qk2". */
	prefix: string;
	/** What the key can do, shown as chips. */
	scopes?: string[];
	/** Already formatted, such as "Created 14 Oct 2026". */
	created?: string;
	/** Already formatted, such as "Last used 2 h ago". */
	lastUsed?: string;
	/** Seconds the full key stays visible after Reveal, before it masks itself again. */
	revealFor?: number;
	/** Called when the person confirms they have saved the new key. */
	onSaved?: () => void;
	/** Revokes the key. Shows a Revoke button that asks first. */
	onRevoke?: () => void | Promise<void>;
	className?: string;
}

const noScopes: string[] = [];

/**
 * An API key or token. Right after creation it shows the full key once, masked with a reveal timer
 * and a copy button, until the person says they have saved it. After that only its prefix shows,
 * with its scopes, dates and a Revoke button that confirms first.
 */
export function ApiKeyField({
	name,
	secret,
	prefix,
	scopes = noScopes,
	created,
	lastUsed,
	revealFor = 30,
	onSaved,
	onRevoke,
	className,
}: ApiKeyFieldProps) {
	const meta = [created, lastUsed].filter(Boolean).join(" · ");
	return (
		<div
			className={cn(
				"grid min-w-0 gap-3 rounded-card bg-surface p-4 font-body text-ink shadow-card",
				className,
			)}
		>
			<div className="flex flex-wrap items-start justify-between gap-3">
				<span className="flex min-w-0 items-center gap-2.5">
					<span className="grid size-8 flex-none place-items-center rounded-control bg-hover text-ink-2">
						<KeyRound size={16} strokeWidth={1.8} aria-hidden="true" />
					</span>
					<span className="grid min-w-0">
						<span className="truncate text-sm font-medium">{name}</span>
						{meta ? (
							<span className="truncate text-xs text-ink-2">{meta}</span>
						) : null}
					</span>
				</span>
				{onRevoke && !secret ? (
					<AlertDialog
						tone="danger"
						trigger={
							<Button variant="danger" size="sm">
								Revoke
							</Button>
						}
						title={`Revoke ${name}?`}
						description="Anything using this key stops working at once. This cannot be undone; create a new key to replace it."
						confirmLabel="Revoke key"
						onConfirm={onRevoke}
					/>
				) : null}
			</div>
			{secret ? (
				<div className="grid gap-2 rounded-control bg-orange-tint p-3">
					<p className="m-0 text-sm text-ink" role="status">
						<span className="font-medium text-orange">Shown once. </span>
						Copy this key now; it will not be shown again.
					</p>
					<CopyField
						value={secret}
						label="New key"
						masked
						revealFor={revealFor}
					/>
					{onSaved ? (
						<Button
							size="sm"
							variant="secondary"
							className="justify-self-start"
							onClick={onSaved}
						>
							I have saved it
						</Button>
					) : null}
				</div>
			) : (
				<p className="m-0 font-mono text-label text-ink-2">
					<span className="sr-only">Key starting </span>
					{prefix}
					<span aria-hidden="true">{"•".repeat(12)}</span>
				</p>
			)}
			{scopes.length ? (
				<ul
					aria-label="Scopes"
					className="m-0 flex list-none flex-wrap gap-1.5 p-0"
				>
					{scopes.map((scope) => (
						<li
							key={scope}
							className="rounded-chip border border-line px-1.5 py-px font-mono text-caption text-ink-2"
						>
							{scope}
						</li>
					))}
				</ul>
			) : null}
		</div>
	);
}

export default ApiKeyField;

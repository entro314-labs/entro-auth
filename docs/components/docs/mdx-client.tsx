"use client";

import type { ReactNode } from "react";
import { startTransition, useState } from "react";
import { Button } from "@/components/iris/button/button";
import SegmentedControl from "@/components/iris/segmented-control/segmented-control";
import type { DefaultDialects } from "@/lib/copy-schema";

// ─── GenerateSecret ──────────────────────────────────────────────────────────

function generateRandomString(length: number): string {
	const chars =
		"abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
	let result = "";
	const array = new Uint8Array(length);
	crypto.getRandomValues(array);
	for (let i = 0; i < length; i++) {
		result += chars[array[i] % chars.length];
	}
	return result;
}

/**
 * Fills the `ENTRO_AUTH_SECRET=` line of the code blocks on the page with a random 32-character secret for 5
 * seconds, so it can be copied; the generated value never leaves the browser.
 */
export function GenerateSecret() {
	const [generated, setGenerated] = useState(false);
	return (
		<div className="not-prose my-3">
			<Button
				variant="secondary"
				size="sm"
				disabled={generated}
				onClick={() => {
					const elements = document.querySelectorAll("pre code span.line span");
					for (let i = 0; i < elements.length; i++) {
						if (elements[i].textContent === "ENTRO_AUTH_SECRET=") {
							elements[i].textContent =
								`ENTRO_AUTH_SECRET=${generateRandomString(32)}`;
							setGenerated(true);
							setTimeout(() => {
								elements[i].textContent = "ENTRO_AUTH_SECRET=";
								setGenerated(false);
							}, 5000);
						}
					}
				}}
			>
				{generated ? "Generated" : "Generate secret"}
			</Button>
		</div>
	);
}

// ─── DatabaseTable views ─────────────────────────────────────────────────────

export type DrizzleProvider = "pg" | "mysql" | "sqlite";
type View = "table" | "sql" | "prisma" | "drizzle";

const views: { value: View; label: string }[] = [
	{ value: "table", label: "Table" },
	{ value: "sql", label: "SQL" },
	{ value: "prisma", label: "Prisma" },
	{ value: "drizzle", label: "Drizzle" },
];
const sqlDialects: { value: DefaultDialects; label: string }[] = [
	{ value: "postgresql", label: "PostgreSQL" },
	{ value: "mysql", label: "MySQL" },
	{ value: "sqlite", label: "SQLite" },
	{ value: "mssql", label: "MSSQL" },
];
const drizzleProviders: { value: DrizzleProvider; label: string }[] = [
	{ value: "pg", label: "PostgreSQL" },
	{ value: "mysql", label: "MySQL" },
	{ value: "sqlite", label: "SQLite" },
];

/** Picks the option whose value matches, so a segmented control's string narrows back to its union. */
function pick<T extends string>(
	options: { value: T }[],
	value: string,
): T | undefined {
	return options.find((option) => option.value === value)?.value;
}

/**
 * The switching half of `DatabaseTable`: a header with the table name and field count, the view switch, a dialect
 * or provider switch for SQL and Drizzle, and the chosen view. Every view arrives already rendered from the server.
 */
export function SchemaViews({
	name,
	count,
	ledger,
	sql,
	prisma,
	drizzle,
}: {
	name?: string;
	count: number;
	ledger: ReactNode;
	sql: Record<DefaultDialects, ReactNode>;
	prisma: ReactNode;
	drizzle: Record<DrizzleProvider, ReactNode>;
}) {
	const [view, setView] = useState<View>("table");
	const [dialect, setDialect] = useState<DefaultDialects>("postgresql");
	const [provider, setProvider] = useState<DrizzleProvider>("pg");

	return (
		<>
			<div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-canvas py-2 pr-3 pl-4">
				<p className="flex min-w-0 items-baseline gap-2.5">
					<span className="voice text-micro tracking-[0.08em] text-record uppercase">
						Table
					</span>
					{name ? (
						<span className="voice truncate text-[13px] font-medium text-ink">
							{name}
						</span>
					) : null}
					<span className="voice text-micro text-ink-3">
						{count === 1 ? "1 field" : `${count} fields`}
					</span>
				</p>
				<SegmentedControl
					size="sm"
					label="Schema view"
					options={views}
					value={view}
					onValueChange={(value) => {
						const next = pick(views, value);
						if (next) startTransition(() => setView(next));
					}}
				/>
			</div>
			{view === "sql" || view === "drizzle" ? (
				<div className="flex items-center gap-3 border-b border-line px-4 py-2">
					<span className="voice text-micro tracking-[0.08em] text-ink-3 uppercase">
						{view === "sql" ? "Dialect" : "Provider"}
					</span>
					{view === "sql" ? (
						<SegmentedControl
							size="sm"
							label="SQL dialect"
							options={sqlDialects}
							value={dialect}
							onValueChange={(value) => {
								const next = pick(sqlDialects, value);
								if (next) startTransition(() => setDialect(next));
							}}
						/>
					) : (
						<SegmentedControl
							size="sm"
							label="Drizzle provider"
							options={drizzleProviders}
							value={provider}
							onValueChange={(value) => {
								const next = pick(drizzleProviders, value);
								if (next) startTransition(() => setProvider(next));
							}}
						/>
					)}
				</div>
			) : null}
			{view === "table"
				? ledger
				: view === "sql"
					? sql[dialect]
					: view === "prisma"
						? prisma
						: drizzle[provider]}
		</>
	);
}

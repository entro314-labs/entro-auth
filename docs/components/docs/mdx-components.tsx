"use client";

import { EqualNot, Key, LinkIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { startTransition, useState } from "react";
import { Button } from "@/components/ui/button";
import { DynamicCodeBlock } from "@/components/ui/dynamic-code-block";
import type {
	DBFieldAttribute,
	DBSchema,
	DefaultDialects,
} from "@/lib/copy-schema";
import { copySchema } from "@/lib/copy-schema";
import { drizzleResolver } from "@/lib/copy-schema/adapter/drizzle";
import { prismaResolver } from "@/lib/copy-schema/adapter/prisma";
import { cn } from "@/lib/utils";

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

export function GenerateSecret() {
	const [generated, setGenerated] = useState(false);
	return (
		<div className="my-2">
			<Button
				variant="outline"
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
				{generated ? "Generated" : "Generate Secret"}
			</Button>
		</div>
	);
}

// ─── APIMethod ───────────────────────────────────────────────────────────────

export function APIMethod({
	children,
	path,
	method = "GET",
}: {
	children?: ReactNode;
	path?: string;
	method?: string;
	[key: string]: unknown;
}) {
	return (
		<div className="my-4 rounded-lg border bg-card p-4">
			{path && (
				<div className="mb-3 flex items-center gap-2 font-mono text-sm">
					<span className="rounded bg-primary/10 px-2 py-0.5 text-xs font-semibold uppercase text-primary">
						{method}
					</span>
					<span className="text-muted-foreground/80">{path}</span>
				</div>
			)}
			<div className="prose-sm">{children}</div>
		</div>
	);
}

// ─── DatabaseTable ───────────────────────────────────────────────────────────

interface Field {
	name: string;
	type: string;
	description: string;
	isPrimaryKey?: boolean;
	isForeignKey?: boolean;
	isOptional?: boolean;
	isUnique?: boolean;
	isIndexed?: boolean;
	references?: {
		model: string;
		field: string;
		onDelete?:
			| "no action"
			| "restrict"
			| "cascade"
			| "set null"
			| "set default";
	};
}

const typeAliases: Record<string, string> = {
	text: "string",
	integer: "number",
	int: "number",
	bigint: "number",
	float: "number",
	double: "number",
	decimal: "number",
	bool: "boolean",
	object: "json",
	timestamp: "date",
	datetime: "date",
};

function TypeIcon({ type }: { type: string }) {
	const raw = type.toLowerCase().replace("[]", "");
	const t = typeAliases[raw] ?? raw;
	const className = "size-3 shrink-0";

	if (t === "string" || t === "text") {
		// Text/type icon
		return (
			<svg
				xmlns="http://www.w3.org/2000/svg"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
				strokeLinejoin="round"
				className={cn(className, "text-emerald-600")}
			>
				<path d="M4 7V4h16v3" />
				<path d="M9 20h6" />
				<path d="M12 4v16" />
			</svg>
		);
	}
	if (t === "boolean") {
		// Toggle icon
		return (
			<svg
				xmlns="http://www.w3.org/2000/svg"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
				strokeLinejoin="round"
				className={cn(className, "text-violet-600 dark:text-violet-500")}
			>
				<rect width="20" height="12" x="2" y="6" rx="6" />
				<circle cx="16" cy="12" r="2" />
			</svg>
		);
	}
	if (t === "date") {
		// Calendar icon
		return (
			<svg
				xmlns="http://www.w3.org/2000/svg"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
				strokeLinejoin="round"
				className={cn(className, "text-sky-600")}
			>
				<path d="M8 2v4" />
				<path d="M16 2v4" />
				<rect width="18" height="18" x="3" y="4" rx="2" />
				<path d="M3 10h18" />
			</svg>
		);
	}
	if (t === "number") {
		// Hash icon
		return (
			<svg
				xmlns="http://www.w3.org/2000/svg"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				strokeWidth="2"
				strokeLinecap="round"
				strokeLinejoin="round"
				className={cn(className, "text-orange-500 dark:text-orange-600")}
			>
				<path d="M4 9h16" />
				<path d="M4 15h16" />
				<path d="M10 3L8 21" />
				<path d="M16 3l-2 18" />
			</svg>
		);
	}
	// Fallback — braces icon for object/json/other
	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
			className={cn(className, "text-foreground/40")}
		>
			<path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1" />
			<path d="M16 3h1a2 2 0 0 1 2 2v5a2 2 0 0 0 2 2 2 2 0 0 0-2 2v5a2 2 0 0 1-2 2h-1" />
		</svg>
	);
}

type ViewMode = "table" | "sql" | "prisma" | "drizzle";
type SQLDialect = DefaultDialects;
type DrizzleProvider = "pg" | "mysql" | "sqlite";

function fieldToDBField(field: Field): DBFieldAttribute {
	const t = field.type.toLowerCase();
	const isArray = t.endsWith("[]");
	const raw = isArray ? t.slice(0, -2) : t;
	const aliased = typeAliases[raw] ?? raw;
	const type = (
		isArray && (aliased === "string" || aliased === "number")
			? `${aliased}[]`
			: isArray
				? t
				: aliased
	) as DBFieldAttribute["type"];
	const bigint = raw === "bigint";

	let references: DBFieldAttribute["references"] | undefined;
	if (field.isForeignKey && field.references) {
		references = {
			model: field.references.model,
			field: field.references.field,
			onDelete: field.references.onDelete ?? "cascade",
		};
	}

	return {
		fieldName: field.name,
		type,
		required: field.isPrimaryKey ? true : !field.isOptional,
		references,
		unique: field.isUnique ?? false,
		index: field.isIndexed ?? false,
		bigint,
	};
}

function generateSchema(
	tableName: string,
	fields: Field[],
	view: ViewMode,
	sqlDialect: SQLDialect,
	drizzleProvider: DrizzleProvider,
): string {
	const schema: DBSchema<false> = {
		modelName: tableName,
		fields: fields.map(fieldToDBField),
	};

	if (view === "sql") {
		return copySchema(schema, { dialect: sqlDialect, mode: "create" }).result;
	}
	if (view === "prisma") {
		return copySchema(schema, {
			dialect: prismaResolver({}),
			mode: "create",
		}).result;
	}
	if (view === "drizzle") {
		return copySchema(schema, {
			dialect: drizzleResolver({ provider: drizzleProvider }),
			mode: "create",
		}).result;
	}
	return "";
}

function SchemaCodeBlock({ code, lang }: { code: string; lang: string }) {
	return (
		<div className="[&_figure]:my-0 [&_figure]:border-0 [&_figure]:rounded-none [&_pre]:text-[13px]">
			<DynamicCodeBlock code={code} lang={lang} allowCopy />
		</div>
	);
}

const sqlDialects: { key: SQLDialect; label: string }[] = [
	{ key: "postgresql", label: "PostgreSQL" },
	{ key: "mysql", label: "MySQL" },
	{ key: "sqlite", label: "SQLite" },
	{ key: "mssql", label: "MSSQL" },
];

const drizzleProviders: { key: DrizzleProvider; label: string }[] = [
	{ key: "pg", label: "PostgreSQL" },
	{ key: "mysql", label: "MySQL" },
	{ key: "sqlite", label: "SQLite" },
];

export function DatabaseTable({
	fields,
	name,
}: {
	fields: Field[];
	name?: string;
}) {
	const [view, setView] = useState<ViewMode>("table");
	const [sqlDialect, setSqlDialect] = useState<SQLDialect>("postgresql");
	const [drizzleProvider, setDrizzleProvider] = useState<DrizzleProvider>("pg");
	const tableName = name || "table";

	return (
		<div className="my-4 border shadow-sm overflow-hidden dark:bg-[#030303]">
			{/* Header */}
			<div className="flex items-center justify-between px-4 py-2 border-b">
				<div className="flex items-center gap-2">
					<svg
						xmlns="http://www.w3.org/2000/svg"
						width="14"
						height="14"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						strokeWidth="2"
						strokeLinecap="round"
						strokeLinejoin="round"
						className="text-foreground/60"
					>
						<ellipse cx="12" cy="5" rx="9" ry="3" />
						<path d="M3 5v14a9 3 0 0 0 18 0V5" />
						<path d="M3 12a9 3 0 0 0 18 0" />
					</svg>
					<span className="text-[11px] leading-0 text-foreground/60 font-mono font-medium uppercase tracking-wider">
						Table
					</span>
				</div>
				<div className="flex items-center">
					{(
						[
							{ key: "table", label: "Table" },
							{ key: "sql", label: "SQL" },
							{ key: "prisma", label: "Prisma" },
							{ key: "drizzle", label: "Drizzle" },
						] as const
					).map((opt) => (
						<button
							key={opt.key}
							type="button"
							onClick={() => startTransition(() => setView(opt.key))}
							className={cn(
								"relative px-2 py-0.5 font-mono text-xs font-medium transition-colors cursor-pointer",
								view === opt.key
									? "text-foreground/80"
									: "text-foreground/40 hover:text-foreground/60",
							)}
						>
							{opt.label}
							{view === opt.key && (
								<span className="absolute inset-x-2 -bottom-2 h-[1.5px] bg-foreground/80" />
							)}
						</button>
					))}
				</div>
			</div>

			{/* Sub-selector for SQL dialect or Drizzle provider */}
			{view === "sql" && (
				<div className="flex items-center px-4 py-1 border-b">
					{sqlDialects.map((d) => (
						<button
							key={d.key}
							type="button"
							onClick={() => startTransition(() => setSqlDialect(d.key))}
							className={cn(
								"relative px-1.5 py-1 font-mono text-xs font-medium transition-colors cursor-pointer",
								sqlDialect === d.key
									? "text-foreground/80"
									: "text-foreground/40 hover:text-foreground/60",
							)}
						>
							{d.label}
							{sqlDialect === d.key && (
								<span className="absolute inset-x-1.5 -bottom-1 h-[1.5px] bg-foreground/80" />
							)}
						</button>
					))}
				</div>
			)}
			{view === "drizzle" && (
				<div className="flex items-center px-4 py-1 border-b">
					{drizzleProviders.map((d) => (
						<button
							key={d.key}
							type="button"
							onClick={() => startTransition(() => setDrizzleProvider(d.key))}
							className={cn(
								"relative px-1.5 py-1 font-mono text-xs font-medium transition-colors cursor-pointer",
								drizzleProvider === d.key
									? "text-foreground/80"
									: "text-foreground/40 hover:text-foreground/60",
							)}
						>
							{d.label}
							{drizzleProvider === d.key && (
								<span className="absolute inset-x-1.5 -bottom-1 h-[1.5px] bg-foreground/80" />
							)}
						</button>
					))}
				</div>
			)}

			{view === "table" ? (
				<div className="overflow-x-auto">
					{/* Column headers */}
					<div className="grid grid-cols-[minmax(160px,1.2fr)_minmax(100px,0.8fr)_minmax(128px,0.6fr)_minmax(150px,2fr)] min-w-[600px] border-b bg-foreground/2">
						{["Field", "Type", "Attributes", "Description"].map((label) => (
							<div
								key={label}
								className={cn(
									"py-1 text-[11px] font-mono font-medium uppercase tracking-wider text-foreground/60",
									label === "Attributes" ? "px-2" : "px-4",
								)}
							>
								{label}
							</div>
						))}
					</div>

					{/* Rows */}
					{fields.map((field) => (
						<div
							key={field.name}
							className="grid grid-cols-[minmax(160px,1.2fr)_minmax(100px,0.8fr)_minmax(128px,0.6fr)_minmax(150px,2fr)] min-w-[600px] items-center border-b border-dashed border-foreground/10 last:border-b-0 hover:bg-foreground/[0.02] transition-colors"
						>
							<div className="px-4 py-2 font-mono text-[13px] text-foreground/80 break-all">
								{field.name}
								{field.isOptional && (
									<span
										title="Optional"
										aria-label="Optional"
										className="text-foreground/40 text-[11px] font-medium select-none"
									>
										{" ?"}
									</span>
								)}
							</div>
							<div className="px-4 py-2 flex items-center gap-1.5">
								<TypeIcon type={field.type} />
								<span className="font-mono text-[13px] text-foreground/80">
									{field.type}
								</span>
							</div>
							<div className="px-2 py-2 flex flex-nowrap items-center gap-2">
								{field.isPrimaryKey && (
									<span className="inline-flex items-center gap-1 font-mono text-[13px] text-amber-600 dark:text-amber-500 uppercase">
										<Key className="size-2.5" />
										PK
									</span>
								)}
								{field.isForeignKey && (
									<span className="inline-flex items-center gap-1 font-mono text-[13px] text-blue-600 dark:text-blue-400 uppercase">
										<LinkIcon className="size-2.5" />
										FK
									</span>
								)}
								{field.isUnique && (
									<span className="inline-flex items-center gap-1 font-mono text-[13px] text-emerald-600 dark:text-emerald-500 uppercase">
										<EqualNot className="size-3" />
										UQ
									</span>
								)}
								{!field.isPrimaryKey &&
									!field.isForeignKey &&
									!field.isUnique && (
										<span className="text-foreground/20 uppercase">-</span>
									)}
							</div>
							<div className="px-4 py-2 text-[13px] text-foreground/70 leading-relaxed">
								{field.description}
							</div>
						</div>
					))}
				</div>
			) : (
				<SchemaCodeBlock
					code={generateSchema(
						tableName,
						fields,
						view,
						sqlDialect,
						drizzleProvider,
					)}
					lang={
						view === "sql" ? "sql" : view === "prisma" ? "prisma" : "typescript"
					}
				/>
			)}
		</div>
	);
}

// ─── Endpoint ────────────────────────────────────────────────────────────────

function Method({ method }: { method: string }) {
	return (
		<div className="flex items-center justify-center h-6 px-2 text-sm font-semibold uppercase border rounded-lg select-none w-fit font-display bg-background">
			{method}
		</div>
	);
}

export function Endpoint({
	path,
	method = "GET",
	isServerOnly,
	className,
}: {
	path?: string;
	method?: string;
	isServerOnly?: boolean;
	className?: string;
	[key: string]: unknown;
}) {
	return (
		<div
			className={cn(
				"relative flex items-center w-full gap-2 p-2 border-t border-x border-border bg-fd-secondary/50 group",
				className,
			)}
		>
			<Method method={method || "GET"} />
			<span className="font-mono text-sm text-muted-foreground/80">{path}</span>
		</div>
	);
}

// ─── AddToCursor ─────────────────────────────────────────────────────────────

export function AddToCursor() {
	return (
		<div className="w-max">
			<Link
				href="cursor://anysphere.cursor-deeplink/mcp/install?name=Entro%20Auth&config=eyJ1cmwiOiJodHRwczovL21jcC5iZXR0ZXItYXV0aC5jb20vbWNwIn0="
				className="dark:hidden"
			>
				<img
					src="https://cursor.com/deeplink/mcp-install-dark.svg"
					alt="Add Entro Auth MCP to Cursor"
					height="32"
				/>
			</Link>

			<Link
				href="cursor://anysphere.cursor-deeplink/mcp/install?name=Entro%20Auth&config=eyJ1cmwiOiJodHRwczovL21jcC5iZXR0ZXItYXV0aC5jb20vbWNwIn0="
				className="dark:block hidden"
			>
				<img
					src="https://cursor.com/deeplink/mcp-install-light.svg"
					alt="Add Entro Auth MCP to Cursor"
					height="32"
				/>
			</Link>
		</div>
	);
}

// ─── DividerText ─────────────────────────────────────────────────────────────

export function DividerText({ children }: { children: ReactNode }) {
	return (
		<div className="flex items-center justify-center w-full">
			<div className="w-full border-b border-muted"></div>
			<div className="flex items-center justify-center w-full text-muted-foreground/80">
				{children}
			</div>
			<div className="w-full border-b border-muted"></div>
		</div>
	);
}

// ─── GenerateAppleJwt ────────────────────────────────────────────────────────

export function GenerateAppleJwt() {
	return (
		<div className="my-4 rounded-lg border bg-card p-4 text-sm text-muted-foreground/80">
			See the Apple documentation for generating a client secret JWT.
		</div>
	);
}

// ─── Features (placeholder) ─────────────────────────────────────────────────

export function Features({ stars }: { stars?: string | null }) {
	return null;
}

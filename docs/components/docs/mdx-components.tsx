import type { ReactNode } from "react";
import type { CodeLang } from "@/components/docs/highlight";
import { Code } from "@/components/docs/highlight";
import { Badge } from "@/components/iris/badge/badge";
import { Button } from "@/components/iris/button/button";
import type {
	DBFieldAttribute,
	DBSchema,
	DefaultDialects,
} from "@/lib/copy-schema";
import { copySchema } from "@/lib/copy-schema";
import { drizzleResolver } from "@/lib/copy-schema/adapter/drizzle";
import { prismaResolver } from "@/lib/copy-schema/adapter/prisma";
import type { DrizzleProvider } from "./mdx-client";
import { SchemaViews } from "./mdx-client";

export { Endpoint } from "@/components/endpoint";
export { GenerateSecret } from "./mdx-client";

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

/** Flattens the highlighted code frame so it sits edge to edge inside the schema card. */
const flushCode =
	"[&_figure]:my-0 [&_figure]:rounded-[0px] [&_figure]:border-0";

function SchemaCode({ code, lang }: { code: string; lang: CodeLang }) {
	return (
		<div className={flushCode}>
			<Code code={code} lang={lang} />
		</div>
	);
}

/**
 * A database table as a schema ledger: each field's name, type, key markers and description. The same fields can
 * be read as SQL (four dialects), a Prisma model or a Drizzle table (three providers), each highlighted on the
 * server and copyable.
 */
export function DatabaseTable({
	fields,
	name,
}: {
	fields: Field[];
	name?: string;
}) {
	const schema: DBSchema<false> = {
		modelName: name || "table",
		fields: fields.map(fieldToDBField),
	};

	const sqlFor = (dialect: DefaultDialects) => (
		<SchemaCode
			code={copySchema(schema, { dialect, mode: "create" }).result}
			lang="sql"
		/>
	);
	const drizzleFor = (provider: DrizzleProvider) => (
		<SchemaCode
			code={
				copySchema(schema, {
					dialect: drizzleResolver({ provider }),
					mode: "create",
				}).result
			}
			lang="typescript"
		/>
	);
	const sql: Record<DefaultDialects, ReactNode> = {
		postgresql: sqlFor("postgresql"),
		mysql: sqlFor("mysql"),
		sqlite: sqlFor("sqlite"),
		mssql: sqlFor("mssql"),
	};
	const drizzle: Record<DrizzleProvider, ReactNode> = {
		pg: drizzleFor("pg"),
		mysql: drizzleFor("mysql"),
		sqlite: drizzleFor("sqlite"),
	};
	const prisma = (
		<SchemaCode
			code={
				copySchema(schema, { dialect: prismaResolver({}), mode: "create" })
					.result
			}
			lang="prisma"
		/>
	);

	return (
		<section className="not-prose my-6 overflow-hidden rounded-card border border-line bg-surface shadow-card">
			<SchemaViews
				name={name}
				count={fields.length}
				ledger={<FieldLedger fields={fields} />}
				sql={sql}
				prisma={prisma}
				drizzle={drizzle}
			/>
		</section>
	);
}

/** One row per field: name and key markers, type, description. Collapses to a single column on narrow screens. */
function FieldLedger({ fields }: { fields: Field[] }) {
	return (
		<div>
			<div className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.6fr)_minmax(0,1.5fr)] gap-4 border-b border-line px-4 py-2 max-[640px]:hidden">
				{["Field", "Type", "Description"].map((label) => (
					<span
						key={label}
						className="voice text-micro tracking-[0.08em] text-ink-3 uppercase"
					>
						{label}
					</span>
				))}
			</div>
			<ul>
				{fields.map((field) => (
					<li
						key={field.name}
						className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.6fr)_minmax(0,1.5fr)] items-baseline gap-x-4 gap-y-1.5 border-b border-line px-4 py-3 last:border-b-0 max-[640px]:grid-cols-[minmax(0,1fr)_auto]"
					>
						<div className="min-w-0">
							<code className="voice text-[13px] font-medium break-all text-ink">
								{field.name}
							</code>
							<KeyMarkers field={field} />
						</div>
						<code className="voice text-xs break-words text-ink-3 max-[640px]:text-right">
							{field.type}
						</code>
						<p className="text-sm leading-body text-ink-2 max-[640px]:col-span-2">
							{field.description}
						</p>
					</li>
				))}
			</ul>
		</div>
	);
}

/** Primary key, foreign key (with the column it references), unique and optional, as small badges under the name. */
function KeyMarkers({ field }: { field: Field }) {
	if (
		!field.isPrimaryKey &&
		!field.isForeignKey &&
		!field.isUnique &&
		!field.isOptional
	) {
		return null;
	}
	return (
		<div className="mt-1.5 flex flex-wrap items-center gap-1">
			{field.isPrimaryKey ? (
				<Badge size="sm" variant="solid" className="voice" title="Primary key">
					PK
				</Badge>
			) : null}
			{field.isForeignKey ? (
				<Badge
					size="sm"
					variant="soft"
					className="voice"
					title={
						field.references
							? `Foreign key to ${field.references.model}.${field.references.field}`
							: "Foreign key"
					}
				>
					{field.references
						? `FK → ${field.references.model}.${field.references.field}`
						: "FK"}
				</Badge>
			) : null}
			{field.isUnique ? (
				<Badge size="sm" variant="soft" className="voice">
					Unique
				</Badge>
			) : null}
			{field.isOptional ? (
				<Badge size="sm" className="voice text-ink-3">
					Optional
				</Badge>
			) : null}
		</div>
	);
}

// ─── AddToCursor ─────────────────────────────────────────────────────────────

/** Cursor's MCP install deeplink, configured with the endpoint documented on the MCP page. */
const cursorInstallHref =
	"cursor://anysphere.cursor-deeplink/mcp/install?name=Entro%20Auth&config=eyJ1cmwiOiJodHRwczovL21jcC5hdXRoLmVudHJvMzE0LmNvbS9tY3AifQ==";

/** A button that installs the Entro Auth MCP server in Cursor. */
export function AddToCursor() {
	return (
		<div className="not-prose my-4">
			<Button href={cursorInstallHref} variant="secondary" size="sm">
				Add to Cursor
			</Button>
		</div>
	);
}

// ─── DividerText ─────────────────────────────────────────────────────────────

/** A hairline rule with a short label in its middle, such as "or". */
export function DividerText({ children }: { children: ReactNode }) {
	return (
		<div className="not-prose my-6 flex items-center gap-4">
			<span className="h-px flex-1 bg-line" />
			<span className="voice text-micro tracking-[0.08em] text-ink-3 uppercase">
				{children}
			</span>
			<span className="h-px flex-1 bg-line" />
		</div>
	);
}

// ─── GenerateAppleJwt ────────────────────────────────────────────────────────

/** Points readers to Apple's documentation for the client secret JWT. */
export function GenerateAppleJwt() {
	return (
		<div className="not-prose my-4 rounded-card border border-line bg-canvas px-4 py-3 text-sm leading-body text-ink-2">
			See the Apple documentation for generating a client secret JWT.
		</div>
	);
}

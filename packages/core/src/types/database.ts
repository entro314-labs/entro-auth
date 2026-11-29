type D1Result<T> = {
	results: T[];
	meta: {
		changes: number;
		last_row_id: number;
	};
};

interface D1PreparedStatement {
	bind(...values: unknown[]): D1PreparedStatement;
	all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
}

interface BunSqliteStatement {
	readonly columnNames: string[];
	all(...params: unknown[]): unknown[];
	run(...params: unknown[]): {
		changes: number;
		lastInsertRowid: number | bigint;
	};
}

/**
 * A `bun:sqlite` database, by the members Entro Auth tells it apart with and
 * reads it through.
 *
 * Written out here, as `D1Database` is, and not imported from `bun:sqlite`:
 * that module does not resolve in an application without Bun's types, and one
 * member that does not resolve turns the whole `database` option into an
 * error type. Any value is then accepted, and a type-aware linter reports
 * every use of the option.
 */
export interface BunSqliteDatabase {
	prepare(sql: string): BunSqliteStatement;
	close(): void;
	fileControl(...args: never[]): unknown;
}

/**
 * A `node:sqlite` `DatabaseSync`, by the members Entro Auth tells it apart
 * with. Written out for the reason `BunSqliteDatabase` is: `node:sqlite`
 * resolves only where a recent `@types/node` is installed.
 */
export interface NodeSqliteDatabase {
	prepare(sql: string): object;
	open(): void;
	close(): void;
	createSession(...args: never[]): unknown;
}

/**
 * A Cloudflare D1-compatible database.
 */
export interface D1Database {
	prepare(query: string): D1PreparedStatement;
	batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
	exec(query: string): Promise<unknown>;
}

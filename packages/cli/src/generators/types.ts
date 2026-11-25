import type { EntroAuthOptions } from "@entro314labs/entro-auth-core";
import type { DBAdapter } from "@entro314labs/entro-auth-core/db/adapter";

export interface SchemaGeneratorResult {
	code?: string;
	fileName: string;
	overwrite?: boolean;
	append?: boolean;
	/**
	 * Schema changes the generated code contains but no database can apply
	 * without corrupting the rows it already holds.
	 */
	unsafeChanges?: string[];
	/**
	 * Columns the database requires that Entro Auth never writes. No generated
	 * migration removes them; each entry names the change that does.
	 */
	schemaProblems?: string[];
}

export interface SchemaGenerator {
	<Options extends EntroAuthOptions>(opts: {
		file?: string;
		adapter: DBAdapter;
		options: Options;
		/** Kysely on PostgreSQL only: write statements that can be run again. */
		ifNotExists?: boolean | undefined;
	}): Promise<SchemaGeneratorResult>;
}

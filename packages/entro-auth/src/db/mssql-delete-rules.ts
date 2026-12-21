import type { DBFieldAttribute } from "@entro-auth/core/db";
import type { Kysely } from "kysely";
import { sql } from "kysely";

export type DeleteRule = NonNullable<
	NonNullable<DBFieldAttribute["references"]>["onDelete"]
>;

/**
 * A foreign key as SQL Server sees it: the table holding the column, the
 * table it references, and what deleting a referenced row does.
 */
export interface MssqlForeignKey {
	child: string;
	parent: string;
	onDelete: DeleteRule;
}

function cascades(onDelete: DeleteRule) {
	return onDelete !== "no action" && onDelete !== "restrict";
}

/**
 * Chooses the delete rule each planned foreign key gets on SQL Server.
 *
 * SQL Server refuses a foreign key whose delete action (`CASCADE`,
 * `SET NULL` or `SET DEFAULT`) would let one delete reach a table along two
 * paths, or reach the table it started from (error 1785). PostgreSQL, MySQL
 * and SQLite accept both. The rule mimics the engine: the keys are walked in
 * the order the migration creates them, starting from the keys the database
 * already holds, and a key keeps its declared action unless that action would
 * add a second path or a cycle among the actions kept so far, in which case
 * it gets `NO ACTION`. The adapter deletes or clears the rows such a key
 * covers before it deletes the referenced row, so the result matches the
 * other databases.
 *
 * @param existing - Foreign keys already in the database.
 * @param planned - Foreign keys the migration creates, in creation order.
 * @returns The delete rule to emit for each planned key, by position.
 */
export function resolveMssqlDeleteRules(
	existing: readonly MssqlForeignKey[],
	planned: readonly MssqlForeignKey[],
): DeleteRule[] {
	const children = new Map<string, Set<string>>();
	const parents = new Map<string, Set<string>>();
	const key = (table: string) => table.toLowerCase();
	const link = (parent: string, child: string) => {
		if (!children.has(parent)) children.set(parent, new Set());
		children.get(parent)!.add(child);
		if (!parents.has(child)) parents.set(child, new Set());
		parents.get(child)!.add(parent);
	};
	const reach = (
		start: string,
		edges: ReadonlyMap<string, ReadonlySet<string>>,
	) => {
		const seen = new Set([start]);
		const pending = [start];
		while (pending.length) {
			for (const next of edges.get(pending.pop()!) ?? []) {
				if (!seen.has(next)) {
					seen.add(next);
					pending.push(next);
				}
			}
		}
		return seen;
	};
	// Whether a cascading key from `parent` to `child` would give some table
	// a second path from one ancestor, or close a cycle.
	const conflicts = (parent: string, child: string) => {
		const ancestors = reach(parent, parents);
		if (ancestors.has(child)) return true;
		const affected = reach(child, children);
		for (const ancestor of ancestors) {
			for (const table of reach(ancestor, children)) {
				if (affected.has(table)) return true;
			}
		}
		return false;
	};

	for (const foreignKey of existing) {
		if (cascades(foreignKey.onDelete)) {
			link(key(foreignKey.parent), key(foreignKey.child));
		}
	}
	return planned.map((foreignKey) => {
		if (!cascades(foreignKey.onDelete)) return foreignKey.onDelete;
		const parent = key(foreignKey.parent);
		const child = key(foreignKey.child);
		if (conflicts(parent, child)) return "no action";
		link(parent, child);
		return foreignKey.onDelete;
	});
}

/**
 * Reads the foreign keys between tables of `schema` and their delete rules.
 */
export async function getMssqlForeignKeys(
	db: Kysely<unknown>,
	schema: string,
): Promise<MssqlForeignKey[]> {
	const { rows } = await sql<{
		childTable: string;
		parentTable: string;
		deleteAction: string;
	}>`
		SELECT
			child_tables.name AS "childTable",
			parent_tables.name AS "parentTable",
			foreign_keys.delete_referential_action_desc AS "deleteAction"
		FROM sys.foreign_keys AS foreign_keys
		INNER JOIN sys.tables AS child_tables
			ON child_tables.object_id = foreign_keys.parent_object_id
		INNER JOIN sys.tables AS parent_tables
			ON parent_tables.object_id = foreign_keys.referenced_object_id
		INNER JOIN sys.schemas AS child_schemas
			ON child_schemas.schema_id = child_tables.schema_id
		WHERE child_schemas.name = ${schema}
	`.execute(db);
	return rows.map((row) => ({
		child: row.childTable,
		parent: row.parentTable,
		onDelete: toDeleteRule(row.deleteAction),
	}));
}

function toDeleteRule(action: string): DeleteRule {
	switch (action) {
		case "CASCADE":
			return "cascade";
		case "SET_NULL":
			return "set null";
		case "SET_DEFAULT":
			return "set default";
		default:
			return "no action";
	}
}

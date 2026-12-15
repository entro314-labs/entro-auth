/**
 * Why a migration refuses to add a required column without a default to a
 * table that already has rows. Shared by every adapter that migrates, so the
 * refusal reads the same whichever runs it.
 *
 * @param column - The column's database name.
 * @param table - The table's database name.
 * @param isText - Whether the column holds text, which MySQL backfills with
 * the empty string.
 */
export function requiredColumnOnPopulatedTableMessage(
	column: string,
	table: string,
	isText: boolean,
): string {
	const textDetail = isText
		? " For a text column, every existing row ends up with the same empty string."
		: "";
	return `Cannot add required column "${column}" to populated table "${table}": the schema declares no default value, so existing rows have no value to backfill. MySQL accepts this statement instead of rejecting it and fills every existing row with an implicit default for the column type, reporting a successful migration over corrupted data.${textDetail} Add the column as nullable, backfill a correct value for every row, then make it NOT NULL.`;
}

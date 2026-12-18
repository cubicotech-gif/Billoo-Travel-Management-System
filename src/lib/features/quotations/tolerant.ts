// Saving must never break just because the database is behind the app.
// When a migration that adds a column hasn't been run yet, PostgREST answers
// "Could not find the 'x' column of 'table' in the schema cache". We then drop
// that one field and write again, so the save goes through (the new feature
// simply isn't stored until the migration is run).

type WriteResult<T> = { data: T | null; error: { message: string } | null };

/** The column PostgREST says is missing, if that is what the error is. */
export function missingColumn(message: string | undefined): string | null {
	return message?.match(/Could not find the '([^']+)' column/)?.[1] ?? null;
}

export async function tolerantWrite<R extends object, T>(
	row: R,
	write: (row: R) => PromiseLike<WriteResult<T>>,
	onDropped?: (column: string) => void
): Promise<T> {
	let current = row;
	for (let attempt = 0; attempt < 10; attempt++) {
		const res = await write(current);
		const missing = missingColumn(res.error?.message);
		if (missing && missing in current) {
			onDropped?.(missing);
			const next = { ...current } as Record<string, unknown>;
			delete next[missing];
			current = next as R;
			continue;
		}
		if (res.error) throw new Error(res.error.message);
		if (res.data === null) throw new Error('No data returned');
		return res.data;
	}
	throw new Error('Could not save — the database is missing several columns. Run the latest migrations.');
}

/** Console hint shown once per missing column. */
const warned = new Set<string>();
export function warnMissingColumn(table: string) {
	return (column: string) => {
		if (warned.has(`${table}.${column}`)) return;
		warned.add(`${table}.${column}`);
		console.warn(
			`[${table}] the database has no "${column}" column yet — saved without it. Run the latest migrations in database/migrations.`
		);
	};
}

import { describe, expect, it } from 'vitest';
import { missingColumn, tolerantWrite } from './tolerant';

const notFound = (col: string) => ({
	data: null,
	error: { message: `Could not find the '${col}' column of 'quotations' in the schema cache` }
});

describe('tolerantWrite', () => {
	it('reads the missing column from the PostgREST error', () => {
		expect(missingColumn(notFound('pp_split').error.message)).toBe('pp_split');
		expect(missingColumn('permission denied')).toBeNull();
	});

	it('drops missing columns one by one and saves the rest', async () => {
		const seen: string[][] = [];
		const dropped: string[] = [];
		const out = await tolerantWrite(
			{ a: 1, price_modes: ['total'], pp_split: null },
			async (row) => {
				seen.push(Object.keys(row));
				if ('pp_split' in row) return notFound('pp_split');
				if ('price_modes' in row) return notFound('price_modes');
				return { data: { id: 'q1' }, error: null };
			},
			(c) => dropped.push(c)
		);
		expect(out).toEqual({ id: 'q1' });
		expect(dropped).toEqual(['pp_split', 'price_modes']);
		expect(seen.at(-1)).toEqual(['a']);
	});

	it('passes other errors straight through', async () => {
		await expect(
			tolerantWrite({ a: 1 }, async () => ({ data: null, error: { message: 'violates check constraint' } }))
		).rejects.toThrow('violates check constraint');
	});
});

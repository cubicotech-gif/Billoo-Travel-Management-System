import { describe, expect, it } from 'vitest';
import { savedPriceRows } from './price-display';

const q = {
	price_modes: ['per_head'],
	pp_split: { child_shares: [], infant_shares: [], adult: 350625, child: 177500, infant: null },
	per_person_pkr: 292916.67,
	total_sell_pkr: 878750,
	adults: 2,
	children: 1,
	infants: 0
};

describe('savedPriceRows', () => {
	it('per head only (the default, and every quotation saved before modes)', () => {
		expect(savedPriceRows(q).map((r) => r.label)).toEqual(['per person']);
		expect(savedPriceRows({ ...q, price_modes: [] })[0]?.amount).toBe(292916.67);
	});

	it('by type lists each passenger type present', () => {
		const rows = savedPriceRows({ ...q, price_modes: ['by_type'] });
		expect(rows).toEqual([
			{ label: 'per adult', short: '/adult', amount: 350625 },
			{ label: 'per child', short: '/child', amount: 177500 }
		]);
	});

	it('total only names the headcount', () => {
		const rows = savedPriceRows({ ...q, price_modes: ['total'] });
		expect(rows).toEqual([{ label: 'total (2 Adults, 1 Child)', short: ' total', amount: 878750 }]);
	});

	it('by type without a saved split falls back to per head once', () => {
		const rows = savedPriceRows({ ...q, price_modes: ['per_head', 'by_type'], pp_split: null });
		expect(rows.map((r) => r.label)).toEqual(['per person']);
	});
});

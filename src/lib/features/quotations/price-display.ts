import { normalizePriceModes } from './calculator';
import { paxLabel } from './whatsapp';
import type { Quotation } from './types';

// The client-facing price figures of a SAVED quotation, following the modes
// staff ticked (per head / by type / total). Used by the proposal page and its
// WhatsApp summary so both show the same thing.

export interface PriceRow {
	/** Long form for the proposal card, e.g. "per adult". */
	label: string;
	/** Short suffix for a one-line WhatsApp option, e.g. "/adult". */
	short: string;
	amount: number;
}

type Priced = Pick<
	Quotation,
	| 'price_modes'
	| 'pp_split'
	| 'per_person_pkr'
	| 'total_sell_pkr'
	| 'adults'
	| 'children'
	| 'infants'
>;

export function savedPriceRows(q: Priced): PriceRow[] {
	const rows: PriceRow[] = [];
	const perHead = (): PriceRow => ({
		label: 'per person',
		short: '/pp',
		amount: Number(q.per_person_pkr)
	});
	for (const mode of normalizePriceModes(q.price_modes)) {
		if (mode === 'per_head') rows.push(perHead());
		else if (mode === 'by_type') {
			const s = q.pp_split;
			// Saved before by-type prices existed — fall back to the per-head figure.
			if (!s) {
				if (!rows.some((r) => r.short === '/pp')) rows.push(perHead());
				continue;
			}
			if (s.adult != null && q.adults > 0)
				rows.push({ label: 'per adult', short: '/adult', amount: Number(s.adult) });
			if (s.child != null && q.children > 0)
				rows.push({ label: 'per child', short: '/child', amount: Number(s.child) });
			if (s.infant != null && q.infants > 0)
				rows.push({ label: 'per infant', short: '/infant', amount: Number(s.infant) });
		} else {
			const who = paxLabel({ adults: q.adults, children: q.children, infants: q.infants });
			rows.push({
				label: `total${who ? ` (${who})` : ''}`,
				short: ' total',
				amount: Number(q.total_sell_pkr)
			});
		}
	}
	return rows;
}

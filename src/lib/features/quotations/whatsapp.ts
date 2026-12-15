// Renders the client-facing WhatsApp quotation as a clean, emoji-structured
// template, built from the quote inputs. The result is editable before sending
// and stored on the quotation.

import { normalizePriceModes, type PaxCounts, type PriceMode } from './calculator';

export interface WhatsAppHotel {
	city: string;
	hotel: string;
	roomLines: string[]; // one line per room type, e.g. "Quad (4) ×1"
	nights: number;
	breakfast?: boolean;
}

export interface WhatsAppData {
	totalNights: number;
	packageType: string;
	perPersonPkr: number;
	/** Which price lines to show; defaults to per head only. */
	priceModes?: PriceMode[];
	/** Whole package (shown with the `total` mode). */
	totalPkr?: number;
	/** Passenger counts, named next to the total and the by-type prices. */
	pax?: PaxCounts;
	/** Adult / child / infant prices (shown with the `by_type` mode). */
	byType?: { adult: number | null; child: number | null; infant: number | null } | null;
	label?: string | null;
	hotels: WhatsAppHotel[];
	visaType: string | null;
	transferRoutes: string[];
	ticketsIncluded: boolean;
	airlineName?: string | null;
	airlineRoute?: string | null;
	/** Extra add-ons shown as their own lines, e.g. "Polio certificate". */
	otherServices?: string[];
}


function plural(n: number, one: string, many: string): string {
	return `${n} ${n === 1 ? one : many}`;
}

/** "2 Adults, 1 Child" — the headcount named next to the total. */
export function paxLabel(p: PaxCounts): string {
	return [
		p.adults ? plural(p.adults, 'Adult', 'Adults') : '',
		p.children ? plural(p.children, 'Child', 'Children') : '',
		p.infants ? plural(p.infants, 'Infant', 'Infants') : ''
	]
		.filter(Boolean)
		.join(', ');
}

/**
 * The price lines for the ticked modes, in a fixed order: per head, by type,
 * total. Only the package figures — never an individual service's price.
 */
export function priceLines(d: WhatsAppData): string[] {
	const out: string[] = [];
	for (const mode of normalizePriceModes(d.priceModes)) {
		if (mode === 'per_head') out.push(`💰 PKR ${pkr(d.perPersonPkr)}/- Per Person`);
		else if (mode === 'by_type' && d.byType) {
			const t = d.byType;
			if (t.adult !== null) out.push(`👤 Adult: PKR ${pkr(t.adult)}/-`);
			if (t.child !== null) out.push(`🧒 Child: PKR ${pkr(t.child)}/-`);
			if (t.infant !== null) out.push(`👶 Infant: PKR ${pkr(t.infant)}/-`);
		} else if (mode === 'total' && d.totalPkr !== undefined) {
			const who = d.pax ? paxLabel(d.pax) : '';
			out.push(`💰 PKR ${pkr(d.totalPkr)}/- Total Package${who ? ` (${who})` : ''}`);
		}
	}
	// Never send a quote with no price on it.
	return out.length ? out : [`💰 PKR ${pkr(d.perPersonPkr)}/- Per Person`];
}

function pkr(amount: number): string {
	return Math.round(amount).toLocaleString('en-US');
}

const CITY_EMOJI: Record<string, string> = { Makkah: '🕋', Madinah: '🕌' };

function hotelBlock(h: WhatsAppHotel): string[] {
	const emoji = CITY_EMOJI[h.city] ?? '🏙️';
	const out = [`${emoji} ${h.city} Accommodation`, `🏨 ${h.hotel}`];
	for (const line of h.roomLines) out.push(`🛏️ ${line}`);
	if (h.breakfast) out.push('🍳 Breakfast Included');
	out.push(`📅 ${h.nights} Nights Stay`);
	return out;
}

export function renderStructured(d: WhatsAppData): string {
	const tier = d.label ? ` (${d.label})` : '';
	const lines: string[] = [
		`🌙 ${d.totalNights} Nights ${d.packageType} Package${tier} 🌙`,
		'',
		// Package-level figures only (per head / by type / total, as ticked) — they
		// already bundle every service. We never print an individual service's price.
		...priceLines(d),
		''
	];

	for (const h of d.hotels) lines.push(...hotelBlock(h), '');

	lines.push('✅ Package Includes:');
	if (d.visaType) lines.push(`🛂 ${d.visaType} Visa`);
	// Transfers collapse to a single line — clients don't need each leg spelled out.
	if (d.transferRoutes.length) lines.push('🚐 Private Transfers');
	if (d.ticketsIncluded) {
		// Show the airline + route when we have them, e.g. "✈️ Saudia · KHI → JED → KHI".
		const detail = [d.airlineName, d.airlineRoute].filter(Boolean).join(' · ');
		lines.push(detail ? `✈️ ${detail}` : '✈️ Air Tickets');
	}
	for (const s of d.otherServices ?? []) lines.push(`➕ ${s}`);

	lines.push('');
	lines.push('📞 Contact us for booking and further details.');
	lines.push('Terms & Conditions Apply');

	return lines.join('\n');
}

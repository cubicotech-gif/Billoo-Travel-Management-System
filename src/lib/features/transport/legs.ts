import { routeStops } from './catalogue';

// Legs of a multi-stop transport line (complete trip or multi-stop route).
// "Jeddah Airport → Makkah Hotel → Madinah Hotel → Madinah Airport" is three
// drives on three different days — each leg gets its own date and time so the
// driver and the voucher know when. Pure — unit tested.

export interface TransferLeg {
	from: string;
	to: string;
	date: string; // ISO date, '' = not set
	time: string; // HH:MM, '' = not set
}

/** A hotel stay, as far as leg dates care. */
export interface LegStay {
	city: string;
	checkIn: string;
	checkOut: string;
}

/** A route has legs when it has 3+ stops (2+ drives). */
export function hasLegs(route: string): boolean {
	return routeStops(route).length >= 3;
}

/** The city a stop is in, from its name ("Makkah Hotel" → makkah). */
export function stopCity(stop: string): string | null {
	const s = stop.toLowerCase();
	if (/mak+ah|mecca/.test(s)) return 'makkah';
	if (/madinah|medina|madina/.test(s)) return 'madinah';
	if (/jeddah|jedda|jed\b/.test(s)) return 'jeddah';
	if (/taif/.test(s)) return 'taif';
	return null;
}

const isAirport = (stop: string) => /airport/i.test(stop);

/**
 * Each leg's date from the hotel stays (in itinerary order):
 *  * leaving an airport = arrival = check-in of the next stay in the city
 *    the leg goes to (or the first stay);
 *  * leaving a city / hotel = check-out of the next stay in that city.
 * Stays are consumed in order so return visits to a city get their own date.
 * '' where no stay matches.
 */
export function legDatesFromStays(route: string, stays: LegStay[]): string[] {
	const stops = routeStops(route);
	const ordered = stays
		.filter((s) => s.checkIn || s.checkOut)
		.map((s) => ({ ...s, city: stopCity(s.city) ?? s.city.toLowerCase() }));
	let next = 0;
	const out: string[] = [];
	for (let i = 0; i < stops.length - 1; i++) {
		const from = stops[i] ?? '';
		const to = stops[i + 1] ?? '';
		if (isAirport(from)) {
			const city = stopCity(to);
			let k = ordered.findIndex((s, j) => j >= next && (!city || s.city === city));
			if (k < 0 && next < ordered.length) k = next;
			out.push(k >= 0 ? (ordered[k]?.checkIn ?? '') : '');
			// Arriving doesn't use the stay up; leaving it later does.
			if (k >= 0) next = k;
			continue;
		}
		const city = stopCity(from);
		const k = ordered.findIndex((s, j) => j >= next && (!city || s.city === city));
		out.push(k >= 0 ? (ordered[k]?.checkOut ?? '') : '');
		if (k >= 0) next = k + 1;
	}
	return out;
}

/**
 * The legs for a route, keeping the date / time already entered on a leg that
 * is unchanged (same position, same from → to) and filling new legs' dates
 * from the hotel stays. Routes with fewer than 3 stops have no legs.
 */
export function syncLegs(route: string, current: TransferLeg[], stays: LegStay[]): TransferLeg[] {
	if (!hasLegs(route)) return [];
	const stops = routeStops(route);
	const dates = legDatesFromStays(route, stays);
	return stops.slice(0, -1).map((from, i) => {
		const to = stops[i + 1] ?? '';
		const old = current[i];
		if (old && old.from === from && old.to === to) return old;
		return { from, to, date: dates[i] ?? '', time: '' };
	});
}

/** Same legs (from / to) in the same order — nothing to re-sync. */
export function sameLegs(a: TransferLeg[], b: TransferLeg[]): boolean {
	return a.length === b.length && a.every((l, i) => l.from === b[i]?.from && l.to === b[i]?.to);
}

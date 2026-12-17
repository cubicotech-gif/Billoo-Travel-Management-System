import { add, money, multiply, toNumber } from '$lib/money';
import { isRateValid } from '$features/rates/validity';
import {
	ROUTE_CATEGORIES,
	type TransportCatalogue,
	type TransportRate,
	type TransportRoute,
	type TransportRouteCategory
} from './types';

// Transport catalogue logic. Pure — no I/O — so it is unit tested.
// A route is one leg (Jeddah → Makkah), a complete trip — airport to airport
// through both cities' hotels (Jeddah Airport → Makkah Hotel → Madinah Hotel →
// Madinah Airport) — or another multi-stop route (Makkah → Madinah → Makkah).
// Trips and multi-stop routes are priced as one amount per vehicle.

/** Compare names loosely: case, spacing and "->" vs "→" don't matter. */
export function nameKey(name: string): string {
	return name.replace(/->/g, '→').replace(/\s+/g, ' ').trim().toLowerCase();
}

export function findByName<T extends { name: string }>(list: T[], name: string): T | undefined {
	const k = nameKey(name);
	if (!k) return undefined;
	return list.find((x) => nameKey(x.name) === k);
}

/** The stops of a route, e.g. "Makkah → Madinah → Makkah" → 3 stops. */
export function routeStops(name: string): string[] {
	return name
		.split(/→|->/)
		.map((p) => p.trim())
		.filter(Boolean);
}

/**
 * A complete trip: airport to airport with the stops in between, e.g.
 * Jeddah Airport → Makkah Hotel → Madinah Hotel → Madinah Airport.
 */
export function isCompleteTrip(name: string): boolean {
	const stops = routeStops(name);
	return (
		stops.length >= 3 && /airport/i.test(stops[0] ?? '') && /airport/i.test(stops.at(-1) ?? '')
	);
}

/** Best-guess category for a route typed in the builder (staff can change it). */
export function guessCategory(name: string): TransportRouteCategory {
	if (/ziyarat/i.test(name)) return 'Ziyarat';
	const stops = routeStops(name);
	if (isCompleteTrip(name)) return 'Complete trip';
	if (stops.length >= 3) return 'Multi-stop';
	if (/airport|jeddah/i.test(name)) return 'Airport';
	if (stops.length === 2) return 'City to city';
	return 'Other';
}

const byOrder = <T extends { sort_order: number; name: string }>(a: T, b: T) =>
	a.sort_order - b.sort_order || a.name.localeCompare(b.name);

export function sortedVehicles<T extends { sort_order: number; name: string; active: boolean }>(
	list: T[],
	includeHidden = false
): T[] {
	return list.filter((v) => includeHidden || v.active).sort(byOrder);
}

export interface RouteGroup {
	category: TransportRouteCategory;
	routes: TransportRoute[];
}

/** Routes grouped by category in a fixed order; empty groups dropped. */
export function groupRoutes(routes: TransportRoute[], includeHidden = false): RouteGroup[] {
	return ROUTE_CATEGORIES.map((category) => ({
		category,
		routes: routes
			.filter((r) => (includeHidden || r.active) && r.category === category)
			.sort(byOrder)
	})).filter((g) => g.routes.length > 0);
}

export function rateFor(
	rates: TransportRate[],
	vehicleId: string | undefined,
	routeId: string | undefined
): TransportRate | undefined {
	if (!vehicleId || !routeId) return undefined;
	return rates.find((r) => r.vehicle_id === vehicleId && r.route_id === routeId);
}

/** The rate for a vehicle + route given by name (as stored on a quote line). */
export function rateByNames(
	cat: TransportCatalogue,
	vehicle: string,
	route: string
): TransportRate | undefined {
	return rateFor(
		cat.rates,
		findByName(cat.vehicles, vehicle)?.id,
		findByName(cat.routes, route)?.id
	);
}

// --- Selling prices ----------------------------------------------------------

/** A rate's selling price is "not set" (0) until staff price it. */
export function hasSellingPrice(rate: Pick<TransportRate, 'selling_price'>): boolean {
	return Number(rate.selling_price) > 0;
}

/** Cost plus a markup: a fixed amount, or a percentage of cost (to the halala). */
export function markupPrice(cost: number, amount: number, mode: 'amount' | 'percent'): number {
	const c = money(cost, 'SAR');
	const extra = mode === 'percent' ? multiply(c, amount / 100) : money(amount, 'SAR');
	return toNumber(add(c, extra));
}

// --- Smart auto-save -----------------------------------------------------

/** A priced transport line from the quote builder. */
export interface TransportLine {
	vehicle: string;
	route: string;
	currency: 'SAR' | 'USD' | 'PKR';
	vendorId: string | null;
	cost: number;
	sell: number;
}

export interface TransportSavePlan {
	newVehicles: string[];
	newRoutes: { name: string; category: TransportRouteCategory }[];
	/** Rates to upsert, by name (ids resolved once new vehicles / routes exist). */
	rates: TransportLine[];
}

/**
 * What to write back to the catalogue when a quote is saved. Typed vehicles
 * and routes that don't exist yet are created; a rate is saved when its cell
 * is empty, its price / currency / vendor changed, or it has gone stale.
 * Lines without a vehicle, a route or any price are ignored.
 */
export function planTransportSave(
	cat: TransportCatalogue,
	lines: TransportLine[],
	asOf?: string
): TransportSavePlan {
	const newVehicles = new Map<string, string>();
	const newRoutes = new Map<string, { name: string; category: TransportRouteCategory }>();
	const rates = new Map<string, TransportLine>();
	for (const l of lines) {
		const vehicle = l.vehicle.trim();
		const route = l.route.trim();
		if (!vehicle || !route || (l.cost <= 0 && l.sell <= 0)) continue;
		const v = findByName(cat.vehicles, vehicle);
		const r = findByName(cat.routes, route);
		// First spelling typed wins.
		if (!v && !newVehicles.has(nameKey(vehicle))) newVehicles.set(nameKey(vehicle), vehicle);
		if (!r && !newRoutes.has(nameKey(route)))
			newRoutes.set(nameKey(route), { name: route, category: guessCategory(route) });
		const existing = v && r ? rateFor(cat.rates, v.id, r.id) : undefined;
		const changed =
			!existing ||
			Number(existing.cost_price) !== l.cost ||
			Number(existing.selling_price) !== l.sell ||
			existing.currency !== l.currency ||
			(!!l.vendorId && existing.vendor_id !== l.vendorId) ||
			!isRateValid(existing.rate_date, asOf);
		if (changed)
			rates.set(`${nameKey(vehicle)}|${nameKey(route)}`, {
				...l,
				vehicle: v?.name ?? vehicle,
				route: r?.name ?? route,
				// Keep the cell's vendor when the line doesn't name one.
				vendorId: l.vendorId || existing?.vendor_id || null
			});
	}
	return {
		newVehicles: [...newVehicles.values()],
		newRoutes: [...newRoutes.values()],
		rates: [...rates.values()]
	};
}

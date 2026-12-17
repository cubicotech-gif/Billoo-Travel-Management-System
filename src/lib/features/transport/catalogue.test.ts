import { describe, expect, it } from 'vitest';
import {
	findByName,
	hasSellingPrice,
	markupPrice,
	groupRoutes,
	guessCategory,
	planTransportSave,
	rateByNames,
	routeStops,
	sortedVehicles
} from './catalogue';
import type { TransportCatalogue, TransportRate, TransportRoute, TransportVehicle } from './types';

const veh = (id: string, name: string, sort_order = 0, active = true): TransportVehicle => ({
	id,
	name,
	seats: null,
	sort_order,
	active,
	created_at: '',
	updated_at: ''
});
const route = (
	id: string,
	name: string,
	category: TransportRoute['category'],
	sort_order = 0,
	active = true
): TransportRoute => ({ id, name, category, sort_order, active, created_at: '', updated_at: '' });
const rate = (
	vehicle_id: string,
	route_id: string,
	cost: number,
	sell: number,
	rate_date = '2026-12-16'
): TransportRate => ({
	id: `${vehicle_id}-${route_id}`,
	vehicle_id,
	route_id,
	vendor_id: null,
	currency: 'SAR',
	cost_price: cost,
	selling_price: sell,
	rate_date,
	note: null,
	created_at: '',
	updated_at: ''
});

const cat: TransportCatalogue = {
	vehicles: [veh('gmc', 'GMC', 3), veh('car', 'Small Car', 1), veh('old', 'Old Van', 9, false)],
	routes: [
		route('mm', 'Makkah → Madinah', 'City to city', 10),
		route('trip', 'Makkah → Madinah → Makkah', 'Complete trip', 20),
		route('jm', 'Jeddah → Makkah', 'Airport', 1),
		route('zy', 'Makkah Ziyarat', 'Ziyarat', 30),
		route('gone', 'Taif', 'Other', 40, false)
	],
	rates: [rate('gmc', 'mm', 700, 800), rate('car', 'trip', 300, 350)]
};

describe('transport catalogue', () => {
	it('matches names loosely (case, spacing, -> vs →)', () => {
		expect(findByName(cat.routes, ' makkah  -> MADINAH ')?.id).toBe('mm');
		expect(findByName(cat.vehicles, '')).toBeUndefined();
	});

	it('splits a route into its stops', () => {
		expect(routeStops('Makkah → Madinah → Makkah')).toEqual(['Makkah', 'Madinah', 'Makkah']);
		expect(routeStops('Makkah Ziyarat')).toEqual(['Makkah Ziyarat']);
	});

	it('guesses a category for a typed route', () => {
		expect(guessCategory('Madinah Ziyarat')).toBe('Ziyarat');
		expect(guessCategory('Jeddah Airport → Makkah Hotel → Madinah Hotel → Madinah Airport')).toBe(
			'Complete trip'
		);
		expect(guessCategory('Madinah Airport → Madinah Hotel → Makkah Hotel → Jeddah Airport')).toBe(
			'Complete trip'
		);
		expect(guessCategory('Makkah → Madinah → Jeddah')).toBe('Multi-stop');
		expect(guessCategory('Makkah → Madinah → Makkah')).toBe('Multi-stop');
		expect(guessCategory('Makkah → Jeddah')).toBe('Airport');
		expect(guessCategory('Makkah → Madinah')).toBe('City to city');
		expect(guessCategory('Taif tour')).toBe('Other');
	});

	it('groups active routes by category in a fixed order', () => {
		const g = groupRoutes(cat.routes);
		expect(g.map((x) => x.category)).toEqual([
			'Airport',
			'City to city',
			'Complete trip',
			'Ziyarat'
		]);
		expect(groupRoutes(cat.routes, true).at(-1)?.routes[0]?.name).toBe('Taif');
	});

	it('orders vehicles and hides inactive ones', () => {
		expect(sortedVehicles(cat.vehicles).map((v) => v.name)).toEqual(['Small Car', 'GMC']);
		expect(sortedVehicles(cat.vehicles, true)).toHaveLength(3);
	});

	it('finds a rate by vehicle + route names', () => {
		expect(rateByNames(cat, 'gmc', 'Makkah → Madinah')?.selling_price).toBe(800);
		expect(rateByNames(cat, 'GMC', 'Jeddah → Makkah')).toBeUndefined();
	});
});

describe('planTransportSave', () => {
	const base = { currency: 'SAR' as const, vendorId: null };

	it('saves nothing when the rate is unchanged and fresh', () => {
		const p = planTransportSave(
			cat,
			[{ ...base, vehicle: 'GMC', route: 'Makkah → Madinah', cost: 700, sell: 800 }],
			'2026-12-17'
		);
		expect(p).toEqual({ newVehicles: [], newRoutes: [], rates: [] });
	});

	it('saves a changed or stale rate under the catalogue spelling', () => {
		const changed = planTransportSave(
			cat,
			[{ ...base, vehicle: 'gmc', route: 'makkah -> madinah', cost: 700, sell: 850 }],
			'2026-12-17'
		);
		expect(changed.rates).toEqual([
			{ ...base, vehicle: 'GMC', route: 'Makkah → Madinah', cost: 700, sell: 850 }
		]);
		const stale = planTransportSave(
			cat,
			[{ ...base, vehicle: 'GMC', route: 'Makkah → Madinah', cost: 700, sell: 800 }],
			'2026-12-25'
		);
		expect(stale.rates).toHaveLength(1);
	});

	it('fills an empty cell and creates typed vehicles / routes once', () => {
		const p = planTransportSave(
			cat,
			[
				{ ...base, vehicle: 'GMC', route: 'Jeddah → Makkah', cost: 400, sell: 450 },
				{ ...base, vehicle: 'Hiace', route: 'Makkah → Taif → Makkah', cost: 500, sell: 600 },
				{ ...base, vehicle: 'HIACE', route: 'Makkah Ziyarat', cost: 250, sell: 300 }
			],
			'2026-12-17'
		);
		expect(p.newVehicles).toEqual(['Hiace']);
		expect(p.newRoutes).toEqual([{ name: 'Makkah → Taif → Makkah', category: 'Multi-stop' }]);
		expect(p.rates).toHaveLength(3);
	});

	it('ignores lines with no vehicle, no route or no price', () => {
		const p = planTransportSave(
			cat,
			[
				{ ...base, vehicle: '', route: 'Makkah Ziyarat', cost: 100, sell: 100 },
				{ ...base, vehicle: 'GMC', route: ' ', cost: 100, sell: 100 },
				{ ...base, vehicle: 'GMC', route: 'Makkah Ziyarat', cost: 0, sell: 0 }
			],
			'2026-12-17'
		);
		expect(p.rates).toHaveLength(0);
		expect(p.newVehicles).toHaveLength(0);
	});
});

describe('selling prices', () => {
	it('treats a zero selling price as not set', () => {
		expect(hasSellingPrice({ selling_price: 0 })).toBe(false);
		expect(hasSellingPrice({ selling_price: 350 })).toBe(true);
	});

	it('adds a fixed or percentage markup to cost', () => {
		expect(markupPrice(300, 50, 'amount')).toBe(350);
		expect(markupPrice(250, 10, 'percent')).toBe(275);
		expect(markupPrice(333.33, 15, 'percent')).toBe(383.33);
	});
});

import { supabase } from '$lib/supabase';
import { findByName, type TransportSavePlan } from './catalogue';
import type {
	NewTransportRate,
	NewTransportRoute,
	NewTransportVehicle,
	TransportCatalogue,
	TransportRate,
	TransportRoute,
	TransportVehicle
} from './types';

function unwrap<T>(result: { data: T | null; error: { message: string } | null }): T {
	if (result.error) throw new Error(result.error.message);
	if (result.data === null) throw new Error('No data returned');
	return result.data;
}

export async function getTransportCatalogue(): Promise<TransportCatalogue> {
	const [vehicles, routes, rates] = await Promise.all([
		supabase.from('transport_vehicles').select('*').order('sort_order').order('name'),
		supabase.from('transport_routes').select('*').order('sort_order').order('name'),
		supabase.from('transport_rates').select('*')
	]);
	return {
		vehicles: unwrap<TransportVehicle[]>(vehicles),
		routes: unwrap<TransportRoute[]>(routes),
		rates: unwrap<TransportRate[]>(rates)
	};
}

// --- Vehicles / routes -----------------------------------------------------

export async function saveVehicle(id: string | null, v: NewTransportVehicle): Promise<void> {
	const res = id
		? await supabase.from('transport_vehicles').update(v).eq('id', id)
		: await supabase.from('transport_vehicles').insert(v);
	if (res.error) throw new Error(res.error.message);
}

export async function saveRoute(id: string | null, r: NewTransportRoute): Promise<void> {
	const res = id
		? await supabase.from('transport_routes').update(r).eq('id', id)
		: await supabase.from('transport_routes').insert(r);
	if (res.error) throw new Error(res.error.message);
}

/** Delete a vehicle and its rates (old quotes keep the vehicle name on their lines). */
export async function deleteVehicle(id: string): Promise<void> {
	const { error } = await supabase.from('transport_vehicles').delete().eq('id', id);
	if (error) throw new Error(error.message);
}

/** Delete a route and its rates (old quotes keep the route name on their lines). */
export async function deleteRoute(id: string): Promise<void> {
	const { error } = await supabase.from('transport_routes').delete().eq('id', id);
	if (error) throw new Error(error.message);
}

// --- Rates (one per vehicle × route cell) ------------------------------------

export async function upsertTransportRate(rate: NewTransportRate): Promise<void> {
	const { error } = await supabase
		.from('transport_rates')
		.upsert(rate, { onConflict: 'vehicle_id,route_id' });
	if (error) throw new Error(error.message);
}

export async function deleteTransportRate(id: string): Promise<void> {
	const { error } = await supabase.from('transport_rates').delete().eq('id', id);
	if (error) throw new Error(error.message);
}

/**
 * Apply a quote's smart auto-save plan: create the typed vehicles / routes,
 * then upsert each changed rate dated today.
 */
export async function applyTransportSave(
	cat: TransportCatalogue,
	plan: TransportSavePlan
): Promise<void> {
	if (!plan.rates.length) return;
	let vehicles = cat.vehicles;
	let routes = cat.routes;
	if (plan.newVehicles.length) {
		const order = Math.max(0, ...vehicles.map((v) => v.sort_order)) + 1;
		const created = unwrap<TransportVehicle[]>(
			await supabase
				.from('transport_vehicles')
				.insert(plan.newVehicles.map((name, i) => ({ name, sort_order: order + i })))
				.select()
		);
		vehicles = [...vehicles, ...created];
	}
	if (plan.newRoutes.length) {
		const order = Math.max(0, ...routes.map((r) => r.sort_order)) + 1;
		const created = unwrap<TransportRoute[]>(
			await supabase
				.from('transport_routes')
				.insert(plan.newRoutes.map((r, i) => ({ ...r, sort_order: order + i })))
				.select()
		);
		routes = [...routes, ...created];
	}
	const today = new Date().toISOString().slice(0, 10);
	const rows: NewTransportRate[] = [];
	const seen = new Set<string>();
	for (const l of plan.rates) {
		const v = findByName(vehicles, l.vehicle);
		const r = findByName(routes, l.route);
		if (!v || !r) continue;
		const key = `${v.id}|${r.id}`;
		if (seen.has(key)) continue;
		seen.add(key);
		rows.push({
			vehicle_id: v.id,
			route_id: r.id,
			vendor_id: l.vendorId,
			currency: l.currency,
			cost_price: l.cost,
			selling_price: l.sell,
			rate_date: today
		});
	}
	if (!rows.length) return;
	const { error } = await supabase
		.from('transport_rates')
		.upsert(rows, { onConflict: 'vehicle_id,route_id' });
	if (error) throw new Error(error.message);
}

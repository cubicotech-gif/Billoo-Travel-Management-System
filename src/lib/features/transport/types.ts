import type { Database, TransportRouteCategory } from '$lib/database.types';

type Tables = Database['public']['Tables'];

export type TransportVehicle = Tables['transport_vehicles']['Row'];
export type NewTransportVehicle = Tables['transport_vehicles']['Insert'];
export type TransportRoute = Tables['transport_routes']['Row'];
export type NewTransportRoute = Tables['transport_routes']['Insert'];
export type TransportRate = Tables['transport_rates']['Row'];
export type NewTransportRate = Tables['transport_rates']['Insert'];
export type { TransportRouteCategory };

/** Everything the picker and the rate grid need, loaded together. */
export interface TransportCatalogue {
	vehicles: TransportVehicle[];
	routes: TransportRoute[];
	rates: TransportRate[];
}

export const ROUTE_CATEGORIES: TransportRouteCategory[] = [
	'Airport',
	'City to city',
	'Complete trip',
	'Multi-stop',
	'Ziyarat',
	'Other'
];

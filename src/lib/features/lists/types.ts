import type { AppListKind, Database } from '$lib/database.types';

export type AppListItem = Database['public']['Tables']['app_lists']['Row'];
export type NewAppListItem = Database['public']['Tables']['app_lists']['Insert'];
export type { AppListKind };

/**
 * What the app used before these lists lived in the database — also the
 * fallback while the app_lists table is missing or still loading.
 */
export const LIST_DEFAULTS: Record<AppListKind, string[]> = {
	visa_type: ['Umrah'],
	air_route: [
		'KHI → JED → KHI',
		'KHI → JED → MED → KHI',
		'KHI → MED → JED → KHI',
		'LHE → JED → LHE',
		'LHE → JED → MED → LHE',
		'ISB → JED → ISB',
		'ISB → MED → JED → ISB'
	]
};

/** The names to offer: shown items in order, or the defaults when there are none to read. */
export function listNames(items: AppListItem[] | undefined, kind: AppListKind): string[] {
	if (!items) return LIST_DEFAULTS[kind];
	return items
		.filter((i) => i.kind === kind && i.active)
		.sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name))
		.map((i) => i.name);
}

import { describe, expect, it } from 'vitest';
import { listNames, LIST_DEFAULTS, type AppListItem } from './types';

const item = (kind: AppListItem['kind'], name: string, sort_order: number, active = true): AppListItem => ({
	id: name,
	kind,
	name,
	sort_order,
	active,
	created_at: '',
	updated_at: ''
});

describe('listNames', () => {
	it('falls back to the built-in values when the list cannot be read', () => {
		expect(listNames(undefined, 'visa_type')).toEqual(LIST_DEFAULTS.visa_type);
	});

	it('returns shown items of one kind, in order', () => {
		const items = [
			item('visa_type', 'Tourist', 2),
			item('visa_type', 'Umrah', 1),
			item('visa_type', 'Old', 0, false),
			item('air_route', 'KHI → JED → KHI', 1)
		];
		expect(listNames(items, 'visa_type')).toEqual(['Umrah', 'Tourist']);
		expect(listNames(items, 'air_route')).toEqual(['KHI → JED → KHI']);
	});
});

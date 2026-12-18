import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { createHotel, listAllHotels, listHotels, updateHotel } from './api';
import type { NewHotel } from './types';

const HOTELS_KEY = ['hotels'] as const;

export function useHotels() {
	return createQuery({ queryKey: HOTELS_KEY, queryFn: listHotels });
}

export function useCreateHotel() {
	const client = useQueryClient();
	return createMutation({
		mutationFn: (input: NewHotel) => createHotel(input),
		onSuccess: () => client.invalidateQueries({ queryKey: HOTELS_KEY })
	});
}

/** All hotels incl. hidden (Settings → Hotels). Shares the ['hotels'] prefix so edits refresh the builder too. */
export function useAllHotels() {
	return createQuery({ queryKey: [...HOTELS_KEY, 'all'], queryFn: listAllHotels });
}

export function useUpdateHotel() {
	const client = useQueryClient();
	return createMutation({
		mutationFn: ({ id, patch }: { id: string; patch: Partial<NewHotel> }) => updateHotel(id, patch),
		onSuccess: () => client.invalidateQueries({ queryKey: HOTELS_KEY })
	});
}

import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import { deleteAppListItem, listAppLists, saveAppListItem } from './api';
import type { NewAppListItem } from './types';

const LISTS_KEY = ['app-lists'] as const;

/** Every list item (all kinds) — small, loaded once and shared. */
export function useAppLists() {
	return createQuery({ queryKey: LISTS_KEY, queryFn: listAppLists, retry: false });
}

export function useSaveListItem() {
	const client = useQueryClient();
	return createMutation({
		mutationFn: ({ id, item }: { id: string | null; item: NewAppListItem }) => saveAppListItem(id, item),
		onSuccess: () => client.invalidateQueries({ queryKey: LISTS_KEY })
	});
}

export function useDeleteListItem() {
	const client = useQueryClient();
	return createMutation({
		mutationFn: (id: string) => deleteAppListItem(id),
		onSuccess: () => client.invalidateQueries({ queryKey: LISTS_KEY })
	});
}

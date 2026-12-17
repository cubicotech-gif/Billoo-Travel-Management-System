import { supabase } from '$lib/supabase';
import type { AppListItem, NewAppListItem } from './types';

export async function listAppLists(): Promise<AppListItem[]> {
	const { data, error } = await supabase.from('app_lists').select('*').order('sort_order').order('name');
	if (error) throw new Error(error.message);
	return data ?? [];
}

export async function saveAppListItem(id: string | null, item: NewAppListItem): Promise<void> {
	const res = id
		? await supabase.from('app_lists').update(item).eq('id', id)
		: await supabase.from('app_lists').insert(item);
	if (res.error) throw new Error(res.error.message);
}

export async function deleteAppListItem(id: string): Promise<void> {
	const { error } = await supabase.from('app_lists').delete().eq('id', id);
	if (error) throw new Error(error.message);
}

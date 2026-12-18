import { createMutation, createQuery, useQueryClient } from '@tanstack/svelte-query';
import {
	deleteRoute,
	deleteTransportRate,
	deleteVehicle,
	getTransportCatalogue,
	saveRoute,
	saveVehicle,
	upsertTransportRate
} from './api';
import type { NewTransportRate, NewTransportRoute, NewTransportVehicle } from './types';

export const TRANSPORT_KEY = ['transport'] as const;

export function useTransportCatalogue() {
	return createQuery({ queryKey: TRANSPORT_KEY, queryFn: getTransportCatalogue });
}

function useTransportMutation<A>(fn: (a: A) => Promise<void>) {
	const client = useQueryClient();
	return createMutation({
		mutationFn: fn,
		onSuccess: () => client.invalidateQueries({ queryKey: TRANSPORT_KEY })
	});
}

export const useSaveVehicle = () =>
	useTransportMutation(({ id, v }: { id: string | null; v: NewTransportVehicle }) =>
		saveVehicle(id, v)
	);
export const useSaveRoute = () =>
	useTransportMutation(({ id, r }: { id: string | null; r: NewTransportRoute }) =>
		saveRoute(id, r)
	);
export const useUpsertTransportRate = () =>
	useTransportMutation((rate: NewTransportRate) => upsertTransportRate(rate));
export const useDeleteTransportRate = () =>
	useTransportMutation((id: string) => deleteTransportRate(id));
export const useDeleteVehicle = () => useTransportMutation((id: string) => deleteVehicle(id));
export const useDeleteRoute = () => useTransportMutation((id: string) => deleteRoute(id));

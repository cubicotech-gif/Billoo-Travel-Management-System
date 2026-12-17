<script lang="ts">
	import { untrack } from 'svelte';
	import { Button, Input, Modal, Select } from '$ui';
	import { formatAmount } from '$lib/money';
	import VendorPicker from '$features/vendors/VendorPicker.svelte';
	import { useDeleteTransportRate, useUpsertTransportRate } from './queries';
	import type { TransportRate, TransportRoute, TransportVehicle } from './types';

	// Edit one cell of the rate grid: a vehicle on a route (one leg or a whole trip).
	interface Props {
		open: boolean;
		vehicle: TransportVehicle | null;
		route: TransportRoute | null;
		rate: TransportRate | null;
		onClose: () => void;
	}
	let { open, vehicle, route, rate, onClose }: Props = $props();

	const upsert = useUpsertTransportRate();
	const del = useDeleteTransportRate();
	const today = new Date().toISOString().slice(0, 10);

	let form = $state({ currency: 'SAR', vendorId: '', cost: 0, sell: 0, rateDate: today, note: '' });
	$effect(() => {
		if (!open) return;
		const r = untrack(() => rate);
		form = {
			currency: r?.currency ?? 'SAR',
			vendorId: r?.vendor_id ?? '',
			cost: Number(r?.cost_price ?? 0),
			sell: Number(r?.selling_price ?? 0),
			rateDate: r?.rate_date?.slice(0, 10) ?? today,
			note: r?.note ?? ''
		};
	});

	const cur = $derived(form.currency as 'SAR' | 'USD' | 'PKR');
	const margin = $derived(Number(form.sell) - Number(form.cost));
	const busy = $derived($upsert.isPending || $del.isPending);

	async function save(asToday: boolean) {
		if (!vehicle || !route) return;
		await $upsert.mutateAsync({
			vehicle_id: vehicle.id,
			route_id: route.id,
			vendor_id: form.vendorId || null,
			currency: cur,
			cost_price: Number(form.cost) || 0,
			selling_price: Number(form.sell) || 0,
			rate_date: asToday ? today : form.rateDate,
			note: form.note.trim() || null
		});
		onClose();
	}
	async function remove() {
		if (rate && confirm('Remove this rate?')) {
			await $del.mutateAsync(rate.id);
			onClose();
		}
	}
</script>

<Modal {open} {onClose} title={`${vehicle?.name ?? ''} · ${route?.name ?? ''}`}>
	<form
		class="space-y-4"
		onsubmit={(e) => {
			e.preventDefault();
			save(false);
		}}
	>
		<p class="text-xs text-slate-500">
			Price per vehicle{route?.category === 'Complete trip' || route?.category === 'Multi-stop' ? ' for the whole trip' : ''}.
		</p>
		<div class="grid grid-cols-2 gap-3">
			<Select label="Currency" bind:value={form.currency} options={['SAR', 'USD', 'PKR']} />
			<VendorPicker service="Transfer" bind:value={form.vendorId} />
			<Input label={`Cost (${cur})`} type="number" min="0" step="0.01" bind:value={form.cost} />
			<Input label={`Selling (${cur})`} type="number" min="0" step="0.01" bind:value={form.sell} />
			<Input label="Rate date" type="date" bind:value={form.rateDate} />
			<Input label="Note" bind:value={form.note} placeholder="e.g. Check rate" />
		</div>
		<div class="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
			<span class="text-slate-500">Margin per vehicle</span>
			<span class="font-semibold {margin >= 0 ? 'text-green-600' : 'text-red-600'}">{formatAmount(margin, cur)}</span>
		</div>
		<div class="flex flex-wrap justify-between gap-2">
			<div>
				{#if rate}<Button type="button" variant="danger" size="sm" onclick={remove} disabled={busy}>Remove</Button>{/if}
			</div>
			<div class="flex gap-2">
				<Button type="button" variant="secondary" onclick={onClose}>Cancel</Button>
				<Button type="button" variant="secondary" onclick={() => save(true)} disabled={busy}>Save as today's</Button>
				<Button type="submit" disabled={busy}>Save</Button>
			</div>
		</div>
	</form>
</Modal>

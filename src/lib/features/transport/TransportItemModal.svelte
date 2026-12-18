<script lang="ts">
	import { untrack } from 'svelte';
	import { Button, Input, Modal, Select } from '$ui';
	import { useSaveRoute, useSaveVehicle } from './queries';
	import { guessCategory } from './catalogue';
	import { ROUTE_CATEGORIES, type TransportRoute, type TransportVehicle } from './types';

	// Add / edit a vehicle (column) or a route (row) of the rate grid.
	interface Props {
		open: boolean;
		kind: 'vehicle' | 'route';
		item: TransportVehicle | TransportRoute | null;
		nextOrder: number;
		onClose: () => void;
	}
	let { open, kind, item, nextOrder, onClose }: Props = $props();

	const saveVehicle = useSaveVehicle();
	const saveRoute = useSaveRoute();

	let form = $state({ name: '', seats: '' as string | number, category: 'Other', sortOrder: 0, active: true });
	let categoryTouched = $state(false);
	$effect(() => {
		if (!open) return;
		const it = untrack(() => item);
		categoryTouched = !!it;
		form = {
			name: it?.name ?? '',
			seats: it && 'seats' in it ? (it.seats ?? '') : '',
			category: it && 'category' in it ? it.category : 'Other',
			sortOrder: it?.sort_order ?? untrack(() => nextOrder),
			active: it?.active ?? true
		};
	});
	// New routes: suggest a category from the name until staff pick one.
	$effect(() => {
		if (kind === 'route' && !categoryTouched) form.category = guessCategory(form.name);
	});

	const busy = $derived($saveVehicle.isPending || $saveRoute.isPending);

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		const name = form.name.trim();
		if (!name) return;
		if (kind === 'vehicle') {
			await $saveVehicle.mutateAsync({
				id: item?.id ?? null,
				v: { name, seats: Number(form.seats) || null, sort_order: Number(form.sortOrder) || 0, active: form.active }
			});
		} else {
			await $saveRoute.mutateAsync({
				id: item?.id ?? null,
				r: {
					name,
					category: form.category as TransportRoute['category'],
					sort_order: Number(form.sortOrder) || 0,
					active: form.active
				}
			});
		}
		onClose();
	}
</script>

<Modal {open} {onClose} title={`${item ? 'Edit' : 'Add'} ${kind}`}>
	<form onsubmit={submit} class="space-y-4">
		{#if kind === 'vehicle'}
			<Input label="Vehicle" bind:value={form.name} required placeholder="e.g. GMC" />
			<div class="grid grid-cols-2 gap-3">
				<Input label="Seats (optional)" type="number" min="1" bind:value={form.seats} />
				<Input label="Order" type="number" bind:value={form.sortOrder} />
			</div>
		{:else}
			<Input label="Route or trip" bind:value={form.name} required placeholder="e.g. Makkah → Madinah → Makkah" />
			<p class="-mt-2 text-xs text-slate-400">
				Use → between stops. A complete trip runs airport to airport through the hotels, e.g. Jeddah Airport →
				Makkah Hotel → Madinah Hotel → Madinah Airport — one price for the whole trip.
			</p>
			<div class="grid grid-cols-2 gap-3">
				<Select
					label="Category"
					bind:value={form.category}
					options={ROUTE_CATEGORIES}
					onchange={() => (categoryTouched = true)}
				/>
				<Input label="Order" type="number" bind:value={form.sortOrder} />
			</div>
		{/if}
		{#if item}
			<label class="flex items-center gap-2 text-sm text-slate-600">
				<input type="checkbox" bind:checked={form.active} class="rounded border-slate-300" />
				Show in the quote builder (untick to hide; old quotes keep it)
			</label>
		{/if}
		<div class="flex justify-end gap-2">
			<Button type="button" variant="secondary" onclick={onClose}>Cancel</Button>
			<Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
		</div>
	</form>
</Modal>

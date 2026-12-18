<script lang="ts">
	import { untrack } from 'svelte';
	import { Button, Input, Modal, Select } from '$ui';
	import type { HotelCity } from '$lib/database.types';
	import { useCreateHotel, useUpdateHotel } from './queries';
	import { HOTEL_CITY_OPTIONS, type Hotel } from './types';

	// Add / edit a hotel in the master list (Settings → Hotels).
	interface Props {
		open: boolean;
		hotel: Hotel | null;
		onClose: () => void;
	}
	let { open, hotel, onClose }: Props = $props();

	const create = useCreateHotel();
	const update = useUpdateHotel();
	let error = $state<string | null>(null);

	let form = $state({ name: '', city: 'makkah' as string, stars: '' as string | number, distance: '', aliases: '', active: true });
	$effect(() => {
		if (!open) return;
		const h = untrack(() => hotel);
		error = null;
		form = {
			name: h?.name ?? '',
			city: h?.city ?? 'makkah',
			stars: h?.star_rating ?? '',
			distance: h?.distance_note ?? '',
			aliases: (h?.aliases ?? []).join(', '),
			active: h?.active ?? true
		};
	});

	const busy = $derived($create.isPending || $update.isPending);

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		const name = form.name.trim();
		if (!name) return;
		const patch = {
			name,
			city: form.city as HotelCity,
			star_rating: Number(form.stars) || null,
			distance_note: form.distance.trim() || null,
			aliases: form.aliases
				.split(',')
				.map((a) => a.trim())
				.filter(Boolean),
			active: form.active
		};
		try {
			if (hotel) await $update.mutateAsync({ id: hotel.id, patch });
			else await $create.mutateAsync(patch);
			onClose();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Save failed';
		}
	}
</script>

<Modal {open} {onClose} title={hotel ? 'Edit hotel' : 'Add hotel'}>
	<form onsubmit={submit} class="space-y-4">
		<Input label="Hotel name" bind:value={form.name} required placeholder="e.g. Hilton Suites Makkah" />
		<div class="grid grid-cols-2 gap-3">
			<Select label="City" bind:value={form.city} options={HOTEL_CITY_OPTIONS} />
			<Input label="Stars (optional)" type="number" min="1" max="7" bind:value={form.stars} />
		</div>
		<Input label="Distance note (optional)" bind:value={form.distance} placeholder="e.g. 150 m from Haram" />
		<div>
			<Input label="Other names (optional)" bind:value={form.aliases} placeholder="e.g. Hilton Suites, Hilton Makkah" />
			<p class="mt-1 text-xs text-slate-400">Comma-separated — the builder's hotel search also matches these.</p>
		</div>
		{#if hotel}
			<label class="flex items-center gap-2 text-sm text-slate-600">
				<input type="checkbox" bind:checked={form.active} class="rounded border-slate-300" />
				Show in the quote builder (untick to hide; old quotes keep it)
			</label>
		{/if}
		{#if error}<p class="text-sm text-red-600">{error}</p>{/if}
		<div class="flex justify-end gap-2">
			<Button type="button" variant="secondary" onclick={onClose}>Cancel</Button>
			<Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
		</div>
	</form>
</Modal>

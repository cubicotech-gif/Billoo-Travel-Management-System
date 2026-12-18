<script lang="ts">
	import { Eye, EyeOff, Pencil, Plus } from 'lucide-svelte';
	import { Badge, Button, Input, Select } from '$ui';
	import { useAllHotels, useUpdateHotel } from './queries';
	import { cityLabel, HOTEL_CITY_OPTIONS, hotelMatches, type Hotel } from './types';
	import HotelModal from './HotelModal.svelte';

	// Settings → Hotels: the master hotel list behind the builder's hotel search.
	const hotels = useAllHotels();
	const update = useUpdateHotel();

	let search = $state('');
	let city = $state('');
	let showHidden = $state(false);

	const rows = $derived(
		($hotels.data ?? []).filter(
			(h) => (showHidden || h.active) && (!city || h.city === city) && hotelMatches(h, search)
		)
	);
	const hiddenCount = $derived(($hotels.data ?? []).filter((h) => !h.active).length);

	let editing = $state<Hotel | null>(null);
	let open = $state(false);
	function edit(h: Hotel | null) {
		editing = h;
		open = true;
	}
	function toggle(h: Hotel) {
		$update.mutate({ id: h.id, patch: { active: !h.active } });
	}
</script>

<p class="mb-4 text-sm text-slate-500">
	The hotels the quote builder's hotel search offers. Room rates are captured automatically from quotes (Service
	Rates → Hotels).
</p>

<div class="mb-3 flex flex-wrap items-end gap-2">
	<div class="w-64"><Input label="Search" bind:value={search} placeholder="Name or other name" /></div>
	<div class="w-36"><Select label="City" bind:value={city} options={[{ value: '', label: 'All cities' }, ...HOTEL_CITY_OPTIONS]} /></div>
	{#if hiddenCount > 0}
		<label class="mb-2 flex items-center gap-1.5 text-xs text-slate-500">
			<input type="checkbox" bind:checked={showHidden} class="rounded border-slate-300" /> Show hidden ({hiddenCount})
		</label>
	{/if}
	<div class="ml-auto"><Button size="sm" onclick={() => edit(null)}><Plus class="h-4 w-4" /> Add hotel</Button></div>
</div>

{#if $hotels.isLoading}
	<p class="text-slate-400">Loading…</p>
{:else if $hotels.isError}
	<p class="text-red-600">Failed to load: {$hotels.error.message}</p>
{:else if rows.length === 0}
	<div class="rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-400">No hotels match.</div>
{:else}
	<div class="overflow-hidden rounded-xl border border-slate-200 bg-white">
		<div class="table-scroll">
			<table class="w-full text-sm">
				<thead class="border-b border-slate-100 bg-slate-50 text-left text-xs uppercase text-slate-400">
					<tr>
						<th class="px-4 py-3 font-medium">Hotel</th>
						<th class="px-4 py-3 font-medium">City</th>
						<th class="px-4 py-3 font-medium">Stars</th>
						<th class="px-4 py-3 font-medium">Distance</th>
						<th class="px-4 py-3"></th>
					</tr>
				</thead>
				<tbody class="divide-y divide-slate-50">
					{#each rows as h (h.id)}
						<tr class="hover:bg-slate-50 {h.active ? '' : 'opacity-50'}">
							<td class="px-4 py-2.5">
								<div class="font-medium text-slate-700">{h.name} {#if !h.active}<Badge tone="neutral">hidden</Badge>{/if}</div>
								{#if h.aliases?.length}<div class="text-xs text-slate-400">aka {h.aliases.join(', ')}</div>{/if}
							</td>
							<td class="px-4 py-2.5"><Badge tone="neutral">{cityLabel(h.city)}</Badge></td>
							<td class="px-4 py-2.5 text-slate-500">{h.star_rating ? '★'.repeat(h.star_rating) : '—'}</td>
							<td class="px-4 py-2.5 text-slate-500">{h.distance_note ?? '—'}</td>
							<td class="px-4 py-2.5">
								<div class="flex justify-end gap-0.5">
									<button class="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600" onclick={() => edit(h)} aria-label="Edit" title="Edit"><Pencil class="h-4 w-4" /></button>
									<button class="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600" onclick={() => toggle(h)} aria-label={h.active ? 'Hide' : 'Show'} title={h.active ? 'Hide' : 'Show'}>
										{#if h.active}<EyeOff class="h-4 w-4" />{:else}<Eye class="h-4 w-4" />{/if}
									</button>
								</div>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</div>
	<p class="mt-2 text-xs text-slate-400">{rows.length} hotel{rows.length === 1 ? '' : 's'}</p>
{/if}

<HotelModal {open} hotel={editing} onClose={() => (open = false)} />

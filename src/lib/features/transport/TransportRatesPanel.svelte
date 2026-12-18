<script lang="ts">
	import { Pencil, Plus, AlertTriangle, Wand2 } from 'lucide-svelte';
	import { Button, Input, Modal, Select } from '$ui';
	import { formatAmount } from '$lib/money';
	import { isRateValid, RATE_VALIDITY_DAYS } from '$features/rates/validity';
	import { useTransportCatalogue } from './queries';
	import { groupRoutes, hasSellingPrice, markupPrice, rateFor, sortedVehicles } from './catalogue';
	import { useUpsertTransportRate } from './queries';
	import type { TransportRate, TransportRoute, TransportVehicle } from './types';
	import TransportRateModal from './TransportRateModal.svelte';
	import TransportItemModal from './TransportItemModal.svelte';

	// Rates page → Transfer: one grid, routes down the side (grouped by category),
	// vehicles across the top. Each cell is the price of that vehicle on that
	// route — a single leg or a complete trip. Click a cell to set / update it.
	const catalogue = useTransportCatalogue();
	let showHidden = $state(false);

	const cat = $derived($catalogue.data ?? { vehicles: [], routes: [], rates: [] });
	const vehicles = $derived(sortedVehicles(cat.vehicles, showHidden));
	const groups = $derived(groupRoutes(cat.routes, showHidden));
	const hiddenCount = $derived(
		cat.vehicles.filter((v) => !v.active).length + cat.routes.filter((r) => !r.active).length
	);

	let cell = $state<{ vehicle: TransportVehicle; route: TransportRoute; rate: TransportRate | null } | null>(null);
	let cellOpen = $state(false);
	function openCell(vehicle: TransportVehicle, route: TransportRoute) {
		cell = { vehicle, route, rate: rateFor(cat.rates, vehicle.id, route.id) ?? null };
		cellOpen = true;
	}

	let itemKind = $state<'vehicle' | 'route'>('vehicle');
	let item = $state<TransportVehicle | TransportRoute | null>(null);
	let itemOpen = $state(false);
	function openItem(kind: 'vehicle' | 'route', it: TransportVehicle | TransportRoute | null) {
		itemKind = kind;
		item = it;
		itemOpen = true;
	}
	// Rates still without a selling price (the seeded list is cost only).
	const unpriced = $derived(cat.rates.filter((r) => !hasSellingPrice(r)));
	const upsert = useUpsertTransportRate();
	let fillOpen = $state(false);
	let fillAmount = $state<number | string>(50);
	let fillMode = $state('amount');
	let filling = $state(false);
	async function fillMissing() {
		const amount = Number(fillAmount) || 0;
		const mode = fillMode === 'percent' ? 'percent' : 'amount';
		filling = true;
		try {
			for (const r of unpriced) {
				await $upsert.mutateAsync({
					vehicle_id: r.vehicle_id,
					route_id: r.route_id,
					vendor_id: r.vendor_id,
					currency: r.currency,
					cost_price: Number(r.cost_price),
					selling_price: markupPrice(Number(r.cost_price), amount, mode),
					rate_date: r.rate_date,
					note: r.note
				});
			}
			fillOpen = false;
		} finally {
			filling = false;
		}
	}

	const nextOrder = $derived(
		Math.max(0, ...(itemKind === 'vehicle' ? cat.vehicles : cat.routes).map((x) => x.sort_order)) + 1
	);
</script>

<div class="mb-3 flex flex-wrap items-center justify-between gap-2">
	<p class="text-xs text-slate-500">
		Price per vehicle. A complete trip (airport → hotels → airport) or multi-stop route is one price for the whole trip. Click a cell to set or update it —
		rates are valid for {RATE_VALIDITY_DAYS} days.
	</p>
	<div class="flex flex-wrap items-center gap-2">
		{#if hiddenCount > 0}
			<label class="flex items-center gap-1.5 text-xs text-slate-500">
				<input type="checkbox" bind:checked={showHidden} class="rounded border-slate-300" /> Show hidden ({hiddenCount})
			</label>
		{/if}
		{#if unpriced.length > 0}
			<Button size="sm" variant="secondary" onclick={() => (fillOpen = true)}><Wand2 class="h-4 w-4" /> Fill missing prices ({unpriced.length})</Button>
		{/if}
		<Button size="sm" variant="secondary" onclick={() => openItem('route', null)}><Plus class="h-4 w-4" /> Route / trip</Button>
		<Button size="sm" onclick={() => openItem('vehicle', null)}><Plus class="h-4 w-4" /> Vehicle</Button>
	</div>
</div>

{#if $catalogue.isLoading}
	<p class="text-slate-400">Loading…</p>
{:else if $catalogue.isError}
	<p class="text-red-600">
		Failed to load: {$catalogue.error.message}. If the transport tables are missing, run
		<code>database/migrations/20260644_transport_catalogue.sql</code> in Supabase.
	</p>
{:else if vehicles.length === 0 || groups.length === 0}
	<div class="rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-400">
		Add a vehicle and a route to start the rate grid.
	</div>
{:else}
	<div class="overflow-hidden rounded-xl border border-slate-200 bg-white">
		<div class="table-scroll">
			<table class="w-full text-sm">
				<thead class="border-b border-slate-100 bg-slate-50 text-xs text-slate-500">
					<tr>
						<th class="sticky left-0 z-10 bg-slate-50 px-3 py-2 text-left font-medium uppercase text-slate-400">Route / trip</th>
						{#each vehicles as v (v.id)}
							<th class="min-w-[110px] px-3 py-2 text-center font-semibold {v.active ? 'text-slate-700' : 'text-slate-400 line-through'}">
								<button type="button" onclick={() => openItem('vehicle', v)} class="inline-flex items-center gap-1 hover:text-brand-700" title="Edit vehicle">
									{v.name}{#if v.seats}<span class="font-normal text-slate-400">({v.seats})</span>{/if}
									<Pencil class="h-3 w-3 text-slate-300" />
								</button>
							</th>
						{/each}
					</tr>
				</thead>
				<tbody>
					{#each groups as g (g.category)}
						<tr class="bg-slate-50/70">
							<td colspan={vehicles.length + 1} class="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-brand-700">{g.category}</td>
						</tr>
						{#each g.routes as r (r.id)}
							<tr class="border-t border-slate-50">
								<td class="sticky left-0 z-10 bg-white px-3 py-2">
									<button type="button" onclick={() => openItem('route', r)} class="inline-flex items-center gap-1 text-left font-medium hover:text-brand-700 {r.active ? 'text-slate-700' : 'text-slate-400 line-through'}" title="Edit route">
										{r.name}
										<Pencil class="h-3 w-3 shrink-0 text-slate-300" />
									</button>
								</td>
								{#each vehicles as v (v.id)}
									{@const rate = rateFor(cat.rates, v.id, r.id)}
									<td class="px-1 py-1 text-center">
										<button
											type="button"
											onclick={() => openCell(v, r)}
											class="w-full rounded-lg px-2 py-1.5 hover:bg-brand-50 {rate ? '' : 'text-slate-300'}"
										>
											{#if rate}
												{@const fresh = isRateValid(rate.rate_date)}
												<div class="flex items-center justify-center gap-1 font-semibold {hasSellingPrice(rate) ? 'text-slate-800' : 'text-amber-600'}">
													{#if rate.note}<span title={rate.note}><AlertTriangle class="h-3.5 w-3.5 text-amber-500" /></span>{/if}
													{hasSellingPrice(rate) ? formatAmount(Number(rate.selling_price), rate.currency) : 'set price'}
												</div>
												<div class="text-[10px] {fresh ? 'text-slate-400' : 'text-amber-600'}">
													cost {Number(rate.cost_price).toLocaleString('en-US')}{fresh ? '' : ' · stale'}
												</div>
											{:else}
												<Plus class="mx-auto h-4 w-4" />
											{/if}
										</button>
									</td>
								{/each}
							</tr>
						{/each}
					{/each}
				</tbody>
			</table>
		</div>
	</div>
	<p class="mt-2 text-xs text-slate-400">
		<AlertTriangle class="inline h-3 w-3 text-amber-500" /> = a rate with a note (e.g. "Check rate"). Stale = older than {RATE_VALIDITY_DAYS} days.
	</p>
{/if}

<Modal open={fillOpen} onClose={() => (fillOpen = false)} title="Fill missing selling prices">
	<div class="space-y-4">
		<p class="text-sm text-slate-600">
			{unpriced.length} rate{unpriced.length === 1 ? '' : 's'} have a cost but no selling price yet. Set each one's
			selling price to cost plus:
		</p>
		<div class="grid grid-cols-2 gap-3">
			<Input label="Markup" type="number" min="0" step="0.01" bind:value={fillAmount} />
			<Select label="As" bind:value={fillMode} options={[{ value: 'amount', label: 'SAR per vehicle' }, { value: 'percent', label: '% of cost' }]} />
		</div>
		<p class="text-xs text-slate-400">
			e.g. cost SAR 300 → SAR {markupPrice(300, Number(fillAmount) || 0, fillMode === 'percent' ? 'percent' : 'amount').toLocaleString('en-US')}.
			Rates that already have a selling price are not changed; you can still edit any cell afterwards.
		</p>
		<div class="flex justify-end gap-2">
			<Button type="button" variant="secondary" onclick={() => (fillOpen = false)}>Cancel</Button>
			<Button type="button" onclick={fillMissing} disabled={filling}>{filling ? 'Saving…' : 'Fill prices'}</Button>
		</div>
	</div>
</Modal>

<TransportRateModal open={cellOpen} vehicle={cell?.vehicle ?? null} route={cell?.route ?? null} rate={cell?.rate ?? null} onClose={() => (cellOpen = false)} />
<TransportItemModal open={itemOpen} kind={itemKind} {item} {nextOrder} onClose={() => (itemOpen = false)} />

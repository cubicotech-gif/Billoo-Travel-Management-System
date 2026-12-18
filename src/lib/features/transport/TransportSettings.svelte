<script lang="ts">
	import { Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-svelte';
	import { Badge, Button, Card } from '$ui';
	import { groupRoutes, sortedVehicles } from './catalogue';
	import { useDeleteRoute, useDeleteVehicle, useSaveRoute, useSaveVehicle, useTransportCatalogue } from './queries';
	import type { TransportRoute, TransportVehicle } from './types';
	import TransportItemModal from './TransportItemModal.svelte';

	// Settings → Transport: the vehicle and route lists behind the rate grid and
	// the builder's dropdowns. Prices live on Service Rates → Transfer.
	const catalogue = useTransportCatalogue();
	const saveVehicle = useSaveVehicle();
	const saveRoute = useSaveRoute();
	const delVehicle = useDeleteVehicle();
	const delRoute = useDeleteRoute();

	const cat = $derived($catalogue.data ?? { vehicles: [], routes: [], rates: [] });
	const vehicles = $derived(sortedVehicles(cat.vehicles, true));
	const groups = $derived(groupRoutes(cat.routes, true));
	const ratesOf = (key: 'vehicle_id' | 'route_id', id: string) => cat.rates.filter((r) => r[key] === id).length;

	let kind = $state<'vehicle' | 'route'>('vehicle');
	let item = $state<TransportVehicle | TransportRoute | null>(null);
	let open = $state(false);
	function edit(k: 'vehicle' | 'route', it: TransportVehicle | TransportRoute | null) {
		kind = k;
		item = it;
		open = true;
	}
	const nextOrder = $derived(
		Math.max(0, ...(kind === 'vehicle' ? cat.vehicles : cat.routes).map((x) => x.sort_order)) + 1
	);

	function toggleVehicle(v: TransportVehicle) {
		$saveVehicle.mutate({ id: v.id, v: { name: v.name, active: !v.active } });
	}
	function toggleRoute(r: TransportRoute) {
		$saveRoute.mutate({ id: r.id, r: { name: r.name, active: !r.active } });
	}
	function removeVehicle(v: TransportVehicle) {
		const n = ratesOf('vehicle_id', v.id);
		const msg = `Delete "${v.name}"${n ? ` and its ${n} rate${n === 1 ? '' : 's'}` : ''}? Saved quotes keep the name. (Hide it instead to keep the rates.)`;
		if (confirm(msg)) $delVehicle.mutate(v.id);
	}
	function removeRoute(r: TransportRoute) {
		const n = ratesOf('route_id', r.id);
		const msg = `Delete "${r.name}"${n ? ` and its ${n} rate${n === 1 ? '' : 's'}` : ''}? Saved quotes keep the name. (Hide it instead to keep the rates.)`;
		if (confirm(msg)) $delRoute.mutate(r.id);
	}

	const iconBtn = 'rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600';
</script>

{#if $catalogue.isLoading}
	<p class="text-slate-400">Loading…</p>
{:else if $catalogue.isError}
	<p class="text-red-600">
		Failed to load: {$catalogue.error.message}. If the transport tables are missing, run
		<code>database/migrations/20260644_transport_catalogue.sql</code> in Supabase.
	</p>
{:else}
	<p class="mb-4 text-sm text-slate-500">
		The vehicles and routes in the quote builder's transport dropdowns. Set their prices on
		<a href="/rates" class="font-medium text-brand-600 hover:underline">Service Rates → Transfer</a>. Hidden items stay on
		old quotes but aren't offered for new ones.
	</p>
	<div class="grid gap-4 lg:grid-cols-[2fr_3fr]">
		<Card title="Vehicles">
			<div class="table-scroll">
				<table class="w-full text-sm">
					<thead class="text-left text-xs uppercase text-slate-400">
						<tr><th class="py-2 font-medium">Vehicle</th><th class="py-2 font-medium">Seats</th><th class="py-2 font-medium">Rates</th><th></th></tr>
					</thead>
					<tbody class="divide-y divide-slate-50">
						{#each vehicles as v (v.id)}
							<tr class={v.active ? '' : 'opacity-50'}>
								<td class="py-2 font-medium text-slate-700">{v.name} {#if !v.active}<Badge tone="neutral">hidden</Badge>{/if}</td>
								<td class="py-2 text-slate-500">{v.seats ?? '—'}</td>
								<td class="py-2 text-slate-500">{ratesOf('vehicle_id', v.id)}</td>
								<td class="py-2">
									<div class="flex justify-end gap-0.5">
										<button class={iconBtn} onclick={() => edit('vehicle', v)} aria-label="Edit" title="Edit"><Pencil class="h-4 w-4" /></button>
										<button class={iconBtn} onclick={() => toggleVehicle(v)} aria-label={v.active ? 'Hide' : 'Show'} title={v.active ? 'Hide' : 'Show'}>
											{#if v.active}<EyeOff class="h-4 w-4" />{:else}<Eye class="h-4 w-4" />{/if}
										</button>
										<button class="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" onclick={() => removeVehicle(v)} aria-label="Delete" title="Delete"><Trash2 class="h-4 w-4" /></button>
									</div>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<div class="mt-3"><Button size="sm" variant="secondary" onclick={() => edit('vehicle', null)}><Plus class="h-4 w-4" /> Add vehicle</Button></div>
		</Card>

		<Card title="Routes & trips">
			<div class="table-scroll">
				<table class="w-full text-sm">
					<thead class="text-left text-xs uppercase text-slate-400">
						<tr><th class="py-2 font-medium">Route</th><th class="py-2 font-medium">Rates</th><th></th></tr>
					</thead>
					<tbody>
						{#each groups as g (g.category)}
							<tr><td colspan="3" class="pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-brand-700">{g.category}</td></tr>
							{#each g.routes as r (r.id)}
								<tr class="border-t border-slate-50 {r.active ? '' : 'opacity-50'}">
									<td class="py-2 text-slate-700">{r.name} {#if !r.active}<Badge tone="neutral">hidden</Badge>{/if}</td>
									<td class="py-2 text-slate-500">{ratesOf('route_id', r.id)}</td>
									<td class="py-2">
										<div class="flex justify-end gap-0.5">
											<button class={iconBtn} onclick={() => edit('route', r)} aria-label="Edit" title="Edit"><Pencil class="h-4 w-4" /></button>
											<button class={iconBtn} onclick={() => toggleRoute(r)} aria-label={r.active ? 'Hide' : 'Show'} title={r.active ? 'Hide' : 'Show'}>
												{#if r.active}<EyeOff class="h-4 w-4" />{:else}<Eye class="h-4 w-4" />{/if}
											</button>
											<button class="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" onclick={() => removeRoute(r)} aria-label="Delete" title="Delete"><Trash2 class="h-4 w-4" /></button>
										</div>
									</td>
								</tr>
							{/each}
						{/each}
					</tbody>
				</table>
			</div>
			<div class="mt-3"><Button size="sm" variant="secondary" onclick={() => edit('route', null)}><Plus class="h-4 w-4" /> Add route / trip</Button></div>
		</Card>
	</div>
{/if}

<TransportItemModal {open} {kind} {item} {nextOrder} onClose={() => (open = false)} />

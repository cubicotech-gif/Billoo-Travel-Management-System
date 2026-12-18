<script lang="ts">
	import { untrack } from 'svelte';
	import { ChevronDown, ChevronUp, Trash2, AlertTriangle, CalendarClock } from 'lucide-svelte';
	import { Input, Select } from '$ui';
	import { formatAmount } from '$lib/money';
	import VendorPicker from '$features/vendors/VendorPicker.svelte';
	import { rateAgeDays, isRateValid } from '$features/rates/validity';
	import { findByName, groupRoutes, guessCategory, hasSellingPrice, rateFor, routeStops, sortedVehicles } from '$features/transport/catalogue';
	import type { TransportCatalogue } from '$features/transport/types';
	import { legDatesFromStays, sameLegs, syncLegs, type LegStay } from '$features/transport/legs';
	import type { TransferForm } from './edit-map';

	// One transport line in the quote builder: pick the vehicle, then the route
	// or complete trip (grouped by category, with that vehicle's price), and the
	// price fills in from the Rates → Transfer grid. Everything else (cost,
	// vendor, currency, drop-off) sits under "More details".
	interface Props {
		transfer: TransferForm;
		catalogue: TransportCatalogue;
		/** The quote's hotel stays, in order — used to date each leg of a trip. */
		stays?: LegStay[];
		/** Booking stage: driver + reference are shown up front. */
		booking?: boolean;
		onRemove: () => void;
	}
	let { transfer = $bindable(), catalogue, stays = [], booking = false, onRemove }: Props = $props();

	// Complete trip / multi-stop route: keep one leg per drive in step with the
	// route. New legs get their dates from the hotel stays; legs that didn't
	// change keep what staff entered.
	$effect(() => {
		const route = transfer.route;
		untrack(() => {
			const next = syncLegs(route, transfer.legs ?? [], stays);
			if (!sameLegs(next, transfer.legs ?? [])) transfer.legs = next;
		});
	});
	function fillLegDates() {
		const dates = legDatesFromStays(transfer.route, stays);
		transfer.legs = transfer.legs.map((l, i) => ({ ...l, date: dates[i] || l.date }));
	}
	const hasStayDates = $derived(stays.some((s) => s.checkIn || s.checkOut));

	const OTHER = '__other__';
	let otherVehicle = $state(false);
	let otherRoute = $state(false);
	let more = $state(false);

	const vehicles = $derived(sortedVehicles(catalogue.vehicles));
	const groups = $derived(groupRoutes(catalogue.routes));
	const vehicle = $derived(findByName(catalogue.vehicles, transfer.vehicle));
	const route = $derived(findByName(catalogue.routes, transfer.route));
	const rate = $derived(rateFor(catalogue.rates, vehicle?.id, route?.id));

	// What the selects show: a catalogue entry, "Other" (typed), or nothing yet.
	const vehicleSel = $derived(
		otherVehicle || (transfer.vehicle.trim() && !vehicle) ? OTHER : (vehicle?.id ?? '')
	);
	const routeSel = $derived(otherRoute || (transfer.route.trim() && !route) ? OTHER : (route?.id ?? ''));

	const cur = $derived(transfer.currency);
	const margin = $derived(Number(transfer.sell) - Number(transfer.cost));
	const stops = $derived(routeStops(transfer.route));
	// The grid's category for a known route; a typed one is guessed from its name.
	const category = $derived(route?.category ?? (transfer.route.trim() ? guessCategory(transfer.route) : null));

	/** Fill cost / sell / currency / vendor from the grid when this cell has a rate. */
	function applyRate() {
		const v = findByName(catalogue.vehicles, transfer.vehicle);
		const r = findByName(catalogue.routes, transfer.route);
		const found = rateFor(catalogue.rates, v?.id, r?.id);
		if (!found) return;
		transfer.cost = Number(found.cost_price);
		// No selling price in the grid yet: start from cost and warn (see below).
		transfer.sell = hasSellingPrice(found) ? Number(found.selling_price) : Number(found.cost_price);
		transfer.currency = found.currency;
		if (found.vendor_id) transfer.vendorId = found.vendor_id;
	}

	function onVehicle(e: Event) {
		const id = (e.currentTarget as HTMLSelectElement).value;
		otherVehicle = id === OTHER;
		transfer.vehicle = id === OTHER || !id ? '' : (catalogue.vehicles.find((v) => v.id === id)?.name ?? '');
		applyRate();
	}
	function onRoute(e: Event) {
		const id = (e.currentTarget as HTMLSelectElement).value;
		otherRoute = id === OTHER;
		transfer.route = id === OTHER || !id ? '' : (catalogue.routes.find((r) => r.id === id)?.name ?? '');
		applyRate();
	}

	/** "Makkah → Madinah — SAR 300" when the chosen vehicle has a rate on it. */
	function routeOption(id: string, name: string): string {
		const r = rateFor(catalogue.rates, vehicle?.id, id);
		if (!r) return name;
		return hasSellingPrice(r)
			? `${name} — ${formatAmount(Number(r.selling_price), r.currency)}`
			: `${name} — cost ${formatAmount(Number(r.cost_price), r.currency)}`;
	}

	const selectCls =
		'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500';
</script>

<div class="space-y-2">
	<div class="flex flex-wrap items-end gap-2">
		<label class="block w-40">
			<span class="mb-1 block text-sm font-medium text-slate-700">Vehicle</span>
			<select class={selectCls} value={vehicleSel} onchange={onVehicle}>
				<option value="">Choose vehicle…</option>
				{#each vehicles as v (v.id)}
					<option value={v.id}>{v.name}{v.seats ? ` (${v.seats})` : ''}</option>
				{/each}
				<option value={OTHER}>Other — type it</option>
			</select>
		</label>
		{#if vehicleSel === OTHER}
			<div class="w-32"><Input label="Vehicle name" bind:value={transfer.vehicle} placeholder="e.g. Bus" /></div>
		{/if}

		<label class="block min-w-[14rem] flex-1">
			<span class="mb-1 block text-sm font-medium text-slate-700">Route / complete trip</span>
			<select class={selectCls} value={routeSel} onchange={onRoute}>
				<option value="">Choose route…</option>
				{#each groups as g (g.category)}
					<optgroup label={g.category}>
						{#each g.routes as r (r.id)}
							<option value={r.id}>{routeOption(r.id, r.name)}</option>
						{/each}
					</optgroup>
				{/each}
				<option value={OTHER}>Other — type it</option>
			</select>
		</label>
		{#if routeSel === OTHER}
			<div class="w-56"><Input label="Route" bind:value={transfer.route} placeholder="Makkah → Taif → Makkah" /></div>
		{/if}

		<!-- Kept together so they wrap as one group on narrow screens. -->
		<div class="flex items-end gap-2">
			<div class="w-20"><Input label="Vehicles" type="number" min="0" bind:value={transfer.vehicles} /></div>
			<div class="w-24"><Input label={`Cost (${cur})`} type="number" min="0" step="0.01" bind:value={transfer.cost} /></div>
			<div class="w-24"><Input label={`Sell (${cur})`} type="number" min="0" step="0.01" bind:value={transfer.sell} /></div>
			<button type="button" onclick={onRemove} class="mb-1 rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label="Remove transport">
				<Trash2 class="h-4 w-4" />
			</button>
		</div>
	</div>

	<div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
		{#if category === 'Complete trip'}
			<span class="rounded-full bg-brand-50 px-2 py-0.5 font-medium text-brand-700">Complete trip · airport to airport · one price</span>
		{:else if stops.length >= 3}
			<span class="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-600">Multi-stop · {stops.length} stops · one price</span>
		{/if}
		{#if transfer.vehicle.trim() && transfer.route.trim()}
			{#if rate}
				{#if !hasSellingPrice(rate)}
					<span class="font-medium text-amber-600">No selling price in the grid yet — sell shows cost; enter your price (it's saved to the grid).</span>
				{/if}
				<span>
					Grid {hasSellingPrice(rate) ? `rate ${formatAmount(Number(rate.selling_price), rate.currency)} (cost ${Number(rate.cost_price).toLocaleString('en-US')})` : `cost ${formatAmount(Number(rate.cost_price), rate.currency)}`}
					{#if isRateValid(rate.rate_date)}
						· {rateAgeDays(rate.rate_date) === 0 ? 'today' : `${rateAgeDays(rate.rate_date)}d old`}
					{:else}
						<span class="text-amber-600">· stale ({rateAgeDays(rate.rate_date)}d) — confirm the price</span>
					{/if}
				</span>
				{#if rate.note}<span class="inline-flex items-center gap-1 text-amber-600"><AlertTriangle class="h-3 w-3" />{rate.note}</span>{/if}
			{:else}
				<span class="text-amber-600">No saved rate for {transfer.vehicle} on this route — enter the price; it's added to the grid on save.</span>
			{/if}
		{/if}
		<span class="ml-auto">Margin <span class={margin >= 0 ? 'text-green-600' : 'text-red-600'}>{formatAmount(margin, cur)}</span></span>
		<button type="button" onclick={() => (more = !more)} class="inline-flex items-center gap-0.5 font-medium text-brand-600 hover:text-brand-700">
			{more ? 'Less' : 'More details'}
			{#if more}<ChevronUp class="h-3.5 w-3.5" />{:else}<ChevronDown class="h-3.5 w-3.5" />{/if}
		</button>
	</div>

	{#if transfer.legs.length}
		<div class="rounded-lg border border-slate-100">
			<div class="flex items-center justify-between border-b border-slate-100 px-2 py-1.5 text-xs">
				<span class="font-medium text-slate-600">Legs — date &amp; pick-up time for each drive</span>
				{#if hasStayDates}
					<button type="button" onclick={fillLegDates} class="inline-flex items-center gap-1 font-medium text-brand-600 hover:text-brand-700" title="Set each leg's date from the hotel check-in / check-out dates">
						<CalendarClock class="h-3.5 w-3.5" /> Fill from hotel dates
					</button>
				{/if}
			</div>
			<div class="divide-y divide-slate-50">
				{#each transfer.legs as leg, li (li)}
					<div class="flex flex-wrap items-center gap-2 px-2 py-1.5">
						<span class="w-5 text-xs font-semibold text-slate-400">{li + 1}.</span>
						<span class="min-w-[12rem] flex-1 text-sm text-slate-700">{leg.from} → {leg.to}</span>
						<input type="date" bind:value={leg.date} aria-label="Leg {li + 1} date" class="w-36 rounded-lg border border-slate-300 px-2 py-1.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500" />
						<input type="time" bind:value={leg.time} aria-label="Leg {li + 1} pick-up time" class="w-28 rounded-lg border border-slate-300 px-2 py-1.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500" />
					</div>
				{/each}
			</div>
		</div>
	{/if}

	<div class="flex flex-wrap items-end gap-2">
		{#if !transfer.legs.length}
			<div class="w-36"><Input label="Pick-up date" type="date" bind:value={transfer.date} /></div>
			<div class="w-28"><Input label="Pick-up time" type="time" bind:value={transfer.pickupTime} /></div>
		{/if}
		{#if booking}
			<div class="w-40"><Input label="Driver name" bind:value={transfer.contactPerson} /></div>
			<div class="w-40"><Input label="Driver number" type="tel" bind:value={transfer.contactNumber} placeholder="+966 …" /></div>
			<div class="w-36"><Input label="Reference no." bind:value={transfer.bookingRef} placeholder="Transporter ref" /></div>
		{/if}
	</div>

	{#if more}
		<div class="flex flex-wrap items-end gap-2 rounded-lg bg-slate-50 p-2">
			<div class="w-20"><Select label="Cur" bind:value={transfer.currency} options={['SAR', 'USD', 'PKR']} /></div>
			<div class="w-44"><VendorPicker service="Transfer" bind:value={transfer.vendorId} /></div>
			{#if !transfer.legs.length}
				<div class="w-36"><Input label="Drop-off date" type="date" bind:value={transfer.dropoffDate} /></div>
				<div class="w-28"><Input label="Drop-off time" type="time" bind:value={transfer.dropoffTime} /></div>
			{/if}
			{#if !booking}
				<div class="w-40"><Input label="Driver name" bind:value={transfer.contactPerson} /></div>
				<div class="w-40"><Input label="Driver number" type="tel" bind:value={transfer.contactNumber} placeholder="+966 …" /></div>
			{/if}
		</div>
	{/if}
</div>

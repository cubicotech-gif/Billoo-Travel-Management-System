<script lang="ts">
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import BrandingPanel from '$features/settings/BrandingPanel.svelte';
	import TransportSettings from '$features/transport/TransportSettings.svelte';
	import HotelSettings from '$features/hotels/HotelSettings.svelte';
	import ListSettings from '$features/lists/ListSettings.svelte';

	// One place to manage the app's lists and branding — no SQL needed.
	const TABS = [
		{ key: 'transport', label: 'Transport' },
		{ key: 'hotels', label: 'Hotels' },
		{ key: 'lists', label: 'Visa & tickets' },
		{ key: 'branding', label: 'Branding' }
	] as const;
	type Tab = (typeof TABS)[number]['key'];

	const tab = $derived<Tab>(
		(TABS.find((t) => t.key === $page.url.searchParams.get('tab'))?.key ?? 'transport') as Tab
	);
	function open(t: Tab) {
		goto(`?tab=${t}`, { replaceState: true, keepFocus: true, noScroll: true });
	}
</script>

<div class="mb-6">
	<h1 class="text-2xl font-bold text-slate-800">Settings</h1>
	<p class="text-sm text-slate-500">
		Manage vehicles, routes, hotels, visa types, air routes and your branding here. Vendors are on the Vendors page; prices on Service Rates.
	</p>
</div>

<div class="mb-5 flex w-fit gap-1 rounded-lg bg-slate-100 p-1">
	{#each TABS as t (t.key)}
		<button
			onclick={() => open(t.key)}
			class="rounded-md px-3 py-1.5 text-sm font-medium transition-colors {tab === t.key
				? 'bg-white text-brand-700 shadow-sm'
				: 'text-slate-500 hover:text-slate-700'}"
		>
			{t.label}
		</button>
	{/each}
</div>

{#if tab === 'transport'}
	<TransportSettings />
{:else if tab === 'hotels'}
	<HotelSettings />
{:else if tab === 'lists'}
	<ListSettings />
{:else}
	<BrandingPanel />
{/if}

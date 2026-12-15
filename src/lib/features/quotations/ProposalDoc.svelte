<script lang="ts">
	import { ArrowLeft, Printer, MessageCircle, Check, X } from 'lucide-svelte';
	import { Button } from '$ui';
	import { formatAmount } from '$lib/money';
	import { waLink } from '$lib/whatsapp';
	import { getQuery } from '$features/queries/api';
	import type { Query } from '$features/queries/types';
	import { listQuotations } from './api';
	import { savedPriceRows } from './price-display';
	import type { Quotation } from './types';

	let { queryId }: { queryId: string } = $props();

	let query = $state<Query | null>(null);
	let tiers = $state<Quotation[]>([]);
	let loaded = $state(false);
	let error = $state<string | null>(null);

	$effect(() => {
		if (loaded) return;
		loaded = true;
		(async () => {
			try {
				query = await getQuery(queryId);
				const all = await listQuotations(queryId);
				// Live proposal = the current non-archived/non-rejected tiers.
				tiers = all
					.filter((q) => q.status !== 'archived' && q.status !== 'rejected')
					.sort((a, b) => Number(a.total_sell_pkr) - Number(b.total_sell_pkr));
			} catch (e) {
				error = e instanceof Error ? e.message : 'Failed to load';
			}
		})();
	});

	const validUntil = $derived(tiers.find((t) => t.valid_until)?.valid_until ?? null);
	const totalNights = $derived(
		(query?.itinerary_cities ?? []).reduce((a, c) => a + (c.nights ?? 0), 0)
	);

	function pax(q: Query): string {
		return `${q.adults} adult${q.adults === 1 ? '' : 's'}${q.children ? `, ${q.children} child` : ''}${q.infants ? `, ${q.infants} infant` : ''}`;
	}

	function waMessage(): string {
		if (!query) return '';
		const lines = [
			`*${query.package_type ?? query.destination} Package Options — ${query.client_name}*`,
			pax(query),
			''
		];
		tiers.forEach((t, i) => {
			lines.push(
				`${i + 1}) ${t.label ?? `Option ${t.version}`} — ${savedPriceRows(t)
					.map((r) => `PKR ${Math.round(r.amount).toLocaleString('en-US')}${r.short}`)
					.join(' · ')}`
			);
		});
		lines.push('');
		if (validUntil) lines.push(`Valid till ${validUntil}`);
		lines.push('Reply with your preferred option. — Billoo Travel');
		return lines.join('\n');
	}

	function sendWhatsApp() {
		const url = waLink(query?.client_phone ?? '', waMessage());
		if (url) window.open(url, '_blank');
	}
</script>

<div class="no-print mb-4 flex items-center justify-between">
	<a href="/queries/{queryId}" class="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
		<ArrowLeft class="h-4 w-4" /> Back to query
	</a>
	<div class="flex gap-2">
		<Button variant="secondary" onclick={sendWhatsApp}><MessageCircle class="h-4 w-4" /> Send on WhatsApp</Button>
		<Button onclick={() => window.print()}><Printer class="h-4 w-4" /> Print / Save PDF</Button>
	</div>
</div>

{#if error}
	<p class="text-red-600">{error}</p>
{:else if !query}
	<p class="text-slate-400">Loading…</p>
{:else}
	<div class="print-card mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-8">
		<div class="mb-6 flex items-start justify-between border-b-2 border-brand-600 pb-4">
			<div>
				<div class="text-2xl font-bold text-brand-700">Billoo Travel</div>
				<div class="text-xs uppercase tracking-wide text-slate-400">Umrah &amp; Travel Services</div>
			</div>
			<div class="text-right">
				<div class="text-lg font-semibold text-slate-800">Package Proposal</div>
				{#if validUntil}<div class="text-xs font-medium text-amber-600">Valid until {validUntil}</div>{/if}
				<div class="text-xs text-slate-400">Prepared {new Date().toLocaleDateString()}</div>
			</div>
		</div>

		<div class="break-avoid mb-6 rounded-lg bg-slate-50 p-4 text-sm">
			<div class="text-base font-semibold text-slate-800">{query.client_name}</div>
			<div class="mt-0.5 text-slate-600">
				{query.package_type ?? query.destination} · {pax(query)}{totalNights ? ` · ${totalNights} nights` : ''}
			</div>
			{#if (query.itinerary_cities ?? []).length}
				<div class="mt-2 flex flex-wrap gap-1.5">
					{#each query.itinerary_cities ?? [] as c (c.city + c.nights)}
						<span class="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-600">
							{c.city} · {c.nights}N
						</span>
					{/each}
				</div>
			{/if}
		</div>

		{#if tiers.length === 0}
			<p class="text-slate-400">No quotation tiers yet — build at least one on the query.</p>
		{:else}
			<div class="flex flex-wrap gap-4">
				{#each tiers as t (t.id)}
					<div class="break-avoid flex min-w-[200px] flex-1 flex-col rounded-xl border border-slate-200 p-4 {t.status === 'accepted' ? 'ring-2 ring-green-400' : ''}">
						<div class="text-sm font-semibold text-slate-700">{t.label ?? `Option ${t.version}`}</div>
						{#each savedPriceRows(t) as r, ri (r.label)}
							{#if ri === 0}
								<div class="mt-2 text-2xl font-bold text-slate-800">{formatAmount(r.amount, 'PKR')}</div>
								<div class="text-xs text-slate-400">{r.label}</div>
							{:else}
								<div class="mt-1 text-sm text-slate-600">{formatAmount(r.amount, 'PKR')} <span class="text-xs text-slate-400">{r.label}</span></div>
							{/if}
						{/each}

						{#if t.inclusions?.length}
							<ul class="mt-3 space-y-1 text-xs">
								{#each t.inclusions as inc (inc)}
									<li class="flex items-center gap-1 text-slate-600"><Check class="h-3 w-3 text-green-600" /> {inc}</li>
								{/each}
							</ul>
						{/if}
						{#if t.exclusions?.length}
							<ul class="mt-2 space-y-1 text-xs">
								{#each t.exclusions as exc (exc)}
									<li class="flex items-center gap-1 text-slate-400"><X class="h-3 w-3 text-red-400" /> {exc}</li>
								{/each}
							</ul>
						{/if}
						{#if t.status === 'accepted'}
							<div class="mt-3 rounded bg-green-50 px-2 py-1 text-center text-xs font-medium text-green-700">Selected</div>
						{/if}
					</div>
				{/each}
			</div>
		{/if}

		<p class="mt-8 text-center text-xs text-slate-400">
			Billoo Travel · Terms & Conditions Apply · {new Date().toLocaleDateString()}
		</p>
	</div>
{/if}

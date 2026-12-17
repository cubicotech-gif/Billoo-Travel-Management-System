<script lang="ts">
	import { useAppLists } from './queries';
	import ListCard from './ListCard.svelte';

	// Settings → Visa & tickets: the builder's visa types and common air routes.
	const lists = useAppLists();
</script>

{#if $lists.isLoading}
	<p class="text-slate-400">Loading…</p>
{:else if $lists.isError}
	<p class="text-red-600">
		Failed to load: {$lists.error.message}. If the lists table is missing, run
		<code>database/migrations/20260647_app_lists.sql</code> in Supabase, then re-run <code>dev-open-access.sql</code>.
	</p>
{:else}
	<div class="grid gap-4 lg:grid-cols-2">
		<ListCard
			kind="visa_type"
			title="Visa types"
			hint="The visa type dropdown in the quote builder. “Other — type it” is always offered too."
			placeholder="e.g. Tourist, Non-Masar"
			items={$lists.data ?? []}
		/>
		<ListCard
			kind="air_route"
			title="Air-ticket routes"
			hint="The “Common” route buttons under Air tickets in the quote builder. Any route can still be typed."
			placeholder="e.g. KHI → JED → MED → KHI"
			items={$lists.data ?? []}
		/>
	</div>
{/if}

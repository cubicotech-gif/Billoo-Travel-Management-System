<script lang="ts">
	import { ArrowDown, ArrowUp, Check, Eye, EyeOff, Pencil, Plus, Trash2, X } from 'lucide-svelte';
	import { Badge, Button, Card, Input } from '$ui';
	import { useDeleteListItem, useSaveListItem } from './queries';
	import type { AppListItem, AppListKind } from './types';

	// One editable pick-list (Settings): add, rename, reorder, hide, delete.
	interface Props {
		kind: AppListKind;
		title: string;
		hint: string;
		placeholder: string;
		items: AppListItem[];
	}
	let { kind, title, hint, placeholder, items }: Props = $props();

	const save = useSaveListItem();
	const del = useDeleteListItem();
	let error = $state<string | null>(null);

	const rows = $derived(
		items
			.filter((i) => i.kind === kind)
			.sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name))
	);

	let newName = $state('');
	let editingId = $state<string | null>(null);
	let editName = $state('');

	async function run(p: Promise<unknown>) {
		error = null;
		try {
			await p;
		} catch (e) {
			const msg = e instanceof Error ? e.message : 'Save failed';
			error = /duplicate|unique/i.test(msg) ? 'That name is already in the list.' : msg;
		}
	}

	async function add(e: SubmitEvent) {
		e.preventDefault();
		const name = newName.trim();
		if (!name) return;
		const order = Math.max(0, ...rows.map((r) => r.sort_order)) + 1;
		await run($save.mutateAsync({ id: null, item: { kind, name, sort_order: order } }));
		if (!error) newName = '';
	}
	function startEdit(r: AppListItem) {
		editingId = r.id;
		editName = r.name;
	}
	async function saveEdit(r: AppListItem) {
		const name = editName.trim();
		if (name && name !== r.name) await run($save.mutateAsync({ id: r.id, item: { kind, name } }));
		if (!error) editingId = null;
	}
	function toggle(r: AppListItem) {
		run($save.mutateAsync({ id: r.id, item: { kind, name: r.name, active: !r.active } }));
	}
	function remove(r: AppListItem) {
		if (confirm(`Delete "${r.name}"? Saved quotes keep it.`)) run($del.mutateAsync(r.id));
	}
	/** Swap with the neighbour above / below (renumbers so ties can't stick). */
	async function move(i: number, dir: -1 | 1) {
		const order = rows.map((r) => r.id);
		const j = i + dir;
		if (j < 0 || j >= order.length) return;
		[order[i], order[j]] = [order[j]!, order[i]!];
		await run(
			Promise.all(
				order.map((id, k) => {
					const r = rows.find((x) => x.id === id)!;
					return r.sort_order === k + 1 ? null : $save.mutateAsync({ id, item: { kind, name: r.name, sort_order: k + 1 } });
				})
			)
		);
	}

	const iconBtn = 'rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-30';
</script>

<Card {title}>
	<p class="mb-3 text-xs text-slate-500">{hint}</p>
	<ul class="divide-y divide-slate-50">
		{#each rows as r, i (r.id)}
			<li class="flex items-center gap-2 py-1.5 {r.active ? '' : 'opacity-50'}">
				{#if editingId === r.id}
					<form class="flex flex-1 items-center gap-1" onsubmit={(e) => { e.preventDefault(); saveEdit(r); }}>
						<div class="flex-1"><Input bind:value={editName} aria-label="Name" /></div>
						<button type="submit" class={iconBtn} aria-label="Save"><Check class="h-4 w-4 text-green-600" /></button>
						<button type="button" class={iconBtn} onclick={() => (editingId = null)} aria-label="Cancel"><X class="h-4 w-4" /></button>
					</form>
				{:else}
					<span class="flex-1 text-sm text-slate-700">{r.name} {#if !r.active}<Badge tone="neutral">hidden</Badge>{/if}</span>
					<button class={iconBtn} onclick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" title="Move up"><ArrowUp class="h-4 w-4" /></button>
					<button class={iconBtn} onclick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label="Move down" title="Move down"><ArrowDown class="h-4 w-4" /></button>
					<button class={iconBtn} onclick={() => startEdit(r)} aria-label="Rename" title="Rename"><Pencil class="h-4 w-4" /></button>
					<button class={iconBtn} onclick={() => toggle(r)} aria-label={r.active ? 'Hide' : 'Show'} title={r.active ? 'Hide' : 'Show'}>
						{#if r.active}<EyeOff class="h-4 w-4" />{:else}<Eye class="h-4 w-4" />{/if}
					</button>
					<button class="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" onclick={() => remove(r)} aria-label="Delete" title="Delete"><Trash2 class="h-4 w-4" /></button>
				{/if}
			</li>
		{:else}
			<li class="py-2 text-sm text-slate-400">Nothing yet — add the first one below.</li>
		{/each}
	</ul>
	<form class="mt-3 flex items-end gap-2" onsubmit={add}>
		<div class="flex-1"><Input bind:value={newName} {placeholder} aria-label="New item" /></div>
		<Button type="submit" size="sm" variant="secondary" disabled={!newName.trim() || $save.isPending}><Plus class="h-4 w-4" /> Add</Button>
	</form>
	{#if error}<p class="mt-2 text-sm text-red-600">{error}</p>{/if}
</Card>

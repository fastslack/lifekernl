<script lang="ts">
	/*
	  Office panel → Extensions: the extension that created the office, the ones
	  added to it, and a way to add another. Adding one brings its office tabs
	  and its page here; what the agents may do is still set agent by agent.
	*/
	import { createEventDispatcher } from 'svelte';
	import { apiFetch, put, del } from '$lib/api.js';
	import { t, locale } from '$lib/i18n/index.js';
	import { extPages } from '$lib/ext-host.js';
	import { errorMessage } from '$lib/office/office-errors.js';
	import { officeExtensionRows, addableExtensions, type InstalledExtension } from '$lib/office/office-extensions.js';
	import Icon from '$lib/components/ui/Icon.svelte';

	export let flowId: string;
	export let owner = '';
	export let linked: string[] = [];

	const dispatch = createEventDispatcher<{ changed: void }>();
	let installed: InstalledExtension[] = [];
	let error = '';
	let busy = false;
	let addId = '';
	let shownFor = '';

	async function load() {
		try {
			installed = ((await apiFetch('/api/extensions')) as { items?: InstalledExtension[] }).items ?? [];
			error = '';
		} catch (e) {
			error = errorMessage(e);
		}
	}
	$: if (flowId !== shownFor) { shownFor = flowId; addId = ''; error = ''; void load(); }

	$: rows = officeExtensionRows(installed, owner, linked);
	$: addable = addableExtensions(installed, owner, linked, $locale);
	$: pageOf = (id: string) => $extPages.find((p) => p.extensionId === id)?.view;

	const path = (id: string) => `/api/agents/flows/${encodeURIComponent(flowId)}/extensions/${encodeURIComponent(id)}`;
	async function change(fn: () => Promise<unknown>) {
		busy = true;
		error = '';
		try {
			await fn();
			addId = '';
			dispatch('changed');
		} catch (e) {
			error = errorMessage(e);
		} finally {
			busy = false;
		}
	}
</script>

<div class="oex">
	{#if error}<p class="k-error" role="alert">{error}</p>{/if}
	{#each rows as r (r.id)}
		<div class="ol-row oex-row" style="--oc:#818CF8">
			<span class="oex-name">{r.name}
				{#if r.owner}<small>{$t('office.ext.owner')}</small>{:else if r.status !== 'active'}<small>{$t('office.ext.off')}</small>{/if}
			</span>
			{#if pageOf(r.id)}<a class="ol-btn ghost" href="/{pageOf(r.id)}">{$t('office.ext.open')}</a>{/if}
			{#if !r.owner}
				<button class="ol-btn ghost" type="button" disabled={busy} aria-label={$t('office.ext.remove_named', { name: r.name })}
					on:click={() => change(() => del(path(r.id)))}><Icon name="x" size={14} />{$t('office.ext.remove')}</button>
			{/if}
		</div>
	{:else}
		<p class="k-help">{$t('office.ext.none')}</p>
	{/each}
	{#if addable.length}
		<form class="oex-add" on:submit|preventDefault={() => addId && change(() => put(path(addId), {}))}>
			<select class="k-input" bind:value={addId} aria-label={$t('office.ext.title')} disabled={busy}>
				<option value="">{$t('office.ext.pick')}</option>
				{#each addable as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
			</select>
			<button class="ol-btn" disabled={!addId || busy}>{$t('office.ext.add')}</button>
		</form>
	{/if}
	<p class="k-help">{$t('office.ext.help')}</p>
</div>

<style>
	.oex { display: grid; gap: 8px; }
	.oex-row { display: flex; align-items: center; gap: 6px; }
	.oex-name { flex: 1; min-width: 0; display: flex; flex-direction: column; font-size: 14px; color: var(--text-1); overflow-wrap: anywhere; }
	.oex-name small { font-size: 12px; color: var(--text-2); }
	.oex-add { display: flex; gap: 6px; }
	.oex-add select { flex: 1; min-width: 0; }
</style>

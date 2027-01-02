<script lang="ts">
  // A whole conversation, oldest first.
  import { createEventDispatcher, onDestroy } from 'svelte';
  import { createI18n } from '$shared/i18n';
  import { dicts, codeLabel, fmtTime } from './i18n/index.js';
  import { STATUS_HUE, senderOf } from './list';
  import MessageBody from './MessageBody.svelte';
  import type { ExtPageContext } from '$shared/types';

  export let ctx: ExtPageContext;
  export let id: string;

  const dispatch = createEventDispatcher<{ open: string }>();
  const i18n = createI18n({ initial: ctx.locale, dicts, events: ctx.events });
  const t = i18n.t;
  const uiLocale = i18n.locale;
  onDestroy(i18n.destroy);

  let thread: any[] = [];
  let loading = true;
  let error = '';
  $: load(id);

  async function load(threadId: string) {
    loading = true; error = '';
    try {
      const rows = await ctx.rpc('comms.thread', { id: threadId }, () =>
        ctx.fetchJson('/api/dashboard/comms/thread?id=' + encodeURIComponent(threadId)));
      if (threadId === id) thread = rows;
    } catch (e: any) {
      if (threadId === id) error = e.message;
    } finally {
      if (threadId === id) loading = false;
    }
  }
</script>

{#if loading}
  <p class="state" role="status">{$t('thread.loading')}</p>
{:else if error}
  <p class="ol-banner" role="alert">{$t('common.error', { message: error })}</p>
{:else if !thread.length}
  <p class="state">{$t('thread.notfound')}</p>
{:else}
  <h2 title={thread[0].subject}>{thread[0].subject || $t('common.nosubject')}
    <small>{$t(thread.length === 1 ? 'thread.count.one' : 'thread.count.other', { n: thread.length })}</small></h2>
  <ol>
    {#each thread as msg (msg.id)}
      <li class:in={msg.direction === 'inbound'}>
        <div class="who">
          <b>{msg.direction === 'inbound'
            ? $t('common.from', { from: senderOf(msg) || $t('common.unknown') })
            : $t('common.to', { to: msg.recipients_to || $t('common.norecipient') })}</b>
          <span class="ol-chip soft" style="--c: {STATUS_HUE[msg.status] ?? '#94A3B8'}"><i></i>{codeLabel($t, 'status.', msg.status)}</span>
          <time>{fmtTime(msg.sent_at || msg.created_at, $uiLocale)}</time>
          <button type="button" class="ol-clear" on:click={() => dispatch('open', msg.id)}>{$t('thread.open')}</button>
        </div>
        <MessageBody html={msg.body_html} text={msg.body} empty={$t('message.empty')} />
      </li>
    {/each}
  </ol>
{/if}

<style>
  .state { margin: auto; color: var(--text-3); font-size: 13.5px; }
  h2 { flex: none; display: flex; align-items: baseline; gap: 10px; margin: 0; padding: 2px 4px; font: 700 18px/1.3 var(--font-display); color: var(--text-1); }
  h2 small { font: 400 12.5px var(--font-body); color: var(--text-3); white-space: nowrap; }
  ol { flex: 1; min-height: 0; overflow: auto; scrollbar-width: thin; display: flex; flex-direction: column; gap: 10px; margin: 0; padding: 0 2px 0 0; list-style: none; }
  li { flex: none; display: flex; flex-direction: column; gap: 10px; margin-left: 6%; padding: 12px 16px; border-radius: 12px; background: color-mix(in srgb, #34D399 7%, var(--surface-2)); border: 1px solid color-mix(in srgb, #34D399 22%, var(--border)); }
  li.in { margin: 0 6% 0 0; background: color-mix(in srgb, #60A5FA 7%, var(--surface-2)); border-color: color-mix(in srgb, #60A5FA 22%, var(--border)); }
  .who { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 10px; font-size: 12.5px; color: var(--text-2); }
  .who b { min-width: 0; font-weight: 600; font-size: 13.5px; color: var(--text-1); overflow-wrap: anywhere; }
  time { margin-left: auto; white-space: nowrap; }
</style>

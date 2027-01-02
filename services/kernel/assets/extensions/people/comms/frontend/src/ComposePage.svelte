<script lang="ts">
  // /comms/compose — migrated from
  // services/dashboard/src/routes/comms/compose/+page.svelte (Fase 2b).
  import ViewHeader from '$shared/components/ViewHeader.svelte';
  import { onDestroy, onMount } from 'svelte';
  import { createI18n } from '$shared/i18n';
  import { dicts, codeLabel } from './i18n/index.js';
  import { initialSender, senderLabel, senderOptions, type SenderAccount } from './senders';
  import type { ExtPageContext } from '$shared/types';

  export let ctx: ExtPageContext;

  const i18n = createI18n({ initial: ctx.locale, dicts, events: ctx.events });
  const t = i18n.t;
  onDestroy(i18n.destroy);

  const goto = (path: string) => ctx.navigate(path);
  const createComm = (payload: Record<string, unknown>) =>
    ctx.rpc('comms.create', payload, () =>
      ctx.fetchJson('/api/dashboard/comms/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }));

  let accounts: SenderAccount[] = [];
  let accountsError = '';
  let accountId = '';
  $: senders = senderOptions(accounts);

  onMount(async () => {
    try {
      accounts = await ctx.fetchJson('/api/dashboard/comms/accounts');
      // ?account=<id>: the mailbox the person was in when they pressed Compose.
      accountId = initialSender(accounts, new URLSearchParams(window.location.search).get('account') ?? '');
    } catch (e: any) { accountsError = e.message; }
  });

  let channel = 'email';
  let subject = '';
  let recipientsTo = '';
  let recipientsCc = '';
  let body = '';
  let sending = false;
  let error = '';

  async function doCreate() {
    if (!body.trim()) { error = $t('compose.error.body'); return; }
    sending = true; error = '';
    try {
      await createComm({
        channel, subject, body, recipients_to: recipientsTo, recipients_cc: recipientsCc,
        ...(channel === 'email' && accountId ? { account_id: accountId } : {}),
      });
      goto('/comms');
    } catch (e: any) {
      error = e.message;
    } finally { sending = false; }
  }
</script>

<ViewHeader title={$t('compose.title')} sub={$t('compose.sub')} />

<div class="panel anim full-width">
  <button class="editor-back" on:click={() => goto('/comms')}>{$t('nav.backcomms')}</button>

  <div class="compose-row">
    <label>{$t('field.channel')}</label>
    <select class="search-input" bind:value={channel}>
      {#each ['email','whatsapp','mattermost','x','instagram','linkedin'] as ch}
        <option value={ch}>{codeLabel($t, 'channel.', ch)}</option>
      {/each}
    </select>
  </div>

  {#if channel === 'email'}
    <div class="compose-row">
      <label for="compose-from">{$t('field.from')}</label>
      {#if senders.length}
        <select id="compose-from" class="search-input" bind:value={accountId}>
          {#each senders as a (a.id)}<option value={a.id}>{senderLabel(a)}</option>{/each}
        </select>
      {:else if accountsError}
        <div style="color:var(--red);font-size:12px">{$t('common.error', { message: accountsError })}</div>
      {/if}
    </div>
  {/if}

  <div class="compose-row">
    <label>{$t('field.to')}</label>
    <input class="editor-input" bind:value={recipientsTo} placeholder="recipient@example.com" />
  </div>

  <div class="grid-2" style="gap:12px;margin-bottom:14px">
    <div class="compose-row" style="margin-bottom:0">
      <label>{$t('field.cc')}</label>
      <input class="editor-input" bind:value={recipientsCc} placeholder="cc@example.com" />
    </div>
    <div class="compose-row" style="margin-bottom:0">
      <label>{$t('field.subject')}</label>
      <input class="editor-input" bind:value={subject} placeholder={$t('field.subject')} />
    </div>
  </div>

  <div class="compose-row">
    <label>{$t('field.body')}</label>
    <textarea class="editor-textarea" bind:value={body} placeholder={$t('compose.body.placeholder')}></textarea>
  </div>

  {#if error}<div style="color:var(--red);font-size:12px;margin-bottom:10px">{error}</div>{/if}

  <div class="editor-actions">
    <button class="editor-save-btn" on:click={doCreate} disabled={sending}>
      {sending ? $t('compose.creating') : $t('compose.save')}
    </button>
    <button class="compose-btn-cancel" on:click={() => goto('/comms')}>{$t('common.cancel')}</button>
  </div>
</div>

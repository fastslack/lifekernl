<script lang="ts">
  // The fields of a message, shared by a new one and a draft. The text takes
  // whatever height is left, so the page never grows past the window.
  import type { Readable } from 'svelte/store';
  import type { Translate } from '$shared/i18n';
  import { codeLabel } from './i18n/index.js';
  import { senderLabel, senderOptions, type SenderAccount } from './senders';
  import type { Fields } from './fields';

  export let t: Readable<Translate>;
  export let fields: Fields;
  export let accounts: SenderAccount[] = [];
  export let accountsError = '';
  export let channel = 'email';
  export let pickChannel = false;

  const CHANNELS = ['email', 'whatsapp', 'mattermost', 'x', 'instagram', 'linkedin'];
  $: senders = senderOptions(accounts, fields.account_id);
</script>

<div class="mf k-form">
  <div class="mf-grid">
    {#if pickChannel}
      <label><span>{$t('field.channel')}</span>
        <select bind:value={channel}>
          {#each CHANNELS as ch}<option value={ch}>{codeLabel($t, 'channel.', ch)}</option>{/each}
        </select>
      </label>
    {/if}
    {#if channel === 'email'}
      <label for="comm-from"><span>{$t('field.from')}</span>
        {#if accountsError}
          <em role="alert">{$t('common.error', { message: accountsError })}</em>
        {:else}
          <select id="comm-from" bind:value={fields.account_id}>
            {#if !fields.account_id}<option value="">{$t('field.from.default')}</option>{/if}
            {#each senders as a (a.id)}<option value={a.id}>{senderLabel(a)}</option>{/each}
          </select>
        {/if}
      </label>
    {/if}
    <label class:wide={!pickChannel && channel !== 'email'}><span>{$t('field.to')}</span><input id="comm-to" bind:value={fields.recipients_to} placeholder="name@example.com" /></label>
    {#if channel === 'email'}
      <label><span>{$t('field.cc')}</span><input bind:value={fields.recipients_cc} /></label>
      <label><span>{$t('field.bcc')}</span><input bind:value={fields.recipients_bcc} /></label>
    {/if}
    <label class:wide={!pickChannel || channel !== 'email'}><span>{$t('field.subject')}</span><input id="comm-subject" bind:value={fields.subject} /></label>
  </div>
  <textarea id="comm-body" bind:value={fields.body} aria-label={$t('field.body')} placeholder={$t('compose.body.placeholder')}></textarea>
</div>

<style>
  .mf { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; }
  .mf-grid { flex: none; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 12px; }
  label { display: grid; grid-template-columns: 58px minmax(0, 1fr); align-items: center; gap: 8px; min-width: 0; }
  label.wide { grid-column: 1 / -1; }
  label em { font-style: normal; color: #FB7185; font-size: 12.5px; }
  select { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex-wrap: nowrap; }
  textarea { flex: 1; min-height: 90px !important; resize: none !important; padding: 14px 16px !important; font: 400 15.5px/1.6 system-ui, -apple-system, sans-serif !important; }
  @media (max-width: 760px) { .mf-grid { grid-template-columns: minmax(0, 1fr); } }
</style>

<script lang="ts">
  // A new message. Saving it opens the draft, where it can be marked ready and sent.
  import { createEventDispatcher, onDestroy } from 'svelte';
  import { createI18n } from '$shared/i18n';
  import { Btn } from '$shared/components/page/index';
  import { dicts } from './i18n/index.js';
  import { fieldsOf, payloadOf } from './fields';
  import { initialSender, type SenderAccount } from './senders';
  import MessageForm from './MessageForm.svelte';
  import type { ExtPageContext } from '$shared/types';

  export let ctx: ExtPageContext;
  export let accounts: SenderAccount[] = [];
  export let accountsError = '';
  export let dirty = false;

  const dispatch = createEventDispatcher<{ created: string; cancel: void }>();
  const i18n = createI18n({ initial: ctx.locale, dicts, events: ctx.events });
  const t = i18n.t;
  onDestroy(i18n.destroy);

  const create = (payload: Record<string, unknown>) =>
    ctx.rpc('comms.create', payload, () =>
      ctx.fetchJson('/api/dashboard/comms/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }));

  // ?account=<id>: the mailbox the person was in when they pressed Compose.
  const wanted = new URLSearchParams(window.location.search).get('account') ?? '';
  let fields = fieldsOf();
  let channel = 'email';
  let busy = false;
  let error = '';

  $: if (!fields.account_id && accounts.length) fields.account_id = initialSender(accounts, wanted);
  $: dirty = !!(fields.recipients_to || fields.recipients_cc || fields.recipients_bcc || fields.subject || fields.body);

  async function save() {
    if (!fields.body.trim()) { error = $t('compose.error.body'); return; }
    busy = true; error = '';
    try {
      const made = await create({ channel, ...payloadOf(fields, channel) });
      dirty = false;
      dispatch('created', made.id);
    } catch (e: any) {
      error = $t('common.error', { message: e.message });
    } finally { busy = false; }
  }
</script>

<h2>{$t('compose.sub')}</h2>
<MessageForm {t} bind:fields bind:channel {accounts} {accountsError} pickChannel />
<footer>
  <Btn variant="primary" disabled={busy} on:click={save}>{busy ? $t('compose.creating') : $t('compose.save')}</Btn>
  <Btn disabled={busy} on:click={() => dispatch('cancel')}>{$t('common.cancel')}</Btn>
  {#if error}<span role="alert">{error}</span>{/if}
</footer>

<style>
  h2 { flex: none; margin: 0; padding: 9px 13px; border-radius: 11px; font: 700 18px/1.25 var(--font-display); color: var(--text-1); background: linear-gradient(110deg, color-mix(in srgb, #FBBF24 17%, transparent), transparent 75%); border-bottom: 1px solid color-mix(in srgb, #FBBF24 28%, var(--border)); }
  footer { flex: none; display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
  footer span { font-size: 12.5px; color: #FB7185; }
</style>

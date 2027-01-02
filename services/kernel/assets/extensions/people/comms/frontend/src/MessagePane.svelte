<script lang="ts">
  // One message: a form while it can be edited, the message itself otherwise.
  import { createEventDispatcher, onDestroy } from 'svelte';
  import { formatFileSize } from '$shared/utils';
  import { createI18n } from '$shared/i18n';
  import { Btn } from '$shared/components/page/index';
  import { dicts, codeLabel, fmtTime } from './i18n/index.js';
  import { STATUS_HUE, senderOf } from './list';
  import { fieldsOf, payloadOf, sameFields } from './fields';
  import { senderLabel, type SenderAccount } from './senders';
  import MessageForm from './MessageForm.svelte';
  import MessageBody from './MessageBody.svelte';
  import type { ExtPageContext } from '$shared/types';

  export let ctx: ExtPageContext;
  export let id: string;
  export let accounts: SenderAccount[] = [];
  export let accountsError = '';
  /** Unsaved edits, so the page can ask before leaving them. */
  export let dirty = false;

  const dispatch = createEventDispatcher<{ changed: void; thread: string }>();
  const i18n = createI18n({ initial: ctx.locale, dicts, events: ctx.events });
  const t = i18n.t;
  const uiLocale = i18n.locale;

  const json = (url: string, payload: unknown, method: string) =>
    ctx.fetchJson(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  const getDetail = (commId: string) =>
    ctx.rpc('comms.detail', { id: commId }, () => ctx.fetchJson('/api/dashboard/comms/detail?id=' + encodeURIComponent(commId)));
  const update = (payload: Record<string, unknown>) =>
    ctx.rpc('comms.update', payload, () => json('/api/dashboard/comms/update', payload, 'PUT'));
  const send = (commId: string) =>
    ctx.rpc('comms.send', { id: commId }, () => json('/api/dashboard/comms/send', { id: commId }, 'POST'));

  let detail: any = null;
  let loading = true;
  let error = '';
  let fields = fieldsOf();
  let saved = fieldsOf();
  let busy = false;
  let preview = false;
  let note = '';
  let noteErr = false;
  let noteTimer: ReturnType<typeof setTimeout>;
  onDestroy(() => { clearTimeout(noteTimer); i18n.destroy(); });

  $: load(id);
  $: comm = detail?.comm;
  $: attachments = detail?.attachments ?? [];
  $: editable = comm?.status === 'draft' || comm?.status === 'failed';
  $: dirty = editable && !sameFields(fields, saved);
  $: inbound = comm?.direction === 'inbound';
  $: account = accounts.find((a) => a.id === comm?.account_id);
  $: ownAddress = account ? senderLabel(account) : detail?.account?.email ?? (editable || comm?.status === 'ready' ? $t('field.from.default') : '');

  async function load(commId: string) {
    if (detail?.comm?.id !== commId) { loading = true; detail = null; preview = false; say(''); }
    error = '';
    try {
      const d = await getDetail(commId);
      if (commId !== id) return; // another message was opened meanwhile
      detail = d;
      fields = fieldsOf(d.comm);
      saved = fieldsOf(d.comm);
    } catch (e: any) {
      if (commId === id) error = e.message;
    } finally {
      if (commId === id) loading = false;
    }
  }

  function say(text: string, bad = false) {
    clearTimeout(noteTimer);
    note = text; noteErr = bad;
    if (text && !bad) noteTimer = setTimeout(() => (note = ''), 4000);
  }

  async function run(doing: string, done: string, work: () => Promise<unknown>) {
    busy = true; say(doing);
    const at = id;
    try {
      await work();
      if (at === id) { await load(at); say(done); }
    } catch (e: any) {
      if (at === id) say($t('common.error', { message: e.message }), true);
    } finally {
      busy = false;
      dispatch('changed');
    }
  }

  const save = () => run($t('edit.saving'), $t('edit.saved'), () => update({ id, ...payloadOf(fields, comm.channel) }));
  // What is on screen goes along: marking ready must not drop unsaved edits.
  const setStatus = (status: string) => run($t('edit.updating'), $t('edit.updated', { status: codeLabel($t, 'status.', status) }),
    () => update({ id, ...(editable ? payloadOf(fields, comm.channel) : {}), status }));
  const doSend = () => run($t('edit.sending'), $t('edit.sent'), () => send(id));
</script>

{#if loading}
  <p class="state" role="status">{$t('edit.loading')}</p>
{:else if error}
  <p class="ol-banner" role="alert">{$t('common.error', { message: error })}</p>
{:else if comm}
  <header style="--c: {STATUS_HUE[comm.status] ?? '#94A3B8'}">
    <div class="ttl">
      <h2 title={comm.subject}>{comm.subject || $t('common.nosubject')}</h2>
      <p>
        <span class="ol-chip soft" style="--c: {STATUS_HUE[comm.status] ?? '#94A3B8'}"><i></i>{codeLabel($t, 'status.', comm.status)}</span>
        <span>{codeLabel($t, 'channel.', comm.channel)}</span>
        <span>{fmtTime(comm.sent_at || comm.updated_at, $uiLocale)}</span>
        {#if detail.contact}<span>{detail.contact.name}</span>{/if}
        {#if detail.task}<span title={detail.task.title}>{$t('kpi.task')}: {detail.task.title}</span>{/if}
      </p>
    </div>
    {#if editable}
      <div class="ol-seg" role="group" aria-label={$t('field.body')}>
        <button type="button" class:on={!preview} aria-pressed={!preview} on:click={() => (preview = false)}>{$t('edit.tab.edit')}</button>
        <button type="button" class:on={preview} aria-pressed={preview} on:click={() => (preview = true)}>{$t('edit.tab.preview')}</button>
      </div>
    {/if}
  </header>

  {#if comm.status === 'failed' && comm.error_message}<p class="ol-banner" role="alert">{comm.error_message}</p>{/if}

  {#if editable && !preview}
    <MessageForm {t} bind:fields {accounts} {accountsError} channel={comm.channel} />
  {:else}
    <dl>
      <dt>{$t('field.from')}</dt><dd>{(inbound ? senderOf(comm) : ownAddress) || $t('common.unknown')}</dd>
      <dt>{$t('field.to')}</dt><dd>{(editable ? fields.recipients_to : comm.recipients_to) || $t('common.norecipient')}</dd>
      {#if fields.recipients_cc}<dt>{$t('field.cc')}</dt><dd>{fields.recipients_cc}</dd>{/if}
      {#if fields.recipients_bcc}<dt>{$t('field.bcc')}</dt><dd>{fields.recipients_bcc}</dd>{/if}
    </dl>
    <!-- svelte-ignore a11y-no-noninteractive-tabindex -->
    <div class="read" tabindex="0" role="region" aria-label={$t('field.body')}>
      <MessageBody html={comm.body_html} text={fields.body} empty={$t('message.empty')} />
    </div>
  {/if}

  {#if attachments.length}
    <ul class="atts" aria-label={$t('edit.attachments', { n: attachments.length })}>
      {#each attachments as att (att.id)}
        <li><a href="/api/attachments?id={att.id}" target="_blank" rel="noopener" title={att.mime_type}>
          {#if att.mime_type?.startsWith('image/')}<img src="/api/attachments?id={att.id}" alt="" loading="lazy" />{/if}
          <span>{att.filename}</span><small>{formatFileSize(att.size_bytes)}</small>
        </a></li>
      {/each}
    </ul>
  {/if}

  <footer>
    {#if editable}
      <Btn disabled={busy || !dirty} on:click={save}>{$t('edit.save')}</Btn>
      {#if comm.status === 'draft'}
        <Btn variant="primary" disabled={busy} on:click={() => setStatus('ready')}>{$t('edit.markready')}</Btn>
      {:else}
        <Btn disabled={busy} on:click={() => setStatus('draft')}>{$t('edit.backtodraft')}</Btn>
      {/if}
    {:else if comm.status === 'ready'}
      <Btn disabled={busy} on:click={() => setStatus('draft')}>{$t('edit.backtodraft')}</Btn>
      <Btn variant="primary" disabled={busy} on:click={doSend}>{$t('edit.send')}</Btn>
    {/if}
    {#if comm.thread_id && comm.thread_id !== comm.id}
      <Btn on:click={() => dispatch('thread', comm.thread_id)}>{$t('edit.viewthread')}</Btn>
    {/if}
    <span class="note" class:bad={noteErr} role="status">{note || (dirty ? $t('edit.unsaved') : '')}</span>
  </footer>
{/if}

<style>
  .state { margin: auto; color: var(--text-3); font-size: 13.5px; }
  header { flex: none; display: flex; align-items: center; gap: 12px; padding: 9px 13px; border-radius: 11px; background: linear-gradient(110deg, color-mix(in srgb, var(--c) 17%, transparent), transparent 75%); border-bottom: 1px solid color-mix(in srgb, var(--c) 28%, var(--border)); }
  .ttl { flex: 1; min-width: 0; }
  h2 { margin: 0; font: 700 18px/1.25 var(--font-display); color: var(--text-1); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  header p { display: flex; align-items: center; flex-wrap: wrap; gap: 3px 10px; margin: 5px 0 0; font-size: 12.5px; color: var(--text-2); }
  header p span { max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  dl { flex: none; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 3px 12px; margin: 0; padding: 0 4px; font-size: 13.5px; }
  dt { color: var(--text-3); }
  dd { margin: 0; color: var(--text-1); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .read { flex: 1; min-height: 0; overflow: auto; scrollbar-width: thin; padding: 14px 16px; border-radius: 11px; background: color-mix(in srgb, var(--surface-2) 55%, transparent); }
  .read:focus-visible { outline: 2px solid var(--gold); outline-offset: 1px; }
  .atts { flex: none; display: flex; gap: 8px; margin: 0; padding: 0; list-style: none; overflow-x: auto; scrollbar-width: thin; }
  .atts a { display: flex; align-items: center; gap: 8px; height: 38px; padding: 0 10px; border-radius: 9px; background: var(--surface-2); border: 1px solid var(--border-h); color: var(--text-1); font-size: 12.5px; text-decoration: none; white-space: nowrap; }
  .atts img { width: 28px; height: 28px; border-radius: 5px; object-fit: cover; }
  .atts small { color: var(--text-3); }
  footer { flex: none; display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
  footer:not(:has(button)) { display: none; }
  .note { font-size: 12.5px; color: var(--text-2); }
  .note.bad { color: #FB7185; }
</style>

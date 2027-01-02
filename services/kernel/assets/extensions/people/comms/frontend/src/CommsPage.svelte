<script lang="ts">
  /*
    /comms and everything under it that is about messages: the list on the
    left, the open message (or a new one, or a conversation) on the right.
    The page is one window tall; each side scrolls on its own. Root passes the
    part of the URL after /comms, so links to one message keep working.
  */
  import { onDestroy, onMount } from 'svelte';
  import { createI18n } from '$shared/i18n';
  import { confirm } from '$shared/feedback';
  import { PageShell, StatTile, Card, Btn, PALETTE } from '$shared/components/page/index';
  import { dicts, codeLabel, fmtTime } from './i18n/index.js';
  import { STATUS_HUE, hueOf, initials, personName, type Filter } from './list';
  import type { SenderAccount } from './senders';
  import MessagePane from './MessagePane.svelte';
  import ComposePane from './ComposePane.svelte';
  import ThreadPane from './ThreadPane.svelte';
  import type { ExtPageContext } from '$shared/types';

  export let ctx: ExtPageContext;
  export let sub: { name: string; id: string } = { name: 'main', id: '' };

  const i18n = createI18n({ initial: ctx.locale, dicts, events: ctx.events });
  const t = i18n.t;
  const uiLocale = i18n.locale;

  interface Row {
    id: string; channel: string; subject: string; direction: string; status: string;
    recipients_to: string; contact_name: string; updated_at: string; sender?: string;
  }
  const PAGE = 50; // the most the kernel answers at once

  const comms = ctx.getStore('comms') as any;
  /** Read right after an action, so the counts do not wait for the shell's next push. */
  let fresh: any = null;
  $: cm = fresh ?? $comms;
  $: counts = (cm?.byStatus ?? null) as Record<string, number> | null;
  $: total = cm?.kpis?.total as number | undefined;
  $: accountStats = (cm?.accounts ?? []) as any[];

  let filter: Filter = 'draft';
  let q = '';
  let rows: Row[] = [];
  let more = false;
  let loading = true;
  let error = '';
  let ticket = 0;
  let dirty = false;
  /** What /comms itself shows: the first message of the list, until one is picked. */
  let firstId = '';

  let accounts: SenderAccount[] = [];
  let accountsError = '';

  $: openId = sub.name === 'edit' ? sub.id : sub.name === 'main' ? firstId : '';
  $: tileTotal = filter === 'all' ? total : counts?.[filter] ?? (counts ? 0 : undefined);
  $: countLabel = filter === 'accounts' ? accounts.length
    : loading ? '' : q.trim() || tileTotal === undefined || tileTotal <= rows.length ? `${rows.length}${more ? '+' : ''}`
    : $t('list.shown', { n: rows.length, total: tileTotal });

  function fetchRows(offset: number): Promise<Row[]> {
    const p: Record<string, unknown> = { limit: PAGE, offset };
    if (q.trim()) p.q = q.trim();
    if (filter !== 'all') p.status = filter;
    return ctx.rpc('comms.search', p, () =>
      ctx.fetchJson('/api/dashboard/comms/search?' + new URLSearchParams(Object.entries(p).map(([k, v]) => [k, String(v)]))));
  }

  /** Load the list from the top, down to as many rows as were on screen (`keep`). */
  async function load(keep = 0) {
    if (filter === 'accounts') { loading = false; return; }
    const mine = ++ticket;
    if (!keep) { loading = true; rows = []; more = false; }
    error = '';
    try {
      let got: Row[] = [];
      let last = false;
      do {
        const page = await fetchRows(got.length);
        if (mine !== ticket) return;
        const next = merge(got, page);
        last = page.length < PAGE || next.length === got.length;
        got = next;
      } while (!last && got.length < keep);
      rows = got; more = !last;
      if (!keep && !dirty) firstId = got[0]?.id ?? '';
    } catch (e: any) {
      if (mine === ticket) error = e.message;
    } finally {
      if (mine === ticket) loading = false;
    }
  }

  function merge(a: Row[], b: Row[]): Row[] {
    const seen = new Set(a.map((r) => r.id));
    return [...a, ...b.filter((r) => !seen.has(r.id))];
  }

  let loadingMore = false;
  /** Whether the end of the list is on screen. */
  let atEnd = false;
  // The observer only speaks when that changes, so a page that arrives with the
  // end still on screen, or was dropped for a reload, has to ask again here.
  $: if (atEnd && more && !loading && !loadingMore && rows) setTimeout(loadMore, 60); // once the observer has seen the new rows
  async function loadMore() {
    if (loadingMore || loading || !more || !atEnd) return;
    loadingMore = true;
    const mine = ticket;
    try {
      const page = await fetchRows(rows.length);
      if (mine !== ticket) return;
      const next = merge(rows, page);
      more = page.length === PAGE && next.length > rows.length;
      rows = next;
    } catch (e: any) { if (mine === ticket) { error = e.message; more = false; } }
    finally { loadingMore = false; }
  }

  /** Reaching the end of the list loads the next page; the button stays for the keyboard. */
  function onVisible(node: HTMLElement) {
    const seen = new IntersectionObserver((es) => { atEnd = es[es.length - 1]!.isIntersecting; });
    seen.observe(node);
    return { destroy: () => { atEnd = false; seen.disconnect(); } };
  }

  async function leave(): Promise<boolean> {
    if (!dirty) return true;
    const ok = await confirm({ title: $t('discard.title'), body: $t('discard.body'), confirmLabel: $t('discard.ok'), danger: true });
    if (ok) dirty = false;
    return ok;
  }
  async function go(path: string) { if (await leave()) ctx.navigate(path); }

  async function setFilter(f: Filter) {
    // The accounts only replace the list: the open message, edits included, stays.
    if (f === filter || (f !== 'accounts' && !(await leave()))) return;
    filter = f;
    // Back to the list itself, so the first message of the new filter opens.
    if (sub.name !== 'main' && f !== 'accounts') ctx.navigate('/comms');
    void load();
  }

  let searchTimer: ReturnType<typeof setTimeout>;
  function onSearch() { clearTimeout(searchTimer); searchTimer = setTimeout(() => void load(), 250); }

  async function loadAccounts() {
    try { accounts = await ctx.fetchJson('/api/dashboard/comms/accounts'); accountsError = ''; }
    catch (e: any) { accountsError = e.message; }
  }

  // The shell pushes this store when messages change: follow it without losing the place.
  let settled = false;
  const offStore = comms.subscribe(() => { fresh = null; if (settled) void load(Math.max(rows.length, 1)); });
  onMount(async () => { void loadAccounts(); await load(); settled = true; });
  onDestroy(() => { clearTimeout(searchTimer); ticket++; typeof offStore === 'function' ? offStore() : offStore.unsubscribe(); i18n.destroy(); });

  async function refreshCounts() {
    try { fresh = await ctx.fetchJson('/api/channel/comms'); } catch { /* the shell's push still comes */ }
  }
  const refresh = () => { void load(Math.max(rows.length, 1)); void refreshCounts(); };
  function created(id: string) {
    dirty = false; filter = 'draft'; q = '';
    ctx.navigate('/comms/edit/' + id);
    void load();
    void refreshCounts();
  }

  const who = (r: Row) => r.contact_name || personName((r.direction === 'inbound' && r.sender) || r.recipients_to);

  $: TILES = [
    { id: 'all', color: PALETTE.sky, value: total, label: $t('tab.all') },
    { id: 'draft', color: PALETTE.gold, value: counts?.draft, label: $t('kpi.drafts') },
    { id: 'ready', color: PALETTE.cyan, value: counts?.ready, label: $t('tab.ready') },
    { id: 'sent', color: PALETTE.emerald, value: counts?.sent, label: $t('tab.sent') },
    { id: 'failed', color: PALETTE.rose, value: counts?.failed, label: $t('kpi.failed') },
    { id: 'archived', color: PALETTE.slate, value: counts?.archived, label: $t('kpi.archived') },
    { id: 'accounts', color: PALETTE.violet, value: accounts.length, label: $t('tab.accounts') },
  ] as { id: Filter; color: string; value: number | undefined; label: string }[];
  $: listTitle = TILES.find((x) => x.id === filter)?.label ?? '';
  const statOf = (id: string, all: any[]) => all.find((a) => a.id === id) ?? {};
</script>

<div class="cm" class:picked={sub.name !== 'main'}>
  <PageShell title={$t('header.title')} sub={$t('header.sub')} cols="minmax(320px, 32%) minmax(0, 1fr)">
    <svelte:fragment slot="tiles">
      {#each TILES as tile (tile.id)}
        <StatTile clickable on={filter === tile.id} color={tile.color} label={tile.label}
          value={tile.value ?? (tile.id !== 'all' && counts ? 0 : '—')} on:click={() => setFilter(tile.id)} />
      {/each}
    </svelte:fragment>
    <svelte:fragment slot="actions">
      <Btn variant="primary" disabled={sub.name === 'compose'} on:click={() => go('/comms/compose')}>{$t('action.compose')}</Btn>
    </svelte:fragment>

    <Card title={listTitle} count={countLabel} color={TILES.find((x) => x.id === filter)?.color} cls="cm-list">
      <svelte:fragment slot="top">
        {#if filter !== 'accounts'}
          <div class="ol-search search"><span aria-hidden="true">⌕</span>
            <input type="search" bind:value={q} on:input={onSearch} placeholder={$t('search.placeholder')} aria-label={$t('search.placeholder')} /></div>
        {/if}
      </svelte:fragment>

      {#if filter === 'accounts'}
        {#if accountsError}<p class="ol-banner" role="alert">{$t('common.error', { message: accountsError })}</p>
        {:else if !accounts.length}<p class="ol-empty">{$t('empty.accounts')}</p>{/if}
        {#each accounts as a (a.id)}
          {@const s = statOf(a.id, accountStats)}
          <button type="button" class="row" style="--hue: {hueOf(a.email)}" on:click={() => go('/mail?account=' + encodeURIComponent(a.id))}>
            <span class="avatar" aria-hidden="true">{initials(a.label || a.email)}</span>
            <span class="txt"><b>{a.label || a.email}</b><small>{a.email}</small></span>
            <span class="side">
              <em style="--c: {a.status === 'ok' ? PALETTE.emerald : a.status === 'read_only' ? PALETTE.sky : PALETTE.rose}">{$t('account.' + (a.status ?? 'ok'))}</em>
              <small>{$t('account.counts', { sent: s.sent_count ?? 0, drafts: s.draft_count ?? 0 })}</small>
            </span>
          </button>
        {/each}
      {:else if loading}
        {#each Array(8) as _, i}<span class="skel" style="--i: {i}" aria-hidden="true"></span>{/each}
      {:else}
        {#if error}<p class="ol-banner" role="alert">{$t('common.error', { message: error })}</p>{/if}
        {#each rows as r (r.id)}
          <button type="button" class="row" class:on={r.id === openId} aria-current={r.id === openId} style="--hue: {hueOf(who(r))}" on:click={() => r.id !== sub.id && go('/comms/edit/' + r.id)}>
            <span class="avatar" aria-hidden="true">{initials(who(r) || '?')}</span>
            <span class="txt"><b title={r.subject}>{r.subject || $t('common.nosubject')}</b><span class="line"><small>{who(r) || $t('common.norecipient')}</small>
              {#if filter === 'all'}<em style="--c: {STATUS_HUE[r.status] ?? PALETTE.slate}">{codeLabel($t, 'status.', r.status)}</em>
              {:else if r.channel !== 'email'}<em style="--c: {PALETTE.violet}">{codeLabel($t, 'channel.', r.channel)}</em>{/if}
              <time>{fmtTime(r.updated_at, $uiLocale)}</time></span>
            </span>
          </button>
        {:else}
          {#if !error}<p class="ol-empty">{$t(q.trim() ? 'empty.search' : 'empty.list')}</p>{/if}
        {/each}
        {#if more}<button type="button" class="ol-clear more" use:onVisible on:click={loadMore}>{$t('list.more')}</button>{/if}
      {/if}
    </Card>

    <section class="ol-card pane">
      <button type="button" class="ol-clear back" on:click={() => go('/comms')}>{$t('nav.backcomms')}</button>
      {#if sub.name === 'compose'}
        <ComposePane {ctx} {accounts} {accountsError} bind:dirty on:created={(e) => created(e.detail)} on:cancel={() => go('/comms')} />
      {:else if sub.name === 'thread'}
        <ThreadPane {ctx} id={sub.id} on:open={(e) => go('/comms/edit/' + e.detail)} />
      {:else if openId}
        <MessagePane {ctx} id={openId} {accounts} {accountsError} bind:dirty on:changed={refresh} on:thread={(e) => go('/comms/thread/' + e.detail)} />
      {:else}
        <p class="ol-empty none">{loading ? $t('loading.comms') : $t('message.pick')}</p>
      {/if}
    </section>
  </PageShell>
</div>

<style>
  .cm { flex: 1; min-height: 0; height: 100%; display: flex; flex-direction: column; }
  .cm > :global(.ks-page) { flex: 1; }
  .search { flex: none; width: 100%; height: 34px; box-sizing: border-box; }
  .row { flex: none; display: grid; grid-template-columns: 36px minmax(0, 1fr); grid-auto-columns: auto; grid-auto-flow: column; align-items: center; gap: 10px; width: 100%; min-height: 52px; padding: 6px 10px 6px 8px; border: 1px solid transparent; border-radius: 10px; background: none; color: var(--text-1); font: inherit; text-align: left; cursor: pointer; transition: background 150ms ease-out, border-color 150ms ease-out; }
  .row:hover { background: color-mix(in srgb, var(--hue) 7%, transparent); }
  .row.on { background: color-mix(in srgb, var(--hue) 12%, var(--surface-1)); border-color: color-mix(in srgb, var(--hue) 45%, transparent); box-shadow: inset 3px 0 0 var(--hue); }
  .row:focus-visible { outline: 2px solid var(--gold); outline-offset: -2px; }
  .avatar { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 10px; font: 700 13px var(--font-display); color: var(--hue); background: color-mix(in srgb, var(--hue) 16%, transparent); border: 1px solid color-mix(in srgb, var(--hue) 35%, transparent); }
  .txt { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .txt b, .txt small { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .txt b { font-size: 14px; font-weight: 600; }
  .row small { font-size: 12px; color: var(--text-2); }
  .line { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .line small { flex: 1; min-width: 0; }
  time { flex: none; font-size: 11.5px; color: var(--text-3); font-variant-numeric: tabular-nums; }
  .side { display: flex; flex-direction: column; align-items: flex-end; gap: 3px; white-space: nowrap; }
  .side small { font-size: 11.5px; color: var(--text-3); font-variant-numeric: tabular-nums; }
  .row em { font-style: normal; font-size: 11px; font-weight: 600; line-height: 1.5; white-space: nowrap; padding: 0 7px; border-radius: 999px; color: color-mix(in srgb, var(--c) 78%, white); background: color-mix(in srgb, var(--c) 15%, transparent); }
  .more { flex: none; padding: 10px; }
  .skel { flex: none; height: 50px; border-radius: 10px; background: var(--surface-2); animation: cm-wait 1.4s ease-in-out infinite; animation-delay: calc(var(--i) * 90ms); opacity: .7; }
  @keyframes cm-wait { 50% { opacity: .3; } }
  .pane { min-height: 0; overflow: hidden; }
  .none { margin: auto; }
  .back { display: none; align-self: flex-start; padding: 0; }

  /* PageShell stacks its cards and scrolls as a whole below 1100px. Here both
     sides still fit: they stay next to each other, each with its own scroll. */
  @media (max-width: 1100px) {
    .cm > :global(.ks-page.fill) { overflow: hidden; }
    .cm :global(.ks-page .ks-body) { flex: 1; grid-template-columns: minmax(250px, 36%) minmax(0, 1fr) !important; grid-template-rows: minmax(0, 1fr) !important; }
    .cm :global(.cm-list.ks-card) { max-height: none; }
  }
  /* On a phone, one at a time: the list, or what was opened from it. */
  @media (max-width: 760px) {
    .cm :global(.ks-page .ks-body) { grid-template-columns: minmax(0, 1fr) !important; }
    .cm:not(.picked) .pane, .cm.picked :global(.cm-list) { display: none; }
    .back { display: block; }
  }
  @media (prefers-reduced-motion: reduce) { .row { transition: none; } .skel { animation: none; } }
</style>

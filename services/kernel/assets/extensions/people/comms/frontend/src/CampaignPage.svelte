<script lang="ts">
  // /comms/campaign/:id — migrated from
  // services/dashboard/src/routes/comms/campaign/[id]/+page.svelte (Fase 2b).
  // The id comes from the Root sub-router (pathname), not $page.params.
  import { PageShell, StatTile, Card, Btn, PALETTE } from '$shared/components/page/index';
  import { STATUS_HUE } from './list';
  import { onDestroy } from 'svelte';
  import { createI18n } from '$shared/i18n';
  import { dicts, codeLabel, fmtTime } from './i18n/index.js';
  import type { ExtPageContext } from '$shared/types';
  import { jsonApi } from '$shared/api';

  export let ctx: ExtPageContext;
  export let id: string;

  const i18n = createI18n({ initial: ctx.locale, dicts, events: ctx.events });
  const t = i18n.t;
  const uiLocale = i18n.locale;
  onDestroy(i18n.destroy);

  const count = (rs: any[], status: string) => rs.filter((r) => r.status === status).length;
  const goto = (path: string) => ctx.navigate(path);
  const api = jsonApi((p, i) => ctx.fetchRaw(p, i), { statusMessage: () => $t('campaign.notfound'), bodyError: false });

  $: campaignId = id;

  let campaign: any = null;
  let recipients: any[] = [];
  let loading = true;
  let error = '';

  $: if (campaignId) loadCampaign();

  async function loadCampaign() {
    loading = true; error = '';
    try {
      const data = await ctx.rpc('comms.campaign', { id: campaignId }, () =>
        api.getJson('/api/dashboard/comms/campaign?id=' + encodeURIComponent(campaignId))) as any;
      // The operation answers { ...campaign, campaign, recipients } — one row
      // per campaign_recipients entry, each linked to the message it produced
      // (comm_id) once sent.
      campaign = data.campaign;
      recipients = data.recipients ?? [];
    } catch (e: any) { error = e.message; }
    finally { loading = false; }
  }
</script>

<PageShell title={$t('campaign.title')} sub={campaign?.name ?? ''}>
  <svelte:fragment slot="tiles">
    <StatTile color={PALETTE.sky} value={campaign ? recipients.length : '—'} label={$t('campaign.kpi.total')} />
    <StatTile color={PALETTE.emerald} value={campaign ? count(recipients, 'sent') : '—'} label={$t('campaign.kpi.sent')} />
    <StatTile color={PALETTE.rose} value={campaign ? count(recipients, 'failed') : '—'} label={$t('campaign.kpi.failed')} />
    <StatTile color={PALETTE.gold} value={campaign ? count(recipients, 'pending') : '—'} label={$t('campaign.kpi.pending')} />
  </svelte:fragment>
  <svelte:fragment slot="actions"><Btn on:click={() => goto('/comms')}>{$t('nav.back')}</Btn></svelte:fragment>

  <Card title={$t('campaign.recipients')} count={recipients.length}>
    {#if loading}
      <p class="ol-empty" role="status">{$t('campaign.loading')}</p>
    {:else if error}
      <p class="ol-banner" role="alert">{$t('common.error', { message: error })}</p>
    {:else}
      {#each recipients as r}
        <!-- A recipient opens the message it produced, once there is one. -->
        <button type="button" class="ol-row" style="--oc: {STATUS_HUE[r.status] ?? PALETTE.slate}; flex: none" disabled={!r.comm_id} on:click={() => goto('/comms/edit/' + r.comm_id)}>
          <span class="ol-row-txt"><b>{r.name || r.email}</b><small>{[r.name ? r.email : '', r.error_message].filter(Boolean).join(' · ')}</small></span>
          <span class="ol-chip soft" style="--c: {STATUS_HUE[r.status] ?? PALETTE.slate}"><i></i>{codeLabel($t, 'status.', r.status)}</span>
          <small>{fmtTime(r.sent_at ?? r.created_at, $uiLocale)}</small>
        </button>
      {:else}
        <p class="ol-empty">{$t('campaign.empty')}</p>
      {/each}
    {/if}
  </Card>
</PageShell>

<style>
  button:disabled { cursor: default; }
  button > small { font-size: 11.5px; color: var(--text-3); white-space: nowrap; }
</style>

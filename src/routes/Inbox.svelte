<script>
  /* The last alerts sent to you (the database keeps a week), newest first,
   * and team messages. Opening the tab marks them read on this phone.
   * Swipe one left to delete it; Clear all deletes every one (both undoable).
   * Above them, lots a teammate hands you (Transfer): Accept or Decline. */
  import Page from '../ui/Page.svelte';
  import Icon from '../ui/Icon.svelte';
  import { store } from '../lib/store.svelte.js';
  import { router } from '../lib/router.svelte.js';
  import AlertItem from '../ui/AlertItem.svelte';
  import TransferOffer from '../ui/TransferOffer.svelte';
  import { deleteAlertsWithUndo } from '../lib/actions.js';

  const v = $derived(store.view);
  const alerts = $derived(v ? v.alerts.filter(a => !store.hiddenAlerts[a.id]) : []);
  const offers = $derived(v && v.transfers ? v.transfers.in : []);
  function clearAll() {
    const ids = alerts.map(a => a.id);
    deleteAlertsWithUndo(ids, `Cleared ${ids.length} alert${ids.length === 1 ? '' : 's'}`, true);
  }
  const seenBefore = Number(store.deviceSettings.inboxSeen || 0);

  $effect(() => {
    const top = v && v.alerts.length ? v.alerts[0].id : 0;
    if (top > Number(store.deviceSettings.inboxSeen || 0)) store.saveDeviceSettings({ inboxSeen: top });
  });

  /* the same as the phone shows (core/settings.js NOTIFY_TYPES tags) */
  const EMOJI = { available: '🎉', low: '⚠️', backOk: '✅', gone: '❌', failing: '🚨', recovered: '✅', newEvent: '📅', sectorsOpen: '🔓', teamNote: '💬', summary: '📋',
    noTickets: '🎟️', reservedLong: '⌛', takeOff: '🚨', priceAhead: '📉', priceUpdated: '✅', priceUpdateFailed: '⚠️', pricePcOffline: '💤' };
  /* each type's severity: crit (act now), warn (needs you), ok (good news), info */
  const SEV = { failing: 'crit', takeOff: 'crit', low: 'warn', gone: 'warn', noTickets: 'warn', reservedLong: 'warn', priceAhead: 'warn',
    priceUpdateFailed: 'warn', pricePcOffline: 'warn', available: 'ok', backOk: 'ok', recovered: 'ok', priceUpdated: 'ok' };
  const fresh = $derived(alerts.filter(a => a.id > seenBefore).length);
</script>

<Page title="Inbox" subtitle={fresh ? `${fresh} new · alerts sent to you this week` : 'Alerts sent to you this week'} wide>
  {#snippet actions()}
    {#if alerts.length}<button class="btn small clear" onclick={clearAll}>Clear all</button>{/if}
    <button class="icon-btn" onclick={() => router.openSheet({ kind: 'message' })} aria-label="Message the team"><Icon name="send" /></button>
  {/snippet}

  <div class="inbox">
  {#if v && offers.length}
    <section class="offers" aria-label="Lots handed to you">
      <div class="sec-h"><h2>Handed to you</h2><span class="count">{offers.length}</span></div>
      <div class="list">
        {#each offers as o (o.id)}<TransferOffer {o} />{/each}
      </div>
    </section>
  {/if}
  <section class="alerts" aria-label="Alerts">
  {#if !v}
    <div class="skeleton"></div>
  {:else if !alerts.length && offers.length}
    <p class="muted tiny hint">No alerts this week.</p>
  {:else if !alerts.length}
    <div class="empty"><div class="big">📭</div><p>Nothing this week.</p></div>
  {:else}
    <div class="box alist" role="list">
      {#each alerts as a (a.id)}
        <AlertItem {a} emoji={EMOJI[a.type] || '🔔'} sev={SEV[a.type] || 'info'} fresh={a.id > seenBefore} />
      {/each}
    </div>
    <p class="muted tiny hint">Swipe an alert left, or use its ×, to delete it.</p>
  {/if}
  </section>
  </div>
</Page>

<style>
  .inbox { display: grid; gap: var(--sp-5); grid-template-columns: minmax(0, 1fr); align-items: start; max-width: 1200px; }
  /* wide: what is handed to you on the right, beside the alerts */
  @container page (min-width: 880px) { .inbox:has(.offers) { grid-template-columns: minmax(0, 1fr) minmax(320px, 400px); } .offers { order: 2; position: sticky; top: 0; } }
  .list { display: grid; gap: 8px; }
  .alerts { min-width: 0; }
  .clear { margin-right: 4px; }
  .hint { text-align: center; margin-top: 12px; }
</style>

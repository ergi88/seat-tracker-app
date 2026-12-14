<script>
  /* A teammate hands you a lot, or some of its tickets, for good (Transfer,
   * selling for others phase 2): accept it with one of your buying accounts
   * and it is your lot, with its PDFs and its cost, in your totals; or
   * decline it and it stays theirs. In the Inbox, above the alerts. */
  import { store } from '../lib/store.svelte.js';
  import { href } from '../lib/router.svelte.js';
  import { acceptTransfer, declineTransfer } from '../lib/actions.js';
  import { money, plural, when, secText } from '../lib/fmt.js';

  let { o } = $props();
  const v = $derived(store.view);
  const accounts = $derived(v ? v.accounts : []);
  let account = $state('');
  $effect(() => { if (!account && accounts.length) account = accounts[0].id; });
  let busy = $state(false);

  async function accept() {
    busy = true;
    try { await acceptTransfer(o.id, account); store.toast(`${plural(o.tickets, 'ticket')} from ${o.fromName}: yours now, in Inventory`); }
    catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { busy = false; }
  }
  async function decline() {
    if (!confirm(`Decline the ${plural(o.tickets, 'ticket')} ${o.fromName} offers you? They stay theirs.`)) return;
    busy = true;
    try { await declineTransfer(o.id); store.toast(`Declined: ${o.fromName} hears it`); }
    catch (e) { store.toast(e.message, { tone: 'bad' }); } finally { busy = false; }
  }
  const detail = $derived([secText(o.section), o.seats ? `seats ${o.seats.replace(/row /g, 'R').replace(/seat /g, 'S')}` : '',
    Number(o.price) > 0 ? `paid ${money(o.price, o.currency)} each` : ''].filter(Boolean).join(' · '));
</script>

<div class="card">
  <span class="em" aria-hidden="true">🎁</span>
  <div class="grow">
    <span class="top"><b>{o.fromName} hands you {plural(o.tickets, 'ticket')}</b><span class="tiny muted">{when(o.createdAt)}</span></span>
    <span class="msg">{o.eventName}</span>
    {#if detail}<span class="tiny muted">{detail}</span>{/if}
    <span class="tiny muted">Accept it and it is your lot, with its PDFs and its cost, in your totals.</span>
    {#if accounts.length}
      <label class="acc"><span class="tiny muted">Bought on</span>
        <select class="input mini" bind:value={account} disabled={busy} aria-label="Your buying account">
          {#each accounts as a (a.id)}<option value={a.id}>{a.email}</option>{/each}
        </select></label>
    {:else}
      <p class="tiny none">Add a buying account of yours first: <a href={href.accounts()}>Accounts</a>.</p>
    {/if}
    <div class="btns">
      <button class="btn small" onclick={decline} disabled={busy}>Decline</button>
      <button class="btn small primary" onclick={accept} disabled={busy || !account}>{busy ? 'Working…' : 'Accept'}</button>
    </div>
  </div>
</div>

<style>
  .card {
    display: flex; gap: 12px; padding: 12px 14px; border-radius: var(--r-card);
    background: var(--panel); color: var(--ink); box-shadow: inset 3px 0 0 var(--accent), 0 1px 0 var(--line);
  }
  .em { font-size: 22px; line-height: 1.2; }
  .grow { flex: 1; min-width: 0; display: grid; gap: 4px; }
  .top { display: flex; justify-content: space-between; gap: 8px; }
  .msg { font-size: 14px; }
  .acc { display: flex; align-items: center; gap: 8px; margin-top: 4px; }
  .acc select { flex: 1; min-width: 0; }
  .none { margin: 4px 0 0; }
  .btns { display: flex; gap: 8px; justify-content: flex-end; margin-top: 6px; }
</style>

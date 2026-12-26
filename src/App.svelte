<script>
  import { canBadge, setBadge } from './lib/badge.js';
  import { store } from './lib/store.svelte.js';
  import { router } from './lib/router.svelte.js';
  import TabBar from './ui/TabBar.svelte';
  import SideNav from './ui/SideNav.svelte';
  import { media, sheetMode } from './lib/media.svelte.js';
  import Toasts from './ui/Toasts.svelte';
  import VitalBanner from './ui/VitalBanner.svelte';
  import InstallPrompt from './ui/InstallPrompt.svelte';
  import SignIn from './routes/SignIn.svelte';
  import Now from './routes/Now.svelte';
  import Events from './routes/Events.svelte';
  import Event from './routes/Event.svelte';
  import AddRequest from './routes/AddRequest.svelte';
  import MapPage from './routes/MapPage.svelte';
  import Money from './routes/Money.svelte';
  import Inventory from './routes/Inventory.svelte';
  import Tickets from './routes/Tickets.svelte';
  import Inbox from './routes/Inbox.svelte';
  import Settings from './routes/Settings.svelte';
  import DealSheet from './routes/DealSheet.svelte';
  import SectorSheet from './routes/SectorSheet.svelte';
  import MuteSheet from './routes/MuteSheet.svelte';
  import MessageSheet from './routes/MessageSheet.svelte';
  import DeleteRequestSheet from './routes/DeleteRequestSheet.svelte';
  import DeleteListingSheet from './routes/DeleteListingSheet.svelte';
  import Accounts from './routes/Accounts.svelte';
  import VgScans from './routes/VgScans.svelte';
  import AccountSheet from './routes/AccountSheet.svelte';
  import PurchaseSheet from './routes/PurchaseSheet.svelte';
  import NewLotSheet from './routes/NewLotSheet.svelte';
  import QuickLotSheet from './routes/QuickLotSheet.svelte';
  import DepositSheet from './routes/DepositSheet.svelte';
  import HandoverSheet from './routes/HandoverSheet.svelte';
  import TransferSheet from './routes/TransferSheet.svelte';
  import PricesSheet from './routes/PricesSheet.svelte';
  import EventSheet from './routes/EventSheet.svelte';
  import EventImageSheet from './routes/EventImageSheet.svelte';
  import VenueSheet from './routes/VenueSheet.svelte';
  import MergeSheet from './routes/MergeSheet.svelte';
  import FeaturesSheet from './routes/FeaturesSheet.svelte';
  import NameSheet from './routes/NameSheet.svelte';
  import Venues from './routes/Venues.svelte';
  import WhatsNew from './routes/WhatsNew.svelte';
  import PdfTools from './routes/PdfTools.svelte';
  import NotesSheet from './routes/NotesSheet.svelte';
  import NotesButton from './ui/NotesButton.svelte';

  const route = $derived(router.route);
  const sheet = $derived(router.sheet);
  /* the double-sale alarm's strip on top: screens and sheets start under it
   * (they keep the top's safe area in --safe-t, which then is the strip's height) */
  let vitalH = $state(0);
  const top = $derived(vitalH ? vitalH + 'px' : null);

  /* theme: this phone's choice, else the phone's own */
  $effect(() => {
    const t = store.deviceSettings.theme;
    const root = document.documentElement;
    if (t === 'light' || t === 'dark') root.dataset.theme = t; else delete root.dataset.theme;
    const dark = t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#0f1115' : '#f2f3f6');
  });

  /* from 1280px a sheet sits beside the page: the page makes room for it */
  const docked = $derived(!!sheet && media.dock && sheetMode(sheet.kind) === 'dock');
  /* going to another page closes a docked sheet (one over the page can't be left open by accident) */
  let lastRoute = route.name + '/' + route.arg;
  $effect(() => {
    const k = route.name + '/' + route.arg;
    if (k === lastRoute) return;
    lastRoute = k;
    if (router.sheet && sheetMode(router.sheet.kind) === 'dock') router.sheet = null;
  });
  /* the routes with no tab bar on phones (full-screen tools and sub-pages) */
  const bare = $derived(['add', 'map', 'accounts', 'venues'].includes(route.name));

  /* the icon badge counts what needs you, like the extension's toolbar badge */
  $effect(() => {
    const n = store.view ? store.view.attention.length : 0;
    if (!canBadge()) return;
    setBadge(n).catch(() => {});
  });
</script>

{#if !store.ready}
  <div class="boot"></div>
{:else if !store.user}
  <SignIn />
{:else}
  <!-- a button, not a #link: the hash is the route -->
  <button class="skip" type="button" onclick={() => document.getElementById('main')?.focus()}>Skip to content</button>
  <VitalBanner bind:height={vitalH} />
  <div class="navs" style:--safe-t={top}><SideNav /></div>
  <div class="screen" class:docked style:--safe-t={top}>
    {#key route.name + route.arg}
      {#if route.name === 'now'}<Now />
      {:else if route.name === 'events'}<Events />
      {:else if route.name === 'event'}<Event key={route.arg} />
      {:else if route.name === 'add'}<AddRequest eventKey={route.params.event || ''} sec={route.params.sec || ''} qty={route.params.qty || ''} cats={route.params.cats || ''} />
      {:else if route.name === 'map'}<MapPage key={route.arg} view={route.params.view || ''} />
      {:else if route.name === 'inventory'}<Inventory />
      {:else if route.name === 'tickets'}<Tickets status={route.params.status || ''} event={route.params.event || ''} />
      {:else if route.name === 'money'}<Money />
      {:else if route.name === 'inbox'}<Inbox />
      {:else if route.name === 'settings'}<Settings />
      {:else if route.name === 'accounts'}<Accounts />
      {:else if route.name === 'venues'}<Venues />
      {:else if route.name === 'vg'}<VgScans id={route.arg} />
      {:else if route.name === 'whatsnew'}<WhatsNew />
      {:else if route.name === 'pdf'}<PdfTools />
      {/if}
    {/key}
  </div>
  {#if !bare}<TabBar />{/if}
  <!-- the Notes button (docs/plans/whats-new-and-notes.md §6), phones: never over a sheet or the map; the sidebar has Notes from tablets up -->
  {#if !sheet && route.name !== 'map'}<NotesButton tabbar={!bare && route.name !== 'whatsnew'} />{/if}

  {#if sheet}
    <div class="sheets" style:--safe-t={top}>
    {#key sheet}
      {#if sheet.kind === 'request'}<DealSheet requestId={sheet?.id} tab={sheet?.tab} />
      {:else if sheet.kind === 'sector'}<SectorSheet eventKey={sheet?.eventKey} sectorId={sheet?.sectorId} table={sheet?.table} />
      {:else if sheet.kind === 'mute'}<MuteSheet />
      {:else if sheet.kind === 'message'}<MessageSheet eventKey={sheet?.eventKey} section={sheet?.section} to={sheet?.to} />
      {:else if sheet.kind === 'listing'}<DealSheet listingId={sheet?.id} tab={sheet?.tab} />
      {:else if sheet.kind === 'deleteRequest'}<DeleteRequestSheet id={sheet?.id} />
      {:else if sheet.kind === 'deleteListing'}<DeleteListingSheet id={sheet?.id} />
      {:else if sheet.kind === 'account'}<AccountSheet id={sheet?.id} />
      {:else if sheet.kind === 'prices'}<PricesSheet eventKey={sheet?.eventKey} />
      {:else if sheet.kind === 'purchase'}<PurchaseSheet id={sheet?.id} eventKey={sheet?.eventKey} vgEventId={sheet?.vgEventId} requestId={sheet?.requestId} listingId={sheet?.listingId} saleId={sheet?.saleId} ticketId={sheet?.ticketId} />
      {:else if sheet.kind === 'newlot'}<NewLotSheet purchaseId={sheet?.purchaseId} />
      {:else if sheet.kind === 'quicklot'}<QuickLotSheet />
      {:else if sheet.kind === 'event'}<EventSheet eventKey={sheet?.eventKey} from={sheet?.from} purchases={sheet?.purchases} />
      {:else if sheet.kind === 'eventImage'}<EventImageSheet eventKey={sheet?.eventKey} />
      {:else if sheet.kind === 'venue'}<VenueSheet id={sheet?.id} />
      {:else if sheet.kind === 'merge'}<MergeSheet from={sheet?.from} />
      {:else if sheet.kind === 'features'}<FeaturesSheet eventKey={sheet?.eventKey} />
      {:else if sheet.kind === 'name'}<NameSheet eventKey={sheet?.eventKey} market={sheet?.market} label={sheet?.label} />
      {:else if sheet.kind === 'deposit'}<DepositSheet id={sheet?.id} currency={sheet?.currency} saleIds={sheet?.saleIds} />
      {:else if sheet.kind === 'handover'}<HandoverSheet key={sheet?.key} from={sheet?.from} id={sheet?.id} />
      {:else if sheet.kind === 'transfer'}<TransferSheet id={sheet?.id} />
      {:else if sheet.kind === 'notes'}<NotesSheet page={sheet?.page} />
      {/if}
    {/key}
    </div>
  {/if}
{/if}
{#if store.ready && !sheet}<InstallPrompt tabbar={!!store.user && !bare} />{/if}
<Toasts />

<style>
  .boot { height: 100%; background: var(--bg); }
  .screen { position: fixed; inset: 0; left: var(--nav-w); transition: right .26s var(--ease); }
  /* from 1280px: room on the right for the docked sheet */
  @media (min-width: 1280px) { .screen.docked { right: var(--dock-w); } }
  .sheets, .navs { display: contents; }
  .skip { position: fixed; z-index: 70; left: 8px; top: 8px; padding: 10px 14px; border: 0; border-radius: var(--r); background: var(--accent); color: var(--accent-ink); font-weight: 700; transform: translateY(-200%); }
  .skip:focus { transform: none; }
</style>

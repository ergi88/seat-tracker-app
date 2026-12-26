<script>
  /* Requests in one container, rows split by lines (RequestCard). Wide
   * enough (720px of its own, a container query), it is a table: a head
   * strip and one line per request, in the same columns. */
  import RequestCard from './RequestCard.svelte';

  let { list = [], showEvent = false, label = 'Requests' } = $props();
</script>

<div class="reqs box" class:ev={showEvent} role="list" aria-label={label}>
  <div class="head" aria-hidden="true">
    <span>#</span><span>Sector</span><span>Qty</span><span>Status</span><span>Free</span>
    {#if showEvent}<span>Event</span>{/if}<span>Client</span>{#if !showEvent}<span></span>{/if}<span class="r">Profit</span>
  </div>
  {#each list as r (r.id)}<div role="listitem"><RequestCard {r} {showEvent} /></div>{/each}
</div>

<style>
  .reqs {
    container: reqs / inline-size;
    --req-cols: 44px minmax(80px, 1fr) 40px 104px minmax(110px, 1.3fr) minmax(130px, 2fr) minmax(64px, .8fr) minmax(96px, auto);
  }
  .reqs:not(.ev) { --req-cols: 44px minmax(80px, 1fr) 40px 104px minmax(150px, 2fr) minmax(80px, 1fr) 0 minmax(96px, auto); }
  .head { display: none; }
  @container reqs (min-width: 720px) {
    .head {
      display: grid; grid-template-columns: var(--req-cols); column-gap: 8px; align-items: center;
      padding: 8px 14px 8px 18px; background: var(--panel-2);
      font-size: var(--fs-xs); font-weight: 700; letter-spacing: .04em; text-transform: uppercase; color: var(--muted);
    }
    .head .r { text-align: right; }
  }
  /* the head is the box's first child: hidden, the first row has no line on top */
  .reqs > .head + * { border-top: 0; }
  @container reqs (min-width: 720px) { .reqs > .head + * { border-top: 1px solid var(--line); } }
</style>

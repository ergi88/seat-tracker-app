<script>
  /* An event's picture (2026-12-23), filling whatever holds it: the one the
   * team gave it (any picture's web address, fetched as it is, never copied),
   * or its type's own art (lib/eventArt.js). A picture that does not load
   * falls back to the art; onbroken says so (the image sheet warns).
   * Sent with no referrer: many sites refuse pictures shown on other sites. */
  import { artFor } from '../lib/eventArt.js';

  let { url = '', kind = 'other', onbroken = () => {}, onloaded = () => {} } = $props();
  let broken = $state('');
  const src = $derived(url && broken !== url ? url : artFor(kind));

  function failed() {
    if (!url || broken === url) return;
    broken = url;
    onbroken(url);
  }
</script>

<img class="cover" {src} alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" draggable="false"
  onerror={failed} onload={() => { if (url && src === url) onloaded(url); }} />

<style>
  .cover { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; user-select: none; }
</style>

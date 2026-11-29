<script>
  /* An event's name with its date right beside it, on one line:
   * "Albania vs Finland · Tue 06 Oct 20:45" (lib/fmt.js eventDate). A long
   * name is cut with … first, so the date always shows. The weight and
   * size are the parent's; the date is a touch smaller and muted. */
  let { name = '', date = '', title = '' } = $props();
</script>

<span class="evname"><span class="n">{name}</span>{#if date}<span class="d num" title={title || undefined}>· {date}</span>{/if}</span>

<style>
  .evname { display: flex; align-items: baseline; gap: 5px; min-width: 0; max-width: 100%; }
  .n { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .d { flex: none; white-space: nowrap; font-size: .88em; font-weight: 550; color: var(--muted); }
</style>

<script>
  /* A time of day on the 24-hour clock, always (2026-12-11): typed, never
   * the browser's own time picker, which shows AM/PM in some languages.
   * Read by SK.util.readHM, as the extension's popup reads its time boxes:
   * "20:45", "20.45" and "2045" are all "20:45" (a phone's number keys have
   * no colon).
   *
   *   value     "HH:MM", or '' (bindable)
   *   empty     an empty box is allowed and gives '' (an event's "time TBA")
   *   onchange  (value) once what was typed is a time (or allowed empty) */
  import { SK } from '../lib/sk.js';

  let { value = $bindable(''), empty = false, onchange = null } = $props();

  let text = $state('');
  let bad = $state(false);
  /* the box shows the value whenever it changes from outside */
  $effect.pre(() => { text = value || ''; });

  function done(typed) {
    const t = String(typed || '').trim();
    if (t === '' && empty) { bad = false; value = ''; if (onchange) onchange(''); return; }
    const hm = SK.util.readHM(t);
    bad = hm === null;
    if (bad) return;
    value = hm;
    text = hm;
    if (onchange) onchange(hm);
  }
</script>

<input class="input time" class:bad type="text" inputmode="numeric" maxlength="5" autocomplete="off"
  placeholder="HH:MM" title="24-hour clock, e.g. 20:45"
  value={text} oninput={e => (text = e.currentTarget.value)} onchange={e => done(e.currentTarget.value)} />

<style>
  .time { font-variant-numeric: tabular-nums; }
  .time.bad { border-color: var(--bad); }
</style>

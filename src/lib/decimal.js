/* ------------------------------------------------------------------
 * use:decimal — a box for a price, or any number with decimals.
 *
 * Put it on <input type="text" inputmode="decimal">, never type="number":
 * the iPhone's decimal pad (and many keyboards outside the US) has a comma,
 * and a number box reads "12,5" as empty, so the price is lost before any
 * script sees it. A text box keeps it, and this turns the comma into a dot
 * as it is typed (core/profit.js typedNumber, the same one the extension's
 * ui.decimalInput uses). Pasted "1.045,50" or "1,045.50" become "1045.5".
 *
 * It listens in the capture phase, so bind:value, oninput and onchange
 * all read the clean value. Bound values are strings: read them with
 * Number(), as the actions already do.
 * ------------------------------------------------------------------ */
import { SK } from './sk.js';

export function clean(raw, pasted = false) {
  return SK.profit.typedNumber(raw, pasted);
}

export function decimal(node) {
  node.autocomplete = 'off';
  node.spellcheck = false;
  if (!node.getAttribute('inputmode')) node.inputMode = 'decimal';
  const fix = e => {
    const before = node.value;
    const pasted = e.inputType === 'insertFromPaste' || e.inputType === 'insertFromDrop';
    const next = clean(before, pasted);
    if (next === before) return;
    const at = node.selectionStart;
    node.value = next;
    if (!pasted && at !== null && document.activeElement === node) {
      const c = clean(before.slice(0, at)).length;
      node.setSelectionRange(c, c);
    }
  };
  node.addEventListener('input', fix, true);
  return { destroy: () => node.removeEventListener('input', fix, true) };
}

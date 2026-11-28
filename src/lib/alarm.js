/* ------------------------------------------------------------------
 * The double-sale alarm's sound and buzz, while the app is open (the PCs
 * push it to ntfy every minute; this is the phone's own, on top).
 *
 * A browser plays sound only after a tap in the page (an iPhone above
 * all): unlock() on a tap; until then ring() only buzzes. Buzzing works on
 * Android; an iPhone has no vibration for web pages.
 * ------------------------------------------------------------------ */

let ctx = null;

/* sound may play now */
export const soundReady = () => !!ctx && ctx.state === 'running';

/* call from a tap: the sound is allowed from then on -> Promise<boolean> */
export async function unlock() {
  try {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return false;
    if (!ctx) ctx = new AC();
    if (ctx.state !== 'running') await ctx.resume();
    /* a silent blip inside the tap: what an iPhone wants before it lets sound out later */
    const o = ctx.createOscillator(), g = ctx.createGain();
    g.gain.value = 0;
    o.connect(g).connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.01);
  } catch (e) { /* no sound here: the buzz and the banner still come */ }
  return soundReady();
}

/* the alarm: a buzz, and two tones six times over (about a second) -> it sounded */
export function ring() {
  try { navigator.vibrate?.([400, 150, 400, 150, 400]); } catch (e) { /* no vibration here */ }
  if (!soundReady()) return false;
  const t0 = ctx.currentTime + 0.02;
  for (let i = 0; i < 6; i++) {
    const at = t0 + i * 0.18;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square';
    o.frequency.value = i % 2 ? 660 : 990;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.22, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
    o.connect(g).connect(ctx.destination);
    o.start(at);
    o.stop(at + 0.17);
  }
  return true;
}

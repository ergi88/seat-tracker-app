/* ------------------------------------------------------------------
 * Shared tickets: who gets which sold ticket, and who owes whom.
 *
 * Teammates who buy together share some of a lot's tickets (a share: the
 * buyer, then the others, each with how many are theirs). The buyer paid
 * for all of them; the others list them too, on their own accounts.
 *
 *   cost     the shared tickets' cost in lek (each ticket's share of the
 *            lot's Spent: lib/lots.js eachL), split by how many are each
 *            one's: 2 of 4 pay half, whatever sells
 *   sold     in the order they sold (the day, then when it was recorded,
 *            then the sale, then the PDF page), round the members in their
 *            order, the buyer first: the first sold is the buyer's, the
 *            second the next one's... skipping one whose share is full
 *   earned   what each one's sold tickets brought: a sale's lek over its
 *            tickets. Once the payout reached the seller's bank, the lek the
 *            bank credited (final); until then, at today's rate (an estimate).
 *            Sold elsewhere: the lek it brought.
 *   held     the money that came to each: their own sales' payouts (and what
 *            they sold elsewhere), and the buyer paid the whole cost
 *   balance  what each should end with (earned - cost) less what they have
 *            (held - paid): above 0 they get that much, below 0 they owe it
 *
 * Final once every sold ticket's money is final and nothing shared is left
 * to sell (all sold, or the event is over); an estimate until then.
 * Pure: no DOM, no network.
 * ------------------------------------------------------------------ */

const fin = n => Number.isFinite(n);
const pad = n => String(n).padStart(2, '0');
const dayOf = ms => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

/* the members in their order, the buyer first, each once: [{ user, qty }] */
export function membersOf(share) {
  const out = [];
  const seen = new Set();
  const add = (user, qty) => { if (user && !seen.has(user)) { seen.add(user); out.push({ user, qty: Math.max(0, Math.round(Number(qty)) || 0) }); } };
  const list = (share && Array.isArray(share.members)) ? share.members : [];
  const buyer = list.find(m => m && m.user === (share && share.userId));
  add(share && share.userId, buyer ? buyer.qty : 0);
  for (const m of list) if (m) add(m.user, m.qty);
  return out;
}

/* Who gets each sold ticket, buyer first, round the members, skipping a
 * full share; once every share is full (more sold than shared) it goes round
 * them all. sold: in the order they sold -> [userId] */
export function roundRobin(members, n) {
  const got = members.map(() => 0);
  const out = [];
  let at = 0;
  for (let i = 0; i < n; i++) {
    const room = members.some((m, k) => got[k] < m.qty);
    let k = at;
    for (let tries = 0; tries < members.length; tries++) {
      if (!room || got[k] < members[k].qty) break;
      k = (k + 1) % members.length;
    }
    got[k]++;
    out.push(members[k].user);
    at = (k + 1) % members.length;
  }
  return out;
}

/* the order shared tickets sold in */
function soldOrder(a, b) {
  return String(a.day).localeCompare(String(b.day)) || a.time - b.time || String(a.ref).localeCompare(String(b.ref)) ||
    (a.entry.ticket.page ?? 1e9) - (b.entry.ticket.page ?? 1e9) || String(a.entry.ticket.id).localeCompare(String(b.entry.ticket.id));
}

/* What each pays from what each has, the fewest moves: the most owed pays the most due.
 * balances: [{ user, balanceL }] -> [{ from, to, amountL }] (whole lek) */
export function transfersOf(balances) {
  const owe = balances.filter(b => b.balanceL < -0.5).map(b => ({ user: b.user, left: -b.balanceL }));
  const due = balances.filter(b => b.balanceL > 0.5).map(b => ({ user: b.user, left: b.balanceL }));
  const out = [];
  for (const d of due) {
    for (const o of owe) {
      if (d.left < 0.5) break;
      if (o.left < 0.5) continue;
      const amt = Math.min(d.left, o.left);
      d.left -= amt;
      o.left -= amt;
      out.push({ from: o.user, to: d.user, amountL: Math.round(amt) });
    }
  }
  return out.filter(t => t.amountL > 0);
}

/* One share of one lot, worked out.
 *   share  { id, userId (the buyer), members: [{ user, qty }] }
 *   lot    lib/lots.js lot: its tickets (entries with state, sale, other,
 *          reservation, eachL) and other (sold elsewhere, with eachL)
 *   isDeposited(sale): its payout reached the bank (its lek is final)
 *   names  { userId: name }; me: who is looking
 * -> { share, lot, members: [{ user, name, me, buyer, qty, costL, earnedL, heldL, paidL, profitL, balanceL, sold, left }],
 *      tickets: [entry], sold: [{ entry, user, seller, eachL, final }], left, costL, earnedL, missing,
 *      transfers: [{ from, to, amountL, fromName, toName }], status: 'estimate' | 'final' } */
export function splitOf({ share, lot, isDeposited = s => !!(s && s.money && s.money.depositId), names = {}, me = null }) {
  const members = membersOf(share);
  const entries = ((lot && lot.tickets) || []).filter(e => e.ticket && e.ticket.shareId === share.id);
  const total = members.reduce((n, m) => n + m.qty, 0) || entries.length || 1;
  const buyer = share.userId;
  const otherById = Object.fromEntries(((lot && lot.other) || []).map(x => [String(x.id), x]));

  const costL = entries.reduce((n, e) => n + (fin(e.eachL) ? e.eachL : 0), 0);
  const unpriced = entries.filter(e => !fin(e.eachL)).length;

  /* the sold ones, with who sold them, what each brought and when */
  const sold = [];
  for (const e of entries) {
    const confirmed = e.state === 'reserved' && e.reservation && e.reservation.confirmedAt;
    if (e.state !== 'sold' && !confirmed) continue;
    let seller = buyer, eachL = null, final = false, day = '', time = Number(e.ticket.soldAt) || 0, ref = '';
    if (e.other) {
      const x = otherById[String(e.other.id)] || e.other;
      seller = e.other.by || buyer;
      eachL = fin(x.eachL) ? x.eachL : null;
      final = Number(e.other.lek) > 0 || ((e.other.currency || 'ALL') === 'ALL' && Number(e.other.price) > 0);
      day = e.other.on || '';
      time = time || Number(e.other.at) || 0;
      ref = 'o:' + e.other.id;
    } else if (e.sale) {
      const s = e.sale;
      seller = s.userId || buyer;
      const p = s.money && s.money.payoutL;
      eachL = fin(p) && Number(s.tickets) > 0 ? p / Number(s.tickets) : null;
      final = eachL !== null && isDeposited(s);
      day = s.soldOn || '';
      ref = 's:' + s.id;
    } else if (confirmed) {
      seller = e.reservation.userId || buyer;
      day = dayOf(e.reservation.confirmedAt);
      time = time || Number(e.reservation.confirmedAt) || 0;
      ref = 'r:' + e.reservation.id;
    }
    sold.push({ entry: e, seller, eachL, final, day, time, ref });
  }
  sold.sort(soldOrder);
  const owners = roundRobin(members, sold.length);
  sold.forEach((x, i) => { x.user = owners[i]; });

  const left = entries.filter(e => e.state === 'free' || e.state === 'listed' || (e.state === 'reserved' && !(e.reservation && e.reservation.confirmedAt))).length;
  const rows = members.map(m => {
    const mine = sold.filter(x => x.user === m.user);
    const earnedL = mine.reduce((n, x) => n + (x.eachL || 0), 0);
    const heldL = sold.filter(x => x.seller === m.user).reduce((n, x) => n + (x.eachL || 0), 0);
    const cost = costL * m.qty / total;
    const paidL = m.user === buyer ? costL : 0;
    const profitL = earnedL - cost;
    return {
      user: m.user, name: names[m.user] || 'someone', me: m.user === me, buyer: m.user === buyer, qty: m.qty,
      costL: cost, earnedL, heldL, paidL, profitL, balanceL: profitL - (heldL - paidL),
      sold: mine.length, left: Math.max(0, m.qty - mine.length), tickets: mine.map(x => x.entry)
    };
  });
  const nameOf = u => names[u] || 'someone';
  const transfers = transfersOf(rows).map(t => Object.assign(t, { fromName: nameOf(t.from), toName: nameOf(t.to) }));
  const missing = sold.filter(x => x.eachL === null).length;
  const final = !left && !unpriced && sold.every(x => x.final);
  return {
    share, lot, members: rows, tickets: entries, sold, left, costL, unpriced,
    earnedL: sold.reduce((n, x) => n + (x.eachL || 0), 0), missing, transfers,
    status: final ? 'final' : 'estimate'
  };
}

/* the line that says it, for one person: "Aldo owes you 12,400 L",
 * "You owe Aldo 3,000 L", "Even" (fmt: lek -> text) */
export function owesText(split, me, fmt = n => `${Math.round(n)} L`) {
  const lines = split.transfers.filter(t => t.from === me || t.to === me)
    .map(t => (t.to === me ? `${t.fromName} owes you ${fmt(t.amountL)}` : `You owe ${t.toName} ${fmt(t.amountL)}`));
  if (lines.length) return lines.join(' · ');
  if (split.transfers.length) return split.transfers.map(t => `${t.fromName} owes ${t.toName} ${fmt(t.amountL)}`).join(' · ');
  return 'Even';
}

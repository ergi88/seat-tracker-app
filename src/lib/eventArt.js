/* ------------------------------------------------------------------
 * An event's own art (2026-12-23): the picture an event shows when the
 * team has given it none (SK.events imageCheck, events.image_url), or when
 * the one given does not load. One drawing per type (SK.events.KINDS),
 * made here as SVG, 4:3 like the Events cards: nothing to fetch, so it
 * shows offline too. 'other' (and a type not known) is a plain ticket.
 *
 * Each comes as a data: address, so a card shows it the way it shows a
 * picture from the web (one <img>, the same blur and shade over it).
 * ------------------------------------------------------------------ */

const W = 400, H = 300;
const svg = (defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${body}</svg>`;
const lin = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
const rad = (id, stops, cx = .5, cy = .5, r = .5) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
const times = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');

/* a pitch under floodlights: mown stripes, the halfway line and its circle */
const football = () => svg(
  lin('g', [[0, '#1f6b3a'], [1, '#0d3b20']]) + rad('l', [[0, '#fffbe6', .55], [1, '#fffbe6', 0]]),
  `<rect width="${W}" height="${H}" fill="url(#g)"/>`
  + times(8, i => (i % 2 ? `<rect x="${i * 50}" width="50" height="${H}" fill="#000" opacity=".08"/>` : ''))
  + `<g fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="3">
      <rect x="22" y="30" width="356" height="240" rx="2"/><line x1="200" y1="30" x2="200" y2="270"/>
      <circle cx="200" cy="150" r="44"/><rect x="22" y="95" width="48" height="110"/><rect x="330" y="95" width="48" height="110"/></g>
    <circle cx="200" cy="150" r="4" fill="#fff" opacity=".7"/>
    <circle cx="0" cy="0" r="170" fill="url(#l)"/><circle cx="${W}" cy="0" r="170" fill="url(#l)"/>`);

/* a wooden court: the key, the arc, the centre circle */
const basketball = () => svg(
  lin('w', [[0, '#c7792f'], [1, '#7a3f12']]) + rad('s', [[0, '#ffe2b8', .45], [1, '#ffe2b8', 0]]),
  `<rect width="${W}" height="${H}" fill="url(#w)"/>`
  + times(12, i => `<rect y="${i * 25}" width="${W}" height="1.5" fill="#000" opacity=".12"/>`)
  + `<g fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="3">
      <line x1="200" y1="0" x2="200" y2="${H}"/><circle cx="200" cy="150" r="40"/>
      <rect x="0" y="100" width="90" height="100"/><path d="M0 40 A 150 110 0 0 1 0 260"/>
      <rect x="310" y="100" width="90" height="100"/><path d="M400 40 A 150 110 0 0 0 400 260"/></g>
    <circle cx="200" cy="150" r="150" fill="url(#s)"/>`);

/* a running track bending round */
const sport = () => svg(
  lin('t', [[0, '#b2452f'], [1, '#6a2216']]) + lin('f', [[0, '#2f7a45'], [1, '#1c4f2c']]),
  `<rect width="${W}" height="${H}" fill="url(#t)"/>
    <ellipse cx="200" cy="330" rx="330" ry="210" fill="url(#f)"/>
    <g fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="2.5">${times(6, i => `<ellipse cx="200" cy="330" rx="${345 + i * 26}" ry="${225 + i * 26}"/>`)}</g>
    <g fill="#fff" opacity=".7">${times(6, i => `<rect x="${40 + i * 14}" y="${58 - i * 9}" width="8" height="3" transform="rotate(-24 ${40 + i * 14} ${58 - i * 9})"/>`)}</g>`);

/* a stage: beams of light over a crowd */
const concert = () => svg(
  lin('n', [[0, '#2a0b4d'], [.6, '#5b1470'], [1, '#12061f']]) + lin('b', [[0, '#ffd6ff', .55], [1, '#ffd6ff', 0]]) + lin('c', [[0, '#5cd8ff', .45], [1, '#5cd8ff', 0]]),
  `<rect width="${W}" height="${H}" fill="url(#n)"/>
    <polygon points="120,0 150,0 260,260 40,260" fill="url(#b)"/><polygon points="250,0 280,0 360,260 150,260" fill="url(#c)"/>
    <polygon points="190,0 210,0 300,260 100,260" fill="url(#b)" opacity=".6"/>
    ${times(7, i => `<circle cx="${30 + i * 57}" cy="14" r="5" fill="#fff" opacity=".85"/>`)}
    <path d="M0 300 V250 ${times(20, i => `q10 -${18 + (i * 7) % 16} 20 0`)} V300z" fill="#07030d"/>
    ${times(5, i => `<rect x="${55 + i * 70}" y="${222 - (i % 2) * 10}" width="5" height="30" rx="2" fill="#07030d" transform="rotate(${i % 2 ? 12 : -10} ${57 + i * 70} 252)"/>`)}`);

/* an open-air sunset: tents, bunting and a wheel */
const festival = () => svg(
  lin('s', [[0, '#3b1d6e'], [.55, '#e0567a'], [1, '#ffb25c']]) + rad('u', [[0, '#fff1c2'], [1, '#ffb25c', 0]]),
  `<rect width="${W}" height="${H}" fill="url(#s)"/><circle cx="200" cy="230" r="120" fill="url(#u)" opacity=".8"/>
    <g fill="none" stroke="#2a1033" stroke-width="2.5" opacity=".85"><circle cx="300" cy="150" r="62"/>${times(8, i => `<line x1="300" y1="150" x2="${300 + 62 * Math.cos(i * Math.PI / 4)}" y2="${150 + 62 * Math.sin(i * Math.PI / 4)}"/>`)}</g>
    <path d="M0 40 Q100 80 200 40 T400 40" fill="none" stroke="#2a1033" stroke-width="1.5" opacity=".7"/>
    ${times(10, i => `<polygon points="${10 + i * 40},${46 + Math.sin(i) * 6} ${30 + i * 40},${46 + Math.sin(i) * 6} ${20 + i * 40},${66 + Math.sin(i) * 6}" fill="${['#ffd35c', '#5ce1e6', '#ff7aa8'][i % 3]}" opacity=".9"/>`)}
    <path d="M0 300 V250 L50 205 L100 250 L140 215 L180 250 L240 195 L300 250 V300z" fill="#2a1033"/>
    <path d="M0 300 V270 H400 V300z" fill="#1a0a22"/>`);

/* the curtain open on a lit stage */
const theatre = () => svg(
  lin('d', [[0, '#1a0a0c'], [1, '#050203']]) + lin('r', [[0, '#a3162a'], [.5, '#d23246'], [1, '#7a0e1d']], 1, 0) + rad('p', [[0, '#fff3d6', .7], [1, '#fff3d6', 0]]),
  `<rect width="${W}" height="${H}" fill="url(#d)"/><ellipse cx="200" cy="255" rx="130" ry="38" fill="url(#p)"/>
    <polygon points="200,20 120,255 280,255" fill="#fff3d6" opacity=".1"/>
    <path d="M0 0 H150 Q120 140 70 300 H0z" fill="url(#r)"/><path d="M400 0 H250 Q280 140 330 300 H400z" fill="url(#r)"/>
    ${times(4, i => `<path d="M${18 + i * 30} 0 Q${10 + i * 22} 150 ${i * 14} 300" stroke="#000" stroke-opacity=".25" stroke-width="2" fill="none"/><path d="M${382 - i * 30} 0 Q${390 - i * 22} 150 ${400 - i * 14} 300" stroke="#000" stroke-opacity=".25" stroke-width="2" fill="none"/>`)}
    <path d="M0 0 H400 V34 Q300 54 200 34 Q100 54 0 34z" fill="#7a0e1d"/>`);

/* nothing known: a plain ticket */
const other = () => svg(
  lin('o', [[0, '#2b3445'], [1, '#141922']]) + lin('k', [[0, '#3f4b63'], [1, '#2a3346']], 1, 1),
  `<rect width="${W}" height="${H}" fill="url(#o)"/>
    <g transform="rotate(-8 200 150)">
      <path d="M95 95 H305 a14 14 0 0 0 14 14 V135 a15 15 0 0 0 0 30 V191 a14 14 0 0 0 -14 14 H95 a14 14 0 0 0 -14 -14 V165 a15 15 0 0 0 0 -30 V109 a14 14 0 0 0 14 -14z" fill="url(#k)" stroke="#8fa0bf" stroke-opacity=".6" stroke-width="2"/>
      <line x1="250" y1="104" x2="250" y2="196" stroke="#8fa0bf" stroke-opacity=".55" stroke-width="2" stroke-dasharray="6 6"/>
      <rect x="112" y="128" width="110" height="10" rx="5" fill="#8fa0bf" opacity=".55"/><rect x="112" y="148" width="80" height="8" rx="4" fill="#8fa0bf" opacity=".35"/>
      <rect x="112" y="164" width="96" height="8" rx="4" fill="#8fa0bf" opacity=".35"/><circle cx="280" cy="150" r="13" fill="none" stroke="#8fa0bf" stroke-opacity=".55" stroke-width="2"/></g>`);

const ART = { football, basketball, sport, concert, festival, theatre, other };
export const ART_KINDS = Object.keys(ART);
const made = {};

/* the type's art as a data: address (made once a type) */
export function artFor(kind) {
  const k = ART[kind] ? kind : 'other';
  return made[k] || (made[k] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ART[k]()));
}

/* what an event shows: its own picture, else its type's art */
export const coverOf = ev => (ev && ev.imageUrl) || artFor(ev && ev.kind);

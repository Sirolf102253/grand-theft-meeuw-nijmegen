// Rich and poor neighbourhoods, from CBS figures per buurt (data/welvaart.json, made by tools/welvaart.py).
// The score runs from 0 (poorest) through 0.5 (like the Netherlands as a whole) to 1 (richest). It sets shop prices,
// what lies on the street, how quickly the neighbours call the police, and the tips of taxi customers.
// No browser needed: tested in tools/welvaart.test.mjs.

export const WELVAART_FILE = 'welvaart.json';
export const areaKey = (area) => (area ? `${area.g}|${area.n}` : '');

// five steps, with a short name and a colour for the map
export const TIERS = [
  { id: 'arm', max: 0.3, name: 'arme buurt', icon: '🥫', color: '#d2553f' },
  { id: 'krap', max: 0.45, name: 'volksbuurt', icon: '🛒', color: '#e59a3b' },
  { id: 'gewoon', max: 0.6, name: 'gewone buurt', icon: '🏘️', color: '#d8cf5a' },
  { id: 'welgesteld', max: 0.75, name: 'welgestelde buurt', icon: '🌷', color: '#7cc46a' },
  { id: 'rijk', max: Infinity, name: 'rijke buurt', icon: '💎', color: '#3fa7a0' },
];
export const tier = (s) => (typeof s === 'number' && Number.isFinite(s) ? TIERS.find(t => s < t.max) : null);

// shops ask what the street can bear: 20% off in the poorest buurt, 30% on top in the richest, in steps of 5%
export function priceFactor(s) {
  if (typeof s !== 'number' || !Number.isFinite(s)) return 1;
  return Math.round((0.8 + 0.5 * Math.min(1, Math.max(0, s))) * 20) / 20;
}
export const localPrice = (price, s) => Math.max(1, Math.round(price * priceFactor(s)));
export const priceNote = (s) => {
  const f = priceFactor(s);
  return f === 1 ? 'gewone prijzen' : f < 1 ? `${Math.round((1 - f) * 100)}% goedkoper dan gemiddeld` : `${Math.round((f - 1) * 100)}% duurder dan gemiddeld`;
};

// rich neighbours phone the police sooner; in a poor buurt people look the other way a bit more often
export function heatFactor(s) {
  if (typeof s !== 'number' || !Number.isFinite(s)) return 1;
  return Math.round((0.8 + 0.5 * Math.min(1, Math.max(0, s))) * 100) / 100;
}
// customers going to a rich buurt tip better
export const tipFactor = (s) => (typeof s === 'number' && Number.isFinite(s) ? Math.round((0.5 + 1.5 * Math.min(1, Math.max(0, s))) * 100) / 100 : 1);

// a line about a buurt: "WOZ € 613.000 · inkomen € 42.900 per inwoner · 14% corporatiewoningen"
const euro = (v) => '€ ' + Math.round(v).toLocaleString('nl-NL');
export function describe(d) {
  if (!d) return '';
  const parts = [];
  if (d.woz) parts.push(`gem. WOZ ${euro(d.woz)}`);
  if (d.ink) parts.push(`inkomen ${euro(d.ink)} per inwoner`);
  if (typeof d.laag === 'number') parts.push(`${d.laag.toLocaleString('nl-NL')}% huishoudens met laag inkomen`);
  if (typeof d.corp === 'number') parts.push(`${d.corp}% corporatiewoningen`);
  return parts.join(' · ');
}

// ---------------------------------------------------------- the street
// what lies on the pavement, by type: the first five in poorer buurten, the others in richer ones
export const STREET = ['zwerfafval', 'vuilniszakken', 'winkelwagen', 'beklad kastje', 'bankstel bij het grofvuil', 'heg', 'bloembak', 'sierlantaarn', 'laadpaal'];
export const STREET_POOR = [0, 0, 1, 1, 1, 3, 3, 2, 4];
export const STREET_RICH = [5, 5, 5, 6, 6, 7, 8];
// how much: none from the middle, rising towards both ends
export const poorness = (s) => Math.min(1, Math.max(0, (0.45 - s) / 0.3));
export const richness = (s) => Math.min(1, Math.max(0, (s - 0.6) / 0.3));
// one spot along a street, with two random numbers 0..1: the type to put there, or -1
export function streetPick(s, r1, r2) {
  if (typeof s !== 'number' || !Number.isFinite(s)) return -1;
  const poor = poorness(s), rich = richness(s);
  if (poor > 0 && r1 < poor * 0.65) return STREET_POOR[Math.floor(r2 * STREET_POOR.length) % STREET_POOR.length];
  if (rich > 0 && r1 < rich * 0.55) return STREET_RICH[Math.floor(r2 * STREET_RICH.length) % STREET_RICH.length];
  return -1;
}
// the same spot always gets the same numbers
export function spotRandom(x, z, k = 0) {
  const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453;
  return v - Math.floor(v);
}

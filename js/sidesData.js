// Side activities and secrets: cafés, darts, the hairdresser, property, the falconer and what hides in the city.
// No Three.js here, so it can be tested.
export const BARS = new Set(['pub', 'bar', 'cafe', 'nightclub', 'biergarten']);
export const TOASTS = ['“Op Nimwegen!”', '“Proost jong, op de meeuwen!”', '“Eén is geen.”', '“Hij is van ’t vat, dus van ons.”', '“Op de buurvrouw d’r huulbessem!”'];
// where you wake up after one too many
export const WAKE = [
  { x: 11380, z: 10190, n: 'Je wordt wakker in het Kronenburgerpark. Een eend zit op je borst.' },
  { x: 9870, z: 12450, n: 'Je wordt wakker op de middenstip van het Goffertpark. Er staat een elftal om je heen.' },
  { x: 12280, z: 10085, n: 'Je wordt wakker op het Valkhof, in een gordijn. Je bent blijkbaar tot keizer gekroond.' },
  { x: 11330, z: 10400, n: 'Je wordt wakker op het station. Je hebt een enkeltje Arnhem in je hand. Verscheuren die handel.' },
  { x: 11310, z: 8180, n: 'Je wordt wakker in Lent. Je weet niet hoe je de brug over bent gekomen.' },
];
export const HAIRS = [['Kort en netjes', 'kort'], ['Lang', 'lang'], ['Krullen', 'krullen'], ['Paardenstaart', 'ponytail'], ['Kaal, lekker fris', 'kaal']];
export const DYES = [['Bruin', '#2a1d14'], ['Blond', '#d8b45c'], ['Meeuwengrijs', '#d7d7d7'], ['NEC-rood', '#c8102e'], ['Waalblauw', '#28a0d8'], ['Bosgroen', '#2f8a3c']];
export const CUT = 15, DYE = 20;

// ---------------------------------------------------------------- darts
const RING = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
// x to the right and y up, 1 is the outside of the double ring
export function dartScore(x, y) {
  const r = Math.hypot(x, y);
  if (r > 1) return 0; if (r < 0.04) return 50; if (r < 0.095) return 25;
  const n = RING[Math.floor((((Math.atan2(x, y) / (Math.PI * 2)) * 20 + 0.5) + 20) % 20)];
  return n * (r > 0.95 ? 2 : r > 0.58 && r < 0.63 ? 3 : 1);
}
// Ome Gerrit is not bad, but he has had a few himself
export function gerritThrow(rnd = Math.random) { const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.42; return [Math.cos(a) * r, 0.6 + Math.sin(a) * r]; }
export const DART_STAKE = 20, DART_ROUNDS = 3;
export const GERRIT = ['“Zuiver gooien, jong. Zuiver!”', '“Die bull? Dat was m’n warmloper.”', '“Ik gooi al veertig jaar en nog nooit nuchter.”', '“Hé, ge staat over de lijn!”'];

// ---------------------------------------------------------------- property: made-up places that earn while you are away
export const HOMES = [
  { id: 'frikandel', name: 'Frietpaleis De Gulden Frikandel', x: 11905, z: 10425, price: 900, rate: 3 },
  { id: 'stalling', name: 'Fietsenstalling Zonder Slot', x: 11360, z: 10420, price: 1400, rate: 4.5 },
  { id: 'wasserette', name: 'Wasserette Het Rode Sokje', x: 11700, z: 11120, price: 1900, rate: 6 },
  { id: 'kapsalon', name: 'Kapsalon De Scheve Scheiding', x: 12750, z: 11100, price: 2400, rate: 7.5 },
  { id: 'camping', name: 'Camping De Natte Slaapzak', x: 15900, z: 9700, price: 3200, rate: 10 },
  { id: 'disco', name: 'Discotheek De Kelder', x: 11690, z: 10230, price: 4500, rate: 14 },
  { id: 'rondvaart', name: 'Rederij De Zeezieke Zwaan', x: 12200, z: 9930, price: 6000, rate: 18 },
  { id: 'villa', name: 'Villa Meeuwenlust', x: 10250, z: 12050, price: 9000, rate: 26 },
];
export const INCOME_HOURS = 6;                            // the till is full after six hours
// euros in the till; `since` and `now` in milliseconds of real time
export function till(home, since, now) { return Math.floor(home.rate * Math.max(0, Math.min(INCOME_HOURS * 60, (now - since) / 60000))); }

// ---------------------------------------------------------------- the falconer
export const POOPS = 3, POOP_WINDOW = 60, HUNT = 40, HUNT_PAY = 120;

// ---------------------------------------------------------------- secrets
export const between = (h, a, b) => a <= b ? h >= a && h < b : h >= a || h < b;
export const KAREL = { x: 12290, z: 10082, from: 23, to: 1.5, pay: 800 };
export const KAREL_LINES = ['“Ik bouwde hier een palts. Gij bouwdet er een parkeergarage naast.”', '“Achthonderd! Mooi jaar. Goed feestje ook.”', '“Waar is mijn olifant? Ik had een olifant.”', '“Zeg niet tegen Aken dat ik hier ben.”'];
export const MOENEN = { x: 11752, z: 10098, from: 22, to: 5, stake: 50 };
export const MOENEN_WIN = ['“Bah! Ge hebt geluk, sterveling.”', '“Uw ziel is van u. Voor nu.”'];
export const MOENEN_LOSE = ['“Hahaha! Mariken trapte er ook in.”', '“Dank u. Zeven jaar rente erbij.”'];
export const UFO = { x: 16300, z: 9700, from: 23, to: 4.5 };
export const BUNKER = { x: 11547.1, z: 8948, room: 620, w: 7, d: 9, h: 4.2, pay: 1000 };
export const GULLS = ['“Kolonel Krijs, de frietkaart is bijgewerkt!”', '“Fase één: alle terrasparasols uitschakelen.”', '“Geen mens weet hiervan. Wacht. Wie is dat?”'];
export const SECRETS = ['karel', 'moenen', 'ufo', 'bunker'];

export function readSides(raw) {
  const out = { homes: {}, hair: null, eggs: {}, darts: 0 }, num = (v) => Number.isFinite(v) && v > 0;
  for (const h of HOMES) if (num(raw?.homes?.[h.id])) out.homes[h.id] = Math.min(raw.homes[h.id], 1e14);
  for (const s of SECRETS) if (raw?.eggs?.[s] === true) out.eggs[s] = true;
  const h = raw?.hair;
  if (h && HAIRS.some(q => q[1] === h.style) && (h.color === null || DYES.some(q => q[1] === h.color))) out.hair = { style: h.style, color: h.color };
  if (num(raw?.darts)) out.darts = Math.min(Math.floor(raw.darts), 1e6);
  return out;
}

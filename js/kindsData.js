// Odd vehicles: what they are, where they stand and what you earn with them. No Three.js here, so it can be tested.
// `base` is the vehicle that does the driving (the bicycle or the car); v and boost are top speeds in m/s.
export const KINDS = {
  bierfiets: { id: 'bierfiets', base: 'bike', name: 'Bierfiets', icon: '🍻', v: 4.6, boost: 7.4, steer: 0.55, lean: 0, steady: true, seat: [0, 0.35, 1.75], cam: { dist: 9, height: 3.6, look: 1.6 }, take: 'Bierfiets gekaapt, inclusief vrijgezellenfeest. Fietsen maar: ze betalen per meter!' },
  bakfiets: { id: 'bakfiets', base: 'bike', name: 'Bakfiets', icon: '🧺', v: 6.4, boost: 10.5, steer: 0.75, lean: 0.4, seat: [0, 0.25, -0.12], cam: { dist: 6, height: 2.5, look: 1.4 }, take: 'Bakfiets geleend. Er zitten nog twee kinderen in. Oeps.' },
  scootmobiel: { id: 'scootmobiel', base: 'bike', name: 'Scootmobiel', icon: '🦼', v: 5, boost: 15, steer: 1.1, lean: 0, steady: true, still: true, seat: [0, -0.02, -0.22], cam: { dist: 5.5, height: 2.3, look: 1.4 }, take: 'Scootmobiel, opgevoerd door een neef uit Hatert. Shift voor de volle 54.' },
  ijscokar: { id: 'ijscokar', base: 'car', name: 'IJscokar', icon: '🍦', v: 17, boost: 25, cam: { dist: 10, height: 4.2, look: 1.8 }, take: 'De ijscokar is van jou. Zet hem stil waar volk loopt en verkoop!' },
  vuilniswagen: { id: 'vuilniswagen', base: 'car', name: 'Vuilniswagen', icon: '🚛', v: 18, boost: 26, tough: 0.25, cam: { dist: 14, height: 5.6, look: 2.2 }, take: 'Vuilniswagen gestart. Er ligt genoeg grofvuil in de stad.' },
};
// where they stand; the game moves them to the edge of the nearest street or path
export const KIND_SPOTS = [
  { kind: 'bierfiets', x: 11835, z: 10105, n: 'de Grote Markt' }, { kind: 'bierfiets', x: 12044, z: 9893, n: 'de Waalkade' },
  { kind: 'bakfiets', x: 12700, z: 11050, n: 'Oost' }, { kind: 'bakfiets', x: 11300, z: 8150, n: 'Lent' }, { kind: 'bakfiets', x: 11650, z: 11050, n: 'Bottendaal' },
  { kind: 'scootmobiel', x: 11800, z: 12838, n: 'het Radboudumc' }, { kind: 'scootmobiel', x: 8650, z: 13350, n: 'Dukenburg' }, { kind: 'scootmobiel', x: 11920, z: 10420, n: 'Plein 1944' },
  { kind: 'ijscokar', x: 12150, z: 10060, n: 'het Valkhof' }, { kind: 'ijscokar', x: 9960, z: 12330, n: 'het Goffertpark' },
  { kind: 'vuilniswagen', x: 10050, z: 10450, n: 'West' }, { kind: 'vuilniswagen', x: 11150, z: 11950, n: 'de Hatertseweg' },
];

export const BEER_LINES = ['“Nog één keer! We gaan nog niet naar huis!”', '“Chauffeur, harder! Mijn glas staat stil!”', '“Wie van jullie trapt er eigenlijk?”', '“Zijn we al in Arnhem?” “Nee gelukkig niet!”', '“De bruidegom moet plassen!”', '“Olé olé, rood groen zwart olé!”'];
export const BEER_STEP = 120;                             // metres per round of tips
export const beerPay = (rounds) => 12 + Math.min(18, rounds * 2);

// an ice cream costs more on a sunny day, and nobody wants one in the frost
export function icePrice(weather, frost = false) { return frost ? 0 : { zon: 5, bewolkt: 3, regen: 1 }[weather] ?? 3; }
export const ICE_LINES = ['“Doe mij een bolletje Waalkant.”', '“Met slagroom. En snel een bietje, jong.”', '“Vijf euro? Voor één bol? Vooruit dan.”', '“Hebben jullie ook discodipsmaak?”', '“Een oubliehoorn graag, want ik ben jarig.”'];

export const JUNK = ['een bankstel met verleden', 'een kapotte wasmachine', 'veertien pizzadozen', 'een halve fiets', 'een kerstboom van vorig jaar', 'een matras waar je niks over wilt weten', 'een piano zonder toetsen', 'een zak vol lege flesjes'];
export const JUNK_PAY = 35, JUNK_BONUS = 90, JUNK_COUNT = 5;

export const KID_LINES = ['“Zijn we er al?”', '“Ik moet plassen!”', '“Mama fietst harder!”', '“Mag het toeteren?”', '“Hij zit aan mij!”'];
// paid by distance, minus something for every second over a gentle pace
export const kidsPay = (dist, t) => Math.max(30, Math.round((40 + dist / 9 - Math.max(0, t - dist / 5) * 0.6) / 5) * 5);

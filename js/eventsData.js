// City events: every other day something happens in Nijmegen. No Three.js here, so it can be tested.
export const EVENTS = {
  vierdaagse: { name: 'Dag van Gladiolen', icon: '🌸', agenda: 'De wandelaars komen over de Via Gladiola binnen, ’s avonds muziek op de Waalkade.', start: 'Dag van Gladiolen! Loop mee over de Via Gladiola (Sint Annastraat) en haal je kruisje. Vanaf 16 uur muziek op de Waalkade.' },
  arnhem: { name: 'Arnhem op bezoek', icon: '🟡', agenda: 'Zes Arnhemmers zijn in de binnenstad gesignaleerd. Wegjagen mag.', start: 'Alarm! Zes Arnhemmers in de binnenstad. Zoek ze op de kaart (🟡) en jaag ze weg.' },
  hoogwater: { name: 'Hoogwater', icon: '🌊', agenda: 'De Waal staat hoog: uiterwaarden en Waalkade blank. Varen kan overal.', start: 'Hoogwater! De Waalkade en de uiterwaarden staan blank. Help met zandzakken in de Benedenstad, of pak een boot.' },
  vorst: { name: 'Winterdag', icon: '❄️', agenda: 'Sneeuw in de stad en ijs op de Spiegelwaal. Schaatsen mee.', start: 'Het vriest dat het kraakt! Er ligt sneeuw, en op de Spiegelwaal kun je schaatsen.' },
};
export const ORDER = ['vierdaagse', 'arnhem', 'hoogwater', 'vorst'];
export function eventOn(day) { return day >= 2 && day % 2 === 0 ? ORDER[(day / 2 - 1) % ORDER.length] : null; }
export function agenda(day) {
  const line = (d, when) => { const e = EVENTS[eventOn(d)]; return e ? `${when}: ${e.icon} ${e.name}. ${e.agenda}` : null; };
  return line(day, 'Vandaag') || line(day + 1, 'Morgen') || 'Niks op de agenda';
}

// ---------------------------------------------------------------- lines on the ground
// the Via Gladiola, from the south to the finish at Keizer Karelplein
export const GLADIOLA = [[11308.7, 13219.6], [11358.1, 12856.6], [11397.4, 12534.8], [11436.8, 12226.4], [11473, 11970.3], [11499.4, 11794.3], [11532.1, 11515.9], [11565.2, 11304.3], [11584.8, 11137.3], [11611, 10936.9], [11610.6, 10870.1]];
export const MARCH = 600, MARCH_PAY = 250, MARCH_HOURS = [8, 20], PARTY_HOURS = [16, 24];
export const STAGE = { x: 11998, z: 9884 };
export function lineLength(pts) { let n = 0; for (let k = 1; k < pts.length; k++) n += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); return n; }
export function lineAt(pts, s, out = {}) {
  for (let k = 1; k < pts.length; k++) {
    const [ax, az] = pts[k - 1], [bx, bz] = pts[k], l = Math.hypot(bx - ax, bz - az);
    if (s <= l || k === pts.length - 1) { const f = Math.max(0, Math.min(1, s / l)); out.x = ax + (bx - ax) * f; out.z = az + (bz - az) * f; out.dx = (bx - ax) / l; out.dz = (bz - az) / l; return out; }
    s -= l;
  }
  return out;
}
export function lineNearest(pts, x, z) {
  let best = { d: Infinity, s: 0 }, s0 = 0;
  for (let k = 1; k < pts.length; k++) {
    const [ax, az] = pts[k - 1], [bx, bz] = pts[k], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz), f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (l * l))), d = Math.hypot(ax + dx * f - x, az + dz * f - z);
    if (d < best.d) best = { d, s: s0 + l * f };
    s0 += l;
  }
  return best;
}
export const CHEERS = ['“Kom op jongen, nog een klein stukje!”', '“Hedde blaren? Mooi, dan leef je nog!”', '“Hup hup hup! Hier, een halve komkommer.”', '“Ge ziet er slecht uit, maar ge loopt goed!”', '“Dat is ’m! Die van die meeuwen!”'];

// ---------------------------------------------------------------- Arnhem
export const FANS = [[11813, 10135, 'de Grote Markt'], [11905, 10425, 'Plein 1944'], [12290, 10110, 'het Valkhof'], [11330, 10350, 'het station'], [11620, 10780, 'het Keizer Karelplein'], [12060, 10330, 'het Koningsplein']];
export const FAN_PAY = 40, FAN_BONUS = 250;
export const FAN_LINES = ['“Mooie stad. Bijna Arnhem!”', '“Wij hebben tenminste een échte heuvel.”', '“Weet jij waar de Korenmarkt is?”', '“Is dit nou die Waalbrug? Die van ons is langer.”', '“Waar is hier de Rijn? O. Is dit de Waal?”'];
export const FAN_STUBBORN = ['“Ho, ho, ik heb hier een kaartje voor!”', '“Eerst mijn biertje op.”', '“En wie ben jij dan? De burgemeester?”'];
export const FAN_RUN = ['“Oké, oké! Ik ga al! Waar is de trein?”', '“Mam! Ze doen weer lelijk in Nijmegen!”', '“Ik wou tóch al gaan!”'];

// ---------------------------------------------------------------- high water
export const FLOOD = 12.4;
const SOUTH = [[0, 17000], [8800, 17000], [8900, 8650], [9500, 8800], [10000, 9100], [11100, 9930], [11400, 9990], [11500, 17000]];
export function floodSouth(x) {
  for (let k = 1; k < SOUTH.length; k++) if (x <= SOUTH[k][0]) { const [a, za] = SOUTH[k - 1], [b, zb] = SOUTH[k]; return za + (zb - za) * (x - a) / (b - a); }
  return 17000;
}
// every cell the river can reach at this level; t is the terrain: T cells wide, h heights, w water levels
export function floodMask(t, level = FLOOD, from = [11296, 9181]) {
  const { T, cell, h, w } = t, mask = new Uint8Array(T * T), stack = [Math.floor(from[1] / cell) * T + Math.floor(from[0] / cell)], south = Array.from({ length: T }, (_, c) => floodSouth((c + 0.5) * cell) / cell);
  mask[stack[0]] = 1;
  while (stack.length) {
    const i = stack.pop(), c = i % T, r = (i - c) / T;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const cc = c + dc, rr = r + dr; if (cc < 0 || rr < 0 || cc >= T || rr >= T || rr > south[cc]) continue;
      const j = rr * T + cc; if (mask[j] || !(h[j] < level || w[j] > 0)) continue;
      mask[j] = 1; stack.push(j);
    }
  }
  return mask;
}
// one cell wider all round, so the water surface runs on under the banks
export function widen(mask, T) {
  const out = new Uint8Array(mask);
  for (let r = 1; r < T - 1; r++) for (let c = 1; c < T - 1; c++) { const i = r * T + c; if (!mask[i] && (mask[i - 1] || mask[i + 1] || mask[i - T] || mask[i + T] || mask[i - T - 1] || mask[i - T + 1] || mask[i + T - 1] || mask[i + T + 1])) out[i] = 1; }
  return out;
}
export const BAG_PAY = 30, BAG_BONUS = 150, BAGS = 5;

// ---------------------------------------------------------------- frost: the ice on the Spiegelwaal
export const ICE_LEVEL = 7.72;
export const ICE = [[290, 0], [380, 0], [520, 120], [700, 240], [770, 262], [1040, 240], [1160, 200], [1290, 105], [1260, 240], [1180, 270], [1050, 345], [750, 353], [560, 290], [400, 170], [340, 60], [320, 95]].map(([x, z]) => [10000 + 2 * x, 8600 + 2 * z]);
export const SKATE_LINE = [[10720, 8700], [10960, 9000], [11280, 9170], [11600, 9216], [11920, 9210], [12220, 9130], [12420, 8980]];
export function onIce(x, z) {
  if (x < 10580 || x > 12580 || z < 8600 || z > 9306) return false;
  let inside = false;
  for (let i = 0, j = ICE.length - 1; i < ICE.length; j = i++) { const [xi, zi] = ICE[i], [xj, zj] = ICE[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside; }
  return inside;
}
export const STALL = { x: 11590, z: 9160 };
export const TOUR = [[11920, 9210], [12220, 9130], [11920, 9210], [11280, 9170], [11590, 9180]];
export function tourPay(t) { return t < 150 ? 300 : t < 190 ? 180 : t < 260 ? 90 : 30; }

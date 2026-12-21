// The quirks of the city: radio stations, the newspaper, stunt ramps, speed cameras and paint jobs.
// Only data and plain functions, so tools/extras.test.mjs can check them without a browser.
import { readSides } from './sidesData.js';
export const EXTRAS_KEY = 'nijmegen3d.extras';

// ---------------------------------------------------------------- radio
// chords are semitones above the root; every station makes its own music, nothing is recorded
export const STATIONS = [
  {
    id: 'waalgolf', gain: 1.3, name: 'Radio Waalgolf', icon: '🪗', bpm: 126, root: 48, style: 'polka', chords: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]], dj: 'Dolf',
    lines: ['Goeiemiddag allemoal! Dit is Dolf op Radio Waalgolf, met accordeon tot ge ’r scheel van ziet.', 'Mien hert klopt rood, groen, zwart. En mien accordeon is stuk, maar da heurde nie.', 'De groeten aan Tante Mien, en aan heur huulbessem.', 'Hier komt een plaat veur iedereen die z’n fiets kwijt is. Lang nummer dus.'],
  },
  {
    id: 'snelbinder', gain: 1, name: 'Snelbinder FM', icon: '🚲', bpm: 132, root: 45, style: 'techno', chords: [[0, 3, 7], [0, 3, 7], [8, 12, 15], [10, 14, 17]], dj: 'DJ Dubbele Tong',
    lines: ['Snelbinder FM. Strak om je bagage, strak om je oren.', 'Voor iedereen die nu tegen de wind in de brug op fietst: harder trappen.', 'Deze is opgenomen in een fietstunnel. Dat hoor je. Dat hoort.', 'Handen in de lucht. Behalve als je fietst.'],
  },
  {
    id: 'dukenburg', gain: 1.3, name: 'Omroep Dukenburg', icon: '🕊️', bpm: 78, root: 50, style: 'lofi', chords: [[0, 4, 7, 11], [9, 12, 16, 19], [2, 5, 9, 12], [7, 11, 14, 17]], dj: 'Ria van Zwanenveld',
    lines: ['Omroep Dukenburg, de zender met de meeste parkeerplaatsen.', 'Rustig aan. De duiven doen het ook rustig aan.', 'Een verzoekje van iemand op een bankje: stilte. Doen we niet.', 'Er staat een lampje aan bij een rode auto. Het is een lange plaat, dus kijk even.'],
  },
  {
    id: 'karel', gain: 2.1, name: 'Keizer Karel Klassiek', icon: '👑', bpm: 92, root: 50, style: 'barok', chords: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], dj: 'Jonkvrouwe Adelheid',
    lines: ['Keizer Karel Klassiek. Muziek voor op de rotonde, want u komt er voorlopig niet af.', 'U hoorde een klavecimbel. De buren ook.', 'Keizer Karel sliep hier in 777. Hij klaagde toen al over de herrie.', 'Het volgende stuk duurt net zo lang als de wachttijd bij het Keizer Karelplein.'],
  },
  {
    id: 'meeuw', gain: 1, name: 'Meeuw FM', icon: '🐦', bpm: 150, root: 52, style: 'ska', chords: [[0, 4, 7], [5, 9, 12], [0, 4, 7], [7, 11, 14]], dj: 'Kraai-Jan',
    lines: ['Kraaa! Meeuw FM! De enige zender die op je dak zit!', 'Frietalarm op de Grote Markt! Herhaling: frietalarm op de Grote Markt!', 'Verkeersinformatie: wij hebben daar geen last van.', 'Heb je een frikandel in je hand? Wij zien je.'],
  },
];
export const ADS = [
  'De Huulbessem 3000! Zuigt, huilt en zingt mee. Nu met snoer dat nét te kort is.',
  'Autobedrijf De Rotonde: wij rijden al sinds 1987 rondjes. Laat ons er alstublieft af.',
  'Bakkerij Van Kruimel: ons brood is van gisteren, onze prijzen van morgen.',
  'Fietsenstalling Pech: uw fiets staat er nog. Waarschijnlijk. Van wie hij is, weten we niet.',
  'Bootverhuur De Lekke Tobbe. Droog vertrekken, dat garanderen we.',
  'Zoek je friet? In Nijmegen heet dat friet. Dit was een bericht van algemeen nut.',
  'Rijschool Waalbrug: na tien lessen durft u hem over. Na twintig ook terug.',
  'Kapsalon ’t Pluukske: knippen, föhnen, roddelen. Het derde is gratis.',
];
export const WEATHER_LINES = { zon: 'Zon boven de Waal. Terrassen vol, zonnebrand op.', bewolkt: 'Grijs, maar gezellig grijs. Echt Nijmeegs weer.', regen: 'Het regent. De Waal vindt het prima.' };

// ---------------------------------------------------------------- news
// what you do in the city ends up in the paper, and on the radio
export const NEWS = {
  busted: [['Meeuw-man opnieuw opgepakt', 'De politie hield vandaag een bekende van het bureau aan de Stieltjesstraat aan. “Hij heeft hier inmiddels een eigen mok”, zegt een agent.']],
  chase: [['Wilde achtervolging door {plek}', 'Politiewagens met loeiende sirenes joegen op één verdachte. Buurtbewoners zetten stoelen buiten.']],
  stunt: [['Auto vliegt {n} meter bij {plek}', 'Ooggetuigen spreken van “schitterend” en “volstrekt onverantwoord”. De bestuurder reed door.']],
  flits: [['Flitspaal beleeft topdag', 'Met {n} kilometer per uur reed iemand langs de paal. De paal maakt het naar omstandigheden goed.']],
  quest: [['Onbekende helpt buurtbewoner uit de brand', 'Een voorbijganger met een vage vogellucht knapte een klusje op. “Aardige jongen, rare ogen”, aldus de buurt.']],
  captured: [['{wie} neemt gebied over', 'De straatnaambordjes hangen er nog, maar verder is alles anders. De wijkagent noemt het “een gezellige boel”.']],
  freed: [['Rust terug bij {wie}', 'De vertrouwde gezichten staan weer op de hoek. Een bewoner: “Eindelijk weer onze eigen herrie.”']],
  fries: [['Frietdief slaat {n} keer toe', 'Slachtoffers omschrijven de dader als “wit, gevleugeld en brutaal”. De snackbars zetten extra parasols neer.']],
  pimp: [['Opzichtige auto gesignaleerd', 'Een auto met verlichting die vanuit Arnhem te zien is, rijdt door de stad. Arnhem klaagt.']],
  vierdaagse: [['Via Gladiola kleurt roze', 'Duizenden wandelaars kwamen binnen op de Sint Annastraat. Pleisters zijn in heel Gelderland uitverkocht.']],
  kruisje: [['Onbekende loopt laatste 600 meter en krijgt kruisje', '“Hij zweette wel echt”, zegt een vrijwilliger ter verdediging.']],
  arnhem: [['Arnhemmers gezien in binnenstad', 'Zes personen in geelzwart vroegen de weg naar een brug die wij niet hebben. De politie spreekt van “een heel sneu geval”.']],
  verjaagd: [['Binnenstad weer Arnhemvrij', 'Een voorbijganger zei zes keer “ksst”. Meer was niet nodig.']],
  hoogwater: [['Waalkade staat blank', 'Het water staat tot de drempels. Een terrasbaas: “Iedereen heeft nu een tafel aan het water.”']],
  dijk: [['Benedenstad droog dankzij zandzakken', 'Buurtbewoners deelden snert uit aan een onbekende sjouwer met veren op zijn jas.']],
  vorst: [['Spiegelwaal dichtgevroren', 'Halve stad staat op het ijs. De andere helft staat op de eerste hulp.']],
  tocht: [['Spiegelwaaltocht gereden in {n} seconden', 'De rijder kreeg een medaille van chocola. Die is al op.']],
  kater: [['Man slaapt roes uit op openbare plek', 'Hij was € {n} en een schoen kwijt. De schoen is terecht.']],
  darts: [['Ome Gerrit voor het eerst sinds 1987 verslagen', '“Ik had iets in mijn oog”, zegt hij. Getuigen spreken van tranen.']],
  pand: [['{wie} heeft nieuwe eigenaar', 'De koper betaalde contant en rook naar friet. De notaris vond het “prima zo”.']],
  valk: [['Meeuw te slim voor valk', 'De valkenier beraadt zich. De valk ook.']],
  geheim: [['Raadselachtige lichten in de nacht', 'Lezers melden iets vreemds. De redactie ging kijken, maar het was laat en we hadden honger.']],
  rich: [['Mysterieuze miljonair in wording', 'Iemand in Nijmegen heeft ineens meer dan € {n}. De bank wil er niets over kwijt, behalve “goh”.']],
};
export const FILLERS = [
  ['Toerist vraagt weg naar Arnhem', 'Omstanders wezen hem vriendelijk de andere kant op.'],
  ['Eend in Kronenburgerpark weigert brood', '“Alleen nog volkoren”, vermoedt een deskundige.'],
  ['Rondje Keizer Karelplein duurt nu drie dagen', 'Het Rode Kruis deelt dekens uit op de middelste rijstrook.'],
  ['Stevenstoren staat er nog', 'Dat blijkt uit een steekproef van onze redactie, die naar buiten keek.'],
  ['Man vindt eigen fiets terug', 'Hij had hem al zeven keer gekocht.'],
  ['Romeinen kwamen hier voor de friet', 'Een nieuwe theorie over Noviomagus krijgt bijval van snackbarhouders.'],
  ['Snelbinder springt', 'De brug hangt er nog. Het ging om een echte snelbinder.'],
];
export const SMALL_ADS = [
  'TE KOOP: huulbessem, huilt nog. Tante Mien, Willemskwartier.', 'GEVONDEN: linkerwandelschoen, Via Gladiola. Loopt lekker.', 'GEZOCHT: meeuw met goede bedoelingen. Brieven onder nr. 024.',
  'TE RUIL: rubberen kip tegen echte.', 'VERMIST: cornervlag, Goffert. Beloning: pilske.', 'BIJLES Nimweegs. Hoi zeggen kan ge al.', 'GRATIS AF TE HALEN: grofvuil. Haast.',
];
export function headline(kind, data = {}, rnd = Math.random) {
  const list = NEWS[kind]; if (!list) return null;
  const [title, text] = list[Math.min(list.length - 1, Math.floor(rnd() * list.length))];
  const fill = (s) => s.replace(/\{(\w+)\}/g, (_, k) => String(data[k] ?? (k === 'plek' ? 'de stad' : k === 'n' ? 'veel' : 'een bende')));
  return { kind, title: fill(title), text: fill(text) };
}
// the front page: your latest deeds first, and whatever else happened when it was quiet
export function frontPage(news, day, count = 4) {
  const out = news.slice(-count).reverse();
  for (let k = 0; out.length < count; k++) { const [title, text] = FILLERS[(day * 3 + k) % FILLERS.length]; out.push({ kind: 'filler', title, text }); }
  return out;
}

// ---------------------------------------------------------------- stunt ramps: x, z, heading (rad), all on open ground
export const RAMPS = [
  { id: 'goffert', name: 'het Goffertpark', x: 9922.3, z: 12531.8, h: 2.58 },
  { id: 'heumensoord', name: 'Heumensoord', x: 12641.6, z: 14415.5, h: 5.421 },
  { id: 'malden', name: 'vliegveld Malden', x: 12593.4, z: 16867.3, h: 4.531 },
  { id: 'staddijk', name: 'Staddijk', x: 8384.9, z: 14292.2, h: 0.113 },
  { id: 'schependom', name: 'het Ooyse Schependom', x: 12939.4, z: 9964.1, h: 2.243 },
  { id: 'ooij', name: 'de Ooijpolder', x: 16162.7, z: 9284.1, h: 1.9 },
  { id: 'kops', name: 'het Kops Plateau', x: 13763.2, z: 11232.2, h: 5.903 },
  { id: 'lent', name: 'Lent', x: 12219.8, z: 8979.5, h: 4.972 },
];
export const RAMP = { length: 11, rise: 1.75, half: 2.3 };
// the first jump of a ramp pays well, after that only a longer one does
export function stuntPay(distance, best) {
  if (!(distance >= 8)) return 0;
  if (!best) return 100 + Math.round(distance) * 2;
  return distance > best + 0.5 ? 50 + Math.round(distance - best) * 5 : 0;
}

// ---------------------------------------------------------------- traffic rules
export const CAMERAS = [[7804.6, 13524], [7680.6, 14364.6], [10253.4, 11526.6], [7530.5, 12560.9], [9402.9, 10148.6], [11388.2, 12727.4], [10982.1, 8059.8], [10951.2, 11114.7], [10846.9, 11207.5], [10209.2, 11581.7], [9063.9, 12131.4]];
export const LIMIT = 50;
export function speedingFine(kmh, limit = LIMIT) {
  const over = Math.floor(kmh - 3) - limit;             // three km/h of mercy
  return over <= 0 ? 0 : Math.min(400, 30 + over * 5);
}
// shopping streets where you walk your bike
export const WALK_STREETS = [
  { name: 'de Broerstraat', pts: [[11820.1, 10369.9], [11848.7, 10322.8], [11879.5, 10260.9], [11898.6, 10207.8], [11920.1, 10144.9]], boa: [11889, 10236] },
];
export function onWalkStreet(x, z, width = 6) {
  for (const s of WALK_STREETS) for (let k = 0; k + 1 < s.pts.length; k++) {
    const [ax, az] = s.pts[k], [bx, bz] = s.pts[k + 1], dx = bx - ax, dz = bz - az;
    const f = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    if (Math.hypot(ax + dx * f - x, az + dz * f - z) < width) return s;
  }
  return null;
}

// ---------------------------------------------------------------- paint jobs
export const PAINTS = [['Waalblauw', '#1d4f91'], ['Brandweerrood', '#c8102e'], ['Snelbinderoranje', '#f07a13'], ['Valkhofgroen', '#1d6f3a'], ['Grachtenzwart', '#101114'], ['Bruidswit', '#f4f3ee'], ['Tante Mien-paars', '#7a3fa0'], ['Frietgeel', '#f2c118']];
export const NEONS = [['Disco-roze', '#ff3da8'], ['Waalgloed', '#28b4ff'], ['Gifgroen', '#4dff5a'], ['Kermisrood', '#ff3322']];
// horns, in semitones above c'': the first two are old folk tunes, long out of copyright
export const HORNS = [
  { id: 'jacob', name: 'Vader Jacob', notes: [[0, 1], [2, 1], [4, 1], [0, 1], [0, 1], [2, 1], [4, 1], [0, 1]] },
  { id: 'kaapren', name: 'Al die willen te kaap’ren varen', notes: [[0, 1], [5, 1], [5, 1], [5, 1], [7, 1], [8, 2], [5, 2]] },
  { id: 'meeuw', name: 'Boze meeuw', notes: [[19, 0.6], [14, 1.6], [19, 0.6], [14, 1.6]] },
];
export const PRICE = { paint: 50, neon: 150, horn: 100 };

// ---------------------------------------------------------------- what is kept in this browser
const DONE = ['vierdaagse', 'arnhem', 'hoogwater', 'vorst'];                       // the day you last finished an event
export function readExtras(text) {
  let raw = null; try { raw = JSON.parse(text || 'null'); } catch {}
  if (!raw || typeof raw !== 'object') raw = {};
  const num = (v, lo, hi, d) => Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d;
  const s = { day: Math.floor(num(raw.day, 1, 1e6, 1)), station: STATIONS.some(q => q.id === raw.station) || raw.station === 'uit' ? raw.station : 'waalgolf', stunts: {}, done: {}, jump: num(raw.jump, 0, 1e4, 0), news: [], pimp: { neon: null, horn: null }, fines: num(raw.fines, 0, 1e9, 0), ...readSides(raw) };
  for (const r of RAMPS) { const d = raw.stunts?.[r.id]; if (Number.isFinite(d) && d > 0) s.stunts[r.id] = Math.min(d, 1e4); }
  for (const id of DONE) if (Number.isFinite(raw.done?.[id])) s.done[id] = Math.floor(num(raw.done[id], 0, 1e6, 0));
  if (Array.isArray(raw.news)) for (const n of raw.news.slice(-12)) if (n && Object.hasOwn(NEWS, n.kind) && typeof n.title === 'string' && typeof n.text === 'string') s.news.push({ kind: n.kind, title: n.title.slice(0, 140), text: n.text.slice(0, 400), day: Math.floor(num(n.day, 1, 1e6, 1)) });
  if (NEONS.some(n => n[1] === raw.pimp?.neon)) s.pimp.neon = raw.pimp.neon;
  if (HORNS.some(h => h.id === raw.pimp?.horn)) s.pimp.horn = raw.pimp.horn;
  return s;
}

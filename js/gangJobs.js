// What the gangs are up to: the jobs their members hand out, who fights whom, and how an invasion is settled.
// No Three.js and no browser here, so tools/gangJobs.test.mjs can check it.
import { GANGS } from './gangData.js';

export const GANG_WORK_KEY = 'nijmegen3d.bendewerk';
export const HELD_FOR = 900;          // seconds of play a captured territory stays captured, unless someone takes it back
export const PEACE_PRICE = 75;        // a crate of beer for the boss makes up for a lot

// shop categories (OpenStreetMap) for the errands
const BIER = ['alcohol', 'supermarket'], BAKKER = ['bakery', 'pastry'], IJZER = ['doityourself', 'hardware', 'car_parts', 'paint'];
const SPORT = ['sports', 'outdoor', 'department_store'], KLEREN = ['clothes', 'department_store'], TELEFOON = ['mobile_phone', 'electronics', 'computer'];
const BLOEMEN = ['florist', 'garden_centre'], KAAS = ['deli', 'cheese', 'supermarket'], DIEREN = ['pet', 'garden_centre'], MUZIEK = ['music', 'books'];

// per gang: two errands (fixer), something to steal back and a rival to chase off (boss), stickers and a round (lookout)
export const GANG_WORK = {
  'rooie-dorp': {
    rivals: ['wolfskuil', 'kakkers'],
    haal: [
      { item: 'twee kratten bier', cats: BIER, ask: 'Buurtfeest vanavond en de koeling is leeg. Haal ’s bier, jong!', thanks: 'Kiek, dá bedoel ik. Pilske blijft koud in de regenton.' },
      { item: 'een doos dakpannenlijm', cats: IJZER, ask: 'D’r ligt een rooie pan los. Haal lijm, veur ie iemand op z’n kop valt.', thanks: 'Zo rood as ie heurt. Bedankt, kearel.' },
    ],
    pak: { item: 'onze buurtvlag', ask: 'Ze hebben onze vlag gejat, de schooiers. Haal ’m terug!', thanks: 'De vlag hangt weer. Mien hert klopt rood!' },
    plak: { item: 'rooie stickers', ask: 'Niemand ziet meer da dit óns dorpie is. Plak die lantaarnpalen ’s vol.', thanks: 'Nou wete ze wéér waar ze zijn.' },
  },
  wolfskuil: {
    rivals: ['rooie-dorp', 'goffert'],
    haal: [
      { item: 'een prepaid telefoon', cats: TELEFOON, ask: 'Mien telefoon ligt in de Waal. Nie vrage. Haal effe een nieuwe.', thanks: 'Mooi. En jij hebt dit nummer nooit gezien, hè.' },
      { item: 'een zak worstenbrood', cats: BAKKER, ask: 'Heel de Kuul heeft honger. Worstenbrood, en gauw een beetje.', thanks: 'Nog warm ook! Ge bent een goeie.' },
    ],
    pak: { item: 'de sleutel van de kelderbox', ask: 'Onze kelderboxsleutel is “geleend”. Gij gaat ’m terughalen.', thanks: 'De box gaat weer open. De inhoud is privé.' },
    plak: { item: 'blauwe stickers', ask: 'Kuul-stickers. Vier palen. Netjes recht, we zijn geen beesten.', thanks: 'Strak geplakt. Ge hebt aanleg.' },
  },
  kakkers: {
    rivals: ['lindenberg', 'rooie-dorp'],
    haal: [
      { item: 'een stuk oude truffelkaas', cats: KAAS, ask: 'We hebben een borrel en de kaasplank is een aanfluiting. Red ons.', thanks: 'Verrukkelijk. Je mag één blokje.' },
      { item: 'een nette spencer', cats: KLEREN, ask: 'Iemand heeft rode wijn op mijn spencer gemorst. Maat M, graag beige.', thanks: 'Beige genoeg. Papa maakt het geld over.' },
    ],
    pak: { item: 'de zilveren hockeybeker', ask: 'Onze beker is ontvreemd. Dat is tóch niet te geloven? Haal hem terug.', thanks: 'Hij staat weer op de schouw. Je bent een held, enigszins.' },
    plak: { item: 'paarse stickers met wapenschild', ask: 'Een subtiele hint in het straatbeeld, dat zoeken we. Vier stuks.', thanks: 'Smaakvol. Bijna onzichtbaar. Perfect.' },
  },
  dukenburg: {
    rivals: ['goffert', 'wolfskuil'],
    haal: [
      { item: 'een zak duivenvoer', cats: DIEREN, ask: 'De duiven staan op scherp maar ze moeten wél eten. Haal voer.', thanks: 'Roekoe. Dat betekent bedankt.' },
      { item: 'een nieuwe bal', cats: SPORT, ask: 'De bal ligt weer op het dak van het winkelcentrum. Haal een nieuwe.', thanks: 'Deze gaat vast ook het dak op. Toch bedankt!' },
    ],
    pak: { item: 'postduif Gerrit', ask: 'Ze hebben Gerrit! Onze beste duif! Haal ’m terug, veur ie overloopt.', thanks: 'Gerrit! Jong! Ge bent vermagerd! Heel Dukenburg dankt je.' },
    plak: { item: 'oranje stickers', ask: 'Vier palen, vier stickers. En nie op de duiven plakken.', thanks: 'Dukenburg op de kaart. Letterlijk bijna.' },
  },
  lindenberg: {
    rivals: ['kakkers', 'dukenburg'],
    haal: [
      { item: 'een doos bloemen', cats: BLOEMEN, ask: 'De première is om acht uur en we hebben geen boeketten. Rennen!', thanks: 'Applaus voor jou. En een lintje.' },
      { item: 'een set snaren', cats: MUZIEK, ask: 'Bram heeft tijdens de repetitie z’n snaren gesloopt. Alwéér.', thanks: 'Nu nog stemmen. Dat duurt drie uur.' },
    ],
    pak: { item: 'de grote lintenschaar', ask: 'Zonder lintenschaar is er geen opening. Hij is gepikt. Haal ’m terug.', thanks: 'Knip! Hiermee verklaar ik jou voor geopend.' },
    plak: { item: 'roze lintjes', ask: 'Vier palen, vier lintjes. Mooie strik erin, we zijn van de cultuur.', thanks: 'Kunst in de openbare ruimte. Subsidie volgt.' },
  },
  goffert: {
    rivals: ['dukenburg', 'wolfskuil'],
    haal: [
      { item: 'twintig wedstrijdsokken', cats: SPORT, ask: 'We hebben elf man en negen sokken. Reken zelf maar uit.', thanks: 'Rood, groen, zwart. Zo heurt da.' },
      { item: 'een krat sportdrank', cats: BIER, ask: 'Sportdrank halen. Met hop erin. Ge weet wel.', thanks: 'Isotoon! Proost. Mien hert klopt rood groen zwart.' },
    ],
    pak: { item: 'de cornervlag', ask: 'Er ontbreekt een cornervlag en we weten wie ’m heeft. Gaan!', thanks: 'Vier hoeken, vier vlaggen. We kunnen weer aftrappen.' },
    plak: { item: 'groene stickers', ask: 'Rond het stadion mot ’t groen zien. Vier palen, hup!', thanks: 'Da’s een voorzet op maat. Kopje erin!' },
  },
};

export const BASE_PAY = { haal: 70, plak: 80, patrouille: 90, verjaag: 130, pak: 160, herover: 200 };
export const REP_GAIN = { haal: 5, plak: 6, patrouille: 6, verjaag: 8, pak: 9, herover: 15 };
const ROTATION = { baas: ['verjaag', 'pak'], uitkijk: ['patrouille', 'plak'], fixer: ['haal'] };

export const gangById = (id) => GANGS.find(g => g.id === id) || null;

// friends of the gang are paid a fifth more, in tens of euros
export function payFor(kind, reputation) {
  const base = BASE_PAY[kind] || 0;
  return Math.round(base * (reputation >= 25 ? 1.2 : 1) / 10) * 10;
}

// The job this member has for you. `done` counts the jobs you did for this gang, so they take turns.
// A captured territory comes first: then everyone wants it back.
export function jobFor(gangId, role, done, reputation, heldBy = null) {
  const work = GANG_WORK[gangId];
  if (!work || !ROTATION[role] || reputation <= -25) return null;
  const n = Math.max(0, Math.floor(done) || 0), pay = (kind) => ({ reward: payFor(kind, reputation), rep: REP_GAIN[kind] });
  const rival = work.rivals[n % work.rivals.length];
  if (heldBy && heldBy !== gangId && gangById(heldBy)) {
    return { kind: 'herover', gang: gangId, role, rival: heldBy, ask: `Ze hebben onze buurt afgepakt! Jaag ${gangById(heldBy).name} hier weg.`, thanks: 'Wij zijn weer de baas in onze eigen straat. Dit vergeten we nie!', ...pay('herover') };
  }
  const kinds = ROTATION[role], kind = kinds[n % kinds.length];
  if (kind === 'haal') return { kind, gang: gangId, role, ...work.haal[n % work.haal.length], ...pay(kind) };
  if (kind === 'pak') return { kind, gang: gangId, role, rival, ...work.pak, ...pay(kind) };
  if (kind === 'plak') return { kind, gang: gangId, role, count: 4, ...work.plak, ...pay(kind) };
  if (kind === 'patrouille') return { kind, gang: gangId, role, ask: 'Ik loop zo een rondje door de buurt. Loop mee, dan zien ze da we met meer zijn.', thanks: 'Rustig gebleven. Zo mag ’t.', ...pay(kind) };
  return { kind: 'verjaag', gang: gangId, role, rival, ask: `Er hangen lui van ${gangById(rival).name} rond in ónze straat. Jaag ze weg.`, thanks: 'Die komme veurlopig nie meer terug.', ...pay('verjaag') };
}

// Who marches on whom. Someone near the player if there is a gang nearby, so there is something to see;
// a gang that lost its own territory first tries to get it back.
export function planInvasion(held = {}, nearId = null, rnd = Math.random) {
  const pick = (a) => a[Math.min(a.length - 1, Math.floor(rnd() * a.length))];
  const target = gangById(nearId) || pick(GANGS);
  const holder = held[target.id]?.by || target.id;
  if (holder !== target.id) return { attacker: target.id, defender: holder, turf: target.id };
  const free = GANG_WORK[target.id].rivals.filter(id => !held[id]);       // a gang without a home stays home
  const attacker = pick(free.length ? free : GANG_WORK[target.id].rivals);
  return { attacker, defender: target.id, turf: target.id };
}

// The battle nobody saw: a coin that leans towards the defenders.
export function settleUnseen(rnd = Math.random) { return rnd() < 0.4 ? 'attacker' : 'defender'; }

// Territory after a battle: { [turf]: { by, left } } with only the captured ones in it.
export function applyResult(held, { attacker, defender, turf }, winner) {
  const next = { ...held }, by = winner === 'attacker' ? attacker : defender;
  if (by === turf) delete next[turf];
  else next[turf] = { by, left: HELD_FOR };
  return next;
}
export function ageHeld(held, dt) {
  const next = {}, freed = [];
  for (const [turf, h] of Object.entries(held)) {
    if (h.left - dt > 0) next[turf] = { by: h.by, left: h.left - dt };
    else freed.push(turf);
  }
  return { held: next, freed };
}

// What is in storage may be old or damaged: keep only what makes sense.
export function readWork(text) {
  const work = { done: {}, held: {} };
  let raw = null;
  try { raw = JSON.parse(text || 'null'); } catch {}
  for (const g of GANGS) {
    const n = Number(raw?.done?.[g.id]);
    work.done[g.id] = Number.isFinite(n) ? Math.max(0, Math.min(9999, Math.floor(n))) : 0;
    const h = raw?.held?.[g.id], left = Number(h?.left);
    if (h && h.by !== g.id && gangById(h.by) && left > 0) work.held[g.id] = { by: h.by, left: Math.min(HELD_FOR, left) };
  }
  return work;
}

// A walk through the streets, as points 1.5 m apart, is stored as [{x, z}, …]; this gives the place `s` metres along it.
export const STEP = 1.5;
export function along(track, s) {
  const f = Math.max(0, Math.min(track.length - 1, s / STEP)), k = Math.min(track.length - 2, Math.floor(f));
  if (track.length < 2) return { ...track[0], dx: 0, dz: 1 };
  const a = track[k], b = track[k + 1], t = f - k, l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l };
}
export const trackLength = (track) => Math.max(0, track.length - 1) * STEP;

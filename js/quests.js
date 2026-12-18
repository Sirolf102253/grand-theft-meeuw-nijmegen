// Questgevers: Nijmegenaren met een "!" boven hun hoofd die je om een boodschap vragen.
// Loop naar ze toe, haal het spul op (meestal in een echte winkel uit de kaartdata) en breng het terug.
import * as THREE from 'three';
import { personMesh, addTo, cylinderPart, coloredBox, romanSoldier, animatePerson } from './game.js';
import { pointInBuilding } from './world.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];

// id, wie, waar [x, z], uiterlijk, vraag, ding, waar te halen (winkelsoorten of een vaste plek), dank, beloning, haast
export const QUESTS = [
  { id: 'huulbessem', who: 'Tante Mien', at: [11282, 11265], look: { shirt: '#7a3a6a', dress: '#4a2a4a', hair: '#ccc' },
    ask: '"Mien huulbessem hè de geest gegeven! Haal efkes \'n nieuwe bij de elektronicazaak, jong. Zonder kan ik nie."',
    item: 'een huulbessem', cats: ['electronics', 'houseware', 'department_store'],
    thanks: '"Hij zuugt as \'n tierelier! Gij zijt \'n schat, jong."', reward: 60 },
  { id: 'gladiolen', who: 'Vierdaagseloper Henk', at: [12017, 10834], look: { shirt: '#e8742a', trousers: '#1e2a44', hair: '#a0742c', cap: '#1e5aa8' },
    ask: '"Morgen de laatste dag van de Vierdaagse en ik heb nog geen gladiolen! Haal ze bij de bloemist, ik kan geen stap meer zetten."',
    item: 'een bos gladiolen', cats: ['florist', 'garden_centre'],
    thanks: '"Nu kan ik met opgeheven hoofd over de Via Gladiola binnenkomen!"', reward: 55 },
  { id: 'lader', who: 'Student Jesse', at: [11943, 13182], look: { shirt: '#2a6a4a', trousers: '#3d5a80', hair: '#111', bag: '#1e2a44' },
    ask: '"Mijn tentamen in de Huygens begint zo en mijn laptoplader is weg! Snel, een elektronica- of computerzaak!"',
    item: 'een laptoplader', cats: ['computer', 'electronics', 'mobile_phone'], rush: true,
    thanks: '"Op tijd! Als ik slaag trakteer ik op een biertje in de Aesculaaf."', reward: 75 },
  { id: 'gehoor', who: 'Opa Harrie', at: [11786, 10313], look: { shirt: '#6b6b5a', trousers: '#3b3b3b', hair: '#eee', cap: '#5a4a3a', cane: true },
    ask: '"Wa zegde? Mien gehoorapparaat piept as \'n fluitketel. Haal \'ns nieuwe batterijkes, wilde?"',
    item: 'gehoorapparaatbatterijtjes', cats: ['hearing_aids', 'chemist', 'pharmacy'],
    thanks: '"Ha! Nou heur ik de meeuwen weer krijse. Of is da jouw schuld?"', reward: 40 },
  { id: 'fust', who: 'Barman Ruud', at: [12843, 11380], look: { shirt: '#1b1b1b', trousers: '#1b1b1b', hair: '#3a2a1e', apron: '#f2f2ee' },
    ask: '"\'t Fust is leeg en \'t is pas half negen! Haal gauw bier bij de slijterij, jong, de vaste klante worre onrustig."',
    item: 'een krat bier', cats: ['alcohol', 'wine', 'supermarket'], rush: true,
    thanks: '"Gered! De urste is van \'t huis. Proost, jong!"', reward: 80 },
  { id: 'poes', who: 'Mevrouw Verhoeven', at: [9341, 10897], look: { shirt: '#c8a0b0', dress: '#6a4a5a', hair: '#d8b26a' },
    ask: '"Mijn poes Moenen is weggelopen! Iemand zag hem in het Kronenburgerpark, bij de Kruittoren."',
    item: 'poes Moenen', spot: [11425, 10170], spotName: 'het Kronenburgerpark', prop: 'cat',
    thanks: '"Moenen! Stoute duivel! Kom maar gauw bij vrouwtje."', reward: 90 },
  { id: 'sjaal', who: 'NEC-supporter Ricardo', at: [9925, 12985], look: { shirt: '#c8102e', trousers: '#1b1b1b', hair: '#111', scarf: true },
    ask: '"Jong, de wedstrijd begint zo en ik ben mien rood-groen-zwarte sjaal vergete! Zonder sjaal zing ik nie. Mien hert klopt rood-groen-zwart!"',
    item: 'een rood-groen-zwarte sjaal', cats: ['clothes', 'sports', 'department_store'], rush: true,
    thanks: '"Mien hert klopt rood-groen-zwart! Vandaag winne we gewoon. Denk ik."', reward: 60 },
  { id: 'spiegel', who: 'Toneelspeelster Lotte', at: [11815, 10126], look: { shirt: '#3a5a2a', dress: '#7a2a2a', hair: '#7a2a12' },
    ask: '"Ik speel vanavond Mariken van Nieumeghen, maar de duivel Moenen heeft mijn spiegel gestolen. Haal een nieuwe bij een woonwinkel?"',
    item: 'een spiegel', cats: ['interior_decoration', 'houseware', 'variety_store', 'furniture'],
    thanks: '"Zeven jaar met de duivel en dan dit. Dank je, het doek kan op!"', reward: 70 },
  { id: 'amfoor', who: 'Legionair Marcus', at: [13977, 11255], look: { roman: true },
    ask: '"Salve! Mijn legioen op de Hunerberg heeft honger. Haal een amfoor olijfolie. Of een fles, bij de supermarkt, het is ook al 2026."',
    item: 'olijfolie', cats: ['deli', 'cheese', 'supermarket', 'greengrocer'],
    thanks: '"Gratias! Noviomagus is gered. Voor vandaag."', reward: 75 },
  { id: 'wormen', who: 'Visser Sjaak', at: [11990, 9905], look: { shirt: '#4a5a2a', trousers: '#2d3440', hair: '#888', cap: '#2a3a2a', rod: true },
    ask: '"Ze bijte nie aan de Waalkade vandaag. Haal \'s wa maden bij de dierenwinkel, wilde?"',
    item: 'een bakje maden', cats: ['pet', 'outdoor', 'garden_centre'],
    thanks: '"Nou gaon we wa vange! \'n Snoekbaars, of \'n fiets."', reward: 45 },
  { id: 'discodel', who: 'Taxichauffeur Ome Kees', at: [11560, 10700], look: { shirt: '#f2f2ee', trousers: '#1b1b1b', hair: '#3a2a1e', cap: '#1b1b1b' },
    ask: '"Twaalf rondjes om \'t Keizer Karelplein en nog steeds de afslag gemist. Haal efkes \'n discodel bij de cafetaria, vur ie dichtgaot!"',
    item: 'een discodel met discodip', spot: [11507, 10642], spotName: 'Cafetaria Keizer Karel', rush: true,
    thanks: '"Lèkker! Mit discodip. Nog \'n rondje dan mar."', reward: 40 },
  { id: 'moersleutel', who: 'Boer Gert', at: [10504, 2310], look: { shirt: '#3d5a80', trousers: '#3d5a80', hair: '#a0742c', cap: '#2a6a2a' },
    ask: '"M\'n trekker staat stil tussen de appelbomen. Haal \'s een moersleutel bij de bouwmarkt, dan kan ik door met plukken."',
    item: 'een moersleutel', cats: ['doityourself', 'hardware', 'car_parts', 'tool_hire'],
    thanks: '"Hij loopt weer! Neem een Elstar mee voor onderweg."', reward: 70 },
  { id: 'taart', who: 'Kasteelvrouw Amalia', at: [2476, 14510], look: { shirt: '#e0c050', dress: '#2a3a7a', hair: '#d8b26a', crown: true },
    ask: '"Er komt bezoek naar Kasteel Wijchen en de taart is op! Haal er een bij de bakker, gauw!"',
    item: 'een slagroomtaart', cats: ['bakery', 'pastry'], rush: true,
    thanks: '"Precies op tijd. U bent hierbij geridderd tot taartridder."', reward: 65 },
  { id: 'kersen', who: 'Oma Bep', at: [5082, 9028], look: { shirt: '#e0e0d0', dress: '#3a4a6a', hair: '#ddd', apron: '#c84a4a' },
    ask: '"Ik bak een kersenvlaai voor de kleinkinderen, maar ik heb geen kersen. Haal ze bij de groenteboer of de supermarkt?"',
    item: 'een bakje kersen', cats: ['greengrocer', 'farm', 'supermarket'],
    thanks: '"Kom morgen maar een stukje vlaai halen, jongen."', reward: 50 },
  { id: 'zwembril', who: 'Zwemmer Fleur', at: [11380, 9010], look: { shirt: '#1e8ad8', trousers: '#1e8ad8', hair: '#d8b26a', skin: '#e8b898' },
    ask: '"Ik wil de Spiegelwaal over zwemmen, maar mijn zwembril is gezonken. Haal een nieuwe bij een sportzaak?"',
    item: 'een zwembril', cats: ['sports', 'outdoor', 'department_store'],
    thanks: '"Nu zie ik de bodem van de Spiegelwaal weer. Daar ligt een winkelwagentje!"', reward: 55 },
  { id: 'controller', who: 'Gamer Daan', at: [7386, 14297], look: { shirt: '#222', trousers: '#3b3b3b', hair: '#6b4a2a', headset: true },
    ask: '"Mijn controller is kapot na een potje tegen mijn broertje in Dukenburg. Haal er een bij de elektronicazaak?"',
    item: 'een controller', cats: ['electronics', 'computer', 'toys'],
    thanks: '"GG! Je bent officieel mijn favoriete NPC."', reward: 55 },
  { id: 'koffie', who: 'Dokter Anouk', at: [11800, 12860], look: { shirt: '#8ad0c8', trousers: '#8ad0c8', hair: '#2a1d14' },
    ask: '"Nachtdienst gehad in het Radboud en nu nog een dienst. Ik heb koffie nodig, héél sterke koffie."',
    item: 'een dubbele espresso', cats: ['cafe', 'coffee'], rush: true,
    thanks: '"Ah… mijn hartslag is weer normaal. Of juist niet. Dank je!"', reward: 45 },
  { id: 'orgelboek', who: 'Orgelman Toon', at: [11502, 10059], look: { shirt: '#c8a040', trousers: '#2d3440', hair: '#888', cap: '#1b1b1b' },
    ask: '"\'t Orgelboek van mien draaiorgel is versleten, ik speul al \'n week \'tzelfde deuntje. Haal nieuwe muziek bij de muziekwinkel, wilde?"',
    item: 'een nieuw orgelboek', cats: ['music', 'books'],
    thanks: '"Èindelijk wa anders! De Lange Hezelstraat gaot weer danse."', reward: 60 },
  { id: 'pleisters', who: 'Mevrouw De Jong', at: [12441, 10342], look: { shirt: '#4a8a4a', dress: '#2d3440', hair: '#ccc' },
    ask: '"Mijn kleinzoon loopt de Vierdaagse en zijn voeten zitten vol blaren. Haal blarenpleisters bij de drogist!"',
    item: 'blarenpleisters', cats: ['chemist', 'pharmacy'],
    thanks: '"Hij loopt weer! Nou ja, hij strompelt. Maar wel richting de Wedren."', reward: 40 },
  { id: 'verrekijker', who: 'Natuurliefhebber Wim', at: [16466, 9479], look: { shirt: '#5a6a3a', trousers: '#5a4a3a', hair: '#a0742c', cap: '#3a4a2a' },
    ask: '"Er zitten bevers in de Ooijpolder, zeggen ze. Maar ik heb geen verrekijker. Haal er een bij de opticien of een buitensportzaak?"',
    item: 'een verrekijker', cats: ['optician', 'photo', 'outdoor'],
    thanks: '"Daar! Een bever! Of een tak. Nee, een bever!"', reward: 70 },
  { id: 'verf', who: 'Kunstenaar Sanne', at: [10086, 9225], look: { shirt: '#f2f2ee', trousers: '#3d5a80', hair: '#c8102e', apron: '#c8a040' },
    ask: '"Ik maak bij De Vasim een muurschildering van een meeuw die friet jat. De gele verf is op! Haal verf bij de verfwinkel of bouwmarkt."',
    item: 'een pot gele verf', cats: ['paint', 'doityourself', 'hardware'],
    thanks: '"Kijk, die meeuw lijkt verdacht veel op jou."', reward: 60 },
  { id: 'ringen', who: 'Bruid Jolien', at: [11765, 10112], look: { shirt: '#fafaf6', dress: '#fafaf6', hair: '#6b4a2a', veil: true },
    ask: '"Ik trouw zo in de Stevenskerk en de ringen liggen nog bij de juwelier! Rennen!"',
    item: 'de trouwringen', cats: ['jewelry'], rush: true,
    thanks: '"Ja! Ik wil! En jij krijgt de eerste dans. Na de bruidegom."', reward: 100 },
  { id: 'binnenband', who: 'Lentenaar Bas', at: [11768, 8050], look: { shirt: '#d8c040', trousers: '#2d3440', hair: '#2a1d14' },
    ask: '"Lekke band in Lent. De Snelbinder is te ver om te lopen met een lekke fiets. Haal een binnenband bij de fietsenmaker?"',
    item: 'een binnenband', cats: ['bicycle'],
    thanks: '"Plakken, pompen, gaan! Over de Snelbinder naar huis."', reward: 50 },
];

function giverMesh(L) {
  if (L.roman) return romanSoldier();
  const m = personMesh(L.shirt || '#888', L.trousers || '#2d3440', L.skin || '#e0b08f', L.hair || '#3a2a1e');
  const parts = [];
  if (L.dress) parts.push(cylinderPart(0.2, 0.36, 0.8, 0.5, L.dress, 12));
  if (L.cap) parts.push(coloredBox(0.3, 0.1, 0.3, 0, 1.86, 0, L.cap), coloredBox(0.26, 0.04, 0.14, 0, 1.82, 0.18, L.cap));
  if (L.apron) parts.push(coloredBox(0.42, 0.7, 0.04, 0, 0.95, 0.15, L.apron));
  if (L.scarf) parts.push(coloredBox(0.36, 0.08, 0.32, 0, 1.52, 0, '#c8102e'), coloredBox(0.36, 0.08, 0.32, 0, 1.46, 0, '#1d8a3a'), coloredBox(0.36, 0.08, 0.32, 0, 1.4, 0, '#111'));
  if (L.bag) parts.push(coloredBox(0.3, 0.4, 0.16, 0, 1.25, -0.22, L.bag));
  if (L.headset) parts.push(coloredBox(0.32, 0.05, 0.08, 0, 1.84, 0, '#111'), coloredBox(0.05, 0.14, 0.12, 0.16, 1.68, 0, '#c8102e'), coloredBox(0.05, 0.14, 0.12, -0.16, 1.68, 0, '#c8102e'));
  if (L.crown) parts.push(coloredBox(0.3, 0.12, 0.3, 0, 1.92, 0, '#e8c020'));
  if (L.veil) parts.push(coloredBox(0.36, 0.9, 0.06, 0, 1.4, -0.18, '#ffffff'));
  if (L.cane) parts.push(coloredBox(0.04, 0.9, 0.04, 0.42, 0.45, 0.18, '#5a3a1a'));
  if (L.rod) parts.push(coloredBox(0.03, 0.03, 3.2, 0.4, 1.4, 1.2, '#3a2a1a'));
  if (parts.length) addTo(m, parts);
  return m;
}

function catMesh() {
  const g = new THREE.Group();
  addTo(g, [coloredBox(0.22, 0.2, 0.5, 0, 0.22, 0, '#2a2a2a'), coloredBox(0.2, 0.18, 0.18, 0, 0.36, 0.3, '#2a2a2a'),
    coloredBox(0.05, 0.08, 0.04, -0.06, 0.48, 0.3, '#2a2a2a'), coloredBox(0.05, 0.08, 0.04, 0.06, 0.48, 0.3, '#2a2a2a'),
    coloredBox(0.04, 0.04, 0.02, -0.05, 0.38, 0.4, '#e8d040'), coloredBox(0.04, 0.04, 0.02, 0.05, 0.38, 0.4, '#e8d040'),
    coloredBox(0.05, 0.05, 0.36, 0, 0.42, -0.36, '#2a2a2a'),
    ...[[-0.07, 0.16], [0.07, 0.16], [-0.07, -0.16], [0.07, -0.16]].map(([x, z]) => coloredBox(0.06, 0.14, 0.06, x, 0.07, z, '#2a2a2a'))]);
  return g;
}

function markerSprite() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#ffd400'; x.strokeStyle = '#1b1640'; x.lineWidth = 8;
  x.beginPath(); x.arc(64, 64, 54, 0, Math.PI * 2); x.fill(); x.stroke();
  x.fillStyle = '#1b1640'; x.font = '900 92px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText('!', 64, 70);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.renderOrder = 5;
  return s;
}

export class Quests {
  constructor(game, scene, sound, api) {
    this.game = game; this.scene = scene; this.sound = sound; this.api = api;
    try { this.done = new Set(JSON.parse(localStorage.getItem('nijmegen3d.quests')) || []); } catch { this.done = new Set(); }
    this.givers = QUESTS.map(q => ({ q, mesh: null, pos: null, marker: null, leaving: 0 }));
    this.t = 0; this.busyT = 0; this.prop = null;
  }
  get total() { return QUESTS.length; }
  save() { try { localStorage.setItem('nijmegen3d.quests', JSON.stringify([...this.done])); } catch {} }
  reset() {
    this.done.clear(); this.save();
    this.game.mission = null; this.busyT = 0;
    this.clearProp();
    for (const g of this.givers) { this.despawn(g); g.leaving = 0; }
  }

  // put a giver on the nearest path or pavement, never inside a building
  place(g) {
    const W = this.game.world, [x, z] = g.q.at;
    const t = W.tileAt(x, z);
    if (!t || !t.data || t.data === 'loading') return false;
    const r = W.roadNear(x, z, 80, [5, 4, 3, 2, 1, 0]) || { x, z, heading: 0 };
    const nx = Math.cos(r.heading), nz = -Math.sin(r.heading);
    const tmp = [];
    let px = r.x, pz = r.z;
    for (const o of [3.2, -3.2, 5, -5, 1.5, -1.5, 0]) {
      const qx = r.x + nx * o, qz = r.z + nz * o;
      if (!W.buildingsNear(qx, qz, tmp).some(b => pointInBuilding(b, qx, qz)) && W.terrain.waterAt(qx, qz) === 0) { px = qx; pz = qz; break; }
    }
    g.pos = new THREE.Vector3(px, 0, pz);
    g.pos.y = W.surfaceAt(px, pz, W.terrain.heightAt(px, pz) + 1.6);
    return true;
  }
  spawn(g) {
    g.mesh = giverMesh(g.q.look);
    g.mesh.position.copy(g.pos);
    g.marker = markerSprite();
    g.marker.scale.setScalar(1.3);
    g.mesh.add(g.marker); g.marker.position.y = 2.7;
    this.scene.add(g.mesh);
  }
  despawn(g) { if (g.mesh) { this.scene.remove(g.mesh); g.mesh = null; g.marker = null; } }

  // the quest that is running now, if any
  active() { const m = this.game.mission; return m?.type === 'quest' ? m : null; }

  // pick the shop of the right kind closest to the giver
  source(q, from) {
    if (q.spot) return { x: q.spot[0], z: q.spot[1], n: q.spotName };
    let best = null, bd = Infinity;
    for (const list of this.game.world.shopsByTile.values()) for (const s of list) {
      if (!q.cats.includes(s[6])) continue;
      const d = Math.hypot(s[0] - from.x, s[1] - from.z);
      if (d > 80 && d < bd) { bd = d; best = s; }
    }
    if (!best) return null;
    return { x: best[0] + best[2] * 3, z: best[1] + best[3] * 3, n: best[7] || 'de winkel' };
  }

  start(g) {
    const q = g.q, src = this.source(q, g.pos);
    if (!src) { this.api.toast(`${q.who}: "Laat maar, de winkel is dicht."`); return; }
    const dd = Math.hypot(src.x - g.pos.x, src.z - g.pos.z);
    this.game.mission = { type: 'quest', g, q, src, stage: 'fetch', x: src.x, z: src.z, t: 0, limit: q.rush ? Math.round(75 + dd * 2 / 4.5) : 0 };
    this.api.toast(`${q.who}: ${q.ask}`, 7);
    this.sound.ding();
    if (q.prop === 'cat') {
      this.prop = catMesh();
      const W = this.game.world;
      this.prop.position.set(src.x, W.surfaceAt(src.x, src.z, W.terrain.heightAt(src.x, src.z) + 1.6), src.z);
      this.scene.add(this.prop);
    }
  }
  clearProp() { if (this.prop) { this.scene.remove(this.prop); this.prop = null; } }

  // called from Game.updateMission while a quest is the mission
  update(dt, player, d) {
    const m = this.game.mission, q = m.q;
    m.t += dt;
    const left = m.limit ? m.limit - m.t : Infinity;
    if (left <= 0) {
      this.clearProp();
      this.game.failMission(`Te laat! ${q.who} is boos weggelopen. Probeer het later nog eens.`);
      return;
    }
    const clock = m.limit ? `nog ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')} · ` : '';
    if (m.stage === 'fetch') {
      m.text = `${q.who}: haal ${q.item} bij ${m.src.n}`;
      m.info = `${clock}€ ${q.reward}`;
      if (this.prop) { this.prop.rotation.y += dt * 0.8; }
      if (d < 6.5) {
        this.clearProp();
        m.stage = 'return'; m.x = m.g.pos.x; m.z = m.g.pos.z;
        this.sound.ding();
        this.api.toast(q.spot ? `Gevonden: ${q.item}! Terug naar ${q.who}` : `${q.item[0].toUpperCase() + q.item.slice(1)} gehaald bij ${m.src.n}. Terug naar ${q.who}!`);
      }
    } else {
      m.text = `Breng ${q.item} naar ${q.who}`;
      m.info = `${clock}€ ${q.reward}`;
      m.x = m.g.pos.x; m.z = m.g.pos.z;
    }
  }

  finish(g) {
    const q = g.q;
    this.done.add(q.id); this.save();
    this.game.money += q.reward; this.game.saveMoney();
    this.game.mission = null;
    this.sound.ding(); setTimeout(() => this.sound.ding(), 200);
    this.api.toast(`${q.who}: ${q.thanks}  + € ${q.reward}  (${this.done.size}/${QUESTS.length} klusjes)`, 6);
    if (g.marker) { g.mesh.remove(g.marker); g.marker = null; }
    g.leaving = 4;
  }

  tick(dt, player, mode) {
    this.t += dt; this.busyT -= dt;
    const px = player.pos.x, pz = player.pos.z;
    const m = this.active();
    if (this.prop && !m) this.clearProp();
    for (const g of this.givers) {
      if (g.leaving > 0) {
        g.leaving -= dt;
        if (g.mesh) { g.mesh.userData.arms[1].rotation.x = -2.6 + Math.sin(this.t * 10) * 0.4; }
        if (g.leaving <= 0) this.despawn(g);
        continue;
      }
      if (this.done.has(g.q.id)) continue;
      const [x, z] = g.q.at;
      const far = Math.hypot(x - px, z - pz);
      if (!g.mesh) {
        if (far < 260 && (g.pos || this.place(g))) this.spawn(g);
        continue;
      }
      if (far > 340 && m?.g !== g) { this.despawn(g); continue; }
      const dx = px - g.pos.x, dz = pz - g.pos.z, dd = Math.hypot(dx, dz);
      // idle: shift a little, look at you when you come close
      if (dd < 25) g.mesh.rotation.y = Math.atan2(dx, dz);
      animatePerson(g.mesh, this.t * 2, 0.03);
      if (g.marker) {
        g.marker.visible = !m || m.g === g;
        g.marker.position.y = 2.7 + Math.sin(this.t * 3) * 0.15;
        g.marker.material.color.set(m?.g === g ? 0x8fe06a : 0xffffff);
      }
      if (dd < 18 && g.marker && Math.abs(player.pos.y - g.pos.y) < 6) {
        const arm = g.mesh.userData.arms[1];
        if (!m) arm.rotation.x = -2.4 + Math.sin(this.t * 8) * 0.35;   // waving you over
      }
      const close = dd < 3.6 && Math.abs(player.pos.y - g.pos.y) < 3 && Math.abs(player.speed || 0) < 6 && mode !== 'bird' && mode !== 'plane' && mode !== 'heli';
      if (!close) continue;
      if (m?.g === g) { if (m.stage === 'return') this.finish(g); }
      else if (!this.game.mission) this.start(g);
      else if (this.busyT <= 0) { this.busyT = 6; this.api.toast(`${g.q.who}: "Maak eerst je andere klus af, dan heb ik iets voor je."`); }
    }
  }

  // minimap: open quests within view
  dots(x, z, r) {
    const out = [];
    const m = this.active();
    if (this.prop && !m) this.clearProp();
    for (const g of this.givers) {
      if (this.done.has(g.q.id) || g.leaving > 0) continue;
      if (m && m.g !== g) continue;
      const p = g.pos || { x: g.q.at[0], z: g.q.at[1] };
      if (Math.hypot(p.x - x, p.z - z) < r) out.push({ x: p.x, z: p.z });
    }
    return out;
  }
}

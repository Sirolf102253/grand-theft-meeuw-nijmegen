import * as THREE from 'three';
import { WEAPONS, LOOT_WEAPONS } from './weapons.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const cash = (a, b) => Math.floor(a + Math.random() * (b - a + 1));

export const LOOT_ITEMS = {
  telefoon: { name: 'Telefoon', icon: '📱', value: 18, description: 'Een gevonden smartphone met een gesprongen scherm.' },
  portemonnee: { name: 'Portemonnee', icon: '👛', value: 24, description: 'Een leren portemonnee die een opkoper nog wel wil hebben.' },
  horloge: { name: 'Horloge', icon: '⌚', value: 45, description: 'Een stevig horloge met nog wat restwaarde.' },
  slotketting: { name: 'Gouden ketting', icon: '📿', value: 40, description: 'Een gouden ketting uit een vergeten lootkist.' },
  schroot: { name: 'Metaalschroot', icon: '⚙️', value: 12, description: 'Bruikbaar metaalschroot voor de opkoper.' },
  medaille: { name: 'Vierdaagsmedaille', icon: '🏅', value: 55, description: 'Een bijzondere medaille voor verzamelaars.' },
  embleem: { name: 'Nuilert-embleem', icon: '😈', value: 90, rare: true, description: 'Een zeldzaam bewijs dat je de Nuilert hebt neergeslagen.' },
};

const MISSIONS = {
  lootrun: { goal: 5, limit: 150, reward: 150, title: 'Lootrun', start: 'Lootrun! Verzamel 5 gemarkeerde kisten binnen 2,5 minuut.' },
  weaponhunt: { goal: 3, limit: 180, reward: 225, title: 'Wapenjacht', start: 'Wapenjacht! Vind 3 wapenkisten binnen 3 minuten.' },
  nuilertjacht: { goal: 3, limit: 180, reward: 250, title: 'Nuilertjacht', start: 'Nuilertjacht! Sla de gemarkeerde Nuilert 3 keer neer binnen 3 minuten.' },
};

let GEO = null, MAT = null;
function assets() {
  if (GEO) return;
  GEO = {
    box: new THREE.BoxGeometry(1.05, 0.75, 1.05),
    beam: new THREE.CylinderGeometry(0.42, 0.42, 40, 8, 1, true),
  };
  MAT = {
    item: new THREE.MeshLambertMaterial({ color: 0xc86b32 }),
    cash: new THREE.MeshLambertMaterial({ color: 0x4b9b62 }),
    weapon: new THREE.MeshLambertMaterial({ color: 0x8a4fd8 }),
    itemBeam: new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending }),
    cashBeam: new THREE.MeshBasicMaterial({ color: 0x70ff90, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending }),
    weaponBeam: new THREE.MeshBasicMaterial({ color: 0xd88aff, transparent: true, opacity: 0.24, depthWrite: false, blending: THREE.AdditiveBlending }),
    missionBeam: new THREE.MeshBasicMaterial({ color: 0xffd400, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending }),
  };
}

export class Loot {
  constructor(game, scene, sound, weapons, api) {
    this.game = game; this.scene = scene; this.sound = sound; this.weapons = weapons; this.api = api;
    this.items = {};
    try {
      const saved = JSON.parse(localStorage.getItem('nijmegen3d.loot')) || {};
      for (const [id, n] of Object.entries(saved)) if (LOOT_ITEMS[id] && Number.isFinite(n) && n > 0) this.items[id] = Math.min(99, Math.floor(n));
    } catch {}
    this.crates = []; this.spawnT = 0; this.seq = 0; this.missionId = null;
  }
  save() { try { localStorage.setItem('nijmegen3d.loot', JSON.stringify(this.items)); } catch {} }
  get count() { return Object.values(this.items).reduce((n, v) => n + v, 0); }
  get value() { return Object.entries(this.items).reduce((n, [id, v]) => n + LOOT_ITEMS[id].value * v, 0); }
  addItem(id, n = 1) {
    if (!LOOT_ITEMS[id]) return;
    this.items[id] = Math.min(99, (this.items[id] || 0) + n);
    this.save();
  }
  clearItems() { this.items = {}; this.save(); }
  reset() {
    for (const q of [...this.crates]) this.remove(q);
    this.items = {}; this.missionId = null; this.save();
  }
  randomItem() { return pick(Object.keys(LOOT_ITEMS).filter(id => !LOOT_ITEMS[id].rare)); }
  randomWeapon() {
    const fresh = LOOT_WEAPONS.filter(id => !this.weapons.owned.has(id));
    return pick(fresh.length ? fresh : LOOT_WEAPONS);
  }
  giveWeapon(id) {
    const fresh = LOOT_WEAPONS.filter(q => !this.weapons.owned.has(q));
    const chosen = id && !this.weapons.owned.has(id) ? id : fresh.length ? pick(fresh) : null;
    if (!chosen) {
      this.game.money += 40; this.game.saveMoney();
      return 'Dubbel wapen omgeruild voor € 40';
    }
    this.weapons.owned.add(chosen); this.weapons.cur = chosen; this.weapons.save(); this.api.syncWeapon?.();
    return `${WEAPONS[chosen].icon} ${WEAPONS[chosen].name} gevonden en uitgerust!`;
  }
  spawnAt(x, z, options = {}) {
    assets();
    const kind = options.kind || 'item';
    const q = {
      id: ++this.seq, x, z, kind,
      item: options.item || this.randomItem(),
      amount: options.amount || (kind === 'cash' ? cash(10, 35) : 1),
      weapon: options.weapon || (kind === 'weapon' ? this.randomWeapon() : null),
      missionId: options.missionId || null,
    };
    const y = options.y ?? this.game.world.surfaceAt(x, z, 1e4);
    const mesh = new THREE.Group();
    const box = new THREE.Mesh(GEO.box, MAT[kind] || MAT.item); box.position.y = 0.48; mesh.add(box);
    const beam = new THREE.Mesh(GEO.beam, q.missionId ? MAT.missionBeam : kind === 'weapon' ? MAT.weaponBeam : kind === 'cash' ? MAT.cashBeam : MAT.itemBeam);
    beam.position.y = 20; mesh.add(beam);
    mesh.position.set(x, y, z); mesh.userData.spinner = box;
    q.mesh = mesh; this.scene.add(mesh); this.crates.push(q);
    return q;
  }
  spawnAmbient(player, options = {}) {
    const at = this.game.randomRoadPoint(player.pos.x, player.pos.z, options.min ?? 45, options.max ?? 420, [2, 3, 5]);
    if (!at) return null;
    const kind = options.kind || pick(['item', 'item', 'item', 'cash', 'cash', 'weapon']);
    return this.spawnAt(at.q.x, at.q.z, { ...options, kind, y: at.q.y });
  }
  remove(q) {
    this.scene.remove(q.mesh);
    const i = this.crates.indexOf(q); if (i >= 0) this.crates.splice(i, 1);
  }
  clearMission() {
    const id = this.missionId;
    if (id === null) return;
    for (const q of [...this.crates]) if (q.missionId === id) this.remove(q);
    for (const p of this.game.peds) if (p.missionId === id) p.missionId = null;
    this.missionId = null;
  }
  dropFromPed(p) {
    if (p.looted) return;
    p.looted = true;
    if (p.type === 'nuilert') {
      this.spawnAt(p.pos.x + 1, p.pos.z, { kind: 'weapon', y: p.pos.y });
      this.spawnAt(p.pos.x - 1, p.pos.z, { kind: 'item', item: 'embleem', y: p.pos.y });
      return;
    }
    if (Math.random() > 0.28) return;
    if (Math.random() < 0.35) this.spawnAt(p.pos.x, p.pos.z, { kind: 'cash', amount: cash(5, 25), y: p.pos.y });
    else this.spawnAt(p.pos.x, p.pos.z, { kind: 'item', y: p.pos.y });
  }
  onKnock(p) {
    this.dropFromPed(p);
    const m = this.game.mission;
    if (m?.type === 'nuilertjacht' && m.id === this.missionId && p.type === 'nuilert' && p.missionId === m.id) this.progress(m);
  }
  collect(q) {
    if (!this.crates.includes(q)) return;
    this.remove(q);
    let msg;
    if (q.kind === 'cash') {
      this.game.money += q.amount; this.game.saveMoney(); msg = `💶 € ${q.amount} gevonden!`;
    } else if (q.kind === 'weapon') msg = this.giveWeapon(q.weapon);
    else {
      this.addItem(q.item, q.amount);
      const item = LOOT_ITEMS[q.item]; msg = `${item.icon} ${item.name} aan je inventory toegevoegd · ${this.items[q.item]} in bezit`;
    }
    this.api.toast(msg); this.sound.ding();
    const m = this.game.mission;
    if (q.missionId && m?.id === q.missionId && m.id === this.missionId) this.progress(m);
  }
  progress(m) {
    m.progress++;
    if (m.progress >= m.goal) this.completeMission(m);
  }
  completeMission(m) {
    const record = this.game.best(m.type, m.t), prize = m.reward + (record ? 75 : 0);
    this.game.money += prize; this.game.saveMoney();
    this.game.mission = null; this.clearMission();
    this.api.toast(`${MISSIONS[m.type].title} voltooid! + € ${prize}${record ? ' inclusief € 75 recordbonus' : ''}`, 6);
    this.sound.ding(); setTimeout(() => this.sound.ding(), 180);
  }
  spawnMissionNuilert(player, m) {
    const p = this.game.spawnPed(player.pos.x, player.pos.z, false, 'nuilert');
    if (p) { p.missionId = m.id; p.looted = false; p.announced = true; m.x = p.pos.x; m.z = p.pos.z; }
    return p;
  }
  startMission(player, type) {
    const cfg = MISSIONS[type]; if (!cfg) return false;
    this.clearMission();
    const id = ++this.seq;
    this.missionId = id;
    const m = { type, id, progress: 0, goal: cfg.goal, t: 0, limit: cfg.limit, reward: cfg.reward, x: player.pos.x, z: player.pos.z };
    this.game.mission = m;
    if (type === 'nuilertjacht') {
      if (!this.spawnMissionNuilert(player, m)) { this.game.mission = null; this.clearMission(); this.api.toast('Geen plek voor de Nuilert gevonden. Probeer het in de stad.'); return true; }
    } else {
      let made = 0;
      for (let i = 0; i < cfg.goal * 5 && made < cfg.goal; i++) if (this.spawnAmbient(player, { kind: type === 'weaponhunt' ? 'weapon' : 'item', missionId: id, min: 70, max: 500 })) made++;
      if (made < cfg.goal) { this.game.mission = null; this.clearMission(); this.api.toast('Niet genoeg laadplekken voor deze missie. Probeer het in de stad.'); return true; }
    }
    this.api.toast(cfg.start, 6); this.sound.ding();
    return true;
  }
  updateMission(dt, player) {
    const m = this.game.mission, cfg = MISSIONS[m?.type];
    if (!cfg || m.id !== this.missionId) return false;
    m.t += dt;
    const left = m.limit - m.t;
    if (left <= 0) { this.game.failMission(`${cfg.title} mislukt: de tijd is om.`); return true; }
    if (m.type === 'nuilertjacht') {
      let p = this.game.peds.find(q => q.type === 'nuilert' && q.missionId === m.id);
      if (!p) p = this.spawnMissionNuilert(player, m);
      if (!p) { this.game.failMission('De Nuilert is spoorloos verdwenen. Missie mislukt.'); return true; }
      m.x = p.pos.x; m.z = p.pos.z;
    } else {
      const remaining = this.crates.filter(q => q.missionId === m.id);
      if (remaining.length) {
        const q = remaining.sort((a, b) => Math.hypot(a.x - player.pos.x, a.z - player.pos.z) - Math.hypot(b.x - player.pos.x, b.z - player.pos.z))[0];
        m.x = q.x; m.z = q.z;
      }
    }
    m.text = `${cfg.title}: ${m.progress}/${m.goal}${m.type === 'lootrun' ? ' kisten' : m.type === 'weaponhunt' ? ' wapenkisten' : ' keer neergeslagen'}`;
    m.info = `nog ${Math.max(0, Math.ceil(left))} s · € ${m.reward} · nieuw record +€ 75`;
    return true;
  }
  update(dt, player, mode) {
    if (this.missionId !== null && this.game.mission?.id !== this.missionId) this.clearMission();
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = this.api.touch ? 2 : 1.2;
      const ambient = this.crates.reduce((n, q) => n + (q.missionId ? 0 : 1), 0);
      if (ambient < (this.api.touch ? 5 : 8)) this.spawnAmbient(player);
    }
    for (const q of [...this.crates]) {
      q.mesh.userData.spinner.rotation.y += dt * 2;
      const d = Math.hypot(q.x - player.pos.x, q.z - player.pos.z);
      if (!q.missionId && d > 750) { this.remove(q); continue; }
      if (d < 2.4 && mode === 'foot') this.collect(q);
    }
  }
  dots(px, pz, r) {
    return this.crates.filter(q => Math.hypot(q.x - px, q.z - pz) < r).map(q => ({ x: q.x, z: q.z, i: q.missionId ? '❗' : q.kind === 'weapon' ? '🎁' : '📦' }));
  }
}

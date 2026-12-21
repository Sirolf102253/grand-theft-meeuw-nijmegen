import * as THREE from 'three';
import { personMesh, addTo, coloredBox, animatePerson } from './game.js';
import { pointInBuilding, passable, pushOut } from './world.js';
import {
  GANGS, SAFE_HOUSES, GANG_STORAGE_KEY, SAFE_HOUSE_STORAGE_KEY, RESUME_STORAGE_KEY,
  gangAt, clampReputation, reputationLabel,
} from './gangData.js';
import { GangAction } from './gangAction.js';
import { gangById } from './gangJobs.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const storageGet = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const storageSet = (key, value) => { try { localStorage.setItem(key, value); } catch {} };
const storageRemove = (key) => { try { localStorage.removeItem(key); } catch {} };

function labelSprite(title, subtitle, color, width = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = 160;
  const g = canvas.getContext('2d');
  g.fillStyle = 'rgba(12,18,26,.88)'; g.fillRect(4, 4, width - 8, 152);
  g.strokeStyle = color; g.lineWidth = 8; g.strokeRect(4, 4, width - 8, 152);
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  let titleSize = 42;
  do { g.font = `800 ${titleSize}px Barlow, Arial, sans-serif`; titleSize -= 2; } while (g.measureText(title).width > width - 36 && titleSize > 20);
  g.fillText(title, width / 2, 62);
  g.fillStyle = '#fff'; g.font = '600 25px Barlow, Arial, sans-serif';
  g.fillText(subtitle, width / 2, 112, width - 36);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  sprite.renderOrder = 7;
  return sprite;
}

function markerMesh(title, subtitle, color, safeHouse = false) {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.09, 8, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.08; group.add(ring);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 2.7, 8), new THREE.MeshLambertMaterial({ color: '#343a40' }));
  pole.position.y = 1.35; group.add(pole);
  if (safeHouse) {
    const cross = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color });
    const vertical = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.85, 0.12), mat);
    const horizontal = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.22, 0.12), mat);
    cross.add(vertical, horizontal); cross.position.set(0, 2.15, 0); group.add(cross);
  }
  const label = labelSprite(title, subtitle, color);
  label.position.y = 3.15; label.scale.set(4.8, 1.5, 1); group.add(label);
  group.userData.ring = ring;
  return group;
}

function memberMesh(gang, member) {
  const mesh = personMesh(member.shirt || gang.color, member.trousers || '#20242c', '#e0b08f', '#2a1d14');
  addTo(mesh, [
    coloredBox(0.5, 0.1, 0.3, 0, 1.5, 0.02, gang.accent),
    coloredBox(0.32, 0.12, 0.32, 0, 1.88, 0, gang.color),
  ]);
  const tag = labelSprite(member.name, `${gang.short} · ${member.role}`, gang.color, 384);
  tag.position.y = 2.35; tag.scale.set(2.7, 1.05, 1); mesh.add(tag);
  mesh.userData.nameTag = tag;
  return mesh;
}

export class GangSystem {
  constructor(game, scene, sound, api) {
    this.game = game; this.scene = scene; this.sound = sound; this.api = api;
    this.root = new THREE.Group(); this.root.name = 'gangs-and-safehouses'; scene.add(this.root);
    this.members = []; this.markers = []; this.t = 0; this.currentGang = null; this.lastTerritory = null;
    this.reputation = {};
    try {
      const saved = JSON.parse(storageGet(GANG_STORAGE_KEY) || '{}');
      for (const gang of GANGS) this.reputation[gang.id] = clampReputation(Number(saved[gang.id]));
    } catch { for (const gang of GANGS) this.reputation[gang.id] = 0; }
    for (const gang of GANGS) if (!Number.isFinite(this.reputation[gang.id])) this.reputation[gang.id] = 0;
    this.activeSafeHouse = storageGet(SAFE_HOUSE_STORAGE_KEY) || null;
    if (!SAFE_HOUSES.some(h => h.id === this.activeSafeHouse)) {
      this.activeSafeHouse = null;
      storageRemove(SAFE_HOUSE_STORAGE_KEY); storageRemove(RESUME_STORAGE_KEY);
    }
    this.action = new GangAction(this);
    this.buildMarkers(); this.refreshMarkers();
    game.gangs = this;
  }

  groundAt(x, z, yMax = 1e4) {
    return this.game.world.surfaceAt(x, z, yMax);
  }

  buildMarkers() {
    for (const gang of GANGS) {
      const marker = markerMesh(`${gang.icon} ${gang.name}`, gang.motto, gang.color);
      marker.position.set(gang.entryX, this.groundAt(gang.entryX, gang.entryZ) + 0.03, gang.entryZ);
      marker.userData.kind = 'gang'; marker.userData.id = gang.id;
      this.root.add(marker); this.markers.push(marker);
    }
    for (const house of SAFE_HOUSES) {
      const subtitle = house.fictional ? 'FICTIEVE LOCATIE · F rusten en opslaan' : 'SAFE HOUSE · F rusten en opslaan';
      const marker = markerMesh(`🏠 ${house.name}`, subtitle, house.color, true);
      marker.position.set(house.x, this.groundAt(house.x, house.z) + 0.03, house.z);
      marker.userData.kind = 'safehouse'; marker.userData.id = house.id;
      this.root.add(marker); this.markers.push(marker);
    }
  }

  // the ring at the entrance has the colour of whoever is in charge there
  refreshMarkers() {
    for (const m of this.markers) if (m.userData.kind === 'gang') m.userData.ring.material.color.set(gangById(this.action.holder(m.userData.id)).color);
  }
  // called by Game.updateMission
  updateMission(dt, player, d) { this.action.updateMission(dt, player, d); }

  saveReputation() { storageSet(GANG_STORAGE_KEY, JSON.stringify(this.reputation)); }
  getReputation(id) { return clampReputation(this.reputation[id]); }
  reputationText(id) { return reputationLabel(this.getReputation(id)); }

  changeReputation(id, amount) {
    this.reputation[id] = clampReputation(this.getReputation(id) + amount);
    this.saveReputation();
    return this.reputation[id];
  }

  findSpot(x, z, gangId) {
    const W = this.game.world;
    const road = W.roadNear(x, z, 100, [5, 4, 3, 2, 1, 0]);
    const base = road || { x, z, heading: 0 };
    const nx = Math.cos(base.heading), nz = -Math.sin(base.heading);
    const candidates = [0, 3.2, -3.2, 5, -5, 1.5, -1.5, 8, -8].map(offset => ({ x: base.x + nx * offset, z: base.z + nz * offset }));
    if (!road) candidates.push({ x, z });
    for (const candidate of candidates) {
      const { x: px, z: pz } = candidate;
      if (W.terrain.waterAt(px, pz) !== 0) continue;
      if (this.members.some(p => p.gangId === gangId && Math.hypot(p.pos.x - px, p.pos.z - pz) < 1.25)) continue;
      const buildings = W.buildingsNear(px, pz, []);
      if (buildings.some(b => pointInBuilding(b, px, pz) && !passable(b, px, pz))) continue;
      return { x: px, z: pz, heading: base.heading || 0 };
    }
    return null;
  }

  spawnMember(gang, member) {
    const spot = this.findSpot(gang.entryX + member.offset[0], gang.entryZ + member.offset[1], gang.id);
    if (!spot) return null;
    const mesh = memberMesh(gang, member);
    const y = this.groundAt(spot.x, spot.z);
    const p = {
      type: 'gang', gangMember: true, gangId: gang.id, memberName: member.name, role: member.role,
      idle: true, state: 'idle', mesh, pos: new THREE.Vector3(spot.x, y, spot.z), home: new THREE.Vector3(spot.x, y, spot.z),
      heading: spot.heading, phase: Math.random() * 6, t: 0, vel: new THREE.Vector3(), talkT: 0, speed: 0,
      gang, member, hitRecorded: false, interactT: 0, praiseT: 0, spin: 0, hp: 5, cool: 0,
    };
    mesh.position.copy(p.pos); mesh.rotation.y = p.heading;
    this.scene.add(mesh); this.game.peds.push(p); this.members.push(p);
    return p;
  }

  despawnMember(p) {
    this.scene.remove(p.mesh);
    p.mesh.traverse(o => { if (o.isMesh) o.geometry?.dispose(); });
    const tag = p.mesh.userData.nameTag;
    if (tag) { tag.material?.map?.dispose(); tag.material?.dispose(); }
    const i = this.game.peds.indexOf(p); if (i >= 0) this.game.peds.splice(i, 1);
    const j = this.members.indexOf(p); if (j >= 0) this.members.splice(j, 1);
    if (p.squad) p.squad.units = p.squad.units.filter(q => q !== p);
  }

  nearestMember(x, z, maxD = 3.4, y = null) {
    let best = null, bd = maxD;
    for (const p of this.members) {
      if (p.state === 'down') continue;
      const d = Math.hypot(p.pos.x - x, p.pos.z - z);
      if (d < bd && (y === null || Math.abs(p.pos.y - y) < 4)) { best = p; bd = d; }
    }
    return best;
  }

  talkTo(p) {
    if (!p || p.state === 'down') return false;
    if (this.t < p.interactT) return true;
    p.interactT = this.t + 0.8;
    const gang = p.gang;
    const said = this.action.talk(p);
    if (said === '') return true;                         // a job was taken or finished: that has its own message
    const rep = this.getReputation(gang.id);
    const line = said || (rep <= -25 ? 'We zijn nog niet klaar met je. Loop maar door.' : pick(gang.lines));
    if (rep > -25 && this.t >= p.praiseT) { p.praiseT = this.t + 60; this.changeReputation(gang.id, 2); }
    this.api.toast(`${p.memberName} (${gang.name}): “${line}” · reputatie ${this.reputationText(gang.id)}`, said ? 8 : 5);
    this.sound.ding?.();
    return true;
  }

  onMemberHit(p) {
    if (!p?.gangMember || p.hitRecorded) return;
    p.hitRecorded = true;
    if (this.action.onHit(p)) return;
    const gang = p.gang;
    this.changeReputation(gang.id, -12);
    for (const other of this.members) {
      if (other.gangId === gang.id && other !== p && other.state !== 'down' && Math.hypot(other.pos.x - p.pos.x, other.pos.z - p.pos.z) < 22) {
        other.state = 'flee'; other.t = 3; other.chase = false;
      }
    }
    this.api.toast(`${p.memberName} van ${gang.name} zal dit niet vergeten · reputatie ${this.reputationText(gang.id)}`, 4);
  }

  nearestSafeHouse(x, z, maxD = 5.5, y = null) {
    let best = null, bd = maxD;
    for (const house of SAFE_HOUSES) {
      const d = Math.hypot(house.x - x, house.z - z);
      if (d < bd && (y === null || Math.abs(this.groundAt(house.x, house.z) - y) < 5)) { best = house; bd = d; }
    }
    return best;
  }

  useSafeHouse(house) {
    if (!house) return false;
    this.activeSafeHouse = house.id;
    storageSet(SAFE_HOUSE_STORAGE_KEY, house.id);
    this.game.heat = 0; this.game.stars = 0; this.game.lostT = 0; this.game.bustT = 0;
    this.game.energyT = Math.max(this.game.energyT, 180);
    this.api.onSafeHouse?.(house);
    this.api.toast(`🏠 ${house.name}: voortgang opgeslagen, wantedsterren gewist en respawnpunt ingesteld.`, 5);
    this.sound.ding?.();
    return true;
  }

  respawnPoint() {
    const house = SAFE_HOUSES.find(h => h.id === this.activeSafeHouse);
    return house ? { x: house.x, z: house.z, h: house.entryH ?? 0, name: house.name } : null;
  }

  saveResume(player, mode, timeName) {
    if (!this.activeSafeHouse) return;
    storageSet(RESUME_STORAGE_KEY, JSON.stringify({ x: player.pos.x, z: player.pos.z, h: player.heading, mode, time: timeName }));
  }

  statusText() {
    const parts = [];
    if (this.currentGang) parts.push(`${this.currentGang.icon} ${this.currentGang.name} · ${this.reputationText(this.currentGang.id)}${this.action.status(this.currentGang)}`);
    const house = SAFE_HOUSES.find(h => h.id === this.activeSafeHouse);
    if (house) parts.push(`🏠 Respawnpunt: ${house.name}`);
    return parts.join(' · ');
  }

  dots(x, z, radius) {
    const out = [];
    for (const gang of GANGS) if (Math.hypot(gang.entryX - x, gang.entryZ - z) < radius) out.push({ x: gang.entryX, z: gang.entryZ, i: gang.icon, n: gang.name + (this.action.work.held[gang.id] ? ' (bezet)' : ''), color: gangById(this.action.holder(gang.id)).color });
    for (const house of SAFE_HOUSES) if (Math.hypot(house.x - x, house.z - z) < radius) out.push({ x: house.x, z: house.z, i: '🏠', n: house.name, color: house.color });
    return [...out, ...this.action.dots(x, z, radius)];
  }

  mapDots() { return this.dots(0, 0, Infinity); }

  collide(p) {
    const W = this.game.world;
    for (const b of W.buildingsNear(p.pos.x, p.pos.z, [])) {
      if (b.top < p.pos.y + 0.5 || b.ground > p.pos.y + 3 || passable(b, p.pos.x, p.pos.z)) continue;
      const po = pushOut(b, p.pos.x, p.pos.z, 0.35);
      if (po) { p.pos.x += po.nx * po.push; p.pos.z += po.nz * po.push; }
    }
  }

  updateMember(p, dt, player, mode) {
    const px = player.pos.x, pz = player.pos.z;
    const d = Math.hypot(p.pos.x - px, p.pos.z - pz);
    if (p.state === 'down' && !p.hitRecorded) this.onMemberHit(p);
    if (p.state !== 'down') p.hitRecorded = false;
    if (p.state === 'down') {
      p.t -= dt;
      p.vel.y -= 14 * dt;
      p.pos.addScaledVector(p.vel, dt);
      const ground = this.groundAt(p.pos.x, p.pos.z, p.pos.y + 1);
      if (p.pos.y < ground) { p.pos.y = ground; p.vel.multiplyScalar(0.5); p.vel.y = Math.abs(p.vel.y) * 0.3; }
      p.mesh.rotation.x += (p.spin || 0) * dt; p.spin *= 0.97;
      if (p.t < 0) {
        p.mesh.rotation.x = 0; p.vel.set(0, 0, 0);
        if (p.side || p.foe || p.soldier) p.state = this.action.recover(p); else { p.state = 'flee'; p.t = 4; }
      }
    } else if (p.state === 'flee') {
      p.t -= dt;
      const dx = p.pos.x - px, dz = p.pos.z - pz, length = Math.hypot(dx, dz) || 1;
      p.heading = Math.atan2(dx, dz);
      p.pos.x += dx / length * 4.5 * dt; p.pos.z += dz / length * 4.5 * dt;
      this.collide(p);
      p.pos.y = this.groundAt(p.pos.x, p.pos.z, p.pos.y + 1);
      p.phase += dt * 12; animatePerson(p.mesh, p.phase, 0.85);
      if (p.t < 0) { p.state = this.action.recover(p); p.t = 0; }
    } else if (this.action.handles(p)) {
      this.action.move(p, dt, player, mode);
    } else if (p.state === 'return') {
      p.lostT = (p.lostT || 0) + dt;
      const dx = p.home.x - p.pos.x, dz = p.home.z - p.pos.z, length = Math.hypot(dx, dz);
      // home, or hopelessly stuck behind a house while nobody is looking
      if (length < 0.6 || (p.lostT > 25 && d > 35)) { p.state = 'idle'; p.pos.copy(p.home); p.lostT = 0; if (!p.side) p.hp = 5; }
      else {
        p.heading = Math.atan2(dx, dz);
        p.pos.x += dx / length * 2.4 * dt; p.pos.z += dz / length * 2.4 * dt;
        this.collide(p); p.pos.y = this.groundAt(p.pos.x, p.pos.z, p.pos.y + 1);
        p.phase += dt * 7; animatePerson(p.mesh, p.phase, 0.45);
      }
    } else if (p.state === 'dance') {
      p.t -= dt; p.phase += dt * 10;
      const [la, ra] = p.mesh.userData.arms;
      la.rotation.x = -2.6 + Math.sin(p.phase) * 0.5; ra.rotation.x = -2.6 - Math.sin(p.phase) * 0.5;
      if (p.t < 0) { p.state = this.action.recover(p); la.rotation.x = ra.rotation.x = 0; }
    } else {
      if (d < 14 && Math.abs(p.pos.y - player.pos.y) < 5) p.heading = Math.atan2(px - p.pos.x, pz - p.pos.z);
      p.pos.y = this.groundAt(p.pos.x, p.pos.z, p.pos.y + 1);
      p.phase += dt; animatePerson(p.mesh, this.t * 2 + p.phase, 0.035);
    }
    if ((mode === 'car' || mode === 'bike' || mode === 'horse') && p.state !== 'down') {
      const dx = p.pos.x - px, dz = p.pos.z - pz, distance = Math.hypot(dx, dz) || 1;
      if (distance < (mode === 'bike' ? 1.3 : 2.2) && Math.abs(player.speed) > 4 && Math.abs(p.pos.y - player.pos.y) < 2.5) {
        p.state = 'down'; p.t = 3.2; p.spin = 6 + Math.random() * 6;
        const velocity = Math.abs(player.speed) * (mode === 'bike' ? 0.6 : 1);
        p.vel.set(Math.sin(player.heading) * velocity + dx / distance * 2, 4 + velocity * 0.4, Math.cos(player.heading) * velocity + dz / distance * 2);
        player.speed *= 0.85; this.game.addHeat(1); this.sound.crash?.(0.5);
        this.api.toast(`${p.memberName || `Iemand van ${p.gang.name}`} is geraakt door je voertuig!`);
      }
    }
    p.mesh.position.copy(p.pos);
    if (p.state === 'dance') p.mesh.position.y += Math.abs(Math.sin(p.phase * 0.5)) * 0.35;
    p.mesh.rotation.y = p.heading + (p.state === 'dance' ? p.phase * 0.6 : 0);
    if (p.mesh.userData.nameTag) p.mesh.userData.nameTag.visible = d < 95;
  }

  update(dt, player, mode) {
    this.t += dt;
    const px = player.pos.x, pz = player.pos.z;
    for (const marker of this.markers) {
      const d = Math.hypot(marker.position.x - px, marker.position.z - pz);
      marker.visible = d < 750;
      if (marker.userData.ring) marker.userData.ring.rotation.z += dt * 0.35;
    }
    const territory = gangAt(px, pz);
    if (territory?.id !== this.currentGang?.id) {
      this.currentGang = territory;
      if (territory && this.lastTerritory !== territory.id && mode !== 'bird' && mode !== 'plane') {
        this.api.toast(`${territory.icon} ${territory.name}: “${territory.motto}” · reputatie ${this.reputationText(territory.id)}`, 5);
        this.lastTerritory = territory.id;
      }
    }
    for (const gang of GANGS) {
      const d = Math.hypot(px - gang.x, pz - gang.z);
      if (d < 430) for (const member of gang.members) {
        if (!this.members.some(p => p.gangId === gang.id && p.memberName === member.name)) this.spawnMember(gang, member);
      }
      if (d > 580) for (const p of [...this.members]) if (p.gangId === gang.id) this.despawnMember(p);
    }
    for (const p of [...this.members]) {
      if (!this.game.peds.includes(p)) { this.despawnMember(p); continue; }
      this.updateMember(p, dt, player, mode);
    }
    this.action.update(dt, player, mode);
  }

  reset() {
    this.action.reset();
    for (const p of [...this.members]) this.despawnMember(p);
    this.currentGang = null; this.lastTerritory = null;
  }

  resetProgress() {
    this.reset();
    for (const gang of GANGS) this.reputation[gang.id] = 0;
    this.action.resetProgress();
    this.activeSafeHouse = null;
    storageRemove(GANG_STORAGE_KEY); storageRemove(SAFE_HOUSE_STORAGE_KEY); storageRemove(RESUME_STORAGE_KEY);
  }
}

import * as THREE from 'three';
import { CAMPUS_STORAGE_KEY, RU_STUDY, GYM_EGGS } from './campusData.js';

const storageGet = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const storageSet = (key, value) => { try { localStorage.setItem(key, value); } catch {} };
const storageRemove = (key) => { try { localStorage.removeItem(key); } catch {} };

function labelSprite(title, subtitle, color, width = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = 144;
  const g = canvas.getContext('2d');
  g.fillStyle = 'rgba(12,18,26,.9)'; g.fillRect(4, 4, width - 8, 136);
  g.strokeStyle = color; g.lineWidth = 7; g.strokeRect(4, 4, width - 8, 136);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = color;
  let size = 38;
  do { g.font = `800 ${size}px Barlow, Arial, sans-serif`; size -= 2; } while (g.measureText(title).width > width - 32 && size > 18);
  g.fillText(title, width / 2, 55);
  g.fillStyle = '#fff'; g.font = '600 23px Barlow, Arial, sans-serif';
  g.fillText(subtitle, width / 2, 103, width - 32);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  sprite.renderOrder = 8;
  return sprite;
}

function signMarker() {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.08, 8, 32), new THREE.MeshBasicMaterial({ color: RU_STUDY.color, transparent: true, opacity: 0.85 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.08; group.add(ring);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.8, 8), new THREE.MeshLambertMaterial({ color: '#343a40' }));
  pole.position.y = 1.4; group.add(pole);
  const label = labelSprite('🎓 RU · Studie & skills', 'F: colleges en vaardigheden kopen', RU_STUDY.color, 640);
  label.position.y = 3.25; label.scale.set(5.8, 1.3, 1); group.add(label);
  group.userData.ring = ring; group.userData.label = label;
  return group;
}

function eggMarker(egg) {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.025, 6, 24), new THREE.MeshBasicMaterial({ color: '#ffd400', transparent: true, opacity: 0.6 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.04; group.add(ring);
  let object;
  if (egg.id === 'gym_steen') object = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), new THREE.MeshLambertMaterial({ color: '#b8b0a0' }));
  else if (egg.id === 'gym_bell') object = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.05, 6, 16), new THREE.MeshLambertMaterial({ color: '#e7b93f' }));
  else object = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.035, 0.32), new THREE.MeshLambertMaterial({ color: '#e8d9a8' }));
  object.position.y = egg.id === 'gym_diploma' ? 0.12 : 0.38; group.add(object);
  const label = labelSprite(`${egg.icon} ${egg.name}`, egg.hint, '#ffd400', 512);
  label.position.y = 1.5; label.scale.set(3.1, 0.85, 1); label.visible = false; group.add(label);
  group.userData.ring = ring; group.userData.label = label; group.userData.object = object;
  return group;
}

export class CampusSystem {
  constructor(game, scene, sound, api) {
    this.game = game; this.scene = scene; this.sound = sound; this.api = api;
    this.root = new THREE.Group(); this.root.name = 'campus-study-and-gym-eggs'; scene.add(this.root);
    this.markers = []; this.found = new Set();
    try {
      const saved = JSON.parse(storageGet(CAMPUS_STORAGE_KEY) || '{}');
      for (const id of saved.found || []) if (GYM_EGGS.some(egg => egg.id === id)) this.found.add(id);
    } catch {}
    this.buildMarkers();
    game.campus = this;
  }

  groundAt(x, z) { return this.game.world.surfaceAt(x, z, 1e4); }

  buildMarkers() {
    const study = signMarker();
    study.position.set(RU_STUDY.x, this.groundAt(RU_STUDY.x, RU_STUDY.z) + 0.03, RU_STUDY.z);
    study.userData.kind = 'study'; study.userData.id = RU_STUDY.id;
    this.root.add(study); this.markers.push(study);
    for (const egg of GYM_EGGS) {
      const marker = eggMarker(egg);
      marker.position.set(egg.x, this.groundAt(egg.x, egg.z) + 0.03, egg.z);
      marker.userData.kind = 'egg'; marker.userData.id = egg.id;
      this.root.add(marker); this.markers.push(marker);
      this.syncEggMarker(marker, egg);
    }
  }

  syncEggMarker(marker, egg) {
    const found = this.found.has(egg.id);
    marker.userData.ring.material.color.set(found ? '#8df07a' : '#ffd400');
    marker.userData.ring.material.opacity = found ? 0.35 : 0.6;
  }

  save() { storageSet(CAMPUS_STORAGE_KEY, JSON.stringify({ found: [...this.found] })); }

  nearestInteraction(x, z, y = null) {
    let best = null, bestD = Infinity;
    const consider = (kind, data, radius) => {
      const d = Math.hypot(data.x - x, data.z - z);
      if (d > radius || d >= bestD) return;
      if (y !== null && Math.abs(this.groundAt(data.x, data.z) - y) > 4) return;
      best = { kind, data, distance: d }; bestD = d;
    };
    consider('study', RU_STUDY, RU_STUDY.radius);
    for (const egg of GYM_EGGS) consider('egg', egg, egg.radius);
    return best;
  }

  hintAt(x, z, y, key = 'F') {
    const interaction = this.nearestInteraction(x, z, y);
    if (!interaction) return '';
    if (interaction.kind === 'study') return `${key}: studeren bij de RU · skills kopen`;
    const egg = interaction.data;
    return `${key}: ${egg.hint}${this.found.has(egg.id) ? ' · al gevonden' : ''}`;
  }

  interact(interaction) {
    if (!interaction) return false;
    if (interaction.kind === 'study') { this.api.onStudy?.(RU_STUDY); return true; }
    const egg = interaction.data;
    const first = !this.found.has(egg.id);
    this.found.add(egg.id); this.save();
    const marker = this.markers.find(m => m.userData.kind === 'egg' && m.userData.id === egg.id);
    if (marker) this.syncEggMarker(marker, egg);
    this.api.onEgg?.(egg, first);
    return true;
  }

  dots(x, z, radius) {
    return Math.hypot(RU_STUDY.x - x, RU_STUDY.z - z) < radius ? [{ x: RU_STUDY.x, z: RU_STUDY.z, i: '🎓', n: 'RU · Studie & skills', color: RU_STUDY.color }] : [];
  }

  mapDots() { return this.dots(0, 0, Infinity); }

  update(dt, player) {
    const px = player.pos.x, pz = player.pos.z;
    for (const marker of this.markers) {
      const d = Math.hypot(marker.position.x - px, marker.position.z - pz);
      const study = marker.userData.kind === 'study';
      marker.visible = d < (study ? 650 : 55);
      marker.userData.label.visible = d < (study ? 140 : 13);
      marker.userData.ring.rotation.z += dt * (study ? 0.35 : 0.7);
      if (marker.userData.object) marker.userData.object.rotation.y += dt * 0.8;
    }
  }

  resetProgress() {
    this.found.clear(); storageRemove(CAMPUS_STORAGE_KEY);
    for (const marker of this.markers) {
      const egg = GYM_EGGS.find(e => e.id === marker.userData.id);
      if (egg) this.syncEggMarker(marker, egg);
    }
  }
}

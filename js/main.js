import * as THREE from 'three';
import { Terrain, World, fetchBytes, gunzip, SIZE, pointInBuilding, passable, FAV_CAFES } from './world.js';
import { TIPPELZONE, inTippelzone, setTowerClocks, updateLandmarks } from './landmarks.js';
import { buildRodeDorp, updateRodeDorp, RODE_DORP } from './rodeDorp.js';
import { createWindmills } from './windmills.js';
import { Car, Plane, Boat, Bird, Heli } from './vehicles.js';
import { Sound } from './audio.js';
import { Game, Walker, Bicycle, Horse, horseMesh, PLAYER_SKINS, applyPlayerAccessories, setPlayerModelFactory } from './game.js';
import { loadModels, createPlayerModel, createCarModel } from './models.js';
import { Weapons, weaponForHand, swingPose, WEAPONS } from './weapons.js';
import { Loot, LOOT_ITEMS } from './loot.js';
import { Voice } from './voice.js';
import { hideSpecks } from './scatter.js';
import { searchTime } from './policeData.js';
import { itemsForShop, nearestShop, SHOP_GROUPS } from './shops.js';
import { WELVAART_FILE, areaKey, TIERS, tier, localPrice, priceNote, heatFactor, tipFactor, describe } from './welvaartData.js';
import { Quests } from './quests.js';
import { Multiplayer } from './multiplayer.js';
import { GangSystem } from './gangs.js';
import { GANG_WORK_KEY } from './gangJobs.js';
import { Extras } from './extras.js';
import { KINDS } from './kindsData.js';
import { EXTRAS_KEY } from './extrasData.js';
import { GANGS, SAFE_HOUSES, RESUME_STORAGE_KEY, GANG_STORAGE_KEY, SAFE_HOUSE_STORAGE_KEY } from './gangData.js';
import { GAME_VERSION, CHANGELOG } from './release.js';
import { CampusSystem } from './campus.js';
import { packSave, unpackSave, applySave, readPlace, readSave, describeSave, newCode, cleanCode, isSave, offer, fetchSave, PLACE_KEY } from './transfer.js';
import { readOnline, writeOnline, newRecoveryCode, cleanRecoveryCode, formatCode, keepOnline, fetchOnline, removeOnline, ranking } from './online.js';
import { CAMPUS_STORAGE_KEY, RU_STUDY, GYM_LAYOUT } from './campusData.js';
import { TRAVEL_STORAGE_KEY, placeId, readTravelUnlocks, availableTravelPlaces, discoverTravelPlace } from './travelData.js';
let weapons = null, quests = null, mp = null, voice = null, loot = null, gangs = null, campus = null, extras = null;
import { Effects } from './effects.js';
let effects;
let windmills = null;
let game, parked = false, bikeParked = false;
const transitRide = {
  label: 'OV', cam: { dist: 34, height: 9, look: 3 }, pos: new THREE.Vector3(), heading: 0, speed: 0, vy: 0, pitch: 0, bank: 0, message: null,
  mesh: new THREE.Group(), tr: null, kind: null, lastExit: null,
  place() {},
  update() {
    const tr = this.tr, list = this.kind === 'train' ? game.trains : game.buses;
    if (!tr || !list.includes(tr)) { this.message = 'De rit is geëindigd'; leaveTransit(true); return; }
    const m = this.kind === 'train' ? tr.cars[0] : tr.mesh;
    this.pos.copy(m.position); this.pos.y += this.kind === 'train' ? 2 : 1.4;
    this.heading = m.rotation.y; this.speed = tr.speed;
    this.mesh.position.copy(this.pos);
    const exit = game.transitExitPoint(tr); if (exit) this.lastExit = exit;
  },
  kmh() { return Math.abs(this.speed) * 3.6; },
  setNight() {},
};
function boardTransit(tr, kind) {
  const foot = vehicles.foot, fare = kind === 'train' ? 4 : 2;
  scene.remove(foot.mesh);
  transitRide.tr = tr; transitRide.kind = kind; transitRide.lastExit = game.transitExitPoint(tr);
  transitRide.label = kind === 'train' ? 'Trein' : 'Bus';
  transitRide.cam = kind === 'train' ? { dist: 34, height: 9, look: 3 } : { dist: 20, height: 7, look: 2 };
  game.ride = tr; mode = kind; veh = transitRide; transitRide.update();
  cam.init = false; syncModeUI();
  if (game.money >= fare) { game.money -= fare; game.saveMoney(); toast(`Ingecheckt: € ${fare}. Goede reis!`); }
  else toast('Geen saldo… zwartrijden dan maar');
  sound.ding();
}
function leaveTransit(force = false) {
  const tr = transitRide.tr, kind = transitRide.kind, foot = vehicles.foot;
  let exit = game.transitExitPoint(tr) || (force ? transitRide.lastExit : null);
  if (!exit && force) {
    const r = world.roadNear(transitRide.pos.x, transitRide.pos.z, 100, [2, 3, 4, 5]);
    exit = { x: r?.x ?? transitRide.pos.x, z: r?.z ?? transitRide.pos.z, heading: transitRide.heading };
  }
  if (!exit) { toast(kind === 'train' ? 'Wacht tot de trein stilstaat bij een perron' : 'Wacht tot de bus stilstaat bij een halte'); return; }
  game.ride = null; transitRide.tr = null; transitRide.kind = null; transitRide.lastExit = null;
  mode = 'foot'; veh = foot; scene.add(foot.mesh);
  foot.place(exit.x, exit.z, exit.heading);
  if (exit.y !== undefined) { foot.pos.y = exit.y; foot.mesh.position.copy(foot.pos); }
  cam.init = false; syncModeUI();
  toast(kind === 'train' ? `Uitgecheckt bij ${exit.stop?.n || 'het station'}` : `Uitgestapt bij ${exit.stop?.n || 'de halte'}`);
}
const sound = new Sound();

const BASE = 'data/';
const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const MANEGE = { x: 12680.5, z: 13165.2 };
const HORSE_SPOTS = [
  [12710.5, 13165.2, -2.82, '#8b5a2b'], [12700.5, 13155.2, -2.82, '#3b2b26'],
  [12710.5, 13155.2, -2.82, '#c49a6c'], [12700.5, 13175.2, -2.82, '#e5e0d8'],
];

const PLACES = [
  ['Waalbrug', 12470, 10035], ['Valkhof', 12290, 10075], ['Stevenskerk', 11765, 10112], ['Grote Markt', 11813, 10135], ['Station Nijmegen', 11058, 10596],
  ['De Oversteek', 10333, 9354], ['Spiegelwaal', 11296, 9181, 'boat'], ['Goffertpark', 9870, 12417], ['Radboud Campus', 11943, 13182],
  ['RU — Studie & skills', RU_STUDY.x, RU_STUDY.z, 'foot'], ['Stedelijk Gymnasium', GYM_LAYOUT.entrance.x, GYM_LAYOUT.entrance.z, 'foot'],
  ['Rode Dorp (Esdoornplein)', RODE_DORP.x, RODE_DORP.z, 'foot'],
  ['Manege Brakkenstein', MANEGE.x, MANEGE.z, 'foot'],
  ['Zonnekarretje (Hezelstraat)', 11555, 10067.4, 'foot'],
  ['Dukenburg', 7118, 13434], ['Heilig Landstichting', 14013, 13391], ['Ooijpolder', 16466, 9479], ['Lent', 12324, 8284],
  ['Oosterhout', 9282, 6523], ['Elst', 10701, 2131], ['Beuningen', 5093, 8661], ['Wijchen', 2296, 14460],
  ['Wijchens Meer', 2844, 13679, 'boat'], ['Maas-Waalkanaal', 8276, 10980, 'boat'],
  ['Zweefvliegveld Malden', 12665, 16728, 'foot'], ['Radboudumc (traumaheli)', 11800, 12838, 'foot'],
  ['Goffertstadion (NEC)', 9925, 12985, 'foot'],   ['Marikenstraat', 12030, 10290, 'foot'], ['De Lindenberg', 12150, 10140, 'foot'],
  ['Politiebureau', 11222, 10430, 'foot'],
  ['Café Jos', 12843, 11380, 'foot'], ['Café de Fiets', 11928, 10109.5, 'foot'], ['Camelot', 11887, 10134, 'foot'], ['Blonde Pater', 11685, 10139, 'foot'], ['Samson', 11717, 10223, 'foot'],
  ...GANGS.map(g => [`Bende: ${g.name}`, g.entryX, g.entryZ, 'foot']),
  ...SAFE_HOUSES.map(h => [`Safe house: ${h.name}`, h.x, h.z, 'foot', 'safehouse']),
];
let travelUnlocked = new Set(), travelDiscoveryT = 0;
function availablePlaces() { return availableTravelPlaces(PLACES, travelUnlocked); }
function saveTravelUnlocks() { storageSet(TRAVEL_STORAGE_KEY, JSON.stringify([...travelUnlocked])); }
function loadTravelUnlocks(existingGame) {
  travelUnlocked = readTravelUnlocks(storageGet(TRAVEL_STORAGE_KEY), PLACES, existingGame);
  saveTravelUnlocks();
}
function resetTravelUnlocks() {
  travelUnlocked = readTravelUnlocks(null, PLACES, false);
  travelDiscoveryT = 0;
  saveTravelUnlocks();
}
function updateTravelDiscovery(dt) {
  if (!playing) return;
  travelDiscoveryT -= dt;
  if (travelDiscoveryT > 0) return;
  travelDiscoveryT = 1;
  const place = discoverTravelPlace(PLACES, travelUnlocked, veh.pos.x, veh.pos.z);
  if (!place) return;
  travelUnlocked.add(placeId(place[0]));
  saveTravelUnlocks();
  buildGotoMenu();
  buildNewGamePlaces();
  toast(`🧭 Fast travel ontgrendeld: ${place[0]}`, 5);
}
let favCafes = [], allShops = [], shopMarkers = [];

// ------------------------------------------------------------------ renderer, scene
const canvas = $('c');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch, powerPreference: 'high-performance' });
} catch (e) {
  $('noGL').classList.add('show');
  throw e;
}
const maxPR = Math.min(devicePixelRatio, isTouch ? 1.5 : 1.75);
renderer.setPixelRatio(maxPR);
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 1, 26000);
scene.fog = new THREE.Fog(0xb9cfe0, 800, 5000);
const hemi = new THREE.HemisphereLight(0xbcd4ec, 0x6b6455, 2.2);
const sun = new THREE.DirectionalLight(0xfff3e0, 2.6);
scene.add(hemi, sun, sun.target);

// sky dome with sun glow and stars
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunGlow: { value: new THREE.Color() }, stars: { value: 0 } },
  vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
  fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunGlow; uniform float stars; varying vec3 vDir;
    float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
    void main(){ vec3 d = normalize(vDir); float h = max(d.y, 0.0);
      vec3 c = mix(hor, top, pow(h, 0.55));
      float s = max(dot(d, normalize(sunDir)), 0.0);
      c += sunGlow * (pow(s, 600.0) * 4.0 + pow(s, 12.0) * 0.35);
      if (stars > 0.0) { vec3 q = floor(d * 380.0); float st = step(0.9965, hash(q)) * smoothstep(0.02, 0.25, d.y); c += vec3(st) * stars * (0.5 + 0.5 * hash(q + 1.0)); }
      if (d.y < 0.0) c = hor;
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(20000, 32, 16), skyMat);
sky.renderOrder = -1;
scene.add(sky);

// rain: short streaks in a box that follows the camera
const RAIN_N = isTouch ? 1500 : 4000;
const rainPos = new Float32Array(RAIN_N * 6);
for (let i = 0; i < RAIN_N; i++) { const x = (Math.random() - 0.5) * 90, y = Math.random() * 50, z = (Math.random() - 0.5) * 90; rainPos.set([x, y, z, x - 0.05, y - 0.9, z], i * 6); }
const rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xc9d4de, transparent: true, opacity: 0.45, fog: false }));
rain.frustumCulled = false; rain.visible = false;
scene.add(rain);
function updateRain(dt) {
  if (!rain.visible) return;
  const snow = extras?.events.today === 'vorst';             // in the frost it comes down as snow, slowly
  rain.material.color.set(snow ? 0xffffff : 0xc9d4de); rain.material.opacity = snow ? 0.8 : 0.45; if (snow) dt *= 0.22;
  const p = rainGeo.attributes.position.array;
  for (let i = 0; i < RAIN_N; i++) {
    let y = p[i * 6 + 1] - 22 * dt;
    if (y < -5) y += 50;
    p[i * 6 + 1] = y; p[i * 6 + 4] = y - 0.9;
  }
  rainGeo.attributes.position.needsUpdate = true;
  rain.position.set(camera.position.x, camera.position.y - 20, camera.position.z);
}
function cycleWeather() {
  setWeather({ zon: 'bewolkt', bewolkt: 'regen', regen: 'zon' }[weather], true);
}
const WEATHER_TOAST = { zon: () => pick(['De zon breekt door', 'Opklaringen boven de Waal', 'Terrasjesweer!']), bewolkt: () => pick(['Het betrekt…', 'Er drijven wolken over de Waalbrug', 'Grijs boven Nimwegen']), regen: () => pick(['Typisch Nijmeegs weertje', 'Daar komt de bui', 'Fietsers, pak je poncho', 'Het regent pijpenstelen']) };
// the weather changes by itself: sun, clouds, a shower, clearing up; showers are shorter than sunny spells
let weatherAuto = true, weatherW = 0, weatherT = 240, raining = false;
function setWeather(name, now = false, auto = false) {
  const changed = name !== weather;
  weather = name;
  if (now) weatherW = WEATHER[name];
  weatherT = name === 'regen' ? 60 + Math.random() * 60 : 240 + Math.random() * 360;
  if (changed || !auto) toast(WEATHER_TOAST[name]());
  applyClock(true);
}
function tickWeather(dt) {
  if (weatherAuto) {
    weatherT -= dt;
    if (weatherT <= 0) {
      const r = Math.random();
      // mostly sun or grey; now and then a short shower
      setWeather(weather === 'zon' ? (r < 0.5 ? 'bewolkt' : 'zon') : weather === 'bewolkt' ? (r < 0.12 ? 'regen' : r < 0.6 ? 'zon' : 'bewolkt') : (r < 0.6 ? 'bewolkt' : 'zon'), false, true);
    }
  }
  // the sky turns slowly to the new weather, in about half a minute
  const target = WEATHER[weather];
  if (weatherW !== target) {
    const step = dt / 35;
    weatherW = Math.abs(target - weatherW) <= step ? target : weatherW + Math.sign(target - weatherW) * step;
    if (!cycleOn && (clockT -= dt) <= 0) { clockT = 0.25; applyClock(); }
  }
  const r = weatherW > 0.82;
  if (r !== raining) { raining = r; sound.rain?.(r ? 1 : 0); }
}
function toggleWeatherAuto() { weatherAuto = !weatherAuto; weatherT = 200; applyClock(true); toast(weatherAuto ? 'Het weer wisselt vanzelf' : 'Het weer blijft zoals het is'); }
const pick = (a) => a[Math.floor(Math.random() * a.length)];

const TIMES = {
  dag: { sun: [-0.45, 0.78, 0.5], sunC: '#fff3e0', sunI: 2.6, sky: '#bcd4ec', gnd: '#6b6455', hemiI: 2.2, top: '#3f7fcf', hor: '#c6dcec', fog: '#bdd2e2', glow: '#fff2d0', night: 0, stars: 0 },
  avond: { sun: [-0.8, 0.13, 0.58], sunC: '#ffad6a', sunI: 2.2, sky: '#b49aa6', gnd: '#5a4a40', hemiI: 1.2, top: '#36507f', hor: '#f0a878', fog: '#d6a184', glow: '#ffb070', night: 0.45, stars: 0 },
  nacht: { sun: [0.35, 0.55, -0.6], sunC: '#7d8fc4', sunI: 0.35, sky: '#2c3656', gnd: '#0d0d10', hemiI: 0.45, top: '#040814', hor: '#141c30', fog: '#0c1220', glow: '#203050', night: 1, stars: 1 },
  ochtend: { sun: [0.85, 0.12, 0.45], sunC: '#ffc58a', sunI: 1.7, sky: '#b9bccf', gnd: '#575048', hemiI: 1.25, top: '#4a68a6', hor: '#f2c49a', fog: '#d8c3b0', glow: '#ffc890', night: 0.35, stars: 0 },
};
let timeName = 'dag';
// the clock: 24 game hours in 24 real minutes, nights twice as fast; the sun rises in the east and sets in the west
let clock = 13, cycleOn = true, clockT = 0, clockSaveT = 0;
const DAY_KEYS = [[0, 'nacht'], [5.3, 'nacht'], [6.6, 'ochtend'], [8.4, 'dag'], [18.7, 'dag'], [20.4, 'avond'], [21.8, 'nacht'], [24, 'nacht']];
const PHASE_HOUR = { ochtend: 7, dag: 13, avond: 20.4, nacht: 23.5 };
const _c1 = new THREE.Color(), _c2 = new THREE.Color(), _sv = new THREE.Vector3(), _mv = new THREE.Vector3();
function blendTime(h) {
  let k = 0;
  while (k < DAY_KEYS.length - 2 && DAY_KEYS[k + 1][0] <= h) k++;
  const [h0, n0] = DAY_KEYS[k], [h1, n1] = DAY_KEYS[k + 1];
  let f = h1 > h0 ? (h - h0) / (h1 - h0) : 0; f = f * f * (3 - 2 * f);
  const A = TIMES[n0], B = TIMES[n1], out = {};
  for (const key of ['sunC', 'sky', 'gnd', 'top', 'hor', 'fog', 'glow']) out[key] = '#' + _c1.set(A[key]).lerp(_c2.set(B[key]), f).getHexString();
  for (const key of ['sunI', 'hemiI', 'night', 'stars']) out[key] = A[key] + (B[key] - A[key]) * f;
  // the sun goes round from east (x+) over the south (z+) to west; at night the moonlight stays put
  const a = Math.min(Math.PI, Math.max(0, (h - 6.2) / (20.9 - 6.2) * Math.PI));
  _sv.set(Math.cos(a), 0.06 + Math.sin(a) * 0.82, 0.25 + Math.sin(a) * 0.4).normalize();
  _mv.set(...TIMES.nacht.sun).normalize();
  const m = Math.min(1, Math.max(0, (out.night - 0.75) / 0.25));
  out.sun = _sv.lerp(_mv, m).normalize().toArray();
  return out;
}
const clockText = () => `${String(Math.floor(clock)).padStart(2, '0')}:${String(Math.floor((clock % 1) * 60)).padStart(2, '0')}`;

let world, terrain, meta;
const vehicles = {}, horses = [];
let activeHorseSpot = null;
let mode = 'car', veh;

// weather on top of the time of day: 0 sun, 0.6 clouds, 1 rain
const WEATHER = { zon: 0, bewolkt: 0.6, regen: 1 };
let weather = 'zon', weatherFog = 1;
// jump to a part of the day (dag, avond, nacht, ochtend)
function applyTime(name) {
  clock = PHASE_HOUR[name] ?? 13;
  applyClock(true);
}
function applyClock(save = false) {
  const t0 = blendTime(clock), w = weatherW;
  timeName = t0.night > 0.75 ? 'nacht' : t0.night > 0.3 ? 'avond' : 'dag';
  const night = t0.night > 0.9;
  const grey = (c, g) => '#' + new THREE.Color(c).lerp(new THREE.Color(night ? '#141820' : g), w * 0.85).getHexString();
  const t = { ...t0, sunI: t0.sunI * (1 - 0.65 * w), hemiI: t0.hemiI * (1 + 0.15 * w), top: grey(t0.top, '#7d868f'), hor: grey(t0.hor, '#a7aeb4'),
    fog: grey(t0.fog, '#a2a9af'), glow: '#' + new THREE.Color(t0.glow).multiplyScalar(1 - w).getHexString(), stars: t0.stars * (1 - w), sky: grey(t0.sky, '#b5bcc2') };
  weatherFog = 1 - 0.55 * w;
  const d = new THREE.Vector3(...t.sun).normalize();
  sun.position.copy(d).multiplyScalar(1000);
  sun.color.set(t.sunC); sun.intensity = t.sunI;
  hemi.color.set(t.sky); hemi.groundColor.set(t.gnd); hemi.intensity = t.hemiI;
  scene.fog.color.set(t.fog);
  skyMat.uniforms.top.value.set(t.top); skyMat.uniforms.hor.value.set(t.hor);
  skyMat.uniforms.sunDir.value.copy(d); skyMat.uniforms.sunGlow.value.set(t.glow);
  skyMat.uniforms.stars.value = t.stars;
  rain.visible = weatherW > 0.82;
  if (world) {
    const u = world.wallMat.uniforms;
    u.sunDir.value.copy(d);
    u.sunCol.value.set(t.sunC).multiplyScalar(t.sunI / Math.PI);
    u.skyCol.value.set(t.sky).multiplyScalar(t.hemiI / Math.PI);
    u.gndCol.value.set(t.gnd).multiplyScalar(t.hemiI / Math.PI);
    world.setNight(t.night);
    if (game) game.night = t.night > 0.5;
    const nv = t0.night;
    world.waterMat.color.set(nv < 0.45 ? _c1.set(0x2e5a6e).lerp(_c2.set(0x40506a), nv / 0.45) : _c1.set(0x40506a).lerp(_c2.set(0x0b1624), (nv - 0.45) / 0.55));
    for (const v of Object.values(vehicles)) v.setNight(t.night);
  }
  $('time').textContent = 'Tijd: ' + clockText();
  const icon = weatherW > 0.82 ? '🌧️' : weatherW > 0.35 ? (t0.night > 0.75 ? '☁️' : '⛅') : (t0.night > 0.75 ? '🌙' : '☀️');
  $('clock').textContent = icon + ' ' + clockText();
  setTowerClocks(clock);
  $('cycleBtn').textContent = 'Dag/nacht: ' + (cycleOn ? 'loopt' : 'staat stil');
  $('weatherBtn').textContent = 'Weer: ' + weather;
  $('weatherAutoBtn').textContent = 'Weerwissel: ' + (weatherAuto ? 'aan' : 'uit');
  if (save) saveSettings();
}
// the clock runs: four times a second the light follows it
function tickClock(dt) {
  if (!cycleOn) return;
  clock = (clock + dt / 60 * (timeName === 'nacht' ? 2 : 1)) % 24;
  clockT -= dt; clockSaveT -= dt;
  if (clockT <= 0) { clockT = 0.25; applyClock(clockSaveT <= 0); if (clockSaveT <= 0) clockSaveT = 20; }
}

// ------------------------------------------------------------------ input
const keys = new Set();
const input = { x: 0, y: 0, boost: false, slow: false, action: false, up: false, down: false };
function useHorn() {
  if (mode === 'bike') { if (!extras?.playHorn()) sound.bell(); }
  else if (mode === 'bird') sound.gull();
  else if (mode === 'horse') sound.tone?.('sawtooth', 620, 180, 0.32, 0.16);
  else if (mode === 'foot') { sound.he(); game?.honk(veh); }
  else { if (!extras?.playHorn()) sound.horn(); game?.honk(veh); }
}
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if ($('intro').classList.contains('show')) return;
  if ($('newGameConfirm').classList.contains('show')) {
    if (e.code === 'Escape') closePanels();
    return;
  }
  if ($('shop').classList.contains('show') && e.code !== 'Escape') return;
  if ($('inventory').classList.contains('show') && e.code !== 'Escape' && e.code !== 'KeyI') return;
  if ($('changelog').classList.contains('show') && e.code !== 'Escape') return;
  keys.add(e.code);
  if (e.code === 'KeyC') cycleCam();
  if (e.code === 'KeyM') toggleMap();
  if (e.code === 'KeyN') cycleTime();
  if (e.code === 'KeyB') cycleWeather();
  if (e.code === 'KeyR') respawn();
  if (e.code === 'KeyT') useHorn();
  if (e.code === 'KeyF') { if (mode === 'bird') toggleGull(); else toggleEnter(); }
  if (e.code === 'Digit4') toggleGull();
  if (e.code === 'KeyG' && (mode === 'foot' || mode === 'bird') && !paused && !mp?.dead) {
    if (mode === 'foot') weapons?.attack(veh); else mp?.firePoop(veh);
  }
  if (e.code === 'KeyX' && !paused) { weapons?.cycle(); syncWeapon(); }
  if (e.code === 'KeyJ') openJobs();
  if (e.code === 'KeyL') extras?.cycleRadio();
  if (e.code === 'KeyK') { if ($('krant').classList.contains('show')) closePanels(); else if (!paused) extras?.openPaper(); }
  if (e.code === 'KeyE' && !paused && !mp?.dead) extras?.act();
  if (e.code === 'KeyI') toggleInventory();
  if (e.code === 'KeyV') toggleSound();
  if (e.code === 'Escape') { if (document.querySelector('.panel.show:not(#menu)')) closePanels(); else toggleMenu(); return; }
  if (e.code === 'KeyH') $('help').classList.toggle('show');
  if (['ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

const stick = { active: false, id: null, x: 0, y: 0 };
const btn = { boost: false, action: false, talk: false };
function setupTouch() {
  const s = $('stick'), knob = $('knob');
  const move = (e) => {
    const r = s.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = r.width / 2;
    let dx = (e.clientX - cx) / R, dy = (e.clientY - cy) / R;
    const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
    stick.x = dx; stick.y = -dy;
    knob.style.transform = `translate(${dx * R * 0.6}px, ${dy * R * 0.6}px)`;
  };
  s.addEventListener('pointerdown', (e) => { stick.active = true; stick.id = e.pointerId; s.setPointerCapture(e.pointerId); move(e); });
  s.addEventListener('pointermove', (e) => { if (stick.active && e.pointerId === stick.id) move(e); });
  const end = () => { stick.active = false; stick.x = stick.y = 0; knob.style.transform = ''; };
  s.addEventListener('pointerup', end); s.addEventListener('pointercancel', end);
  for (const [id, k] of [['bBoost', 'boost'], ['bAction', 'action'], ['bTalk', 'talk']]) {
    const b = $(id);
    b.addEventListener('pointerdown', (e) => { btn[k] = true; b.setPointerCapture(e.pointerId); b.classList.add('on'); });
    const off = () => { btn[k] = false; b.classList.remove('on'); };
    b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off);
  }
}

function readInput() {
  const k = (...c) => c.some(x => keys.has(x));
  let x = (k('KeyD', 'ArrowRight') ? 1 : 0) - (k('KeyA', 'ArrowLeft') ? 1 : 0);
  let y = (k('KeyW', 'ArrowUp') ? 1 : 0) - (k('KeyS', 'ArrowDown') ? 1 : 0);
  if (stick.active) {
    x = Math.abs(stick.x) > 0.08 ? stick.x : 0;
    y = Math.abs(stick.y) > 0.08 ? stick.y : 0;
  }
  // flyers: up on the stick or W means climb
  input.x = x; input.y = y;
  input.boost = k('ShiftLeft', 'ShiftRight') || btn.boost;
  input.slow = k('ControlLeft', 'ControlRight', 'KeyZ');
  input.action = k('Space') || btn.action;
  input.up = k('KeyE'); input.down = k('KeyQ');
}

// ------------------------------------------------------------------ camera
const cam = { yaw: 0, pitch: 0.16, fpPitch: 0, zoom: 1, dragT: 0, mode: 0, pos: new THREE.Vector3(), look: new THREE.Vector3(), init: false };
function cycleCam() {
  cam.mode = (cam.mode + 1) % 4;
  cam.fpPitch = 0; cam.yaw = 0;
  if (cam.mode !== 3 && document.pointerLockElement) document.exitPointerLock();
  toast(['Achtervolgcamera', 'Dichtbij', 'Hoog overzicht', isTouch ? 'Eerste persoon: sleep om rond te kijken' : 'Eerste persoon: klik voor muisbesturing, Esc om los te laten'][cam.mode]);
}
// first person: turning the walker (or looking around from a vehicle) with the mouse or a finger
function fpLook(dx, dy) {
  if (mode === 'foot') veh.heading -= dx;
  else { cam.yaw -= dx; cam.dragT = 2.5; }
  cam.fpPitch = Math.min(1.25, Math.max(-1.25, cam.fpPitch - dy));
}
canvas.addEventListener('click', () => { if (cam.mode === 3 && !isTouch && !paused && document.pointerLockElement !== canvas) canvas.requestPointerLock?.(); });
addEventListener('mousemove', (e) => { if (document.pointerLockElement === canvas) fpLook(e.movementX * 0.0022, e.movementY * 0.0022); });
{
  let drag = null, pinch = null;
  const pts = new Map();
  canvas.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, e); drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, e);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (pinch) cam.zoom = Math.min(4, Math.max(0.35, cam.zoom * pinch / d));
      pinch = d;
      return;
    }
    if (!drag) return;
    if (cam.mode === 3) { if (document.pointerLockElement !== canvas) fpLook((e.clientX - drag.x) * 0.005, (e.clientY - drag.y) * 0.004); drag = { x: e.clientX, y: e.clientY }; return; }
    cam.yaw -= (e.clientX - drag.x) * 0.006;
    cam.pitch = Math.min(1.3, Math.max(-0.3, cam.pitch + (e.clientY - drag.y) * 0.004));
    drag = { x: e.clientX, y: e.clientY };
    cam.dragT = 2.5;
  });
  const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) drag = null; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { cam.zoom = Math.min(4, Math.max(0.35, cam.zoom * (1 + Math.sign(e.deltaY) * 0.1))); e.preventDefault(); }, { passive: false });
}

const _f = new THREE.Vector3(), _d = new THREE.Vector3();
// first person: your fist or weapon at the bottom right of the screen
const viewmodel = { group: null, id: null, t: 0 };
function updateViewmodel(dt, fp) {
  const show = fp && mode === 'foot' && weapons;
  if (!show) { if (viewmodel.group) viewmodel.group.visible = false; return; }
  if (!viewmodel.group) {
    viewmodel.group = new THREE.Group();
    const look = PLAYER_SKINS[skin] || PLAYER_SKINS.standaard;
    const skinMaterial = new THREE.MeshLambertMaterial({ color: look.skin }), sleeve = new THREE.MeshLambertMaterial({ color: look.shirt });
    viewmodel.skinMaterial = skinMaterial; viewmodel.sleeve = sleeve;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.42), sleeve); arm.position.set(0, -0.02, 0.2); viewmodel.group.add(arm);
    const fist = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.08, 0.09), skinMaterial); fist.position.set(0, 0, -0.03); viewmodel.group.add(fist);
    viewmodel.hand = new THREE.Group(); viewmodel.hand.position.set(0, 0.01, -0.05); viewmodel.group.add(viewmodel.hand);
    camera.add(viewmodel.group);
    if (!camera.parent) scene.add(camera);
  }
  viewmodel.group.visible = true;
  if (viewmodel.id !== weapons.cur) {
    viewmodel.id = weapons.cur;
    viewmodel.hand.clear();
    if (weapons.cur !== 'vuist') {
      const wrap = weaponForHand(weapons.cur, -1);
      wrap.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(wrap), size = box.getSize(new THREE.Vector3());
      const sc = Math.min(1, 0.42 / Math.max(size.x, size.y, size.z));
      wrap.scale.setScalar(sc); wrap.position.y = 0.03;
      viewmodel.hand.add(wrap);
    }
  }
  viewmodel.t += dt * (Math.abs(veh.speed) > 0.5 ? 9 : 2);
  const bob = Math.sin(viewmodel.t) * (Math.abs(veh.speed) > 0.5 ? 0.018 : 0.006);
  const pose = weapons.swing > 0 ? swingPose(weapons.swing, weapons.swingDuration) : null, sw = pose ? pose.lunge : 0;
  viewmodel.group.position.set(0.2 - sw * 0.08, -0.19 + bob + sw * 0.04, -0.42 - sw * 0.2);
  viewmodel.group.rotation.set(pose ? pose.arm * 0.18 : 0, 0.08, pose ? pose.side : 0);
}
// the reticle: in the middle in first person; ahead of you with a gun or a throwing weapon
const _r = new THREE.Vector3();
function updateReticle() {
  const el = $('reticle');
  if (!weapons || mode !== 'foot' || paused) { el.className = ''; return; }
  const w = WEAPONS[weapons.cur] || {}, fp = cam.mode === 3;
  const aimed = w.gun || w.ranged;
  if (!fp && !aimed) { el.className = ''; return; }
  let x = innerWidth / 2, y = innerHeight / 2;
  if (!fp) {
    const d = w.gun ? 18 : 12;
    _r.set(veh.pos.x + Math.sin(veh.heading) * d, veh.pos.y + 1.4, veh.pos.z + Math.cos(veh.heading) * d).project(camera);
    if (_r.z > 1) { el.className = ''; return; }
    x = (_r.x + 1) / 2 * innerWidth; y = (1 - _r.y) / 2 * innerHeight;
  }
  el.style.transform = `translate(${x}px, ${y}px)`;
  el.className = 'show' + (weapons.cur === 'vuist' ? ' dot' : '') + (weapons.aimTarget(veh) ? ' hit' : '');
}
// eye height and how far forward of the vehicle's origin, per mode
const EYE = { foot: [1.72, 0.15], bike: [1.9, 0.1], horse: [2.65, 0.2], car: [1.2, 0.25, -0.38], boat: [2.1, 0.5], plane: [1.35, 1.2], heli: [1.3, 1.4], bird: [0.35, 0.75], train: [2.6, 4], bus: [2.2, 3.5] };
const _e = new THREE.Vector3();
function fpCamera(dt) {
  const [up, fwd, left = 0] = EYE[mode] || [1.7, 0];
  const p = veh.mesh.position, h = veh.heading;
  if (cam.dragT > 0) cam.dragT -= dt; else if (mode !== 'foot') cam.yaw *= Math.exp(-dt * 1.5);
  const flying = mode === 'plane' || mode === 'bird' || mode === 'heli';
  _e.set(p.x + Math.sin(h) * fwd + Math.cos(h) * left, p.y + up, p.z + Math.cos(h) * fwd - Math.sin(h) * left);
  camera.position.copy(_e);
  const yaw = h + (mode === 'foot' ? 0 : cam.yaw), pitch = cam.fpPitch + (flying ? (veh.pitch || 0) : 0);
  cam.look.set(_e.x + Math.sin(yaw) * Math.cos(pitch), _e.y + Math.sin(pitch), _e.z + Math.cos(yaw) * Math.cos(pitch));
  camera.lookAt(cam.look);
  if (flying && veh.bank) camera.rotateZ(-veh.bank * 0.7);
  cam.pos.copy(_e); cam.init = false;
}
function updateCamera(dt) {
  const c = veh.cam;
  const fp = cam.mode === 3;
  // in first person you don't see yourself, and the near plane comes close
  if (cam.fpMesh && cam.fpMesh !== veh.mesh) cam.fpMesh.visible = true;   // the car you just left
  cam.fpMesh = veh.mesh;
  veh.mesh.visible = !fp;
  if (mode === 'foot') veh.fp = fp;
  const near = fp ? 0.2 : 1;
  if (camera.near !== near) { camera.near = near; camera.fov = fp ? 72 : 62; camera.updateProjectionMatrix(); }
  if (fp) fpCamera(dt); else {
  const flying = mode === 'plane' || mode === 'bird';
  const presets = [[1, 1], [0.55, 0.7], [3.2, 3.5]];
  const [dm, hm] = presets[cam.mode];
  const dist = c.dist * dm * cam.zoom;
  if (cam.dragT > 0) cam.dragT -= dt;
  else { cam.yaw *= Math.exp(-dt * 2); cam.pitch += (0.16 - cam.pitch) * (1 - Math.exp(-dt * 2)); }
  const h = veh.heading + Math.PI + cam.yaw;
  const pitch = cam.pitch + (flying ? -veh.pitch * 0.6 : 0) + (cam.mode === 2 ? 0.5 : 0);
  _d.set(Math.sin(h) * Math.cos(pitch), Math.sin(pitch), Math.cos(h) * Math.cos(pitch)).multiplyScalar(dist);
  // pull the camera in front of any building between it and the vehicle
  let frac = 1;
  const near = [];
  for (let k = 1; k <= 8; k++) {
    const s = k / 8;
    const x = veh.mesh.position.x + _d.x * s, y = veh.mesh.position.y + _d.y * s + c.height * hm * 0.5 * s, z = veh.mesh.position.z + _d.z * s;
    if (world.buildingsNear(x, z, near).some(b => b.top > y - 0.5 && pointInBuilding(b, x, z) && !(y < world.terrain.heightAt(x, z) + 5 && passable(b, x, z)))) { frac = Math.max(0.12, (k - 1.3) / 8); break; }
  }
  if (frac < 0.6) {
    // blocked by a building: look down from above instead of from inside the car
    const back = Math.max(2.5, dist * 0.3);
    _d.set(Math.sin(h) * back, 0, Math.cos(h) * back);
    _d.y = Math.max(9, dist * 0.9);
    frac = 1;
  } else _d.multiplyScalar(frac);
  const target = _f.copy(veh.mesh.position).add(_d);
  target.y += c.height * hm * 0.5 * Math.max(frac, 0.5);
  // aiming a gun or something to throw: the camera moves over your right shoulder
  const wpn = WEAPONS[weapons?.cur] || {}, aim = mode === 'foot' && cam.mode !== 2 && (wpn.gun || wpn.ranged);
  cam.shoulder = (cam.shoulder || 0) + ((aim ? 1 : 0) - (cam.shoulder || 0)) * Math.min(1, dt * 5);
  const sh = cam.shoulder * 0.9, rx = -Math.cos(veh.heading) * sh, rz = Math.sin(veh.heading) * sh;
  target.x += rx; target.z += rz; target.y -= cam.shoulder * 0.5;
  if (frac < 1) cam.pos.lerp(target, 0.5);
  const g = world.surfaceAt(target.x, target.z, 1e5) + 1.2;
  if (target.y < g) target.y = g;
  if (!cam.init) { cam.pos.copy(target); cam.init = true; }
  const k = 1 - Math.exp(-dt * (flying ? 6 : 8));
  cam.pos.lerp(target, k);
  camera.position.copy(cam.pos);
  cam.look.copy(veh.mesh.position); cam.look.y += c.look;
  cam.look.x += rx + Math.sin(veh.heading) * sh * 3; cam.look.z += rz + Math.cos(veh.heading) * sh * 3;
  camera.lookAt(cam.look);
  }
  updateViewmodel(dt, fp);
  // after a few beers the world starts to sway
  const tip = game?.tipsy || 0;
  if (tip > 0.01) {
    const tt = performance.now() / 1000;
    camera.rotateZ(Math.sin(tt * 0.9) * 0.035 * tip);
    camera.rotateX(Math.sin(tt * 0.6 + 1) * 0.012 * tip);
  }
  sky.position.copy(camera.position);
  const alt = Math.max(0, camera.position.y - terrain.heightAt(camera.position.x, camera.position.z));
  const fogMul = timeName === 'nacht' ? 0.7 : 1;
  scene.fog.near = (500 + alt * 2) * fogMul * weatherFog * weatherFog;
  scene.fog.far = Math.min(16000, 3600 + alt * 9) * fogMul * world.quality * (isTouch ? 0.75 : 1) * weatherFog;
  world.viewFar = scene.fog.far + 300;
}

// ------------------------------------------------------------------ HUD
let toastT = 0, poopOverlayT = 0;
function toast(msg, dur) { const el = $('toast'); el.textContent = msg; el.classList.add('show'); toastT = dur || Math.min(7, Math.max(2.6, String(msg).length / 16)); }

let areaIndex = [];
function buildAreaIndex() {
  areaIndex = meta.areas.map(a => {
    let minx = 1e9, minz = 1e9, maxx = -1e9, maxz = -1e9;
    for (const r of a.r) for (const [x, z] of r) { minx = Math.min(minx, x); maxx = Math.max(maxx, x); minz = Math.min(minz, z); maxz = Math.max(maxz, z); }
    return { ...a, minx, minz, maxx, maxz };
  });
}
function inRing(r, x, z) {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [ax, az] = r[j], [bx, bz] = r[i];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}
function areaAt(x, z) {
  for (const a of areaIndex) {
    if (x < a.minx || x > a.maxx || z < a.minz || z > a.maxz) continue;
    if (a.r.some(r => inRing(r, x, z))) return a;
  }
  return null;
}

// rich and poor buurten: CBS figures per buurt, with a score from 0 to 1
let welvaart = {};
const welvaartOf = (area) => welvaart[areaKey(area)] || null;
const scoreAt = (x, z) => welvaartOf(areaAt(x, z))?.s ?? null;

let hudT = 0, mapT = 0;
function updateHud(dt) {
  if (poopOverlayT > 0) { poopOverlayT -= dt; if (poopOverlayT <= 0) $('poopSplat').classList.remove('show'); }
  mapT -= dt;
  if (mapT <= 0 && $('map').classList.contains('show')) { mapT = 1; drawMap(); }
  if (mode !== 'bird' && vehicles.bird.message) { toast(vehicles.bird.message); vehicles.bird.message = null; }
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('show'); }
  if (veh.message) {
    const msg = veh.message;
    if (/Plons/.test(msg)) sound.splash();
    else if (/gestort|gevlogen/.test(msg)) sound.explosion();
    else if (/Boem/.test(msg)) sound.crash(1);
    else if (/grond/.test(msg)) sound.scrape();
    toast(msg); veh.message = null;
  }
  $('speed').textContent = Math.round(veh.kmh());
  const alt = veh.pos.y - terrain.heightAt(veh.pos.x, veh.pos.z);
  $('alt').textContent = (mode === 'plane' || mode === 'bird' || mode === 'heli') ? `${Math.max(0, Math.round(alt))} m hoog` : mode === 'car' && veh.health < 100 ? `schade ${100 - Math.round(veh.health)}%` : `${Math.round(veh.pos.y)} m +NAP`;
  hudT -= dt;
  if (hudT <= 0) {
    hudT = 0.4;
    renderLeaderboard();
    syncWeapon();
    const a = areaAt(veh.pos.x, veh.pos.z);
    const zone = inTippelzone(veh.pos.x, veh.pos.z) ? TIPPELZONE : null;
    const street = zone ? zone.label : (mode === 'car' || alt < 30) ? world.roadNameNear(veh.pos.x, veh.pos.z, mode === 'car' ? 16 : 30) : '';
    const water = mode === 'boat' ? waterName() : '';
    $('street').textContent = street || water || (a ? a.n : 'Buitengebied');
    const buurt = tier(welvaartOf(a)?.s);
    $('area').textContent = zone ? `${zone.hours}${a ? ` · ${a.n}` : ''}` : a ? (street || water ? `${a.n} · ${a.g}` : a.g) + (buurt ? ` · ${buurt.icon} ${buurt.name}` : '') : '';
    $('gangStatus').textContent = gangs?.statusText() || '';
    $('gangStatus').style.color = gangs?.currentGang?.color || '#8df07a';
  }
  drawMinimap();
  // money, wanted level, job, hints
  $('money').textContent = '€ ' + game.money.toLocaleString('nl-NL');
  if (mp) {
    const showHealth = mp.enabled && mp.online;
    $('mpHealth').classList.toggle('show', showHealth);
    $('mpHealthText').textContent = mp.dead ? '💀 Neergestreken' : `❤️ ${Math.ceil(mp.health)}`;
    $('mpHealthFill').style.width = `${Math.max(0, Math.min(100, mp.health))}%`;
    $('mpDeath').classList.toggle('show', mp.dead);
    if (mp.dead) {
      const killer = mp.deathInfo?.killerId ? mp.players().find(p => p.id === mp.deathInfo.killerId)?.n : null;
      const dropped = mp.deathInfo?.amount > 0 ? `€ ${Math.round(mp.deathInfo.amount).toLocaleString('nl-NL')} gedropt` : 'Geen geld om te droppen';
      $('mpDeathInfo').textContent = `${killer ? `Door ${killer} · ` : ''}${dropped} · respawn over ${Math.max(0, Math.ceil(mp.respawnT))} s`;
    }
  }
  const gull = vehicles.bird;
  const gullEnergy = Math.max(0, Math.min(100, gull.energy));
  $('gullEnergy').classList.toggle('show', mode === 'bird' || gullEnergy < 99.5);
  $('gullEnergy').classList.toggle('low', gullEnergy < 25 || gull.exhausted);
  $('gullEnergyFill').style.width = `${gullEnergy}%`;
  $('gullEnergyText').textContent = gull.exhausted ? 'Rust even' : `${Math.ceil(gullEnergy)}%`;
  $('fries').textContent = game.fries ? `Gejatte friet: ${game.fries}` : '';
  $('crosses').textContent = game.got.size ? `✚ ${game.got.size}/${game.crosses.length} kruisjes` : '';
  $('energy').textContent = game.energyT > 0 ? `⚡ Energie: ${Math.ceil(game.energyT)} s` : '';
  $('collection').textContent = ownedCollectibles.size ? `◆ ${ownedCollectibles.size} verzamelitem${ownedCollectibles.size === 1 ? '' : 's'}` : '';
  $('lootSummary').textContent = loot?.count ? `👜 ${loot.count} loot · € ${loot.value} · ${isTouch ? 'Rugzak' : 'I'}` : '';
  $('stars').textContent = game.stars ? '★'.repeat(game.stars) + '☆'.repeat(5 - game.stars) : '';
  // on foot: are they holding you, do they see you, or are you almost rid of them?
  const chase = !game.stars || mode !== 'foot' ? '' : game.officers.holding ? '✋ Ze hebben je! Ruk je los of sla' : game.hunted ? '👁️ Gezien' : !game.met ? '🚓 Politie onderweg' : `🔍 Uit het zicht · nog ${Math.max(0, Math.ceil(searchTime(game.stars) - game.lostT))} s`;
  if ($('chase').textContent !== chase) { $('chase').textContent = chase; $('chase').classList.toggle('held', chase.startsWith('✋')); }
  const m = game.mission;
  $('mission').classList.toggle('show', !!m);
  if (m) {
    const dx = m.x - veh.pos.x, dz = m.z - veh.pos.z, d = Math.hypot(dx, dz);
    const rel = Math.atan2(dx, dz) - veh.heading;
    $('mArrow').style.transform = `rotate(${-rel}rad)`;
    $('mText').textContent = m.text || '';
    $('mInfo').textContent = `${d > 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m'}` + (m.info ? ' · ' + m.info : '');
  }
  let hint = '';
  if (mode === 'horse' && Math.abs(veh.speed) < 2) hint = isTouch ? 'In/Uit: afstappen' : 'F: afstappen';
  else if (mode === 'car' && Math.abs(veh.speed) < 3) hint = isTouch ? 'In/Uit: uitstappen' : 'F: uitstappen';
  else if (mode === 'bike' && Math.abs(veh.speed) < 2) hint = isTouch ? 'In/Uit: afstappen' : 'F: afstappen';
  else if (mode === 'foot') {
    const fx = veh.pos.x, fz = veh.pos.z;
    const safeHouse = gangs?.nearestSafeHouse(fx, fz, 5.5, veh.pos.y);
    const member = gangs?.nearestMember(fx, fz, 3.4, veh.pos.y);
    const campusHint = campus?.hintAt(fx, fz, veh.pos.y, isTouch ? 'In/Uit' : 'F');
    const horse = nearestHorse(fx, fz, 4), odd = extras?.kinds.spotNear(fx, fz);
    const near = (parked && Math.hypot(vehicles.car.pos.x - fx, vehicles.car.pos.z - fz) < 5) || game.nearestTraffic(fx, fz, 6);
    const bike = (bikeParked && Math.hypot(vehicles.bike.pos.x - fx, vehicles.bike.pos.z - fz) < 3) || game.nearestCyclist(fx, fz, 4) || game.bikeRackNear(fx, fz, 6);
    if (safeHouse) hint = isTouch ? `In/Uit: rusten bij ${safeHouse.name}` : `F: rusten en opslaan bij ${safeHouse.name}`;
    else if (member) hint = `${isTouch ? 'In/Uit' : 'F'}: ${gangs.action.hint(member) || `praten met ${member.memberName}${isTouch ? '' : ` (${member.gang.name})`}`}`;
    else if (campusHint) hint = campusHint;
    else if (horse) hint = isTouch ? 'In/Uit: paard berijden' : 'F: paard berijden';
    else if (odd) hint = `${isTouch ? 'In/Uit' : 'F'}: ${KINDS[odd.kind].name.toLowerCase()} pakken`;
    else if (near) hint = isTouch ? 'In/Uit: instappen' : 'F: instappen';
    else if (bike) hint = isTouch ? 'In/Uit: fiets pakken' : 'F: fiets pakken';
    if (!hint && !near && !bike && !horse) {
      const key = isTouch ? 'In/Uit' : 'F';
      const pc = game.nearestParked(fx, fz, 3.5);
      if (pc) hint = pc.dealer ? (game.money >= pc.price ? `${key}: kopen voor € ${pc.price}` : `€ ${pc.price} (te duur) · ${key}: stelen`) : `${key}: auto openbreken`;
      else if (boatNear(fx, fz)) hint = `${key}: ${boatNear(fx, fz).own ? 'aan boord' : game.money >= 25 ? 'boot huren (€ 25)' : 'boot jatten'}`;
      else if (planeNear(fx, fz)) hint = `${key}: vliegtuig lenen`;
      else if (heliNear(fx, fz)) hint = heliShow.position.y - terrain.heightAt(fx, fz) > 6 ? `${key}: met de lift naar de traumaheli` : `${key}: in de heli`;
    }
    const ov = game.transitNear(fx, fz, 6);
    if (ov && !hint) hint = isTouch ? `In/Uit: instappen in de ${ov.kind === 'train' ? 'trein' : 'bus'}` : `F: instappen in de ${ov.kind === 'train' ? 'trein' : 'bus'}`;
  } else if (mode === 'boat') {
    hint = Math.abs(veh.speed) < 3 ? (isTouch ? 'In/Uit: aan wal' : 'F: aan wal') : '';
  } else if (mode === 'bird') {
    hint = veh.pos.y - terrain.heightAt(veh.pos.x, veh.pos.z) < 6 ? (isTouch ? 'In/Uit: landen en lopen' : 'F: landen en lopen') : '';
  } else if (mode === 'heli') {
    hint = veh.grounded && Math.abs(veh.speed) < 3 ? (isTouch ? 'In/Uit: uitstappen' : 'F: uitstappen') : '';
  } else if (mode === 'plane') {
    hint = veh.speed < 6 && veh.pos.y - terrain.heightAt(veh.pos.x, veh.pos.z) < 3 ? (isTouch ? 'In/Uit: uitstappen' : 'F: uitstappen') : '';
  } else if (mode === 'train' || mode === 'bus') {
    hint = game.transitExitPoint(veh.tr) ? (isTouch ? 'In/Uit: uitstappen' : 'F: uitstappen') : '';
  }
  if (!hint && mode === 'foot') {
    const shop = nearestShop(world, veh.pos.x, veh.pos.z);
    if (shop) hint = `${isTouch ? 'In/Uit' : 'F'}: winkelen bij ${shop[7] || 'deze winkel'}`;
  }
  const extra = extras?.hint();
  if (extra) hint = hint ? `${hint} · ${extra}` : extra;
  $('hint').textContent = hint;
  $('hint').classList.toggle('show', !!hint);
}
function waterName() {
  const x = veh.pos.x, z = veh.pos.z;
  const lvl = terrain.waterAt(x, z);
  if (!lvl) return '';
  return lvl < 9.5 && x > 5000 && x < 16500 && z > 6500 && z < 11500 ? 'De Waal' : 'Op het water';
}

// minimap
const mm = $('minimap'), mctx = mm.getContext('2d');
let ovImg;
function drawMinimap() {
  const S = mm.width, R = S / 2;
  const scale = ovImg.width / SIZE;
  const viewM = mode === 'plane' ? 4000 : 1400;
  const px = veh.pos.x * scale, pz = veh.pos.z * scale;
  const s = S / (viewM * scale);
  mctx.save();
  mctx.clearRect(0, 0, S, S);
  mctx.beginPath(); mctx.arc(R, R, R - 2, 0, Math.PI * 2); mctx.clip();
  mctx.fillStyle = '#223'; mctx.fillRect(0, 0, S, S);
  mctx.translate(R, R);
  mctx.rotate(veh.heading + Math.PI);
  mctx.scale(s, s);
  mctx.drawImage(ovImg, -px, -pz);
  const dot = (x, z, color, r) => { mctx.fillStyle = color; mctx.beginPath(); mctx.arc(x * scale - px, z * scale - pz, r / s, 0, 7); mctx.fill(); };
  for (const c of game?.crossDots(veh.pos.x, veh.pos.z, 350) || []) dot(c.x, c.z, '#ffb000', 5);
  if (game?.mission) dot(game.mission.x, game.mission.z, '#ffd400', 9);
  // wanted: garages that respray your car show up as spanners
  const icons = (game?.stars ? game.garagesNear(veh.pos.x, veh.pos.z, viewM * 0.7).map(s => ({ x: s[0], z: s[1], i: '🔧' })) : []);
  for (const q of weapons?.dots(veh.pos.x, veh.pos.z, viewM * 0.7) || []) icons.push({ x: q.x, z: q.z, i: '⭐' });
  for (const q of quests?.dots(veh.pos.x, veh.pos.z, viewM * 0.7) || []) icons.push({ x: q.x, z: q.z, i: '❗' });
  for (const q of game?.transitDots(veh.pos.x, veh.pos.z, viewM * 0.7) || []) icons.push({ x: q.x, z: q.z, n: q.n, i: q.kind === 'train' ? '🚆' : '🚌' });
  for (const q of loot?.dots(veh.pos.x, veh.pos.z, viewM * 0.7) || []) icons.push(q);
  for (const q of gangs?.dots(veh.pos.x, veh.pos.z, viewM * 0.7) || []) icons.push(q);
  for (const q of campus?.dots(veh.pos.x, veh.pos.z, viewM * 0.7) || []) icons.push(q);
  for (const q of extras?.dots(veh.pos.x, veh.pos.z, viewM * 0.7) || []) icons.push(q);
  for (const q of mp?.dropDots() || []) icons.push(q);
  icons.push({ x: MANEGE.x, z: MANEGE.z, i: '🐴' });
  icons.push({ x: 11555, z: 10067.4, i: '☀️' });
  let shopIconCount = 0;
  for (const shop of shopMarkers) {
    if (shopIconCount >= 8) break;
    if (Math.hypot(shop[0] - veh.pos.x, shop[1] - veh.pos.z) >= 350) continue;
    const geometry = world.shopGeometry(shop);
    if (!geometry) continue;
    icons.push({ x: geometry.entryX, z: geometry.entryZ, n: shop[7], i: shop[7] === 'Nijmeegs Jopie' ? '🔪' : '🛍️' }); shopIconCount++;
  }
  for (const c of [...favCafes.map(c => ({ ...c, i: '🍺' })), ...icons]) {
    if (Math.hypot(c.x - veh.pos.x, c.z - veh.pos.z) > viewM * 0.7) continue;
    mctx.save(); mctx.translate(c.x * scale - px, c.z * scale - pz); mctx.rotate(-(veh.heading + Math.PI)); mctx.scale(1 / s, 1 / s);
    mctx.font = '15px system-ui'; mctx.textAlign = 'center'; mctx.textBaseline = 'middle'; mctx.fillText(c.i, 0, 0);
    mctx.restore();
  }
  for (const c of game?.police || []) dot(c.pos.x, c.pos.z, Math.floor(performance.now() / 250) % 2 ? '#3060ff' : '#ff3030', 6);
  for (const p of game?.officers.list || []) dot(p.pos.x, p.pos.z, '#4f8cff', 4);
  for (const o of mp?.dots() || []) { dot(o.x, o.z, '#ffffff', 8); dot(o.x, o.z, o.c, 6); }
  mctx.restore();
  if (game?.mission) {
    // edge arrow when the job is off the minimap
    const m = game.mission, dx = m.x - veh.pos.x, dz = m.z - veh.pos.z;
    if (Math.hypot(dx, dz) > viewM / 2) {
      const a = Math.atan2(dx, dz) - veh.heading - Math.PI;
      mctx.save(); mctx.translate(R, R); mctx.rotate(-a);
      mctx.fillStyle = '#ffd400'; mctx.beginPath(); mctx.moveTo(0, R - 6); mctx.lineTo(-7, R - 18); mctx.lineTo(7, R - 18); mctx.fill();
      mctx.restore();
    }
  }
  mctx.save();
  mctx.translate(R, R);
  mctx.fillStyle = '#ffd400'; mctx.strokeStyle = '#000'; mctx.lineWidth = 2;
  mctx.beginPath(); mctx.moveTo(0, -11); mctx.lineTo(7, 8); mctx.lineTo(0, 4); mctx.lineTo(-7, 8); mctx.closePath(); mctx.fill(); mctx.stroke();
  // north marker
  const a = -(veh.heading + Math.PI);
  mctx.fillStyle = '#fff'; mctx.font = 'bold 13px system-ui'; mctx.textAlign = 'center'; mctx.textBaseline = 'middle';
  mctx.fillText('N', Math.sin(a) * (R - 12) * -1, -Math.cos(a) * (R - 12));
  mctx.restore();
}

// full map
const mapC = $('mapCanvas'), mapCtx = mapC.getContext('2d');
function toggleMap() {
  const m = $('map');
  m.classList.toggle('show');
  if (m.classList.contains('show')) drawMap();
}
// the map: zoom with the wheel, a pinch or the buttons; drag to move; tap to go there.
// Zoomed in, every shop and café has its icon, and its name when you are close enough.
const SHOP_ICON = { supermarket: '🛒', convenience: '🛒', bakery: '🥐', pastry: '🍰', butcher: '🥩', greengrocer: '🥕', cheese: '🧀', chocolate: '🍫', deli: '🧀',
  fast_food: '🍟', restaurant: '🍽️', cafe: '☕', pub: '🍺', bar: '🍸', nightclub: '🪩', ice_cream: '🍦', clothes: '👕', shoes: '👟', hairdresser: '💇', beauty: '💅',
  florist: '💐', garden_centre: '🌱', bicycle: '🚲', chemist: '🧴', pharmacy: '💊', optician: '👓', hearing_aids: '👂', jewelry: '💍', books: '📚', newsagent: '📰',
  electronics: '📺', mobile_phone: '📱', computer: '💻', toys: '🧸', pet: '🐾', alcohol: '🍷', wine: '🍷', sports: '⚽', outdoor: '⛺', doityourself: '🔨', hardware: '🔨',
  paint: '🎨', furniture: '🛋️', interior_decoration: '🖼️', houseware: '🍳', kitchen: '🍳', car: '🚗', car_repair: '🔧', car_parts: '🔧', motorcycle: '🏍️', gift: '🎁',
  music: '🎵', photo: '📷', variety_store: '🛍️', department_store: '🏬', mall: '🏬', second_hand: '♻️', travel_agency: '✈️', bank: '🏦', copyshop: '🖨️',
  laundry: '🧺', tailor: '🧵', cinema: '🎬', theatre: '🎭', massage: '💆', tobacco: '🚬', kiosk: '🗞️', smartshop: '🍄', cannabis: '🌿', funeral_directors: '⚱️', knives: '🔪' };
// words a player might type, in Dutch, for the kinds of shop
const SHOP_WORDS = { supermarket: 'supermarkt boodschappen', convenience: 'buurtwinkel supermarkt', bakery: 'bakker brood', pastry: 'banketbakker taart', butcher: 'slager vlees',
  greengrocer: 'groenteboer groente fruit', cheese: 'kaas', fast_food: 'snackbar friet cafetaria', restaurant: 'restaurant eten', cafe: 'café koffie', pub: 'kroeg café bier',
  bar: 'bar kroeg', clothes: 'kleding kleren lingerie bh', shoes: 'schoenen', hairdresser: 'kapper', florist: 'bloemist bloemen', bicycle: 'fietsenmaker fiets', chemist: 'drogist',
  pharmacy: 'apotheek', optician: 'opticien bril', jewelry: 'juwelier', books: 'boekwinkel boeken', electronics: 'elektronica', mobile_phone: 'telefoon', computer: 'computer',
  toys: 'speelgoed', pet: 'dierenwinkel', alcohol: 'slijterij drank', wine: 'wijn slijterij', sports: 'sport', outdoor: 'outdoor camping bosbrandje rugzak', doityourself: 'bouwmarkt', hardware: 'ijzerwaren bouwmarkt',
  paint: 'verf', furniture: 'meubels', music: 'muziek', ice_cream: 'ijs', department_store: 'warenhuis', variety_store: 'winkel', knives: 'mes messen messenwinkel keukenmes broodmes zakmes vlindermes' };
const mapView = { cx: SIZE / 2, cz: SIZE / 2, span: SIZE, mark: null };
let mapFilter = 'all', mapWelvaart = false;
function shopMatchesMapFilter(shop) {
  if (mapFilter === 'all') return true;
  const items = itemsForShop(shop.shop);
  return mapFilter === 'buyable' ? items.length > 0 : items.some(item => item.group === mapFilter);
}
function mapClamp() {
  mapView.span = Math.min(SIZE, Math.max(250, mapView.span));
  const h = mapView.span / 2;
  mapView.cx = Math.min(SIZE - h, Math.max(h, mapView.cx));
  mapView.cz = Math.min(SIZE - h, Math.max(h, mapView.cz));
}
function drawMap() {
  const box = mapC.parentElement.getBoundingClientRect();
  const S = Math.floor(Math.max(200, Math.min(box.width, innerHeight - Math.max(0, box.top) - 34)));
  if (mapC.width !== S * devicePixelRatio) { mapC.width = mapC.height = S * devicePixelRatio; mapC.style.width = mapC.style.height = S + 'px'; }
  mapClamp();
  const W = mapC.width, dpr = devicePixelRatio, span = mapView.span, k = W / span;
  const x0 = mapView.cx - span / 2, z0 = mapView.cz - span / 2;
  const X = (x) => (x - x0) * k, Z = (z) => (z - z0) * k;
  const iw = ovImg.naturalWidth || ovImg.width, ih = ovImg.naturalHeight || ovImg.height;
  mapCtx.fillStyle = '#0d141c'; mapCtx.fillRect(0, 0, W, W);
  mapCtx.drawImage(ovImg, x0 / SIZE * iw, z0 / SIZE * ih, span / SIZE * iw, span / SIZE * ih, 0, 0, W, W);
  // zoomed in: the sharper aerial photos of the parts of the map that are loaded
  if (span < 5000 && world.quads) for (const [key, q] of world.quads) {
    if (!q.img) continue;
    const [bi, bj] = key.split('_').map(Number);
    if ((bi + 1) * 2000 < x0 || bi * 2000 > x0 + span || (bj + 1) * 2000 < z0 || bj * 2000 > z0 + span) continue;
    mapCtx.drawImage(q.img, X(bi * 2000), Z(bj * 2000), 2000 * k, 2000 * k);
  }
  // rich and poor: every buurt in the colour of its step, and the figures of the one you are in
  if (mapWelvaart) {
    const here = areaAt(veh.pos.x, veh.pos.z), d = welvaartOf(here), t = tier(d?.s);
    $('mapHereInfo').textContent = here ? `Jij bent in ${here.n}: ${t ? `${t.icon} ${t.name}. ${describe(d)}. Winkels: ${priceNote(d.s)}.` : 'te weinig inwoners voor cijfers.'}` : '';
  }
  if (mapWelvaart) for (const a of areaIndex) {
    const t = tier(welvaartOf(a)?.s);
    if (!t || a.maxx < x0 || a.minx > x0 + span || a.maxz < z0 || a.minz > z0 + span) continue;
    mapCtx.beginPath();
    for (const r of a.r) { r.forEach(([x, z], i) => (i ? mapCtx.lineTo(X(x), Z(z)) : mapCtx.moveTo(X(x), Z(z)))); mapCtx.closePath(); }
    mapCtx.globalAlpha = span > 2500 ? 0.55 : 0.35; mapCtx.fillStyle = t.color; mapCtx.fill('evenodd');
    mapCtx.globalAlpha = 0.8; mapCtx.strokeStyle = '#10161d'; mapCtx.lineWidth = dpr; mapCtx.stroke();
    mapCtx.globalAlpha = 1;
  }
  const label = (text, x, y, font, fill) => { mapCtx.font = font; mapCtx.lineWidth = 3 * dpr; mapCtx.strokeStyle = 'rgba(0,0,0,.8)'; mapCtx.fillStyle = fill; mapCtx.strokeText(text, x, y); mapCtx.fillText(text, x, y); };
  mapCtx.textAlign = 'center'; mapCtx.textBaseline = 'middle';
  const big = S >= 560;
  if (span > 2500) for (const p of meta.places) {
    const town = p.t === 'woonkern' || p.t === 'deelkern';
    if (!p.n || !(town || ((big || span < 9000) && p.t === 'wijk' && p.pop > 3000))) continue;
    label(p.n, X(p.x), Z(p.z), town ? `800 ${(big ? 17 : 13) * dpr}px 'Barlow Condensed', system-ui` : `600 ${11 * dpr}px Barlow, system-ui`, town ? '#fff' : '#ffe680');
  }
  // shops: icons when zoomed in, names closer still
  if (span <= 2500) {
    const named = span <= 1200;
    const vis = [];
    for (const sh of allShops) {
      if (!shopMatchesMapFilter(sh)) continue;
      const x = X(sh.x), y = Z(sh.z);
      if (x < -20 || y < -20 || x > W + 20 || y > W + 20) continue;
      vis.push({ sh, x, y, pri: (FAV_CAFES.has(sh.n) ? -1e9 : 0) + Math.hypot(x - W / 2, y - W / 2) });
    }
    vis.sort((a, b) => a.pri - b.pri);
    mapCtx.font = `${(named ? 15 : 12) * dpr}px system-ui`;
    for (const { sh, x, y } of vis) mapCtx.fillText(SHOP_ICON[sh.cat] || '🛍️', x, y);
    // names only where there is room: the classic cafés first, then from the middle outwards
    if (named) {
      const taken = [], font = `600 ${10 * dpr}px Barlow, system-ui`;
      mapCtx.font = font;
      for (const { sh, x, y } of vis) {
        const w = mapCtx.measureText(sh.n).width + 6 * dpr, h = 13 * dpr, rx = x - w / 2, ry = y + 7 * dpr;
        if (taken.some(r => rx < r[0] + r[2] && rx + w > r[0] && ry < r[1] + r[3] && ry + h > r[1])) continue;
        taken.push([rx, ry, w, h]);
        label(sh.n, x, y + 13 * dpr, font, FAV_CAFES.has(sh.n) ? '#ffd400' : '#fff');
      }
    }
  }
  if (span <= 5000) for (const st of meta.pois || []) {
    if (st.t !== 'treinstation') continue;
    label(`🚆 ${st.n}`, X(st.x), Z(st.z), `700 ${12 * dpr}px Barlow, system-ui`, '#fff');
  }
  if (span <= 1800 && game) for (const st of game.busStops()) {
    const x = X(st.x), y = Z(st.z);
    if (x >= 0 && y >= 0 && x <= W && y <= W) mapCtx.fillText('🚌', x, y);
  }
  for (const c of favCafes) if (span > 900 && shopMatchesMapFilter(c)) label('🍺 ' + c.n, X(c.x), Z(c.z), `700 ${12 * dpr}px Barlow, system-ui`, '#ffd400');
  for (const q of [...(gangs?.mapDots() || []), ...(campus?.mapDots() || []), ...(extras?.mapDots() || [])]) {
    const x = X(q.x), y = Z(q.z);
    if (x < 0 || y < 0 || x > W || y > W) continue;
    mapCtx.fillStyle = q.color; mapCtx.beginPath(); mapCtx.arc(x, y, 6 * dpr, 0, 7); mapCtx.fill();
    if (span <= 5000) label(`${q.i} ${q.n}`, x, y - 12 * dpr, `700 ${11 * dpr}px Barlow, system-ui`, q.color);
  }
  // a shop picked in the search: a yellow ring
  if (mapView.mark) {
    mapCtx.strokeStyle = '#ffd400'; mapCtx.lineWidth = 3 * dpr;
    mapCtx.beginPath(); mapCtx.arc(X(mapView.mark.x), Z(mapView.mark.z), 14 * dpr, 0, 7); mapCtx.stroke();
  }
  for (const o of mp?.mapDots() || []) {
    const x = X(o.x), y = Z(o.z);
    if (x < 0 || y < 0 || x > W || y > W) continue;
    mapCtx.fillStyle = o.c; mapCtx.strokeStyle = '#fff'; mapCtx.lineWidth = 2 * dpr;
    mapCtx.beginPath(); mapCtx.arc(x, y, 7 * dpr, 0, 7); mapCtx.fill(); mapCtx.stroke();
    label(`${o.n}${o.dead ? ' 💀' : ''}`, x, y - 12 * dpr, `700 ${11 * dpr}px Barlow, system-ui`, '#fff');
  }
  for (const d of mp?.dropDots() || []) {
    const x = X(d.x), y = Z(d.z);
    if (x >= 0 && y >= 0 && x <= W && y <= W) label('💶', x, y, `${16 * dpr}px system-ui`, '#8df07a');
  }
  mapCtx.save();
  mapCtx.translate(X(veh.pos.x), Z(veh.pos.z));
  mapCtx.rotate(-veh.heading + Math.PI);
  mapCtx.scale(dpr, dpr);
  mapCtx.fillStyle = '#ffd400'; mapCtx.strokeStyle = '#000'; mapCtx.lineWidth = 2;
  mapCtx.beginPath(); mapCtx.moveTo(0, -12); mapCtx.lineTo(8, 9); mapCtx.lineTo(0, 4); mapCtx.lineTo(-8, 9); mapCtx.closePath(); mapCtx.fill(); mapCtx.stroke();
  mapCtx.restore();
  $('mapScale').textContent = span >= 1000 ? `${(span / 1000).toFixed(span >= 10000 ? 0 : 1)} km breed` : `${Math.round(span)} m breed`;
}
function mapZoom(f, px = 0.5, pz = 0.5) {
  // keep the point under the cursor (or the middle) in place
  const wx = mapView.cx - mapView.span / 2 + px * mapView.span, wz = mapView.cz - mapView.span / 2 + pz * mapView.span;
  mapView.span *= f;
  mapClamp();
  mapView.cx = wx - (px - 0.5) * mapView.span; mapView.cz = wz - (pz - 0.5) * mapView.span;
  drawMap();
}
{
  // drag to move, pinch or wheel to zoom
  const pts = new Map(); let moved = 0, pinch = 0;
  mapC.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, e); moved = 0; mapC.setPointerCapture(e.pointerId); });
  mapC.addEventListener('pointermove', (e) => {
    const prev = pts.get(e.pointerId); if (!prev) return;
    pts.set(e.pointerId, e);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (pinch) { const r = mapC.getBoundingClientRect(); mapZoom(pinch / d, ((a.clientX + b.clientX) / 2 - r.left) / r.width, ((a.clientY + b.clientY) / 2 - r.top) / r.height); }
      pinch = d; moved = 99; return;
    }
    const r = mapC.getBoundingClientRect(), dx = e.clientX - prev.clientX, dz = e.clientY - prev.clientY;
    moved += Math.abs(dx) + Math.abs(dz);
    if (moved > 6) { mapView.cx -= dx / r.width * mapView.span; mapView.cz -= dz / r.height * mapView.span; drawMap(); }
  });
  const up = (e) => {
    const was = pts.get(e.pointerId); pts.delete(e.pointerId); if (pts.size < 2) pinch = 0;
    if (!was || moved > 6 || pts.size) return;
    toast('Reizen kan via Ga naar naar een ontgrendelde plek.');
  };
  mapC.addEventListener('pointerup', up);
  mapC.addEventListener('pointercancel', (e) => { pts.delete(e.pointerId); pinch = 0; });
  mapC.addEventListener('wheel', (e) => { e.preventDefault(); const [px, pz] = rel(e); mapZoom(e.deltaY > 0 ? 1.25 : 0.8, px, pz); }, { passive: false });
}
// find a shop: by name or by kind, nearest first
function searchShops(q) {
  q = q.trim().toLowerCase();
  const list = $('mapResults');
  if (q.length < 2 && mapFilter === 'all') { list.replaceChildren(); return; }
  const hits = allShops.filter(sh => shopMatchesMapFilter(sh) && (q.length < 2 || sh.n.toLowerCase().includes(q) || (SHOP_WORDS[sh.cat] || '').includes(q)))
    .map(sh => ({ sh, d: Math.hypot(sh.x - veh.pos.x, sh.z - veh.pos.z) })).sort((a, b) => a.d - b.d).slice(0, 8);
  list.replaceChildren(...(hits.length ? hits.map(({ sh, d }) => {
    const b = document.createElement('button');
    b.textContent = `${SHOP_ICON[sh.cat] || '🛍️'} ${sh.n} · ${d > 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m'}`;
    b.onclick = () => { mapView.mark = sh; mapView.cx = sh.x; mapView.cz = sh.z; mapView.span = 600; drawMap(); };
    return b;
  }) : [Object.assign(document.createElement('span'), { textContent: 'Niets gevonden' })]));
}

function nearestHorse(x, z, radius = 4) {
  let best = null, bd = radius;
  for (const spot of horses) {
    if (!spot.available) continue;
    const d = Math.hypot(spot.x - x, spot.z - z);
    if (d < bd) { bd = d; best = spot; }
  }
  return best;
}
function setupHorses() {
  vehicles.horse = new Horse(world); vehicles.horse.setSkin(skin);
  for (const [x, z, heading, color] of HORSE_SPOTS) {
    const mesh = horseMesh(color), spot = { x, z, heading, color, mesh, available: true };
    mesh.position.set(x, world.surfaceAt(x, z, 1e4), z); mesh.rotation.y = heading;
    scene.add(mesh); horses.push(spot);
  }
}
function mountHorse(spot) {
  const horse = vehicles.horse, foot = vehicles.foot;
  activeHorseSpot = spot; spot.available = false; spot.mesh.visible = false;
  horse.setCoat(spot.color); horse.setSkin(skin); horse.place(spot.x, spot.z, spot.heading);
  scene.remove(foot.mesh); scene.add(horse.mesh);
  mode = 'horse'; veh = horse; syncModeUI(); cam.init = false;
  sound.whoosh(); toast('Paard berijden: W/S stappen, Shift galop, Spatie springen, F afstappen');
}
function dismountHorse() {
  const horse = vehicles.horse, spot = activeHorseSpot, foot = vehicles.foot;
  if (Math.abs(horse.speed) > 2) { toast('Eerst afremmen'); return; }
  horse.speed = 0;
  if (spot) {
    spot.x = horse.pos.x; spot.z = horse.pos.z; spot.heading = horse.heading; spot.available = true;
    spot.mesh.position.copy(horse.pos); spot.mesh.rotation.set(0, horse.heading, 0); spot.mesh.visible = true;
  }
  scene.remove(horse.mesh); activeHorseSpot = null;
  const x = horse.pos.x + Math.cos(horse.heading) * 1.4, z = horse.pos.z - Math.sin(horse.heading) * 1.4;
  mode = 'foot'; veh = foot; scene.add(foot.mesh); foot.place(x, z, horse.heading);
  syncModeUI(); cam.init = false; toast('Afgestapt. Je paard blijft hier staan.');
}

// ------------------------------------------------------------------ modes, teleports
function syncWeapon() {
  if (!weapons) return;
  const w = weapons.info;
  $('weapon').textContent = `${w.icon} ${w.name}`;
  $('weapon').style.display = mode === 'foot' ? '' : 'none';
  $('bPunch').style.display = mode === 'foot' || mode === 'bird' ? '' : 'none';
  $('bPunch').textContent = mode === 'bird' ? '💩 Poep' : ({ vuist: 'Slaan', kanon: 'Vuur', tamboerijn: 'Tsjing', pistool: 'Schiet', discodel: 'Gooi', bosbrandje: 'Gebruik' }[weapons.cur] || 'Mep');
}
function syncModeUI() {
  syncWeapon();
  document.querySelectorAll('#modes button').forEach(b => b.classList.toggle('on', b.dataset.m === mode));
  $('bAction').textContent = { car: 'Rem', plane: 'Rem', boat: 'Stop', bird: 'Flap', foot: 'Spring', bike: 'Rem', horse: 'Spring', train: '–', bus: '–', heli: 'Stijg' }[mode];
  $('bBoost').textContent = { car: 'Turbo', plane: 'Gas', boat: 'Turbo', bird: 'Snel', foot: 'Rennen', bike: 'E-bike', horse: 'Galop', train: '–', bus: '–', heli: isTouch ? 'Daal' : 'Snel' }[mode];
  if (mode === 'bike' && ownedUpgrades.has('ebike')) $('bBoost').textContent = 'E-bike +';
  $('bHorn').textContent = mode === 'bike' ? 'Bel' : mode === 'bird' ? 'Krijs' : mode === 'horse' ? 'Hinik' : mode === 'foot' ? 'Hé!' : 'Toeter';
  $('bHorn').title = mode === 'foot' ? 'Nijmeegse mannenstem: “Hé, jong!”' : 'Toeter';
  $('bEnter').textContent = mode === 'foot' ? 'In' : 'Uit';
  $('bEnter').style.display = '';
  $('gullBtn').textContent = mode === 'bird' ? 'Lopen' : 'Meeuw';
}
function setMode(m, x = veh?.pos.x, z = veh?.pos.z) {
  if (m === 'bird' && mode !== 'bird' && vehicles.bird && (vehicles.bird.exhausted || vehicles.bird.energy < 10)) { toast('Je meeuw is nog moe; rust eerst even op de grond'); return false; }
  if (mode === 'train' || mode === 'bus') { game.ride = null; transitRide.tr = null; transitRide.kind = null; transitRide.lastExit = null; veh = null; mode = 'foot'; }
  if (mode === 'horse' && m !== 'horse' && activeHorseSpot) {
    const spot = activeHorseSpot, horse = vehicles.horse;
    spot.x = horse.pos.x; spot.z = horse.pos.z; spot.heading = horse.heading; spot.available = true;
    spot.mesh.position.copy(horse.pos); spot.mesh.rotation.set(0, horse.heading, 0); spot.mesh.visible = true; activeHorseSpot = null;
  }
  const heading = veh ? veh.heading : 0;
  if (veh) scene.remove(veh.mesh);
  if (veh === vehicles.car) parked = false;
  if (m === 'car') parked = false;
  if (veh === vehicles.bike || m === 'bike') { bikeParked = false; scene.remove(vehicles.bike.mesh); vehicles.bike.rider.visible = true; }
  vehicles[m].setKind?.(null);
  mode = m;
  veh = vehicles[m];
  scene.add(veh.mesh);
  placeVehicle(x, z, heading);
  syncModeUI();
  cam.init = false;
  sound.whoosh();
  toast({ bike: 'Fiets: Shift is de e-bike, T de bel', car: 'Auto: rijden', horse: 'Paard: Shift is galop, Spatie is springen', plane: 'Vliegtuig: omhoog = stijgen', boat: 'Boot: vaar over de Waal', bird: 'Vogel: flap om te stijgen', foot: 'Lopen: F om in een auto te stappen' }[m]);
  return true;
}

// get out of the car, or into your own or someone else's
function toggleEnter() {
  if (mp?.dead) return;
  const car = vehicles.car, foot = vehicles.foot, bike = vehicles.bike;
  if (mode === 'horse') { dismountHorse(); return; }
  if (mode === 'bike') {
    if (Math.abs(bike.speed) > 3) { toast('Eerst afremmen'); return; }
    bike.speed = 0; bike.rider.visible = false; bike.lean.rotation.z = 0.12;   // on its stand
    const x = bike.pos.x + Math.cos(bike.heading) * 1.2, z = bike.pos.z - Math.sin(bike.heading) * 1.2;
    mode = 'foot'; veh = foot; scene.add(foot.mesh); foot.place(x, z, bike.heading);
    bikeParked = true; syncModeUI();
    return;
  }
  if (mode === 'boat') {
    const b = vehicles.boat;
    // step ashore: the nearest dry ground within reach
    let best = null;
    for (let r = 3; r < 30 && !best; r += 1.5) for (let a = 0; a < 16; a++) {
      const x = b.pos.x + Math.cos(a / 16 * Math.PI * 2) * r, z = b.pos.z + Math.sin(a / 16 * Math.PI * 2) * r;
      if (terrain.waterAt(x, z) === 0) { best = [x, z]; break; }
    }
    if (!best) { toast('Te ver van de kant om uit te stappen'); return; }
    if (Math.abs(b.speed) > 3) { toast('Eerst afremmen'); return; }
    // the boat stays moored where you left it
    let mo = moorings.find(m => m.own);
    if (!mo) { mo = { n: 'kant', own: true, boat: new Boat(world) }; moorings.push(mo); }
    mo.bx = b.pos.x; mo.bz = b.pos.z; mo.lx = best[0]; mo.lz = best[1];
    mo.boat.pos.copy(b.pos); mo.boat.heading = b.heading; mo.boat.mesh.position.copy(b.pos); mo.boat.mesh.rotation.y = b.heading;
    scene.remove(b.mesh); scene.add(mo.boat.mesh);
    mode = 'foot'; veh = vehicles.foot; scene.add(veh.mesh); veh.place(best[0], best[1], b.heading);
    syncModeUI(); cam.init = false;
    return;
  }
  if (mode === 'heli') {
    const h = vehicles.heli;
    if (!h.grounded || Math.abs(h.speed) > 3) { toast('Eerst landen'); return; }
    heliShow.position.copy(h.pos); heliShow.rotation.y = h.heading; heliShow.visible = true;
    // on a roof: down by the stairs to the street
    const gx = h.pos.x + Math.cos(h.heading) * 5, gz = h.pos.z - Math.sin(h.heading) * 5;
    let x = gx, z = gz;
    if (h.pos.y - terrain.heightAt(gx, gz) > 4) {
      const r = world.roadNear(gx, gz, 200, [1, 2, 3, 5]);
      if (r) { x = r.x; z = r.z; }
      toast('Via de trap naar beneden');
    }
    setMode('foot', x, z);
    return;
  }
  if (mode === 'plane') {
    const p = vehicles.plane, g = terrain.heightAt(p.pos.x, p.pos.z);
    if (p.pos.y - g > 3 || p.speed > 6) { toast('Eerst landen en stilstaan'); return; }
    airPlane.position.set(p.pos.x, g + 1.1, p.pos.z); airPlane.rotation.y = p.heading; airPlane.visible = true;
    AIRFIELD.x = p.pos.x; AIRFIELD.z = p.pos.z; AIRFIELD.h = p.heading;
    setMode('foot', p.pos.x + Math.cos(p.heading) * 6, p.pos.z - Math.sin(p.heading) * 6);
    return;
  }
  if (mode === 'train' || mode === 'bus') {
    leaveTransit();
    return;
  }
  if (mode === 'foot') {
    const fx = foot.pos.x, fz = foot.pos.z;
    const safeHouse = gangs?.nearestSafeHouse(fx, fz, 5.5, foot.pos.y);
    if (safeHouse) { gangs.useSafeHouse(safeHouse); return; }
    const member = gangs?.nearestMember(fx, fz, 3.4, foot.pos.y);
    if (member && gangs.talkTo(member)) return;
    const campusInteraction = campus?.nearestInteraction(fx, fz, foot.pos.y);
    if (campusInteraction) { campus.interact(campusInteraction); return; }
    const horse = nearestHorse(fx, fz, 4);
    if (horse) { mountHorse(horse); return; }
    const odd = extras?.kinds.spotNear(fx, fz);
    if (odd) { extras.kinds.take(odd); return; }
    const ov = game.transitNear(fx, fz, 6);
    if (ov) { boardTransit(ov.vehicle, ov.kind); return; }
    const carNear = (parked && Math.hypot(car.pos.x - fx, car.pos.z - fz) < 5) || game.nearestTraffic(fx, fz, 6);
    let how = null;
    if (!carNear) {
      if (bikeParked && Math.hypot(bike.pos.x - fx, bike.pos.z - fz) < 3) how = 'own';
      else if (game.nearestCyclist(fx, fz, 4)) how = 'steal';
      else if (game.bikeRackNear(fx, fz, 6)) how = 'rack';
    }
    if (!carNear && !how) {
      const pc = game.nearestParked(fx, fz, 3.5);
      if (pc) {
        const buy = pc.dealer && game.money >= pc.price;
        game.takeParked(pc, buy);
        car.mesh.userData.paint.color.set(pc.color); extras?.carTaken();
        scene.remove(foot.mesh);
        car.place(pc.pos.x, pc.pos.z, pc.heading);
        parked = false; mode = 'car'; veh = car; scene.add(car.mesh); syncModeUI(); cam.init = false;
        return;
      }
      const bm = boatNear(fx, fz);
      if (bm) {
        scene.remove(bm.boat.mesh);
        if (bm.own) toast('Weer aan boord');
        else if (game.money >= 25) { game.money -= 25; game.saveMoney(); toast(`Boot gehuurd aan de ${bm.n}: € 25`); }
        else { game.addHeat(0.5); toast('Bootje losgeknoopt. Niemand zag het… toch?'); }
        bm.own = true;
        setMode('boat', bm.bx, bm.bz); veh.pos.x = bm.bx; veh.pos.z = bm.bz; veh.heading = bm.boat.heading; veh.mesh.position.copy(veh.pos); veh.mesh.rotation.y = veh.heading;
        sound.splash?.(0.3);
        return;
      }
      if (heliNear(fx, fz)) {
        const roof = heliShow.position.y - terrain.heightAt(fx, fz) > 6;
        heliShow.visible = false;
        setMode('heli', heliShow.position.x, heliShow.position.z);
        veh.place(heliShow.position.x, heliShow.position.z, heliShow.rotation.y, heliShow.position.y);
        if (!game.mission || game.mission.type !== 'heli') game.addHeat(1.5);
        toast(roof ? 'Met de lift naar het dak… en de traumaheli gekaapt! Spatie: stijgen' : 'Weer in de heli. Spatie: stijgen');
        return;
      }
      if (planeNear(fx, fz)) {
        airPlane.visible = false;
        setMode('plane', AIRFIELD.x, AIRFIELD.z);
        veh.place(AIRFIELD.x, AIRFIELD.z, AIRFIELD.h, 1.2); veh.speed = 0; veh.grounded = true;
        game.addHeat(1);
        toast('Vliegtuigje geleend van de zweefvliegclub. Gas geven en omhoog!');
        return;
      }
    }
    if (how) {
      if (how !== 'own') bike.setKind(null);
      if (how === 'steal') {
        const c = game.nearestCyclist(fx, fz, 4);
        bike.place(c.pos.x, c.pos.z, c.heading);
        game.takeBike(c);
        toast(['Fiets gejat! Typisch Nijmegen', 'Hé! DAT IS MIJN FIETS!', 'Gestolen fiets. Hij rijdt prima'][Math.floor(Math.random() * 3)]);
        sound.scream?.();
      } else if (how === 'rack') {
        bike.place(fx, fz, foot.heading);
        toast(['Uit het rek: niet eens op slot', 'Een fiets uit het rek. Wiens is deze?', 'Leenfiets. Echt waar.'][Math.floor(Math.random() * 3)]);
      } else bike.place(bike.pos.x, bike.pos.z, bike.heading);
      scene.remove(foot.mesh);
      bike.rider.visible = true; bike.lean.rotation.z = 0;
      if (!bike.mesh.parent) scene.add(bike.mesh);
      bikeParked = false; mode = 'bike'; veh = bike; syncModeUI(); sound.bell();
      cam.init = false;
      return;
    }
  }
  if (mode === 'car') {
    if (Math.abs(car.speed) > 4) { toast('Eerst afremmen'); return; }
    car.speed = 0;
    const x = car.pos.x + Math.cos(car.heading) * 2.3, z = car.pos.z - Math.sin(car.heading) * 2.3;
    mode = 'foot'; veh = foot; scene.add(foot.mesh); foot.place(x, z, car.heading);
    parked = true; syncModeUI(); sound.flap?.();
    return;
  }
  if (mode !== 'foot') return;
  if (parked && Math.hypot(car.pos.x - foot.pos.x, car.pos.z - foot.pos.z) < 5) {
    scene.remove(foot.mesh); mode = 'car'; veh = car; parked = false; syncModeUI(); return;
  }
  const tc = game.nearestTraffic(foot.pos.x, foot.pos.z, 6);
  if (tc) {
    car.mesh.userData.paint.color.set(tc.color); extras?.carTaken();
    scene.remove(foot.mesh);
    if (!parked) scene.add(car.mesh);
    car.pos.copy(tc.pos); car.heading = tc.heading; car.speed = 0; car.vy = 0;
    car.mesh.position.copy(car.pos);
    game.ejectDriver(tc); game.removeCar(tc); game.addHeat(1);
    parked = false; mode = 'car'; veh = car; syncModeUI();
    sound.horn();
    toast('Auto gekaapt! De eigenaar is niet blij');
    return;
  }
  if (openNearbyShop()) return;
  toast('Geen auto of winkel in de buurt');
}

let pendingPlace = null;
function placeVehicle(x, z, heading) {
  if (mode === 'car') {
    const r = world.roadNear(x, z, 300);
    if (r) veh.place(r.x, r.z, r.heading); else { veh.place(x, z, heading); pendingPlace = { x, z, t: 4 }; }
  } else veh.place(x, z, heading);
}

function teleport(x, z, forceMode) {
  if (mp?.dead) return;
  sound.whoosh();
  // a boat place: arrive on the quay next to the boat moored there
  if (forceMode === 'boat') { const mo = nearestMooring(x, z); if (mo) { x = mo.lx; z = mo.lz; } forceMode = 'foot'; }
  const target = forceMode === 'foot' || mode !== 'car' ? 'foot' : 'car';
  if (target !== mode) setMode(target, x, z);
  else placeVehicle(x, z, veh.heading);
  cam.init = false;
}

// ------------------------------------------------------------------ boats at the quays, a plane at the airfield
const MOORINGS = [[12010, 9915, 'Waalkade'], [11296, 9181, 'Spiegelwaal'], [2844, 13679, 'Wijchens Meer'], [8276, 10980, 'Maas-Waalkanaal'], [16466, 9479, 'Ooijpolder'], [10320, 9420, 'De Oversteek']];
const moorings = [];
function nearestMooring(x, z) {
  let best = null, bd = Infinity;
  for (const m of moorings) { const d = Math.hypot(m.lx - x, m.lz - z); if (d < bd) { bd = d; best = m; } }
  return best;
}
function setupMoorings() {
  for (const [x, z, n] of MOORINGS) {
    const w = world.findWater(x, z);
    if (!w) continue;
    // the quay: the nearest dry ground towards where we started
    let lx = x, lz = z;
    for (let r = 0; r < 300 && terrain.waterAt(lx, lz) > 0; r += 4) { const a = Math.atan2(x - w.x, z - w.z); lx = w.x + Math.sin(a) * r; lz = w.z + Math.cos(a) * r; }
    // the boat lies a few metres out from the quay
    let bx = w.x, bz = w.z;
    const dx = w.x - lx, dz = w.z - lz, dl = Math.hypot(dx, dz) || 1;
    for (let r = 4; r < dl; r += 2) { const tx = lx + dx / dl * r, tz = lz + dz / dl * r; if (terrain.waterAt(tx, tz) > 0) { bx = lx + dx / dl * (r + 4); bz = lz + dz / dl * (r + 4); break; } }
    const boat = new Boat(world);
    boat.pos.set(bx, Math.max(terrain.waterAt(bx, bz), w.level), bz); boat.heading = Math.atan2(-dz, dx);
    boat.mesh.position.copy(boat.pos); boat.mesh.rotation.y = boat.heading;
    scene.add(boat.mesh);
    moorings.push({ n, lx, lz, bx, bz, boat });
  }
}
// Zweefvliegveld Malden: the plane waits at the north-west end of the long grass runway (13/31)
const AIRFIELD = { x: 12650, z: 16722, h: Math.atan2(13358 - 12615, 17212 - 16698), n: 'Zweefvliegveld Malden' };
// the trauma helicopter on its pad on the roof of the Radboudumc
const HELIPAD = { x: 11796.5, z: 12797.7, h: 0, y: null };
let heliShow = null, heliT = 0;
function updateHelipad() {
  if (HELIPAD.y === null) {
    const t = world.tileAt(HELIPAD.x, HELIPAD.z);
    if (!t || !t.data || t.data === 'loading') return;
    HELIPAD.y = vehicles.heli.groundAt(HELIPAD.x, HELIPAD.z, 1e4);
    vehicles.heli.home = { x: HELIPAD.x, z: HELIPAD.z, y: HELIPAD.y };
    if (!heliShow) { heliShow = vehicles.heli.mesh.clone(); scene.add(heliShow); }
    heliShow.position.set(HELIPAD.x, HELIPAD.y, HELIPAD.z); heliShow.rotation.y = HELIPAD.h;
  }
}
// on foot: close to the hospital building, take the lift to the roof
function heliNear(x, z) { return heliShow && heliShow.visible && Math.hypot(heliShow.position.x - x, heliShow.position.z - z) < (heliShow.position.y - terrain.heightAt(x, z) > 6 ? 70 : 12); }
let airPlane = null;
function setupAirfield() {
  const p = new Plane(world);
  airPlane = p.mesh.clone();
  const y = terrain.heightAt(AIRFIELD.x, AIRFIELD.z) + 1.1;
  airPlane.position.set(AIRFIELD.x, y, AIRFIELD.z); airPlane.rotation.y = AIRFIELD.h;
  scene.add(airPlane);
}
function boatNear(x, z) { return moorings.find(m => m.boat.mesh.parent && Math.hypot(m.bx - x, m.bz - z) < 14); }
function planeNear(x, z) { return airPlane && airPlane.visible && Math.hypot(AIRFIELD.x - x, AIRFIELD.z - z) < 20; }

function respawn() {
  if (mp?.dead || mode === 'train' || mode === 'bus') return;
  const alt = veh.pos.y - terrain.heightAt(veh.pos.x, veh.pos.z);
  if (mode === 'plane') veh.place(veh.pos.x, veh.pos.z, veh.heading, Math.max(alt, 250));
  else if (mode === 'bird') veh.place(veh.pos.x, veh.pos.z, veh.heading, Math.max(alt, 40));
  else placeVehicle(veh.pos.x, veh.pos.z, veh.heading);
  veh.speed = mode === 'plane' || mode === 'bird' ? veh.o.cruise : 0;
  cam.init = false; cam.yaw = 0; cam.zoom = 1;
  toast('Teruggezet');
}

const START = { x: SAFE_HOUSES[0].x, z: SAFE_HOUSES[0].z, h: Math.PI, name: SAFE_HOUSES[0].name };
function resetToStart() {
  if (mp?.dead) return;
  game?.reset();
  gangs?.reset(); extras?.reset();
  const start = gangs?.respawnPoint() || START;
  setMode('car', start.x, start.z);
  cam.mode = 0; cam.zoom = 1; cam.yaw = 0;
  toast(`Terug bij de start: ${start.name}`);
}

// settings kept in this browser only
const SKEY = 'nijmegen3d';
const INTRO_KEY = 'nijmegen3d.intro';
const SKIN_KEY = 'nijmegen3d.skins';
const CHARACTER_KEY = 'nijmegen3d.character';
const DEFAULT_CHARACTER = Object.freeze({ shirt: '#1e5aa8', pants: '#172b4d', skin: '#e0b08f', hair: '#2a1d14', hairStyle: 'kort' });
const SHOP_KEY = 'nijmegen3d.shop';
const PROGRESS_KEYS = ['nijmegen3d.money', 'nijmegen3d.best', 'nijmegen3d.quests', 'nijmegen3d.kruisjes', 'nijmegen3d.wapens', 'nijmegen3d.loot', SKIN_KEY, SHOP_KEY, RESUME_STORAGE_KEY, GANG_STORAGE_KEY, GANG_WORK_KEY, EXTRAS_KEY, SAFE_HOUSE_STORAGE_KEY, CAMPUS_STORAGE_KEY];
let hasExistingGame = false, needsIntro = false, introPlace = null, newGamePlaces = [];
const localStorageOrNull = () => { try { return localStorage; } catch { return { getItem: () => null }; } };
function storageGet(key) { try { return localStorage.getItem(key); } catch { return null; } }
function storageSet(key, value) { try { localStorage.setItem(key, value); } catch {} }
function storageRemove(key) { try { localStorage.removeItem(key); } catch {} }
let customCharacter = { ...DEFAULT_CHARACTER };
function cleanCharacter(value) {
  const c = value && typeof value === 'object' ? value : {};
  const color = (v, fallback) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : fallback;
  return {
    shirt: color(c.shirt, DEFAULT_CHARACTER.shirt), pants: color(c.pants, DEFAULT_CHARACTER.pants),
    skin: color(c.skin, DEFAULT_CHARACTER.skin), hair: color(c.hair, DEFAULT_CHARACTER.hair),
    hairStyle: ['kort', 'lang', 'ponytail', 'krullen', 'kaal'].includes(c.hairStyle) ? c.hairStyle : DEFAULT_CHARACTER.hairStyle,
  };
}
function syncCustomCharacter() {
  const c = customCharacter;
  PLAYER_SKINS.custom = { name: 'Eigen character', ...c, car: Number.parseInt(c.shirt.slice(1), 16), bike: c.shirt };
}
function loadCharacter() {
  try { customCharacter = cleanCharacter(JSON.parse(storageGet(CHARACTER_KEY))); } catch { customCharacter = { ...DEFAULT_CHARACTER }; }
  syncCustomCharacter();
}
function characterFromForm() {
  return cleanCharacter({ shirt: $('charShirt').value, pants: $('charPants').value, skin: $('charSkin').value, hair: $('charHair').value, hairStyle: $('charHairStyle').value });
}
function drawCharacterPreview() {
  const c = characterFromForm(), canvas = $('characterPreview'), g = canvas.getContext('2d');
  g.clearRect(0, 0, canvas.width, canvas.height);
  const rect = (color, x, y, w, h) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  rect(c.pants, 62, 158, 24, 66); rect(c.pants, 94, 158, 24, 66);
  rect('#151a22', 56, 218, 34, 12); rect('#151a22', 90, 218, 34, 12);
  rect(c.shirt, 52, 88, 76, 78); rect(c.shirt, 32, 92, 20, 72); rect(c.shirt, 128, 92, 20, 72);
  rect(c.skin, 32, 158, 20, 20); rect(c.skin, 128, 158, 20, 20); rect(c.skin, 64, 38, 52, 52);
  if (c.hairStyle !== 'kaal') rect(c.hair, 60, 28, 60, 18);
  if (c.hairStyle === 'lang') { rect(c.hair, 56, 40, 12, 82); rect(c.hair, 112, 40, 12, 82); rect(c.hair, 64, 26, 52, 14); }
  if (c.hairStyle === 'ponytail') { rect(c.hair, 116, 42, 20, 70); rect(c.hair, 108, 34, 18, 16); }
  if (c.hairStyle === 'krullen') for (const [x, y] of [[62, 30], [78, 24], [96, 24], [112, 30], [58, 46], [118, 46]]) { g.fillStyle = c.hair; g.beginPath(); g.arc(x, y, 12, 0, Math.PI * 2); g.fill(); }
  rect('#20242a', 76, 60, 6, 7); rect('#20242a', 98, 60, 6, 7); rect('#9b5f55', 84, 78, 14, 3);
}
function fillCharacterForm() {
  for (const [id, key] of [['charShirt', 'shirt'], ['charPants', 'pants'], ['charSkin', 'skin'], ['charHair', 'hair'], ['charHairStyle', 'hairStyle']]) $(id).value = customCharacter[key];
  drawCharacterPreview();
}
function saveCharacterFromForm() {
  customCharacter = characterFromForm();
  syncCustomCharacter();
  storageSet(CHARACTER_KEY, JSON.stringify(customCharacter));
  ownedSkins.add('custom'); saveSkins();
}
loadCharacter();
function hasStoredGame(saved) {
  if (Number.isFinite(saved?.x) && Number.isFinite(saved?.z)) return true;
  return PROGRESS_KEYS.some(key => storageGet(key) !== null);
}
function loadSettings() { try { return JSON.parse(localStorage.getItem(SKEY)) || {}; } catch { return {}; } }
function saveSettings() {
  if (!world) return;
  try { localStorage.setItem(SKEY, JSON.stringify({ time: timeName, clock: Math.round(clock * 100) / 100, cycle: cycleOn, weatherAuto, quality: world.quality, sound: sound.on, skin, weather })); } catch {}
}
// soundtrack: off, an own chiptune, or a music file the player picks
let musicEl = null, musicMode = 'uit', skin = 'standaard';
let ownedSkins = new Set(['standaard', 'nec']);
let ownedUpgrades = new Set(), ownedAccessories = new Set(), activeAccessories = new Set(), ownedCollectibles = new Set();
function loadShopInventory() {
  ownedUpgrades = new Set(); ownedAccessories = new Set(); activeAccessories = new Set(); ownedCollectibles = new Set();
  try {
    const saved = JSON.parse(storageGet(SHOP_KEY)) || {};
    for (const id of saved.upgrades || []) ownedUpgrades.add(id);
    for (const id of saved.accessories || []) ownedAccessories.add(id);
    for (const id of saved.active || []) if (ownedAccessories.has(id)) activeAccessories.add(id);
    for (const id of saved.collectibles || []) ownedCollectibles.add(id);
  } catch {}
}
function saveShopInventory() {
  storageSet(SHOP_KEY, JSON.stringify({ upgrades: [...ownedUpgrades], accessories: [...ownedAccessories], active: [...activeAccessories], collectibles: [...ownedCollectibles] }));
}
function syncPlayerEffects() {
  if (!game || !vehicles.foot || !vehicles.bike) return;
  const condition = ownedUpgrades.has('ru_conditie') ? 1.10 : 1;
  vehicles.foot.speedMultiplier = condition * (ownedUpgrades.has('sports_shoes') ? 1.12 : 1) * (game.energyT > 0 ? 1.2 : 1);
  vehicles.bike.electricUpgrade = ownedUpgrades.has('ebike');
  if (vehicles.bird) {
    vehicles.bird.maxEnergy = 100 + (ownedUpgrades.has('ru_meeuw') ? 25 : 0);
    vehicles.bird.energy = Math.min(vehicles.bird.energy, vehicles.bird.maxEnergy);
    vehicles.bird.energyRegenMultiplier = ownedUpgrades.has('ru_meeuw') ? 1.25 : 1;
  }
}
function syncAccessories() {
  if (!vehicles.foot || !vehicles.bike) return;
  applyPlayerAccessories(vehicles.foot.mesh, activeAccessories);
  applyPlayerAccessories(vehicles.bike.rider, activeAccessories);
  if (vehicles.horse?.mesh.userData.rider) applyPlayerAccessories(vehicles.horse.mesh.userData.rider, activeAccessories);
}
function loadSkins() {
  ownedSkins = new Set(['standaard', 'nec']);
  if (storageGet(CHARACTER_KEY)) ownedSkins.add('custom');
  try {
    for (const id of JSON.parse(storageGet(SKIN_KEY)) || []) if (PLAYER_SKINS[id]) ownedSkins.add(id);
  } catch {}
}
function saveSkins() { storageSet(SKIN_KEY, JSON.stringify([...ownedSkins])); }
function setMusic(mode) {
  sound.start();
  musicMode = mode;
  sound.stopTune();
  if (musicEl) musicEl.pause();
  if (mode === 'deuntje') sound.startTune();
  if (mode === 'eigen' && musicEl) musicEl.play().catch(() => toast('Tik nog eens om de muziek te starten'));
  $('musicBtn').textContent = 'Muziek: ' + { uit: 'uit', deuntje: 'deuntje', eigen: 'eigen nummer' }[mode];
}
function cycleMusic() {
  const order = musicEl ? ['uit', 'deuntje', 'eigen'] : ['uit', 'deuntje'];
  setMusic(order[(order.indexOf(musicMode) + 1) % order.length]);
}
function setSkin(s) {
  if (!PLAYER_SKINS[s]) return;
  skin = s;
  const look = PLAYER_SKINS[s];
  const odd = vehicles.car.kind;                          // the club colours belong to the car itself
  vehicles.car.setKind(null); vehicles.car.mesh.userData.nec.visible = !!look.nec; vehicles.car.setKind(odd);
  vehicles.car.mesh.userData.paint.color.set(look.car);
  vehicles.foot.setSkin(s);
  vehicles.bike.setSkin(s);
  vehicles.horse?.setSkin(s);
  if (viewmodel.sleeve) viewmodel.sleeve.color.set(look.shirt || PLAYER_SKINS.standaard.shirt);
  if (viewmodel.skinMaterial) viewmodel.skinMaterial.color.set(look.skin || PLAYER_SKINS.standaard.skin);
  if (mode === 'foot') veh = vehicles.foot;
  $('skinBtn').textContent = 'Skin: ' + look.name;
  saveSettings();
  syncAccessories();
}
function cycleSkin() {
  const list = Object.keys(PLAYER_SKINS).filter(id => ownedSkins.has(id));
  setSkin(list[(list.indexOf(skin) + 1) % list.length]);
}
let currentShop = null, shopQuery = '', shopFilter = 'all';
function itemOwned(item) {
  if (item.kind === 'skin') return ownedSkins.has(item.id);
  if (item.kind === 'weapon') return weapons.owned.has(item.id);
  if (item.kind === 'upgrade') return ownedUpgrades.has(item.id);
  if (item.kind === 'accessory') return ownedAccessories.has(item.id);
  if (item.kind === 'collectible') return ownedCollectibles.has(item.id);
  return false;
}
function itemActive(item) {
  if (item.kind === 'skin') return skin === item.id;
  if (item.kind === 'weapon') return weapons.cur === item.id;
  if (item.kind === 'upgrade') return ownedUpgrades.has(item.id);
  if (item.kind === 'accessory') return activeAccessories.has(item.id);
  if (item.kind === 'energy') return game.energyT > 0;
  return false;
}
function itemStatus(item) {
  const owned = itemOwned(item), active = itemActive(item);
  let text = `€ ${item.price}`, disabled = false;
  if (item.kind === 'skin' && owned) text = active ? 'Actief · geselecteerd' : 'In bezit · tik om te kiezen';
  else if (item.kind === 'weapon' && owned) text = active ? 'Actief · uitgerust' : 'In bezit · tik om uit te rusten';
  else if (item.kind === 'upgrade' && owned) { text = item.group === 'study' ? 'Studie afgerond · actief' : 'In bezit · actief'; disabled = true; }
  else if (item.kind === 'accessory' && owned) text = active ? 'Actief · tik om af te zetten' : 'In bezit · tik om te dragen';
  else if (item.kind === 'collectible' && owned) { text = 'In bezit · in je verzameling'; disabled = true; }
  else if (item.kind === 'energy' && active) text += ` · Actief: nog ${Math.ceil(game.energyT)} s`;
  else if (item.kind === 'repair' && vehicles.car.health >= 100) { text = 'Je auto is al in orde'; disabled = true; }
  else if (item.kind === 'repair') text += ` · schade: ${Math.ceil(100 - vehicles.car.health)}%`;
  else if (item.kind === 'drink' && game.tipsy >= 5) { text = 'Tipsy-maximum · even wachten'; disabled = true; }
  if (item.kind === 'energy' && game.energyT >= 180) { text = 'Energie is al maximaal gevuld'; disabled = true; }
  if (!owned && !disabled && game.money < item.price) text += ' · nog niet genoeg geld';
  return { text, disabled };
}
function renderShop() {
  if (!currentShop) return;
  // what things cost depends on the buurt; the university asks the same everywhere
  const area = currentShop === RU_STUDY.shop ? null : areaAt(currentShop[0], currentShop[1]), score = welvaartOf(area)?.s;
  const allItems = itemsForShop(currentShop).map(item => ({ ...item, price: localPrice(item.price, score) }));
  const groups = [...new Set(allItems.map(item => item.group))];
  if (shopFilter !== 'all' && !groups.includes(shopFilter)) shopFilter = 'all';
  const filters = [['all', 'Alles'], ...groups.map(group => [group, SHOP_GROUPS[group]])];
  $('shopFilters').replaceChildren(...filters.map(([id, label]) => {
    const button = document.createElement('button');
    button.textContent = label; button.classList.toggle('on', shopFilter === id);
    button.onclick = () => { shopFilter = id; renderShop(); };
    return button;
  }));
  const query = shopQuery.trim().toLowerCase();
  const items = allItems.filter(item => (shopFilter === 'all' || item.group === shopFilter) && (!query || `${item.name} ${item.description} ${SHOP_GROUPS[item.group]}`.toLowerCase().includes(query)));
  $('shopName').textContent = currentShop[7] || 'Winkel';
  $('shopMeta').textContent = `Je hebt € ${game.money.toLocaleString('nl-NL')} · ${allItems.length} artikelen · ${ownedCollectibles.size} verzamelitem${ownedCollectibles.size === 1 ? '' : 's'}${tier(score) ? ` · ${tier(score).icon} ${area.n}: ${priceNote(score)}` : ''}`;
  $('shopItems').replaceChildren(...(items.length ? items.map(item => {
    const button = document.createElement('button');
    const owned = itemOwned(item), active = itemActive(item), status = itemStatus(item);
    const title = document.createElement('b'), description = document.createElement('span'), price = document.createElement('small');
    title.textContent = `${item.icon} ${item.name}`;
    description.textContent = item.description;
    price.textContent = status.text;
    button.classList.toggle('owned', owned); button.classList.toggle('active', active);
    button.append(title, description, price);
    button.disabled = status.disabled;
    button.onclick = () => buyShopItem(item);
    return button;
  }) : [Object.assign(document.createElement('span'), { textContent: 'Geen items gevonden' })]));
}
function openStudyShop() {
  currentShop = RU_STUDY.shop; shopQuery = ''; shopFilter = 'all';
  $('shopSearch').value = '';
  renderShop();
  openPanel('shop');
}
function openNearbyShop() {
  if (mode !== 'foot') return false;
  const interaction = campus?.nearestInteraction(veh.pos.x, veh.pos.z, veh.pos.y);
  if (interaction?.kind === 'study') { openStudyShop(); return true; }
  const shop = nearestShop(world, veh.pos.x, veh.pos.z);
  if (!shop) return false;
  currentShop = shop; shopQuery = ''; shopFilter = 'all';
  $('shopSearch').value = '';
  renderShop();
  openPanel('shop');
  return true;
}
function buyShopItem(item) {
  const owned = itemOwned(item);
  if (owned && !['skin', 'weapon', 'accessory'].includes(item.kind)) return;
  if (item.kind === 'drink' && game.tipsy >= 5) { toast('Even geen drankje meer'); return; }
  if (item.kind === 'energy' && game.energyT >= 180) { toast('Je energie is al maximaal gevuld'); return; }
  if (item.kind === 'repair' && vehicles.car.health >= 100) { toast('Je auto is al in orde'); return; }
  if (!owned) {
    if (game.money < item.price) { toast(`Je komt € ${item.price - game.money} tekort`); return; }
    game.money -= item.price;
    game.saveMoney();
  }
  if (item.kind === 'skin') {
    ownedSkins.add(item.id); saveSkins(); setSkin(item.id);
    toast(owned ? `${item.name} geselecteerd` : `${item.name} gekocht voor € ${item.price}.${extras?.sides.disguise('andere kleren') || ''}`);
  } else if (item.kind === 'weapon') {
    weapons.owned.add(item.id); weapons.cur = item.id; weapons.save(); syncWeapon();
    toast(owned ? `${item.name} uitgerust` : `${item.name} gekocht en uitgerust voor € ${item.price}`);
  } else if (item.kind === 'upgrade') {
    ownedUpgrades.add(item.id); saveShopInventory(); syncPlayerEffects(); syncModeUI();
    toast(item.group === 'study' ? `${item.name} afgerond: je skill is direct actief` : `${item.name} gekocht en direct actief`);
  } else if (item.kind === 'accessory') {
    ownedAccessories.add(item.id);
    if (activeAccessories.has(item.id)) activeAccessories.delete(item.id); else activeAccessories.add(item.id);
    saveShopInventory(); syncAccessories();
    toast(`${item.name} ${activeAccessories.has(item.id) ? 'opgezet' : 'afgezet'}`);
  } else if (item.kind === 'collectible') {
    ownedCollectibles.add(item.id); saveShopInventory();
    if (item.id === 'smartphone') renderMultiplayer();
    toast(`${item.name} toegevoegd aan je verzameling`);
  } else if (item.kind === 'energy') {
    const duration = item.duration * (ownedUpgrades.has('ru_focus') ? 1.25 : 1);
    game.energyT = Math.min(180, game.energyT + duration); syncPlayerEffects();
    toast(`${item.name}: nog ${Math.ceil(game.energyT)} seconden energie`);
  } else if (item.kind === 'repair') {
    vehicles.car.repair();
    toast(`Je auto is volledig gerepareerd voor € ${item.price}`);
  } else if (item.kind === 'drink') {
    game.tipsy = Math.min(5, game.tipsy + 1);
    toast(`Proost! Tipsy ${game.tipsy.toFixed(1)}/5`);
    if (extras?.sides.blackout()) return;
  } else if (item.kind === 'party') {
    weapons.party(veh.pos);
    toast('Een rondje voor de zaak: feestje!');
  }
  sound.ding();
  renderShop();
}
let inventoryShop = null;
function toggleInventory() {
  if ($('inventory').classList.contains('show')) closePanels();
  else openInventory();
}
function openInventory() {
  if (!loot) return;
  inventoryShop = mode === 'foot' ? nearestShop(world, veh.pos.x, veh.pos.z, 6) : null;
  renderInventory();
  openPanel('inventory');
}
function renderInventory() {
  if (!loot) return;
  $('inventoryMeta').textContent = `€ ${game.money.toLocaleString('nl-NL')} · ${loot.count} lootitem${loot.count === 1 ? '' : 's'} · Totale waarde € ${loot.value}`;
  const owned = Object.keys(WEAPONS).filter(id => weapons.owned.has(id));
  $('inventoryWeapons').replaceChildren(...(owned.length ? owned.map(id => {
    const w = WEAPONS[id], button = document.createElement('button');
    const title = document.createElement('b'), description = document.createElement('span'), status = document.createElement('small');
    title.textContent = `${w.icon} ${w.name}`;
    description.textContent = w.from || 'Een wapen uit je verzameling.';
    status.textContent = weapons.cur === id ? 'Uitgerust · tik om te wisselen' : 'Tik om uit te rusten';
    button.classList.toggle('active', weapons.cur === id);
    button.append(title, description, status);
    button.onclick = () => { weapons.cur = id; weapons.save(); syncWeapon(); renderInventory(); };
    return button;
  }) : [Object.assign(document.createElement('span'), { textContent: 'Nog geen wapens gevonden' })]));
  const entries = Object.entries(loot.items).filter(([id, n]) => LOOT_ITEMS[id] && n > 0);
  $('inventoryLoot').replaceChildren(...(entries.length ? entries.map(([id, n]) => {
    const item = LOOT_ITEMS[id], button = document.createElement('button');
    const title = document.createElement('b'), description = document.createElement('span'), value = document.createElement('small');
    title.textContent = `${item.icon} ${item.name} · ${n}×`;
    description.textContent = item.description;
    value.textContent = `Verkoopwaarde € ${item.value * n}`;
    button.append(title, description, value); button.disabled = true;
    return button;
  }) : [Object.assign(document.createElement('span'), { textContent: 'Geen loot. Zoek naar 📦 en 🎁 in de wereld.' })]));
  $('inventorySell').disabled = !inventoryShop || !loot.count;
  $('inventorySell').textContent = inventoryShop ? `Verkoop alle loot bij ${inventoryShop[7] || 'deze winkel'} · € ${loot.value}` : loot.count ? 'Ga naar een winkel om loot te verkopen' : 'Geen loot om te verkopen';
}
function sellInventoryLoot() {
  if (!inventoryShop || !loot.count) return;
  const value = loot.value;
  game.money += value; game.saveMoney(); loot.clearItems();
  toast(`Loot verkocht bij ${inventoryShop[7] || 'de winkel'}: + € ${value}`);
  sound.ding(); renderInventory();
}
function openJobs() {
  const fmt = (t) => t === undefined ? 'nog geen' : `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
  $('bestRace').textContent = 'Beste tijd: ' + fmt(game.best('race'));
  $('bestFries').textContent = 'Beste tijd: ' + fmt(game.best('fries'));
  $('bestBike').textContent = 'Beste tijd: ' + fmt(game.best('bikerace'));
  $('bestKroeg').textContent = 'Beste tijd: ' + fmt(game.best('kroeg'));
  $('bestKlassiek').textContent = 'Beste tijd: ' + fmt(game.best('klassiek'));
  $('bestHeli').textContent = 'Beste tijd: ' + fmt(game.best('heli'));
  $('bestLoot').textContent = 'Beste tijd: ' + fmt(game.best('lootrun'));
  $('bestWeaponhunt').textContent = 'Beste tijd: ' + fmt(game.best('weaponhunt'));
  $('bestNuilert').textContent = 'Beste tijd: ' + fmt(game.best('nuilertjacht'));
  $('jStop').style.display = game.mission ? '' : 'none';
  openPanel('jobs');
}
// used by the jobs to put you at their start
function startCar(x, z, toward) {
  setMode('car', x, z);
  if (toward) veh.heading = Math.atan2(toward[0] - veh.pos.x, toward[1] - veh.pos.z);
  veh.speed = 0; cam.init = false;
}
function startBike(x, z, toward, exact) {
  const r = exact ? null : world.roadNear(x, z, 60, [4]);
  if (r) { x = r.x; z = r.z; }
  setMode('bike', x, z);
  if (toward) veh.heading = Math.atan2(toward[0] - veh.pos.x, toward[1] - veh.pos.z);
  veh.speed = 0; cam.init = false;
}
// arrested: a night in the cell at the main police station, a fine, and the vehicle impounded
const POLICE_HQ = { x: 11218, z: 10428, n: 'Politiebureau Stieltjesstraat' };
function busted({ fine, stars, fries, count }) {
  const o = $('busted');
  $('bustedInfo').innerHTML = `${'★'.repeat(stars)}<br>Boete € ${fine}${mode !== 'foot' ? ' · voertuig in beslag genomen' : ''}${fries ? ` · ${fries} zakken friet in beslag` : ''}<br><small>${count}e keer opgepakt</small>`;
  o.classList.add('show');
  paused = true;
  setTimeout(() => {
    parked = false; bikeParked = false;
    scene.remove(vehicles.car.mesh); scene.remove(vehicles.bike.mesh);
    vehicles.car.repair();
    if (mode === 'heli' && heliShow) { heliShow.visible = true; HELIPAD.y = null; }
    if (mode === 'plane' && airPlane) airPlane.visible = true;
    setMode('foot', POLICE_HQ.x, POLICE_HQ.z);
    if (timeName === 'nacht' || timeName === 'avond') applyTime('ochtend');
    o.classList.remove('show'); paused = false;
    toast('Na een nacht in de cel sta je weer buiten. Gedraag je!');
  }, 3200);
}
function startHeli() {
  updateHelipad();
  if (HELIPAD.y === null) { teleport(HELIPAD.x, HELIPAD.z + 40); return false; }
  if (heliShow) heliShow.visible = false;
  setMode('heli', HELIPAD.x, HELIPAD.z);
  veh.place(HELIPAD.x, HELIPAD.z, HELIPAD.h, HELIPAD.y);
  cam.init = false;
  return true;
}
function startBird(x, z) {
  if (vehicles.bird.exhausted || vehicles.bird.energy < 10) { toast('Je meeuw is nog moe; rust eerst even op de grond'); return false; }
  setMode('bird', x, z); veh.pos.y = terrain.heightAt(x, z) + 25; birdFromJob = true;
  return true;
}
// you can always turn into the gull of the title, and back
let birdFromJob = false;
function toggleGull() {
  if (paused || mp?.dead) return;
  if (mode === 'bird') {
    const b = veh, g = world.surfaceAt(b.pos.x, b.pos.z, b.pos.y + 1);
    birdFromJob = false;
    if (game.mission?.type === 'fries') game.failMission('Frietroof gestopt');
    setMode('foot', b.pos.x, b.pos.z);
    toast(b.pos.y - g > 20 ? 'Pfoe! Uit de lucht geploft en weer op twee benen' : 'Weer op twee benen');
    return;
  }
  if (vehicles.bird.exhausted || vehicles.bird.energy < 10) { toast('Je meeuw is nog moe; rust eerst even op de grond'); return; }
  // park the car or the bike first, so they are still there when you come back
  if ((mode === 'car' || mode === 'bike' || mode === 'horse') && Math.abs(veh.speed) > 3) { toast('Eerst stoppen'); return; }
  if (mode === 'horse') dismountHorse();
  else if (mode === 'car' || mode === 'bike') toggleEnter();
  if (mode === 'train' || mode === 'bus') { toast('Niet tijdens de OV-rit, de conducteur kijkt'); return; }
  const x = veh.pos.x, z = veh.pos.z, y = veh.pos.y;
  setMode('bird', x, z);
  veh.pos.y = Math.max(y + 6, terrain.heightAt(x, z) + 8);
  veh.speed = veh.o.cruise;
  toast('Kraaa! Je bent een meeuw. G of 💩 Poep: mik en laat wat vallen…');
  sound.gull?.();
}
function toggleSound() {
  sound.start();
  sound.setOn(!sound.on);
  $('soundBtn').textContent = 'Geluid: ' + (sound.on ? 'aan' : 'uit');
  saveSettings();
  toast(sound.on ? 'Geluid aan' : 'Geluid uit');
}
function resetProgress() {
  mp?.resetLocal();
  if (mode === 'horse') { vehicles.horse.speed = 0; dismountHorse(); }
  game.reset();
  game.money = 0; game.fries = 0; game.busts = 0; game.friesBoost = false;
  game.saveMoney(); game.resetCrosses();
  loot?.reset(); weapons.reset(); quests.reset(); gangs?.resetProgress(); campus?.resetProgress(); extras?.resetProgress(); syncWeapon();
  ownedSkins = new Set(['standaard', 'nec']);
  if (storageGet(CHARACTER_KEY)) ownedSkins.add('custom');
  saveSkins();
  ownedUpgrades = new Set(); ownedAccessories = new Set(); activeAccessories = new Set(); ownedCollectibles = new Set();
  saveShopInventory(); syncPlayerEffects(); syncAccessories();
  if (!ownedSkins.has(skin)) setSkin('standaard');
  storageRemove('nijmegen3d.best'); storageRemove(PLACE_KEY);
  resetTravelUnlocks();
  parked = false; bikeParked = false; pendingPlace = null;
  vehicles.car.repair();
  vehicles.bird.o.cruise = 13;
  vehicles.bird.resetEnergy();
  setMode('foot', START.x, START.z);
  veh.place(START.x, START.z, START.h);
  if (document.pointerLockElement) document.exitPointerLock();
  cam.mode = 0; cam.zoom = 1; cam.yaw = 0; cam.pitch = 0.16; cam.fpPitch = 0; cam.dragT = 0; cam.init = false;
}
function startPlaying(message) {
  playing = true; storageRemove(PLACE_KEY);
  sound.start();
  voice?.start();
  if (raining) setTimeout(() => sound.rain?.(1), 300);
  $('loader').classList.add('gone');
  toast(message || (isTouch ? 'Stuur met de joystick links' : 'WASD of pijltjes om te rijden · H voor hulp'));
}
function buildNewGamePlaces() {
  const places = availablePlaces();
  const activeHouse = SAFE_HOUSES.find(house => house.id === storageGet(SAFE_HOUSE_STORAGE_KEY));
  const defaultPlace = places.find(place => place[0] === (activeHouse ? `Safe house: ${activeHouse.name}` : ''))
    || places.find(place => place[0] === 'Valkhof') || places[0];
  const ordered = defaultPlace ? [defaultPlace, ...places.filter(place => place !== defaultPlace)] : [];
  newGamePlaces = ordered.map(([name, x, z, mode], i) => ({
    name, label: i === 0 ? `${name} (standaard)` : name, x, z, mode: mode === 'boat' ? 'boat' : 'foot',
  }));
  newGamePlaces.push({ name: 'Verrassing', random: true });
  $('newGamePlace').replaceChildren(...newGamePlaces.map((p, i) => {
    const option = document.createElement('option');
    option.value = String(i); option.textContent = p.label || p.name;
    return option;
  }));
}
function selectedNewGamePlace() {
  const p = newGamePlaces[Number($('newGamePlace').value)] || newGamePlaces[0];
  if (!p) return null;
  if (p.random) {
    const places = availablePlaces();
    const r = places[Math.floor(Math.random() * places.length)];
    return r ? { name: `Verrassing: ${r[0]}`, x: r[1], z: r[2], mode: r[3] === 'boat' ? 'boat' : 'foot' } : null;
  }
  return { ...p };
}
function selectNewGamePlace(place) {
  let index = 0;
  if (place) {
    const found = newGamePlaces.findIndex(p => !p.random && Math.hypot(p.x - place.x, p.z - place.z) < 1);
    if (found >= 0) index = found;
  }
  $('newGamePlace').value = String(index);
}
function requestNewGame() {
  keys.clear();
  openPanel('newGameConfirm');
  $('cancelNewGame').focus();
}
function showIntro(place = null) {
  introPlace = place;
  needsIntro = true;
  storageSet(INTRO_KEY, 'pending');
  keys.clear();
  buildNewGamePlaces();
  selectNewGamePlace(place);
  fillCharacterForm();
  openPanel('intro');
  $('beginNewGame').focus();
}
function finishIntro() {
  saveCharacterFromForm();
  setSkin('custom');
  storageSet(INTRO_KEY, 'seen');
  needsIntro = false; hasExistingGame = true;
  const place = selectedNewGamePlace() || introPlace;
  introPlace = null;
  closePanels();
  startPlaying(isTouch ? 'Tik op Meeuw om te transformeren' : 'Druk op 4 om een meeuw te worden · H voor hulp');
  if (place) {
    teleport(place.x, place.z, place.mode);
    toast(place.name);
  }
}
function confirmNewGame() {
  resetProgress();
  hasExistingGame = true;
  showIntro();
}

let paused = false;
function closePanels() { stopTransfer(); document.querySelectorAll('.panel.show').forEach(p => p.classList.remove('show')); paused = false; }
function openPanel(id) { closePanels(); $(id).classList.add('show'); paused = ['menu', 'newGameConfirm', 'intro', 'shop', 'inventory', 'changelog', 'transfer', 'krant', 'choice', 'darts'].includes(id); }
function toggleMenu() { if ($('menu').classList.contains('show')) closePanels(); else openPanel('menu'); }

// ------------------------------------------------------------------ your game to another device
let playing = false, transferOffer = null, transferAbort = null, transferFound = null, transferRun = 0, transferRecovery = '';
function stopTransfer() {
  transferRun++;
  transferOffer?.close(); transferOffer = null;
  transferAbort?.abort(); transferAbort = null; transferFound = null; transferRecovery = '';
}
function openTransfer(text = '') {
  openPanel('transfer');
  $('trChoose').hidden = false; $('trConfirm').hidden = true; $('trCode').hidden = true; $('trLinkText').hidden = true;
  $('trOutStatus').textContent = 'Met een code moeten beide apparaten aan staan. Een link kun je naar jezelf appen of mailen.';
  $('trInStatus').textContent = 'Open hier hetzelfde spel, kies Spel overzetten en vul de code in.';
  $('trInput').value = ''; $('trGet').disabled = false;
  if (text) showTransferred(text);
}
// everything there is to save, as it is this moment
function currentSave() {
  let place = null;
  if (playing && veh) {
    game.saveMoney(); weapons.save(); loot.save(); quests.save(); saveSkins(); saveShopInventory(); saveSettings(); mp?.save();
    const p = veh.pos;
    if (Number.isFinite(p.x) && (['foot', 'bike', 'horse', 'car'].includes(mode) || terrain.waterAt(p.x, p.z) === 0)) place = { x: Math.round(p.x * 10) / 10, z: Math.round(p.z * 10) / 10, h: Math.round(veh.heading * 100) / 100 };
  }
  return packSave(localStorage, place);
}
function nothingToSend() {
  if (playing || hasStoredGame({})) return false;
  $('trOutStatus').textContent = 'Op dit apparaat staat nog geen spel. Doe dit op het apparaat waar je al speelt.';
  return true;
}
async function transferByCode() {
  if (nothingToSend()) return;
  stopTransfer();
  const run = transferRun, code = newCode();
  $('trLinkText').hidden = true; $('trCode').hidden = true; $('trOutStatus').textContent = 'Code maken…';
  try {
    const o = await offer(code, currentSave, () => { $('trCode').hidden = true; $('trOutStatus').textContent = 'Gelukt! Je spel staat op het andere apparaat. Speel daar verder.'; sound.ding(); });
    if (run !== transferRun) { o.close(); return; }
    transferOffer = o;
    $('trCodeText').textContent = code; $('trCode').hidden = false;
    $('trOutStatus').textContent = 'Vul deze code in op het andere apparaat. Laat dit scherm zolang open.';
  } catch (e) {
    console.warn('overzetten:', e);
    if (run === transferRun) $('trOutStatus').textContent = 'Een code werkt hier niet. Gebruik Deel een link.';
  }
}
async function transferByLink() {
  if (nothingToSend()) return;
  stopTransfer();
  $('trCode').hidden = true;
  // inside Claude there is no address of our own to link to: then it is just the text to paste
  const own = !window.claude && /^https?:$/.test(location.protocol);
  const link = (own ? location.origin + location.pathname + '#spel=' : '') + await currentSave();
  const box = $('trLinkText'); box.value = link; box.hidden = false;
  const how = own ? 'Open de link op het andere apparaat.' : 'Plak de tekst op het andere apparaat bij stap 2.';
  $('trOutStatus').textContent = how + ' Wie deze heeft, kan je spel overnemen: stuur hem alleen naar jezelf.';
  if (isTouch && navigator.share) { try { await navigator.share({ title: 'Mijn spel', text: link }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(link); $('trOutStatus').textContent = 'Gekopieerd. ' + $('trOutStatus').textContent; } catch { box.focus(); box.select(); }
}
async function transferGet() {
  const text = $('trInput').value.trim(), st = $('trInStatus');
  if (isSave(text)) { showTransferred(text); return; }
  const recovery = cleanRecoveryCode(text);
  if (recovery) {
    stopTransfer(); $('trCode').hidden = true;
    const run = transferRun;
    $('trGet').disabled = true; st.textContent = 'Je online spel ophalen…';
    try {
      const got = await fetchOnline(recovery);
      if (run === transferRun) { await showTransferred(got.save); transferRecovery = formatCode(recovery); }
    } catch (e) {
      console.warn('online spel:', e);
      if (run === transferRun) st.textContent = e.status === 404 ? 'Onder deze herstelcode staat geen spel. Klopt de code, en staat online bewaren aan op het andere apparaat?' : e.status === 429 ? 'Even te vaak geprobeerd. Wacht een minuut.' : 'De server is niet te bereiken. Probeer het zo nog eens, of gebruik een link.';
    }
    if (run === transferRun) $('trGet').disabled = false;
    return;
  }
  const code = cleanCode(text);
  if (!code) { st.textContent = 'Dat is geen goede code. Een code heeft acht tekens, zoals ABCD-2345; een herstelcode twaalf, zoals ABCD-2345-EFGH.'; return; }
  stopTransfer(); $('trCode').hidden = true;
  const run = transferRun; transferAbort = new AbortController();
  $('trGet').disabled = true; st.textContent = 'Zoeken naar het andere apparaat… dit duurt soms een halve minuut.';
  try {
    const got = await fetchSave(code, transferAbort.signal);
    if (run === transferRun) await showTransferred(got);
  } catch (e) {
    console.warn('overzetten:', e);
    if (run === transferRun) st.textContent = 'Niet gevonden. Staat het andere apparaat nog open op de code? Lukt het niet, gebruik daar dan Deel een link.';
  }
  if (run === transferRun) $('trGet').disabled = false;
}
async function showTransferred(text) {
  const run = transferRun;
  try {
    const found = await unpackSave(text);
    if (run !== transferRun) return;
    transferFound = found;
  } catch { $('trInStatus').textContent = 'Dit spel is niet goed overgekomen. Kopieer de hele link nog eens.'; return; }
  $('trFound').textContent = describeSave(transferFound.k);
  $('trHere').textContent = playing || hasStoredGame({}) ? `Let op: het spel dat nu op dit apparaat staat (${describeSave(readSave(localStorage))}) wordt vervangen.` : '';
  $('trChoose').hidden = true; $('trConfirm').hidden = false;
  $('trApply').focus();
}
function transferApply() {
  if (!transferFound) return;
  try { applySave(localStorage, transferFound); } catch (e) { console.warn('overzetten:', e); toast('Deze browser kan niets bewaren. Speel je privé of incognito?'); return; }
  // fetched with a recovery code: this device keeps the game under the same code from now on
  if (transferRecovery) writeOnline(localStorage, { on: true, code: transferRecovery, t: 0, plek: 0 });
  location.reload();
}
function setupTransfer() {
  $('transferBtn').onclick = $('transferStart').onclick = () => openTransfer();
  $('trCodeBtn').onclick = transferByCode;
  $('trLinkBtn').onclick = transferByLink;
  $('trGet').onclick = transferGet;
  $('trInput').onkeydown = (e) => { if (e.key === 'Enter') transferGet(); };
  $('trApply').onclick = transferApply;
  $('trCancel').onclick = $('transfer').querySelector('.close').onclick = closePanels;
  // opened with a link: take the save out of the address bar and ask
  const fromLink = () => {
    if (!location.hash.startsWith('#spel=')) return;
    const text = location.hash;
    history.replaceState(null, '', location.pathname + location.search);
    openTransfer(text);
  };
  addEventListener('hashchange', fromLink);
  fromLink();
}

// ------------------------------------------------------------------ on the home screen
let installEvt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
addEventListener('appinstalled', () => toast('Grand Theft Meeuw staat nu op je startscherm'));
const installed = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
async function installApp() {
  if (installed()) { toast('Het spel staat al op je startscherm'); return; }
  if (installEvt) {
    // Chrome, Edge and Android: the browser asks it itself
    const e = installEvt; installEvt = null;
    e.prompt();
    const { outcome } = await e.userChoice.catch(() => ({ outcome: 'dismissed' }));
    if (outcome !== 'accepted') toast('Niet op het startscherm gezet');
    return;
  }
  openPanel('install');     // Safari and others: how to do it by hand
}
$('installStart').onclick = installApp;
// the service worker that makes the game installable (not inside the Claude artifact)
if ('serviceWorker' in navigator && !window.claude && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    location.reload();
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
}

function cycleTime() {
  const order = [['ochtend', 7], ['dag', 13], ['avond', 20.4], ['nacht', 23.5]];
  const next = order.find(([, h]) => h > clock + 0.01) || order[0];
  applyTime(next[0]);
  toast({ ochtend: 'Ochtend', dag: 'Middag', avond: 'Avond', nacht: 'Nacht' }[next[0]] + ' · ' + clockText());
}
function toggleCycle() { cycleOn = !cycleOn; applyClock(true); toast(cycleOn ? 'De klok loopt: een dag duurt 24 minuten' : 'De tijd staat stil'); }

function setupReleaseInfo() {
  const version = `Versie ${GAME_VERSION}`;
  $('gameVersion').textContent = version;
  $('changelogVersion').textContent = version;
  const sections = CHANGELOG.map(entry => {
    const section = document.createElement('section');
    const heading = document.createElement('h3');
    heading.textContent = `${entry.version} · ${entry.title}`;
    const date = document.createElement('p');
    date.textContent = entry.date;
    const list = document.createElement('ul');
    for (const change of entry.changes) {
      const item = document.createElement('li'); item.textContent = change; list.appendChild(item);
    }
    section.append(heading, date, list);
    return section;
  });
  $('changelogContent').replaceChildren(...sections);
  for (const id of ['changelogBtn', 'changelogMenu']) $(id).onclick = () => openPanel('changelog');
  $('changelog').querySelector('.close').onclick = closePanels;
}

function buildGotoMenu() {
  const places = availablePlaces(), g = $('gotoList');
  g.replaceChildren(...places.map(([n, x, z, m]) => {
    const b = document.createElement('button');
    b.textContent = n;
    b.onclick = () => { $('goto').classList.remove('show'); teleport(x, z, m === 'boat' ? 'boat' : undefined); toast(n); };
    return b;
  }));
  $('gotoHint').textContent = `${places.length} van ${PLACES.length} plekken ontgrendeld. Ontdek nieuwe plekken te voet of met een voertuig.`;
}
function buildMenus() {
  buildNewGamePlaces();
  buildGotoMenu();
  $('gotoBtn').onclick = () => openPanel('goto');
  $('mapBtn').onclick = () => { closePanels(); toggleMap(); };
  $('menuBtn').onclick = toggleMenu;
  $('resume').onclick = closePanels;
  $('skinBtn').onclick = cycleSkin;
  $('musicBtn').onclick = cycleMusic;
  $('musicFile').onchange = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (musicEl) { musicEl.pause(); URL.revokeObjectURL(musicEl.src); }
    musicEl = new Audio(URL.createObjectURL(f));
    musicEl.loop = true; musicEl.volume = 0.7;
    setMusic('eigen');
    toast('Nu speelt: ' + f.name.replace(/\.[^.]+$/, ''));
  };
  $('jobBtn').onclick = openJobs;
  $('inventoryBtn').onclick = openInventory;
  $('bInventory').addEventListener('pointerdown', openInventory);
  $('inventorySell').onclick = sellInventoryLoot;
  $('gullBtn').onclick = toggleGull;
  for (const [id, type] of [['jCourier', 'courier'], ['jTaxi', 'taxi'], ['jHeli', 'heli'], ['jKroeg', 'kroeg'], ['jKlassiek', 'klassiek'], ['jRace', 'race'], ['jBike', 'bikerace'], ['jFries', 'fries'], ['jLoot', 'lootrun'], ['jWeaponhunt', 'weaponhunt'], ['jNuilert', 'nuilertjacht']]) $(id).onclick = () => { closePanels(); game.startMission(veh, type); };
  $('jStop').onclick = () => { closePanels(); if (game.mission) game.failMission('Klus gestopt'); };
  $('bEnter').addEventListener('pointerdown', () => { if (mode === 'bird') toggleGull(); else toggleEnter(); });
  $('soundBtn').onclick = toggleSound;
  $('bPunch').addEventListener('pointerdown', () => {
    if (mp?.dead) return;
    if (mode === 'foot') weapons.attack(veh); else if (mode === 'bird') mp?.firePoop(veh);
  });
  $('weapon').addEventListener('pointerdown', () => { weapons.cycle(); syncWeapon(); });
  $('bHorn').addEventListener('pointerdown', useHorn);
  $('bExtra').addEventListener('pointerdown', () => { if (!paused && !mp?.dead) extras?.act(); });
  addEventListener('pointerdown', () => sound.start(), { once: true });
  $('resetBtn').onclick = respawn;
  $('rVeh').onclick = () => { closePanels(); respawn(); };
  $('rStart').onclick = () => { closePanels(); resetToStart(); };
  $('newGameMenu').onclick = requestNewGame;
  $('newGame').onclick = requestNewGame;
  $('cancelNewGame').onclick = closePanels;
  $('confirmNewGame').onclick = confirmNewGame;
  $('beginNewGame').onclick = finishIntro;
  for (const id of ['charShirt', 'charPants', 'charSkin', 'charHair', 'charHairStyle']) $(id).addEventListener('input', drawCharacterPreview);
  $('charReset').onclick = () => {
    for (const [id, key] of [['charShirt', 'shirt'], ['charPants', 'pants'], ['charSkin', 'skin'], ['charHair', 'hair'], ['charHairStyle', 'hairStyle']]) $(id).value = DEFAULT_CHARACTER[key];
    drawCharacterPreview();
  };
  $('minimap').onclick = toggleMap;
  $('mapIn').onclick = () => mapZoom(0.5);
  $('mapOut').onclick = () => mapZoom(2);
  $('mapWealth').onclick = () => { mapWelvaart = !mapWelvaart; $('mapWealth').classList.toggle('on', mapWelvaart); $('mapLegend').hidden = !mapWelvaart; drawMap(); };
  $('mapLegend').replaceChildren(...TIERS.map(t => {
    const row = document.createElement('span'), dot = document.createElement('i');
    dot.style.background = t.color; row.append(dot, `${t.icon} ${t.name}`);
    return row;
  }), Object.assign(document.createElement('small'), { id: 'mapHereInfo' }), Object.assign(document.createElement('small'), { textContent: 'WOZ-waarde, inkomen en laag inkomen per buurt ten opzichte van heel Nederland. Bron: CBS (2023/2024).' }));
  $('mapHere').onclick = () => { mapView.cx = veh.pos.x; mapView.cz = veh.pos.z; mapView.span = 800; drawMap(); };
  $('mapAll').onclick = () => { mapView.span = SIZE; mapView.mark = null; drawMap(); };
  $('mapSearch').oninput = (e) => { searchShops(e.target.value); drawMap(); };
  $('mapFilter').onchange = (e) => { mapFilter = e.target.value; searchShops($('mapSearch').value); drawMap(); };
  $('shopSearch').oninput = (e) => { shopQuery = e.target.value; renderShop(); };
  $('time').onclick = cycleTime;
  $('cycleBtn').onclick = toggleCycle;
  $('weatherAutoBtn').onclick = toggleWeatherAuto;
  $('weatherBtn').onclick = cycleWeather;
  $('camBtn').onclick = () => { closePanels(); cycleCam(); };
  $('helpBtn').onclick = () => openPanel('help');
  $('installBtn').onclick = installApp;
  document.querySelectorAll('.close').forEach(b => b.onclick = closePanels);
  $('quality').onchange = (e) => { world.quality = +e.target.value; saveSettings(); };
}

// ------------------------------------------------------------------ online bewaren
// Every minute, and when you leave, the game goes to the server under your recovery code (see online.js).
let online = null, onlineLast = '', onlineBusy = false, onlineError = '', onlineRetry = 0, rankingRows = null, rankingT = 0;
function setupOnline() {
  online = readOnline(localStorageOrNull());
  if (!online.code) { online.code = newRecoveryCode(); writeOnline(localStorageOrNull(), online); }
  $('osToggle').onclick = toggleOnline;
  $('osCopy').onclick = async () => { try { await navigator.clipboard.writeText(online.code); toast('Herstelcode gekopieerd'); } catch { getSelection()?.selectAllChildren($('osCode')); } };
  setInterval(() => keepGameOnline(), 60000);
  // leaving: one last try. Coming back: try again at once if the last one did not get through
  addEventListener('visibilitychange', () => keepGameOnline(document.visibilityState === 'hidden'));
  addEventListener('online', () => { if (onlineError) keepGameOnline(); });
  renderOnline();
}
async function keepGameOnline(leaving = false) {
  if (!online?.on || !playing || onlineBusy) return;
  if (!leaving && document.visibilityState === 'hidden') return;
  clearTimeout(onlineRetry);
  onlineBusy = true;
  try {
    const save = await currentSave();
    if (save === onlineLast) return;
    const r = await keepOnline(online.code, save, { keepalive: leaving });
    onlineLast = save; onlineError = '';
    Object.assign(online, { t: r.t, plek: r.plek, id: r.id });
    writeOnline(localStorageOrNull(), online);
    if (!rankingRows?.some(p => p.id === r.id)) rankingT = 0;      // show yourself in the ranking right away
  } catch (e) {
    console.warn('online bewaren:', e);
    // a phone may cut the last save off while the game goes to the background: no alarm for that one
    if (!leaving) {
      onlineError = e.status === 429 ? 'te vaak' : navigator.onLine === false ? 'offline' : e.status ? 'fout' : 'niet bereikbaar';
      onlineRetry = setTimeout(() => keepGameOnline(), e.status === 429 ? 60000 : 15000);
    }
  } finally { onlineBusy = false; renderOnline(); }
}
async function toggleOnline() {
  online.on = !online.on;
  writeOnline(localStorageOrNull(), online);
  if (online.on) { onlineLast = ''; renderOnline(); await keepGameOnline(); return; }
  try { await removeOnline(online.code); Object.assign(online, { t: 0, plek: 0 }); writeOnline(localStorageOrNull(), online); rankingT = 0; }
  catch (e) { console.warn('online wissen:', e); toast('Wissen op de server lukte niet. Probeer het later nog eens.'); }
  renderOnline();
}
function renderOnline() {
  if (!online) return;
  $('osToggle').textContent = 'Online bewaren: ' + (online.on ? 'aan' : 'uit');
  $('osToggle').classList.toggle('on', online.on);
  $('osCode').textContent = online.code;
  $('osCodeRow').hidden = !online.on;
  const when = online.t ? new Date(online.t).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }) : '';
  $('osStatus').textContent = !online.on ? 'Uit: je spel staat alleen op dit apparaat, en niet online of op de ranglijst.'
    : onlineError ? ({ 'te vaak': 'De server is even druk.', offline: 'Je bent offline.', fout: 'De server wilde je spel nu niet bewaren.', 'niet bereikbaar': 'De server is vanaf dit apparaat niet te bereiken. Blokkeert een adblocker of je netwerk misschien workers.dev?' })[onlineError] + ` Je spel staat wel veilig op dit apparaat; we proberen het zo opnieuw.`
    : when ? `Je spel wordt elke minuut online bewaard. Laatst om ${when}${online.plek ? `, plek ${online.plek} op de ranglijst` : ''}.`
    : 'Je spel wordt elke minuut online bewaard, met je naam en je hoogste saldo op de ranglijst.';
}
async function renderRanking(force = false) {
  if (!force && Date.now() - rankingT < 30000) return;
  rankingT = Date.now();
  try { rankingRows = await ranking(); } catch (e) { console.warn('ranglijst:', e); if (!rankingRows) { $('allTimeNote').textContent = navigator.onLine === false ? 'Je bent offline; de ranglijst komt terug zodra je weer online bent.' : 'De ranglijst is vanaf dit apparaat niet te bereiken. Blokkeert een adblocker of je netwerk misschien workers.dev?'; rankingT = Date.now() - 20000; return; } }
  $('allTimeNote').textContent = rankingRows.length ? 'Het hoogste saldo dat iemand ooit online bewaarde.' : 'Nog niemand. Speel met online bewaren aan en sta als eerste bovenaan!';
  $('allTimeRows').replaceChildren(...rankingRows.map((p, i) => {
    const self = online?.on && p.id === online.id;
    const row = document.createElement('div'); row.className = 'lbRow' + (self ? ' self' : '');
    const rank = document.createElement('span'); rank.className = 'rank'; rank.textContent = `${i + 1}.`;
    const dot = document.createElement('i'); dot.style.background = /^#[0-9a-f]{6}$/i.test(p.c) ? p.c : '#ccc';
    const name = document.createElement('span'); name.className = 'lbName'; name.textContent = `${p.n}${self ? ' (jij)' : ''}`;
    const cash = document.createElement('span'); cash.className = 'lbMoney'; cash.textContent = `€ ${Math.round(p.record).toLocaleString('nl-NL')}`;
    row.append(rank, dot, name, cash); return row;
  }));
}

// ------------------------------------------------------------------ samen spelen
const MP_COLORS = ['#e8336b', '#1e8ad8', '#2fb35a', '#f2a71a', '#8a4fd8', '#e0602a', '#17b3a8', '#d8d040'];
function renderLeaderboard() {
  if (!mp) return;
  const rows = mp.leaderboard();
  const show = rows.length >= 2;
  $('mpLeaderboard').hidden = !show;
  $('hudLeaderboard').classList.toggle('show', show);
  const makeRows = (entries) => entries.map((p, i) => {
    const row = document.createElement('div'); row.className = 'lbRow' + (p.self ? ' self' : ''); row.dataset.playerId = p.id;
    const rank = document.createElement('span'); rank.className = 'rank'; rank.textContent = `${i + 1}.`;
    const dot = document.createElement('i'); dot.style.background = p.c;
    const name = document.createElement('span'); name.className = 'lbName'; name.textContent = `${p.n}${p.self ? ' (jij)' : ''}${p.dead ? ' 💀' : ''}`;
    const cash = document.createElement('span'); cash.className = 'lbMoney'; cash.textContent = `€ ${Math.round(p.money).toLocaleString('nl-NL')}`;
    row.append(rank, dot, name, cash); return row;
  });
  $('mpLeaderboardRows').replaceChildren(...makeRows(rows));
  $('hudLeaderboardRows').replaceChildren(...makeRows(rows.slice(0, 3)));
}
function updateVoice(dt) {
  if (!voice) return;
  voice.setTalking(keys.has('KeyP') || btn.talk);
  voice.update(dt);
  const hud = $('voiceHud');
  if (!voice.on) { if (!hud.hidden) hud.hidden = true; return; }
  const names = new Map(mp.players().map(o => [o.id, o.n]));
  const text = [voice.live ? '🎙️ Je bent te horen' : '', ...voice.speakers().map(id => `🔊 ${names.get(id) || 'Speler'}`)].filter(Boolean).join(' · ');
  if (hud.textContent !== text) hud.textContent = text;
  hud.hidden = !text;
}
function renderVoice() {
  if (!voice) return;
  for (const b of document.querySelectorAll('#voiceModes button')) b.classList.toggle('on', b.dataset.voice === voice.mode);
  $('voiceStatus').textContent = voice.status();
  $('bTalk').hidden = voice.mode !== 'druk' || !voice.mic;
  renderMultiplayer();
}
function renderMultiplayer() {
  if (!mp) return;
  if (voice) $('voiceStatus').textContent = voice.status();
  $('mpToggle').textContent = 'Online spelen: ' + (mp.enabled ? 'aan' : 'uit');
  $('mpToggle').classList.toggle('on', mp.enabled);
  const st = $('mpStatus');
  const n = mp.count();
  if (!mp.enabled) st.textContent = 'Je speelt alleen. Zet online spelen aan om anderen te zien.';
  else if (!mp.online) st.textContent = 'Verbinden…';
  else st.textContent = (mp.code ? `Kamer "${mp.code}"` : 'Openbare lobby') + ` via ${mp.via}: ` + (n ? `${n} andere speler${n > 1 ? 's' : ''}` : 'nog niemand anders. Stuur je vrienden de link en dezelfde kamercode!');
  const list = [];
  for (const o of mp.players()) {
    const row = document.createElement('div'); row.className = 'p';
    const dotEl = document.createElement('i'); dotEl.style.background = o.c;
    const name = document.createElement('span'); name.textContent = `${o.n} · € ${Math.round(o.money).toLocaleString('nl-NL')} · ${o.dead ? '💀' : `❤️ ${Math.ceil(o.hp)}`}`;
    const go = document.createElement('button'); go.textContent = 'Ga naar';
    go.onclick = () => { closePanels(); teleport(o.x + 3, o.z + 2, 'foot'); toast('Naar ' + o.n); };
    row.append(dotEl, name);
    if (voice?.on && o.voice) {
      const mute = document.createElement('button'), off = voice.muted.has(o.id);
      mute.textContent = off ? '🔇 Gedempt' : '🔊 Dempen';
      mute.onclick = () => voice.toggleMute(o.id);
      row.append(mute);
    }
    row.append(go); list.push(row);
  }
  $('mpList').replaceChildren(...list);
  $('mpMapHint').textContent = mp.hasSmartphone() ? '📱 Smartphone actief: medespelers staan op de minimap en grote kaart.' : '📱 Koop een Smartphone in een elektronicazaak om medespelers op de kaart te zien. De spelerslijst blijft altijd zichtbaar.';
  renderLeaderboard();
}
function setupMultiplayer() {
  for (const b of document.querySelectorAll('#voiceModes button')) b.onclick = () => voice.setMode(b.dataset.voice);
  renderVoice();
  $('mpName').value = mp.name;
  $('mpCode').value = mp.code;
  $('mpName').onchange = (e) => { mp.setName(e.target.value); e.target.value = mp.name; };
  $('mpCode').onchange = async (e) => { await mp.setCode(e.target.value); e.target.value = mp.code; renderMultiplayer(); };
  $('mpToggle').onclick = async () => { await mp.setEnabled(!mp.enabled); renderMultiplayer(); };
  const box = $('mpColors');
  box.replaceChildren(...MP_COLORS.map(c => {
    const b = document.createElement('button'); b.style.background = c; b.setAttribute('aria-label', 'Kleur ' + c);
    b.classList.toggle('on', c === mp.color);
    b.onclick = () => { mp.setColor(c); box.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
    return b;
  }));
  let joined = 0;
  mp.onChange = () => {
    renderMultiplayer();
    const n = mp.count();
    if (n > joined) toast(n === 1 ? 'Er speelt iemand mee!' : `${n} spelers spelen mee`);
    joined = n;
  };
  setInterval(() => { if ($('menu').classList.contains('show')) { renderMultiplayer(); renderOnline(); renderRanking(); } }, 1000);
  renderMultiplayer();
}

// ------------------------------------------------------------------ boot
async function boot(saved) {
  saved = saved || {};
  try {
    const resume = JSON.parse(storageGet(RESUME_STORAGE_KEY) || 'null');
    const validHouse = SAFE_HOUSES.some(h => h.id === storageGet(SAFE_HOUSE_STORAGE_KEY));
    const validResume = resume && Number.isFinite(resume.x) && Number.isFinite(resume.z) && resume.x >= 0 && resume.x <= SIZE && resume.z >= 0 && resume.z <= SIZE;
    const hasSavedPosition = Number.isFinite(saved.x) && Number.isFinite(saved.z);
    if (validHouse && validResume && !hasSavedPosition) saved = { ...resume, ...saved, x: resume.x, z: resume.z };
  } catch {}
  const place = readPlace(localStorageOrNull());
  if (place && !Number.isFinite(saved.x)) saved = { ...saved, ...place };     // brought from another device
  const status = $('status'), bar = $('bar');
  hasExistingGame = hasStoredGame(saved);
  loadTravelUnlocks(hasExistingGame);
  const introState = storageGet(INTRO_KEY);
  needsIntro = introState === 'pending' || (!hasExistingGame && introState !== 'seen');
  if (hasExistingGame && introState === null) storageSet(INTRO_KEY, 'seen');
  const mb = (n) => (n / 1048576).toFixed(1);
  try {
    status.textContent = 'Hoogtekaart laden…';
    const tBytes = await fetchBytes(BASE + 'terrain.txt', (n) => { status.textContent = `Hoogtekaart laden… ${mb(n)} MB`; bar.style.width = Math.min(35, n / 2.08e6 * 35) + '%'; });
    terrain = new Terrain(await gunzip(tBytes));
    status.textContent = 'Kaartgegevens laden…';
    const [m, img] = await Promise.all([
      fetch(BASE + 'meta.json', { cache: 'no-store' }).then(r => r.json()),
      new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = BASE + 'overview.jpg'; }),
    ]);
    meta = m; ovImg = img;
    meta.lm = await fetch(BASE + 'landmarks.json').then(r => r.ok ? r.json() : {}).catch(() => ({}));
    const shops = await fetch(BASE + 'shops.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : []).catch(() => []);
    bar.style.width = '45%';
    welvaart = await fetch(BASE + WELVAART_FILE).then(r => r.ok ? r.json() : {}).then(d => d.buurten || {}).catch(() => ({}));
    buildAreaIndex();
    world = new World(scene, terrain, meta, BASE);
    world.welvaartAt = scoreAt;
    await world.init(img, renderer);
    buildRodeDorp(scene, terrain);
    windmills = createWindmills(scene, terrain, meta.pois || []);
    world.setShops(shops);
    allShops = shops.filter(sh => sh[7]).map(sh => ({ shop: sh, x: sh[0] + sh[2] * 2, z: sh[1] + sh[3] * 2, cat: sh[7] === 'Nijmeegs Jopie' ? 'knives' : sh[6], n: sh[7] }));
    // ground surfaces from the BGT, loaded per tile with the buildings
    world.setSurfaceIndex(await fetch(BASE + 'surf/index.json').then(r => r.ok ? r.json() : null).catch(() => null));
    favCafes = shops.filter(s => FAV_CAFES.has(s[7])).map(s => ({ shop: s, x: s[0] + s[2] * 4, z: s[1] + s[3] * 4, cat: s[6], n: s[7] }));
    shopMarkers = shops.filter(s => itemsForShop(s).length);
    world.setProps(await fetch(BASE + 'props.json').then(r => r.ok ? r.json() : []).catch(() => []));
    world.sharp = new Set(await fetch(BASE + 'hires.json').then(r => r.ok ? r.json() : []).catch(() => []));
    status.textContent = 'Modellen laden…';
    const assets = await loadModels();
    setPlayerModelFactory(assets.player ? look => createPlayerModel(assets.player, look) : null);
    const playerCar = assets.car ? createCarModel(assets.car) : null;
    vehicles.car = new Car(world, playerCar); vehicles.plane = new Plane(world); vehicles.boat = new Boat(world); vehicles.bird = new Bird(world);
    vehicles.foot = new Walker(world);
    // a car that is a write-off goes up in flames and you climb out
    vehicles.car.onWreck = () => {
      const c = vehicles.car;
      effects.explode(c.pos.clone(), 1.1); sound.explosion?.(1);
      toast('Total loss! Snel weg hier');
      setTimeout(() => { if (mode !== 'car') return; c.speed = 0; c.repair(); scene.remove(c.mesh); parked = false; setMode('foot', c.pos.x + 4, c.pos.z + 2); game.addHeat(0.5); }, 400);
    };
    vehicles.bike = new Bicycle(world);
    vehicles.bike.onCrash = () => sound.crash(0.35);
    vehicles.heli = new Heli(world, isTouch);
    vehicles.heli.onExplode = (p, s) => effects.explode(p, s);
    setupHorses();
    setupMoorings(); setupAirfield();
    effects = new Effects(scene);
    vehicles.plane.onExplode = (p, s) => effects.explode(p, s);
    game = new Game(scene, world, sound, { toast, touch: isTouch, areaAt, areas: () => meta.areas, heatFactor: () => heatFactor(scoreAt(veh.pos.x, veh.pos.z)), tipFactor: (x, z) => tipFactor(scoreAt(x, z)), startCar, startBird, startBike, startHeli, busted, mode: () => mode, blood: (p, n) => weapons?.blood(p, n), repaint: (c) => vehicles.car.mesh.userData.paint.color.set(c), helipad: () => HELIPAD, places: () => meta.places, stations: () => (meta.pois || []).filter(p => p.t === 'treinstation') });
    weapons = new Weapons(game, scene, { ...sound, tone: (...a) => sound.tone(...a), burst: (...a) => sound.burst(...a), ding: () => sound.ding(), crash: (v) => sound.crash(v), tambourine: (v) => sound.tambourine?.(v) }, { toast, touch: isTouch });
    loot = new Loot(game, scene, sound, weapons, { toast, touch: isTouch, syncWeapon }); game.loot = loot;
    quests = new Quests(game, scene, sound, { toast, touch: isTouch }); game.quests = quests;
    gangs = new GangSystem(game, scene, sound, {
      toast,
      onSafeHouse: () => {
        game.saveMoney(); weapons.save(); loot.save(); quests.save(); saveSkins(); saveShopInventory(); saveSettings();
        vehicles.bird.resetEnergy();
        gangs.saveResume(veh, mode, timeName);
        $('gangStatus').textContent = gangs.statusText();
      },
    });
    campus = new CampusSystem(game, scene, sound, {
      onStudy: () => openStudyShop(),
      onEgg: (egg, first) => {
        if (first) {
          game.money += egg.reward || 0; game.saveMoney();
          if (egg.collectible) { ownedCollectibles.add(egg.collectible); saveShopInventory(); }
        }
        toast(`${egg.icon} ${egg.name}: ${egg.text}${first ? ` · Beloning: € ${egg.reward} + verzamelitem` : ' · Al eerder gevonden'}`, 7);
        if (egg.id === 'gym_bell') { sound.bell?.(); sound.gull?.(); } else sound.ding();
      },
    });
    loadShopInventory();
    extras = new Extras({
      game, world, scene, sound, vehicles, toast, isTouch, openPanel, closePanels,
      veh: () => veh, mode: () => mode, clock: () => clock, weather: () => weather, night: () => timeName === 'nacht',
      areaName: (x, z) => areaAt(x, z)?.n || 'het buitengebied', owns: (id) => ownedCollectibles.has(id) || ownedUpgrades.has(id),
      parkedCar: () => parked ? vehicles.car : null, paintCar: (c) => vehicles.car.mesh.userData.paint.color.set(c), radioFree: () => musicMode === 'uit',
      goTo: (x, z) => { setMode('foot', x, z); veh.place(x, z); cam.init = false; }, cut: () => { cam.init = false; cam.yaw = 0; }, redraw: () => setSkin(skin),
      floatBoats: () => { for (const m of moorings) m.boat.mesh.position.y = m.boat.pos.y = terrain.waterAt(m.bx, m.bz) || m.boat.pos.y; },
      board: (kind, x, z, h) => { setMode(kind.base, x, z); const v = vehicles[kind.base]; v.setKind(kind); v.place(x, z, h); syncModeUI(); },
    });
    voice = new Voice({
      id: () => mp.id, me: () => ({ x: veh.pos.x, y: veh.pos.y, z: veh.pos.z, heading: veh.heading || 0 }),
      players: () => (mp.enabled ? mp.players() : []), send: (d) => mp.sendAll(d),
      context: () => { sound.start(); return sound.ctx; }, audible: () => sound.on, toast, onChange: renderVoice,
    });
    mp = new Multiplayer(scene, {
      voiceOn: () => voice.on, onSignal: (d) => voice.receive(d),
      toast,
      getMoney: () => game.money,
      setMoney: (value) => { game.money = Math.max(0, value); game.saveMoney(); },
      addMoney: (value) => { game.money += value; game.saveMoney(); },
      getPlayer: () => veh,
      getMode: () => mode,
      hasSmartphone: () => ownedCollectibles.has('smartphone'),
      surfaceAt: (x, z, y) => world.surfaceAt(x, z, y),
      getPeds: () => game.peds,
      onPoopFired: () => { if (sound.ok()) sound.tone('sine', 520, 180, 0.08, 0.08); },
      onPoop: (attacker) => {
        poopOverlayT = 2.2; $('poopSplat').classList.add('show');
        if (sound.ok()) sound.tone('sine', 180, 70, 0.16, 0.16);
        toast(`💩 ${attacker} heeft je bepoept!`, 3);
      },
      onPoopConfirmed: (_, name) => { sound.ding(); toast(`💩 Raak! Je hebt ${name} bepoept.`, 3); },
      onPoopNpc: () => { if (sound.ok()) sound.tone('sine', 240, 90, 0.1, 0.1); toast('💩 Bepoept! Die voetganger rent weg.', 2.5); extras?.sides.poop(); },
      respawnPlayer: () => {
        const point = gangs?.respawnPoint() || START;
        setMode('foot', point.x, point.z);
        veh.place(point.x, point.z, point.h ?? START.h);
        cam.init = false; cam.yaw = 0; cam.zoom = 1;
        toast(`Je respawnt bij ${point.name}. Je geld ligt nog waar je viel.`);
      },
      onDamage: (amount, attacker) => { sound.crash?.(0.18); toast(`💥 ${attacker} raakt je voor ${amount} schade`); },
      onDeath: () => {
        sound.crash?.(0.7); keys.clear();
        input.x = 0; input.y = 0; input.action = false; input.boost = false; input.up = false; input.down = false;
        birdFromJob = false;
        if (game.mission) game.failMission('Je bent neergeslagen; klus gestopt');
      },
      onKill: () => { sound.ding(); },
      onClaim: () => { sound.ding(); },
      onHitConfirmed: () => { sound.crash?.(0.1); }
    });
    weapons.multiplayer = mp;
    setupMultiplayer();
    syncWeapon();
    const settings = loadSettings();
    loadSkins();
    world.quality = settings.quality || (isTouch ? 0.8 : 1);
    $('quality').value = String(world.quality);
    if (WEATHER[settings.weather] !== undefined) weather = settings.weather;
    weatherW = WEATHER[weather]; raining = weatherW > 0.82; weatherAuto = settings.weatherAuto !== false;
    cycleOn = settings.cycle !== false;
    if (typeof settings.clock === 'number' && !saved.time) { clock = settings.clock % 24; applyClock(); }
    else applyTime(saved.time || settings.time || 'dag');
    sound.on = settings.sound !== false;
    $('soundBtn').textContent = 'Geluid: ' + (sound.on ? 'aan' : 'uit');
    const sx = saved.x ?? START.x, sz = saved.z ?? START.z;
    // stream the area right around the start; the rest keeps loading while you play
    status.textContent = 'Gebouwen en bomen laden…';
    const t0 = performance.now();
    for (let k = 0; k < 400; k++) {
      world.update(sx, sz, 0, 40);
      const near = world.tiles.filter(t => t.dist < 300);
      const ready = near.filter(t => t.state.build && t.state.roads).length;
      bar.style.width = (45 + 55 * ready / near.length) + '%';
      status.textContent = `Gebouwen en bomen laden… ${ready} van ${near.length}`;
      if (ready === near.length || performance.now() - t0 > 12000) break;
      await new Promise(r => setTimeout(r, 30));
    }
    mode = 'foot';
    veh = vehicles[mode];
    scene.add(veh.mesh);
    placeVehicle(sx, sz, saved.h ?? Math.PI);
    if (saved.h !== undefined) veh.heading = saved.h;
    buildMenus();
    syncModeUI();
    setSkin(settings.skin && ownedSkins.has(settings.skin) ? settings.skin : 'standaard');
    syncPlayerEffects(); syncAccessories(); syncModeUI();
    if (isTouch) { document.body.classList.add('touch'); setupTouch(); }
    status.textContent = 'Klaar';
    $('start').disabled = false;
    $('newGame').disabled = false;
    $('start').textContent = needsIntro && hasExistingGame ? 'Intro voortzetten' : hasExistingGame ? 'Doorgaan' : 'Nieuwe game';
    $('newGame').hidden = !hasExistingGame;
    // choose where to begin
    const picks = $('picks'), startPlaces = availablePlaces();
    picks.replaceChildren();
    for (const [n, x, z, md] of [...startPlaces, ['Verrassing', -1, -1]]) {
      const b = document.createElement('button');
      b.textContent = n;
      b.onclick = () => {
        let px = x, pz = z, pm = md, name = n;
        if (x < 0) { const p = startPlaces[Math.floor(Math.random() * startPlaces.length)]; [, px, pz, pm] = p; name = `Verrassing: ${p[0]}`; }
        const place = { x: px, z: pz, mode: pm === 'boat' ? 'boat' : 'foot', name };
        if (needsIntro || !hasExistingGame) {
          if (!hasExistingGame) { resetProgress(); hasExistingGame = true; }
          showIntro(place);
          return;
        }
        startPlaying();
        teleport(place.x, place.z, place.mode);
        toast(place.name);
      };
      picks.appendChild(b);
    }
    $('start').onclick = () => {
      if (needsIntro || !hasExistingGame) {
        if (!hasExistingGame) { resetProgress(); hasExistingGame = true; }
        showIntro();
        return;
      }
      startPlaying();
    };
    window.claude?.hot?.snapshot?.(() => ({ mode, x: veh.pos.x, z: veh.pos.z, h: veh.heading, time: timeName }));
    window.nijmegen = { teleport, setMode, setSkin, applyTime, get veh() { return veh; }, get vehicles() { return vehicles; }, get horses() { return horses; }, get activeHorseSpot() { return activeHorseSpot; }, get skin() { return skin; }, get customCharacter() { return customCharacter; }, cam, get game() { return game; }, get weapons() { return weapons; }, get loot() { return loot; }, get quests() { return quests; }, get gangs() { return gangs; }, get campus() { return campus; }, get extras() { return extras; }, get mp() { return mp; }, get voice() { return voice; }, get windmills() { return windmills; }, get world() { return world; }, scene, camera, THREE, renderer };
    requestAnimationFrame(loop);
  } catch (e) {
    console.error(e);
    status.textContent = 'Laden mislukt: ' + e.message;
  }
}

let last = performance.now(), streamT = 0, fpsAcc = 0, fpsN = 0;
let specksT = 0, skipSpecks = null;
function loop(now) {
  const real = Math.min(0.05, (now - last) / 1000), dt = real * (extras?.timeScale() ?? 1);
  last = now;
  readInput();
  const locallyDead = !!mp?.dead;
  if (!paused && !locallyDead) { syncPlayerEffects(); veh.update(dt, input); vehicles.bird.updateEnergy(dt, mode === 'bird', input); game.update(dt, veh, mode); campus?.update(dt, veh); weapons.update(dt, veh, mode); gangs?.update(dt, veh, mode); updateTravelDiscovery(dt); loot.update(dt, veh, mode); quests.tick(dt, veh, mode); updateLandmarks(dt); updateRodeDorp(dt, veh.pos); windmills?.update(dt); effects.update(dt); }
  if (veh) extras?.update(dt, real, paused || locallyDead || !playing);
  mp?.update(real, veh, mode, !paused && !locallyDead);
  updateVoice(real);
  if (!paused) { heliT -= dt; if (heliT < 0) { heliT = 1; updateHelipad(); } }
  if (!paused) { tickClock(dt); tickWeather(dt); }
  if (mode === 'bird' && birdFromJob && !game.mission && !paused) { birdFromJob = false; const b = veh; setMode('foot', b.pos.x, b.pos.z); toast('Terug op twee benen'); }
  updateRain(dt);
  sound.update(dt, paused ? 'foot' : mode, veh, input);
  if (pendingPlace && mode === 'car') {
    pendingPlace.t -= dt;
    const r = world.roadNear(pendingPlace.x, pendingPlace.z, 300);
    if (r) { veh.place(r.x, r.z, r.heading); pendingPlace = null; cam.init = false; }
    else if (pendingPlace.t < 0) pendingPlace = null;
  }
  streamT -= dt;
  const alt = veh.pos.y - terrain.heightAt(veh.pos.x, veh.pos.z);
  world.update(veh.pos.x + Math.sin(veh.heading) * Math.min(300, veh.speed * 4), veh.pos.z + Math.cos(veh.heading) * Math.min(300, veh.speed * 4), alt, 5, camera.position.toArray());
  updateCamera(dt);
  updateReticle();
  updateHud(dt);
  specksT -= real;
  if (specksT <= 0) { specksT = 0.4; hideSpecks(scene, camera, innerHeight, skipSpecks ||= new Set([camera, ...world.tiles.map(t => t.group)])); }
  renderer.render(scene, camera);
  fpsAcc += real; fpsN++;
  if (fpsAcc > 3) {
    const fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0;
    // dynamic resolution first, then less detail
    const pr = renderer.getPixelRatio();
    // first less detail, and only then a slightly lower resolution, so the picture stays sharp
    const minPR = Math.min(maxPR, 0.9);
    if (fps < 24 && world.quality > 0.6) { world.quality = Math.max(0.6, world.quality - 0.1); $('quality').value = String(Math.round(world.quality * 10) / 10); }
    else if (fps < 24 && pr > minPR) renderer.setPixelRatio(Math.max(minPR, pr - 0.1));
    else if (fps > 45 && pr < maxPR) renderer.setPixelRatio(Math.min(maxPR, pr + 0.1));
  }
  requestAnimationFrame(loop);
}

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  if ($('map').classList.contains('show')) drawMap();
});

setupReleaseInfo();
setupTransfer();
setupOnline();
const hot = window.claude?.hot;
if (hot?.ready) hot.ready((d) => boot(d || {})); else boot(hot?.data || {});

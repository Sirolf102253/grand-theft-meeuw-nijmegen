import * as THREE from 'three';

export const RODE_DORP = { x: 13420, z: 11255 };

let swings = [], pinwheels = [], elapsed = 0, rodeDorpRoot = null;
const lam = color => new THREE.MeshLambertMaterial({ color });

function canvasTexture(w, h, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function addMesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function box(parent, material, w, h, d, x, y, z) {
  return addMesh(parent, new THREE.BoxGeometry(w, h, d), material, x, y, z);
}

function beam(parent, material, a, b, radius = 0.045) {
  const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
  const direction = end.clone().sub(start), length = direction.length();
  const mesh = addMesh(parent, new THREE.CylinderGeometry(radius, radius, length, 7), material);
  mesh.position.copy(start).add(end).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}

function groupAt(parent, x, y, z, rotation = 0) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = rotation;
  parent.add(group);
  return group;
}

function bench(parent, x, z, y, rotation) {
  const group = groupAt(parent, x, y, z, rotation);
  const wood = lam(0x7a4a2c), metal = lam(0x343a40);
  for (const zz of [-0.18, 0, 0.18]) box(group, wood, 1.8, 0.08, 0.13, 0, 0.48, zz);
  for (const yy of [0.68, 0.86]) box(group, wood, 1.8, 0.1, 0.08, 0, yy, 0.27);
  for (const xx of [-0.65, 0.65]) {
    box(group, metal, 0.08, 0.48, 0.5, xx, 0.24, 0);
    beam(group, metal, [xx, 0.42, 0.2], [xx, 0.94, 0.28], 0.035);
  }
}

function tree(parent, x, z, y, scale, color) {
  const group = groupAt(parent, x, y, z);
  const trunk = lam(0x65452e);
  addMesh(group, new THREE.CylinderGeometry(0.16 * scale, 0.24 * scale, 2.5 * scale, 7), trunk, 0, 1.25 * scale, 0);
  const crown = lam(color);
  for (const [dx, dy, dz, size] of [[0, 3.1, 0, 1.35], [-0.75, 2.85, 0.2, 0.95], [0.65, 2.9, -0.35, 1.0], [0.1, 3.65, 0.25, 0.9]]) {
    addMesh(group, new THREE.IcosahedronGeometry(size * scale, 1), crown, dx * scale, dy * scale, dz * scale);
  }
}

function lamp(parent, x, z, y) {
  const group = groupAt(parent, x, y, z);
  const metal = lam(0x2d3338);
  addMesh(group, new THREE.CylinderGeometry(0.055, 0.09, 3.6, 8), metal, 0, 1.8, 0);
  addMesh(group, new THREE.ConeGeometry(0.28, 0.22, 8), metal, 0, 3.72, 0);
  addMesh(group, new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffdfa0 }), 0, 3.52, 0);
}

function picnicTable(parent, x, z, y, rotation = 0) {
  const group = groupAt(parent, x, y, z, rotation);
  const wood = lam(0x8a5a34), metal = lam(0x3d4145);
  for (const zz of [-0.28, 0, 0.28]) box(group, wood, 2.1, 0.1, 0.24, 0, 0.82, zz);
  for (const zz of [-0.75, 0.75]) box(group, wood, 2.1, 0.1, 0.28, 0, 0.46, zz);
  for (const xx of [-0.75, 0.75]) {
    beam(group, metal, [xx, 0.78, -0.45], [xx, 0, -0.65], 0.05);
    beam(group, metal, [xx, 0.78, 0.45], [xx, 0, 0.65], 0.05);
    beam(group, metal, [xx, 0.42, -0.75], [xx, 0.42, 0.75], 0.04);
  }
}

function roofTexture() {
  const texture = canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = '#6e2d24'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? -12 : 0; x < w; x += 24) {
      const colors = ['#b34a32', '#c25a3c', '#9e3f2d', '#d06a45', '#8f372a'];
      g.fillStyle = colors[Math.abs(x * 7 + y * 3) % colors.length];
      g.fillRect(x + 1, y + 1, 22, 14);
      g.fillStyle = 'rgba(255,190,150,.18)'; g.fillRect(x + 2, y + 2, 20, 2);
    }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 2);
  return texture;
}

function pavilion(parent, x, z, y) {
  const group = groupAt(parent, x, y, z, -0.18);
  const wood = lam(0x6e4128), roof = new THREE.MeshLambertMaterial({ map: roofTexture(), side: THREE.DoubleSide });
  box(group, lam(0x9a8d7d), 6.2, 0.14, 4.2, 0, 0.07, 0);
  for (const xx of [-2.5, 2.5]) for (const zz of [-1.5, 1.5]) box(group, wood, 0.18, 2.7, 0.18, xx, 1.42, zz);
  for (const zz of [-1.5, 1.5]) box(group, wood, 5.4, 0.16, 0.16, 0, 2.72, zz);
  const positions = new Float32Array([
    -3.2, 2.72, -2.2, -3.2, 3.65, 0, 3.2, 3.65, 0, -3.2, 2.72, -2.2, 3.2, 3.65, 0, 3.2, 2.72, -2.2,
    3.2, 2.72, 2.2, 3.2, 3.65, 0, -3.2, 3.65, 0, 3.2, 2.72, 2.2, -3.2, 3.65, 0, -3.2, 2.72, 2.2,
  ]);
  const uv = new Float32Array([0, 0, 0, 1, 3, 1, 0, 0, 3, 1, 3, 0, 0, 0, 0, 1, 3, 1, 0, 0, 3, 1, 3, 0]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  addMesh(group, geometry, roof);
  const gableMaterial = new THREE.MeshLambertMaterial({ color: 0x8a4a36, side: THREE.DoubleSide });
  for (const xx of [-2.5, 2.5]) {
    const gable = new THREE.BufferGeometry();
    gable.setAttribute('position', new THREE.Float32BufferAttribute([xx, 2.72, -1.5, xx, 3.55, 0, xx, 2.72, 1.5], 3));
    gable.computeVertexNormals();
    addMesh(group, gable, gableMaterial);
  }
  picnicTable(group, 0, 0, 0.14, Math.PI / 2);
}

function playground(parent, x, z, y) {
  const group = groupAt(parent, x, y, z, 0.22);
  const surface = addMesh(group, new THREE.CircleGeometry(4.2, 32), lam(0xc7ad7d), 0, 0.035, 0);
  surface.rotation.x = -Math.PI / 2;
  const metal = lam(0x385a70), seatMat = lam(0x9b3f32);
  beam(group, metal, [-2.2, 2.5, 0], [2.2, 2.5, 0], 0.07);
  for (const xx of [-2.2, 2.2]) for (const zz of [-1, 1]) beam(group, metal, [xx, 2.5, 0], [xx * 1.15, 0, zz], 0.055);
  for (const [xx, phase] of [[-0.9, 0], [0.9, 1.7]]) {
    const pivot = groupAt(group, xx, 2.45, 0);
    for (const side of [-0.32, 0.32]) beam(pivot, metal, [side, 0, 0], [side, -1.55, 0], 0.025);
    box(pivot, seatMat, 0.85, 0.1, 0.38, 0, -1.58, 0);
    swings.push({ pivot, phase });
  }
  const slideMat = lam(0xd05a3c);
  box(group, metal, 1.1, 0.12, 1.1, 2.1, 1.25, -0.6);
  for (const xx of [1.65, 2.55]) beam(group, metal, [xx, 1.25, -0.6], [xx, 0, -0.6], 0.045);
  for (let k = 0; k < 5; k++) beam(group, metal, [1.65, 0.2 + k * 0.23, -0.6], [2.55, 0.2 + k * 0.23, -0.6], 0.035);
  const slide = box(group, slideMat, 0.85, 0.09, 2.8, 2.1, 0.68, 0.85);
  slide.rotation.x = -0.48;
  for (const xx of [1.62, 2.58]) beam(group, slideMat, [xx, 1.25, -0.25], [xx, 0.12, 2.15], 0.045);
  const poleX = -2.5, poleZ = -1.8;
  beam(group, metal, [poleX, 0, poleZ], [poleX, 2, poleZ], 0.035);
  const pinwheel = groupAt(group, poleX, 2, poleZ);
  for (let k = 0; k < 4; k++) {
    const blade = box(pinwheel, lam(k % 2 ? 0xf2c14e : 0xc94b38), 0.14, 0.65, 0.05, 0, 0.32, 0);
    blade.rotation.z = k * Math.PI / 2;
    blade.position.set(-Math.sin(k * Math.PI / 2) * 0.32, Math.cos(k * Math.PI / 2) * 0.32, 0);
  }
  addMesh(pinwheel, new THREE.SphereGeometry(0.1, 8, 6), lam(0xf4e3b2), 0, 0, 0.04);
  pinwheels.push(pinwheel);
}

function neighborhoodSign(parent, x, z, y, rotation) {
  const group = groupAt(parent, x, y, z, rotation);
  const wood = lam(0x5d3826);
  for (const xx of [-1.45, 1.45]) box(group, wood, 0.14, 2.4, 0.14, xx, 1.2, 0);
  box(group, wood, 3.5, 1.25, 0.14, 0, 2.05, 0);
  const texture = canvasTexture(1024, 320, (g, w, h) => {
    g.fillStyle = '#8f372a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#f1d6a5'; g.lineWidth = 12; g.strokeRect(18, 18, w - 36, h - 36);
    g.fillStyle = '#fff0d0'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 112px "Barlow Condensed", Arial, sans-serif'; g.fillText("'T ROOIE DORP", w / 2, 125);
    g.font = '600 42px Barlow, Arial, sans-serif'; g.fillText('ESDOORN PLEIN · RODE DAKEN, EIGEN VERHALEN', w / 2, 235);
  });
  const material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
  const front = addMesh(group, new THREE.PlaneGeometry(3.25, 1.02), material, 0, 2.05, 0.076);
  const back = addMesh(group, new THREE.PlaneGeometry(3.25, 1.02), material, 0, 2.05, -0.076);
  back.rotation.y = Math.PI;
  front.rotation.y = 0;
}

function planter(parent, x, z, y) {
  const group = groupAt(parent, x, y, z);
  box(group, lam(0x8f372a), 1.1, 0.55, 0.65, 0, 0.28, 0);
  box(group, lam(0x4d3325), 0.95, 0.08, 0.5, 0, 0.57, 0);
  for (let k = 0; k < 5; k++) {
    const px = (k - 2) * 0.18;
    beam(group, lam(0x3f7a3a), [px, 0.58, 0], [px, 0.9 + (k % 2) * 0.12, 0], 0.025);
    addMesh(group, new THREE.SphereGeometry(0.11, 7, 5), lam(k % 2 ? 0xf2c14e : 0xd94b45), px, 0.92 + (k % 2) * 0.12, 0);
  }
}

export function buildRodeDorp(scene, terrain) {
  swings = []; pinwheels = []; elapsed = 0;
  const root = new THREE.Group();
  root.name = 'rode-dorp-esdoornplein';
  const at = (x, z) => terrain.heightAt(x, z);
  pavilion(root, 13435, 11260, at(13435, 11260));
  playground(root, 13418, 11276, at(13418, 11276));
  neighborhoodSign(root, 13415, 11235, at(13415, 11235), -0.35);
  for (const [x, z, rotation] of [[13440, 11245, -Math.PI / 2], [13445, 11270, Math.PI / 2], [13410, 11280, 0], [13405, 11235, Math.PI]]) bench(root, x, z, at(x, z), rotation);
  for (const [x, z, scale, color] of [[13410, 11265, 1, 0xc65a35], [13445, 11245, 0.9, 0xd88a36], [13450, 11280, 1.1, 0x6f8a3f], [13405, 11290, 0.95, 0xb94b32], [13425, 11230, 0.85, 0xd8a33c], [13395, 11220, 1, 0x6f8a3f]]) tree(root, x, z, at(x, z), scale, color);
  for (const [x, z] of [[13425, 11245], [13445, 11260], [13415, 11285], [13405, 11250]]) lamp(root, x, z, at(x, z));
  for (const [x, z] of [[13412, 11238], [13431, 11252], [13439, 11270]]) planter(root, x, z, at(x, z));
  rodeDorpRoot = root;
  scene.add(root);
  return root;
}

export function updateRodeDorp(dt, playerPos) {
  if (rodeDorpRoot && playerPos) rodeDorpRoot.visible = Math.hypot(playerPos.x - RODE_DORP.x, playerPos.z - RODE_DORP.z) < 1500;
  if (!rodeDorpRoot?.visible) return;
  elapsed += dt;
  for (const swing of swings) swing.pivot.rotation.x = Math.sin(elapsed * 1.45 + swing.phase) * 0.28;
  for (const pinwheel of pinwheels) pinwheel.rotation.z += dt * 2.4;
}

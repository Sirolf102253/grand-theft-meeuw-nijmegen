// Many copies of small things in a tile (trees, benches, lamp posts, litter), drawn only as far as you can see them, and
// further away with a simpler model. Each level is one instanced mesh; when you have moved a bit, the copies are handed
// out over the levels again.
import * as THREE from 'three';

export const MOVED = 20;                   // metres before the copies are handed out again
// which level a copy at this squared distance belongs to, or -1 when it is out of sight
export function levelFor(d2, ranges) {
  for (let k = 0; k < ranges.length; k++) if (d2 < ranges[k] * ranges[k]) return k;
  return -1;
}
// hand out copies: matrices of 16 numbers with the position at 12, 13, 14; fills out[level] with their indices
export function handOut(matrices, n, x, y, z, ranges, out) {
  for (const list of out) list.length = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 16, dx = matrices[o + 12] - x, dy = matrices[o + 13] - y, dz = matrices[o + 14] - z;
    const k = levelFor(dx * dx + dy * dy + dz * dz, ranges);
    if (k >= 0) out[k].push(i);
  }
  return out;
}

// Landmarks are built from many small parts; from afar those are specks. Parts smaller than this many pixels are not drawn.
export const SPECK = 3;
// how many times its radius a part can be away before it is a speck, on a screen this high (in CSS pixels)
export const speckFactor = (height, fov) => height / (Math.tan(fov * Math.PI / 360) * SPECK);
let sphere = null;
export function hideSpecks(scene, camera, height, skip) {
  const f = speckFactor(height, camera.fov), at = camera.position;
  sphere ||= new THREE.Sphere();
  const look = (o) => {
    if (!o.visible || skip.has(o)) return;
    if (o.isMesh && !o.isInstancedMesh && o.frustumCulled && o.geometry) {
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      sphere.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
      // through the layers, so what the game itself shows or hides stays as it is
      o.layers.mask = sphere.center.distanceTo(at) > sphere.radius * f ? 0 : 1;
    }
    for (const c of o.children) look(c);
  };
  look(scene);
}

export class Scatter {
  // levels: [{ geo, range }] from near to far; matrices: array of Matrix4; colors: array of Color, or null
  constructor(levels, material, matrices, colors = null) {
    const n = matrices.length;
    this.n = n; this.ranges = levels.map(l => l.range); this.out = levels.map(() => []); this.at = null;
    this.matrices = new Float32Array(n * 16); this.colors = colors && new Float32Array(n * 3);
    this.sphere = new THREE.Sphere();
    const box = new THREE.Box3(), p = new THREE.Vector3(); let size = 0;
    for (let i = 0; i < n; i++) {
      matrices[i].toArray(this.matrices, i * 16);
      if (colors) colors[i].toArray(this.colors, i * 3);
      box.expandByPoint(p.setFromMatrixPosition(matrices[i])); size = Math.max(size, matrices[i].getMaxScaleOnAxis());
    }
    box.getBoundingSphere(this.sphere);
    this.meshes = levels.map(({ geo }) => {
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      const im = new THREE.InstancedMesh(geo, material, n);
      if (colors) im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      im.boundingSphere = this.sphere.clone(); im.boundingSphere.radius += size * (geo.boundingSphere.center.length() + geo.boundingSphere.radius);
      im.matrixAutoUpdate = false; im.count = 0; im.visible = false;
      return im;
    });
    this.meshes[0].userData.scatter = this;
  }
  update(x, y, z) {
    if (this.at && Math.hypot(x - this.at[0], y - this.at[1], z - this.at[2]) < MOVED) return;
    this.at = [x, y, z];
    // a whole tile out of sight, or all of it at the last level already: nothing to do
    const c = this.sphere.center, d = Math.hypot(c.x - x, c.y - y, c.z - z), last = this.ranges.length - 1;
    const all = d - this.sphere.radius > this.ranges[last] ? 'none' : d + this.sphere.radius < this.ranges[last] && d - this.sphere.radius > (this.ranges[last - 1] || 0) ? 'last' : '';
    if (all && all === this.all) return;
    this.all = all;
    handOut(this.matrices, this.n, x, y, z, this.ranges, this.out);
    this.meshes.forEach((im, k) => {
      const list = this.out[k], M = im.instanceMatrix, C = im.instanceColor;
      im.count = list.length; im.visible = list.length > 0;
      if (!list.length) return;
      list.forEach((i, j) => {
        M.array.set(this.matrices.subarray(i * 16, i * 16 + 16), j * 16);
        if (C) C.array.set(this.colors.subarray(i * 3, i * 3 + 3), j * 3);
      });
      M.clearUpdateRanges(); M.addUpdateRange(0, list.length * 16); M.needsUpdate = true;
      if (C) { C.clearUpdateRanges(); C.addUpdateRange(0, list.length * 3); C.needsUpdate = true; }
    });
  }
}

// Explosions: fireball, flash, smoke and debris, all short-lived meshes.
import * as THREE from 'three';

const sphere = new THREE.IcosahedronGeometry(1, 2);
const chunk = new THREE.BoxGeometry(1, 1, 1);

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
  }

  explode(pos, size = 1) {
    const add = (mesh, life, upd) => { this.scene.add(mesh); this.items.push({ mesh, life, age: 0, upd }); };
    // flash of light
    const light = new THREE.PointLight(0xffb060, 9000 * size, 260 * size, 1.6);
    light.position.copy(pos).y += 4;
    add(light, 1.2, (it, k) => { light.intensity = 9000 * size * (1 - k) ** 2; });
    // fireballs
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffd25a : 0xff6a1a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      const off = new THREE.Vector3((Math.random() - 0.5) * 8, Math.random() * 6, (Math.random() - 0.5) * 8).multiplyScalar(size);
      m.position.copy(pos).add(off);
      const max = (8 + Math.random() * 9) * size, delay = i * 0.08;
      add(m, 1.4 + delay, (it, k, age) => {
        const t = Math.max(0, age - delay) / 1.4;
        m.scale.setScalar(max * Math.min(1, t * 3) + 0.01);
        m.material.opacity = Math.max(0, 1 - t) * 0.95;
        m.position.y += 0.05;
      });
    }
    // shock ring on the ground
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    ring.rotation.x = -Math.PI / 2; ring.position.copy(pos).y += 0.5;
    add(ring, 0.9, (it, k) => { ring.scale.setScalar(2 + k * 45 * size); ring.material.opacity = 1 - k; });
    // smoke that rises and spreads
    for (let i = 0; i < 16; i++) {
      const g = 0.12 + Math.random() * 0.12;
      const m = new THREE.Mesh(sphere, new THREE.MeshLambertMaterial({ color: new THREE.Color(g, g, g), transparent: true, depthWrite: false }));
      m.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 10, Math.random() * 5, (Math.random() - 0.5) * 10).multiplyScalar(size));
      const v = new THREE.Vector3((Math.random() - 0.5) * 3, 3 + Math.random() * 5, (Math.random() - 0.5) * 3);
      const s0 = (3 + Math.random() * 4) * size, delay = 0.2 + Math.random() * 0.6;
      add(m, 7 + delay, (it, k, age, dt) => {
        const t = Math.max(0, age - delay);
        m.position.addScaledVector(v, dt * (t > 0 ? 1 : 0));
        m.scale.setScalar(t > 0 ? s0 * (1 + t * 0.5) : 0.01);
        m.material.opacity = t > 0 ? Math.max(0, 0.85 * (1 - t / 7)) : 0;
      });
    }
    // debris
    const debrisMat = [new THREE.MeshLambertMaterial({ color: 0x2a2a2a }), new THREE.MeshLambertMaterial({ color: 0xf2f2ee }), new THREE.MeshLambertMaterial({ color: 0xc8322b }), new THREE.MeshBasicMaterial({ color: 0xff8a2a })];
    for (let i = 0; i < 26; i++) {
      const m = new THREE.Mesh(chunk, debrisMat[i % 4]);
      m.scale.set(0.3 + Math.random() * 1.2, 0.1 + Math.random() * 0.4, 0.3 + Math.random() * 1.0).multiplyScalar(size);
      m.position.copy(pos);
      const v = new THREE.Vector3((Math.random() - 0.5) * 50, 10 + Math.random() * 30, (Math.random() - 0.5) * 50).multiplyScalar(Math.sqrt(size));
      const spin = new THREE.Vector3(Math.random() * 10, Math.random() * 10, Math.random() * 10);
      const floor = pos.y - 25;
      add(m, 4, (it, k, age, dt) => {
        v.y -= 20 * dt;
        m.position.addScaledVector(v, dt);
        if (m.position.y < floor) { m.position.y = floor; v.multiplyScalar(0.3); }
        m.rotation.x += spin.x * dt; m.rotation.y += spin.y * dt; m.rotation.z += spin.z * dt;
      });
    }
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.age += dt;
      const k = Math.min(1, it.age / it.life);
      it.upd(it, k, it.age, dt);
      if (it.age >= it.life) {
        this.scene.remove(it.mesh);
        if (it.mesh.material && it.mesh.geometry !== sphere && it.mesh.geometry !== chunk) it.mesh.geometry?.dispose();
        if (it.mesh.material && !it.mesh.material.shared) it.mesh.material.dispose?.();
        this.items.splice(i, 1);
      }
    }
  }
}

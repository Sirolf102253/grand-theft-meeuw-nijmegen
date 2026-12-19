import * as THREE from 'three';

const MAST_HEIGHT = 34;
const ROTOR_RADIUS = 12;

export function createWindmills(scene, terrain, pois = []) {
  const group = new THREE.Group();
  group.name = 'Windmolens';
  const materials = {
    white: new THREE.MeshLambertMaterial({ color: 0xe9eeef }),
    pale: new THREE.MeshLambertMaterial({ color: 0xc7d0d3 }),
    dark: new THREE.MeshLambertMaterial({ color: 0x59636a }),
    red: new THREE.MeshLambertMaterial({ color: 0xc83b32 }),
    concrete: new THREE.MeshLambertMaterial({ color: 0xa9aaa4 }),
  };
  const baseGeo = new THREE.CylinderGeometry(2.5, 2.8, 0.6, 16);
  const mastGeo = new THREE.CylinderGeometry(0.52, 1.0, MAST_HEIGHT, 12);
  const doorGeo = new THREE.BoxGeometry(0.65, 1.3, 0.08);
  const nacelleGeo = new THREE.BoxGeometry(1.8, 1.6, 3.2);
  const noseGeo = new THREE.ConeGeometry(0.85, 1.8, 12);
  const hubGeo = new THREE.CylinderGeometry(0.72, 0.72, 0.8, 12);
  const tipGeo = new THREE.BoxGeometry(1.4, 0.22, 0.18);
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, -0.32);
  bladeShape.lineTo(1.1, -0.52);
  bladeShape.lineTo(ROTOR_RADIUS, -0.1);
  bladeShape.lineTo(ROTOR_RADIUS, 0.1);
  bladeShape.lineTo(1.1, 0.52);
  bladeShape.lineTo(0, 0.32);
  bladeShape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.14, bevelEnabled: false, curveSegments: 1 });
  bladeGeo.translate(0, 0, -0.07);
  const turbines = [];
  const add = (parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz); parent.add(mesh); return mesh;
  };
  let index = 0;
  for (const poi of pois) {
    if (!['windmolentje', 'windmolen', 'windturbine'].includes(poi.t) || !Number.isFinite(poi.x) || !Number.isFinite(poi.z)) continue;
    const x = poi.x, z = poi.z, y = terrain?.heightAt ? terrain.heightAt(x, z) : (poi.y || 0);
    const turbine = new THREE.Group();
    turbine.name = `Windmolen ${index + 1}`; turbine.userData.isWindTurbine = true; turbine.userData.poi = poi;
    turbine.position.set(x, y, z); turbine.rotation.y = 0.35 + index * 1.45;
    add(turbine, baseGeo, materials.concrete, 0, 0.3, 0);
    add(turbine, mastGeo, materials.white, 0, 0.6 + MAST_HEIGHT / 2, 0);
    add(turbine, doorGeo, materials.dark, 0, 1.0, 0.96);
    const hubY = 0.6 + MAST_HEIGHT + 0.8;
    add(turbine, nacelleGeo, materials.white, 0, hubY, 0.6);
    add(turbine, noseGeo, materials.pale, 0, hubY, 2.8, Math.PI / 2);
    add(turbine, new THREE.SphereGeometry(0.16, 8, 6), materials.red, 0, hubY + 0.94, -0.3);
    const rotor = new THREE.Group();
    rotor.name = `WindmolenRotor ${index + 1}`; rotor.userData.isWindRotor = true; rotor.userData.bladeCount = 3;
    rotor.position.set(0, hubY, 3.5); rotor.rotation.z = index * 0.7;
    add(rotor, hubGeo, materials.pale, 0, 0, 0, Math.PI / 2);
    const blades = [];
    for (let k = 0; k < 3; k++) {
      const pivot = new THREE.Group();
      pivot.name = `Wiek ${index + 1}.${k + 1}`; pivot.userData.isWindBlade = true;
      pivot.rotation.z = k * Math.PI * 2 / 3; pivot.position.z = 0.45;
      add(pivot, bladeGeo, materials.white);
      add(pivot, tipGeo, materials.red, ROTOR_RADIUS - 0.7, 0, 0);
      rotor.add(pivot); blades.push(pivot);
    }
    turbine.add(rotor); group.add(turbine);
    turbines.push({ group: turbine, rotor, blades, speed: 0.65 + index * 0.15, x, y, z });
    index++;
  }
  scene.add(group);
  return {
    group,
    turbines,
    update(dt) { for (const turbine of turbines) turbine.rotor.rotation.z += dt * turbine.speed; },
  };
}

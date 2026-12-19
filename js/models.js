import * as THREE from 'three';

function cloneModel(source) {
  const model = source.clone(true), materials = new Map();
  const cloneMaterial = material => {
    if (!materials.has(material.uuid)) materials.set(material.uuid, material.clone());
    return materials.get(material.uuid);
  };
  model.traverse(obj => {
    if (Array.isArray(obj.material)) obj.material = obj.material.map(cloneMaterial);
    else if (obj.material) obj.material = cloneMaterial(obj.material);
  });
  return model;
}

function findMaterial(model, name) {
  let found = null;
  model.traverse(obj => {
    if (found || !obj.material) return;
    const list = Array.isArray(obj.material) ? obj.material : [obj.material];
    found = list.find(material => material.name === name) || null;
  });
  return found;
}

export async function loadModels() {
  try {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const loader = new GLTFLoader();
    const [player, car] = await Promise.allSettled([
      loader.loadAsync('assets/models/player.glb'),
      loader.loadAsync('assets/models/car.glb'),
    ]);
    return {
      player: player.status === 'fulfilled' ? player.value.scene : null,
      car: car.status === 'fulfilled' ? car.value.scene : null,
    };
  } catch {
    return { player: null, car: null };
  }
}

export function createPlayerModel(source, look) {
  const model = cloneModel(source);
  for (const [name, color] of [['Shirt', look.shirt], ['Pants', look.pants], ['Skin', look.skin], ['Hair', look.hair]]) {
    const material = findMaterial(model, name);
    if (material && color) material.color.set(color);
  }
  const style = look.hairStyle || 'kort';
  for (const [id, node] of [['kort', 'HairShort'], ['lang', 'HairLong'], ['ponytail', 'HairPonytail'], ['krullen', 'HairCurly']]) {
    const object = model.getObjectByName(node);
    if (object) object.visible = id === style;
  }
  model.userData.legs = [model.getObjectByName('LegL'), model.getObjectByName('LegR')];
  model.userData.arms = [model.getObjectByName('ArmL'), model.getObjectByName('ArmR')];
  const rightArm = model.userData.arms[1];
  let rightHand = model.getObjectByName('RightHand');
  if (!rightHand && rightArm) {
    rightHand = new THREE.Group(); rightHand.name = 'RightHand'; rightHand.position.set(0, -0.61, 0);
    rightArm.add(rightHand);
  }
  model.userData.rightHand = rightHand || null;
  model.userData.hairStyle = style;
  model.userData.isGLB = true;
  return model;
}

export function createCarModel(source) {
  const model = cloneModel(source);
  const paint = findMaterial(model, 'Paint'), nec = model.getObjectByName('NEC');
  const wheels = ['WheelFL', 'WheelFR', 'WheelRL', 'WheelRR'].map(name => model.getObjectByName(name));
  if (!paint || !nec || wheels.some(wheel => !wheel)) return null;
  nec.visible = false;
  model.userData.paint = paint;
  model.userData.nec = nec;
  model.userData.wheels = wheels;
  model.userData.isGLB = true;
  return model;
}

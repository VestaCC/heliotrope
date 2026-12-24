import * as THREE from 'three';
import { Sprite } from '../art/sprite-names.js';
import { hash } from '../hash.js';

const GROWS = 1;
const WITHERS = 2;
const FLOOR_PLANTS = [
  Sprite.TALL_GRASS,
  Sprite.SHORT_GRASS,
  Sprite.DAISIES,
  Sprite.FERN,
  Sprite.TALL_GRASS,
  Sprite.DAISIES,
  Sprite.MUSHROOMS,
];

// Grass, flowers and hanging moss that appear where the level comes alive,
// and the dead twigs and roots they replace.
export function createLedgePlants(grid, material) {
  const plants = [];
  for (let row = 0; row < grid.height; row++) {
    for (let column = 0; column < grid.width; column++) {
      if (grid.isRock(column, row)) {
        continue;
      }
      if (grid.isRock(column, row - 1)) {
        plants.push(...choosePlantsForFloor(column, row));
      }
      if (grid.isRock(column, row + 1)) {
        plants.push(...choosePlantsForCeiling(column, row + 1));
      }
    }
  }
  return createPlantMesh(plants, material);
}

function choosePlantsForFloor(column, row) {
  const roll = (salt) => hash(column * 5 + salt, row * 11 + salt * 3);
  const y = row - 0.02;
  const plants = [];
  const count = roll(1) > 0.55 ? 2 : 1;
  for (let i = 0; i < count; i++) {
    plants.push({
      sprite: FLOOR_PLANTS[Math.floor(roll(6 + i) * FLOOR_PLANTS.length)],
      growth: GROWS,
      x: column + 0.2 + roll(2 + i) * 0.6,
      y,
      z: -1.25 + roll(4 + i) * 1.5,
      size: 0.7 + roll(8 + i) * 0.45,
    });
  }
  if (roll(10) < 0.3) {
    const z = -0.9 + roll(11) * 0.8;
    plants.push({ sprite: Sprite.TWIG, growth: WITHERS, x: column + 0.5, y, z, size: 0.8 });
  }
  return plants;
}

function choosePlantsForCeiling(column, ceiling) {
  const roll = (salt) => hash(column * 5 + salt, (ceiling - 1) * 11 + salt * 3);
  const hang = (sprite, growth, z, size) => {
    return { sprite, growth, x: column + 0.5, y: ceiling + 0.02 - size, z, size };
  };
  const plants = [];
  if (roll(12) < 0.55) {
    plants.push(hang(Sprite.MOSS, GROWS, -1.2 + roll(13) * 1.4, 0.8 + roll(14) * 0.4));
  }
  if (roll(15) < 0.3) {
    plants.push(hang(Sprite.ROOTS, WITHERS, -1.1 + roll(16), 0.9));
  }
  return plants;
}

function createPlantMesh(plants, material) {
  const attribute = (values) => new THREE.InstancedBufferAttribute(new Float32Array(values), 1);
  const geometry = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  geometry.setAttribute('aCell', attribute(plants.map((plant) => plant.sprite)));
  geometry.setAttribute('aGrowth', attribute(plants.map((plant) => plant.growth)));

  const mesh = new THREE.InstancedMesh(geometry, material, plants.length);
  const placement = new THREE.Object3D();
  plants.forEach(({ x, y, z, size }, i) => {
    const isMirrored = hash(i) <= 0.5;
    placement.position.set(x, y, z);
    placement.scale.set(isMirrored ? -size : size, size, 1);
    placement.updateMatrix();
    mesh.setMatrixAt(i, placement.matrix);
  });
  mesh.frustumCulled = false;
  return mesh;
}

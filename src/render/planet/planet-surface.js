import * as THREE from 'three';
import { PlantKind } from '../../game/constants.js';
import { clamp } from '../../game/math.js';
import { hexToVector } from '../art/color.js';
import { getSpecies } from '../art/species.js';
import { Sprite } from '../art/sprite-names.js';
import { THEMES } from '../art/themes.js';
import { hash } from '../hash.js';

export const PLANET_RADIUS = 5;
const BLOCKS = 2300;
// Turning by this much each step never lines points up, so they spread evenly.
const GOLDEN_ANGLE = 2.399963;
const UP = new THREE.Vector3(0, 1, 0);
const DEAD_LAND = ['#5b5a66', '#6b6872', '#4c4c5a', '#7a7480'].map(hexToVector);
const DEAD_SEA = ['#3a3d50', '#343749'].map(hexToVector);
const LIVE_SEA = ['#3f8fc0', '#58b0d6'].map(hexToVector);
const WILD_PLANTS = [Sprite.TALL_GRASS, Sprite.FERN, Sprite.DAISIES];

// Spreads points evenly over a sphere, spiralling down from the north pole.
export function spherePoint(index, count) {
  const y = 1 - ((index + 0.5) / count) * 2;
  const radius = Math.sqrt(1 - y * y);
  const angle = index * GOLDEN_ANGLE;
  return new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
}

// Every block of the planet's surface, with the level whose patch it belongs to.
export function createSurfaceBlocks(patches) {
  return Array.from({ length: BLOCKS }, (_, i) => {
    const direction = spherePoint(i, BLOCKS);
    const { x, y, z } = direction;
    const height = Math.sin(x * 3.1 + 1) * Math.cos(y * 2.7) + Math.sin(z * 4.3 + x * 2) * 0.6;
    const isLand = height > -0.35;
    const lift = isLand ? Math.max(0, Math.floor((height + 0.35) * 2.6)) * 0.13 : -0.1;
    const closeness = patches.map((patch) => patch.dot(direction));
    const patch = closeness.indexOf(Math.max(...closeness));
    return { index: i, direction, isLand, radius: PLANET_RADIUS + lift, patch };
  });
}

export class Ground {
  constructor(blocks, levels, material) {
    this.blocks = blocks;
    this.aliveness = new THREE.InstancedBufferAttribute(new Float32Array(blocks.length), 1);
    this.aliveness.setUsage(THREE.DynamicDrawUsage);

    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const toAttribute = (colors) =>
      new THREE.InstancedBufferAttribute(
        new Float32Array(colors.flatMap((color) => color.toArray())),
        3,
      );
    geometry.setAttribute('aDeadColor', toAttribute(blocks.map(chooseDeadColor)));
    geometry.setAttribute(
      'aLiveColor',
      toAttribute(blocks.map((block) => chooseLiveColor(block, levels))),
    );
    geometry.setAttribute('aIsAlive', this.aliveness);

    this.mesh = new THREE.InstancedMesh(geometry, material, blocks.length);
    this.mesh.frustumCulled = false;
    const placement = new THREE.Object3D();
    placement.scale.setScalar(0.5);
    blocks.forEach(({ direction, radius }, i) => {
      placement.position.copy(direction).multiplyScalar(radius);
      placement.quaternion.setFromUnitVectors(UP, direction);
      placement.updateMatrix();
      this.mesh.setMatrixAt(i, placement.matrix);
    });
  }

  // `life` holds how alive each level's patch is, from 0 to 1.
  showLife(life) {
    this.blocks.forEach(({ index, patch }) => {
      const wakesAt = hash(index, 12) * 0.62 + 0.02;
      this.aliveness.array[index] = Number(life[patch] > wakesAt);
    });
    this.aliveness.needsUpdate = true;
  }
}

function chooseDeadColor({ index, isLand }) {
  return isLand
    ? DEAD_LAND[Math.floor(hash(index, 2) * DEAD_LAND.length)]
    : DEAD_SEA[index % DEAD_SEA.length];
}

function chooseLiveColor({ index, isLand, patch }, levels) {
  const { moss } = THEMES[levels[patch].chapter];
  return isLand
    ? hexToVector(moss[Math.floor(hash(index) * 2.6)])
    : LIVE_SEA[index % LIVE_SEA.length];
}

// Two crossed sprites per plant, which grow when their patch comes alive.
export class PlanetPlants {
  constructor(blocks, levels, material) {
    this.plants = blocks
      .filter(({ index, isLand }) => isLand && hash(index, 7) <= 0.2)
      .map(({ index, direction, radius, patch }) => ({
        direction,
        radius: radius + 0.22,
        patch,
        sprite: choosePlant(levels[patch], index),
        size: 0.6 + hash(index, 9) * 0.6,
      }));
    const geometry = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    const cells = this.plants.flatMap(({ sprite }) => [sprite, sprite]);
    geometry.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array(cells), 1));
    this.mesh = new THREE.InstancedMesh(geometry, material, cells.length);
    this.mesh.frustumCulled = false;
    this.placement = new THREE.Object3D();
  }

  showLife(life) {
    const { placement, mesh } = this;
    this.plants.forEach(({ direction, radius, patch, size }, i) => {
      const grown = clamp((life[patch] - hash(i, 3) * 0.6) * 4, 0, 1);
      for (const side of [0, 1]) {
        placement.position.copy(direction).multiplyScalar(radius);
        placement.quaternion.setFromUnitVectors(UP, direction);
        placement.rotateY(i + (side * Math.PI) / 2);
        placement.scale.setScalar(grown * size + 0.0001);
        placement.updateMatrix();
        mesh.setMatrixAt(i * 2 + side, placement.matrix);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
}

function choosePlant(level, index) {
  const hasShadeSeeker = level.map.some((line) => line.includes('M'));
  const species =
    hasShadeSeeker && hash(index, 1) < 0.6
      ? getSpecies(level.chapter, PlantKind.SHADE_SEEKER)
      : getSpecies(level.chapter, PlantKind.LIGHT_SEEKER);
  if (hash(index, 4) < 0.45) {
    return species.flower;
  }
  return hash(index, 5) < 0.5 ? species.leaf : WILD_PLANTS[index % WILD_PLANTS.length];
}

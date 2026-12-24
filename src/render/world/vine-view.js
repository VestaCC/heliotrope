import * as THREE from 'three';
import { PlantKind, SUN_RANGE, VINE_POINT_SPACING } from '../../game/constants.js';
import { clamp, distance, wrapAngle } from '../../game/math.js';
import { hexToUnits } from '../art/color.js';
import { createSpriteGeometry } from '../geometry.js';
import { hash } from '../hash.js';
import { SproutFace } from './sprout-face.js';

const LEAF_EVERY = 5;
const FLOWER_EVERY = 5;
const EARLY_FLOWER_EVERY = 30;
const BLOOM_SPEED = 10;
const STEM_SHADES = [1, 1, 0, 1, 2, 1];
const HIDDEN_STEP = 8;

// Overshoots a little before settling at 1.
function springOut(progress) {
  const remaining = clamp(progress, 0, 1) - 1;
  return 1 + 2.4 * remaining ** 3 + 1.4 * remaining ** 2;
}

function createSprites(sprite, isCentered, material, capacity, parent) {
  const geometry = createSpriteGeometry(sprite, { isCentered });
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}

export class VineView {
  constructor(plant, species, materials, parent, capacity) {
    this.plant = plant;
    this.species = species;
    this.capacity = capacity;
    this.firstVisiblePoint = 0;
    this.secondsInBloom = 0;
    this.swayOffset = Math.random() * 6;
    this.leafAngles = new Map();
    this.placement = new THREE.Object3D();
    this.placement.rotation.order = 'ZYX';

    this.stem = this.#createStem(materials.vine, parent);
    const spriteCapacity = Math.ceil(capacity / 4);
    this.leaves = createSprites(species.leaf, false, materials.leaf, spriteCapacity, parent);
    this.flowers = createSprites(species.flower, true, materials.flower, spriteCapacity, parent);
    this.face = new SproutFace(plant, species, materials, parent, this.swayOffset);
  }

  // `bottomOfView` lets a very long vine skip the part that has scrolled out of sight.
  update(dt, time, sun, bottomOfView = null) {
    const { plant } = this;
    this.secondsInBloom = plant.hasBloomed ? this.secondsInBloom + dt : 0;
    if (bottomOfView !== null) {
      this.#skipHiddenPoints(bottomOfView);
    }
    this.stem.count = 0;
    this.leaves.count = 0;
    this.flowers.count = 0;
    const lastIndex = plant.points.length;
    const start = Math.max(this.firstVisiblePoint, lastIndex + 3 - this.capacity, 0);
    for (let i = start; i <= lastIndex; i++) {
      this.#drawSegment(i, start, dt, time, sun);
    }
    for (const mesh of [this.stem, this.leaves, this.flowers]) {
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.pointIndices.needsUpdate = true;
    this.#forgetLostLeaves();
    this.face.update(dt, time, sun, this.#depthAt(lastIndex));
  }

  #createStem(material, parent) {
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    this.pointIndices = new THREE.InstancedBufferAttribute(new Float32Array(this.capacity), 1);
    this.pointIndices.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aPointIndex', this.pointIndices);

    const stem = new THREE.InstancedMesh(geometry, material, this.capacity);
    const shades = this.species.stem.map((color) => new THREE.Color(...hexToUnits(color)));
    for (let i = 0; i < this.capacity; i++) {
      stem.setColorAt(i, shades[STEM_SHADES[i % STEM_SHADES.length]]);
    }
    stem.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    stem.frustumCulled = false;
    parent.add(stem);
    return stem;
  }

  // Weaves the vine gently toward and away from the camera.
  #depthAt(index) {
    return 0.1 * Math.sin(index * 0.33 + this.swayOffset) + 0.06;
  }

  #skipHiddenPoints(bottomOfView) {
    const { points } = this.plant;
    while (
      this.firstVisiblePoint + HIDDEN_STEP < points.length &&
      points[this.firstVisiblePoint].y < bottomOfView - 3
    ) {
      this.firstVisiblePoint += HIDDEN_STEP;
    }
    while (
      this.firstVisiblePoint > 0 &&
      (this.firstVisiblePoint >= points.length || points[this.firstVisiblePoint].y > bottomOfView)
    ) {
      this.firstVisiblePoint -= HIDDEN_STEP;
    }
  }

  // Draws the piece of stem that ends at a point, with whatever grows there.
  // The index after the last point stands for the tip itself.
  #drawSegment(index, start, dt, time, sun) {
    const { points } = this.plant;
    const isTip = index === points.length;
    const point = isTip ? this.plant : points[index];
    const previous = points[Math.max(start, index - 1)] ?? point;
    const length = distance(previous.x, previous.y, point.x, point.y);
    const isTooShort = length < 1e-4;
    if (isTip && isTooShort) {
      return;
    }
    const segment = {
      index,
      x: point.x,
      y: point.y,
      directionX: isTooShort ? 0 : (point.x - previous.x) / length,
      directionY: isTooShort ? 1 : (point.y - previous.y) / length,
      length: isTip ? length : VINE_POINT_SPACING,
      age: (points.length - index) * VINE_POINT_SPACING,
    };
    this.#drawStem(segment);
    if (!isTip && index % LEAF_EVERY === 2) {
      this.#drawLeaf(segment, dt, time, sun);
    }
    if (!isTip && index % FLOWER_EVERY === 4) {
      this.#drawFlower(segment, time);
    }
  }

  #drawStem({ index, x, y, directionX, directionY, length, age }) {
    const thickness = 0.1 + 0.12 * Math.min(1, age / 7);
    const width = thickness * (1 + 0.12 * Math.sin(index * 1.9));
    const overlap = Math.min(0.3, length * 1.5);
    const { matrix } = this.placement;
    // prettier-ignore
    matrix.set(
      directionX * overlap, -directionY * width, 0, x,
      directionY * overlap, directionX * width, 0, y,
      0, 0, thickness, this.#depthAt(index),
      0, 0, 0, 1,
    );
    this.stem.setMatrixAt(this.stem.count, matrix);
    this.pointIndices.array[this.stem.count] = index;
    this.stem.count++;
  }

  // Leaves alternate sides, unfurl with age and turn toward the light, or away from it.
  #drawLeaf(segment, dt, time, sun) {
    const { index, x, y, age } = segment;
    const unfurled = clamp((age - 0.3) / 1.5, 0, 1);
    if (unfurled <= 0) {
      return;
    }
    const side = index % (LEAF_EVERY * 2) === 2 ? 1 : -1;
    const variation = hash(index, 3);
    const angle = this.#turnLeaf(segment, side, variation, dt, sun);
    const { placement } = this;
    placement.position.set(x, y, this.#depthAt(index) + ((index % 3) - 1) * 0.08);
    placement.rotation.set(
      0.35 + 0.1 * Math.sin(time * 1.3 + index),
      side * 0.45,
      angle + Math.sin(time * 1.7 + index * 0.7) * 0.05,
    );
    const size = springOut(unfurled) * this.species.leafSize * (0.72 + 0.4 * variation);
    placement.scale.setScalar(Math.max(0.001, size));
    this.#addSprite(this.leaves);
  }

  #turnLeaf({ index, x, y, directionX, directionY }, side, variation, dt, sun) {
    let angle = Math.atan2(directionY, directionX) - Math.PI / 2;
    angle += side * (1.05 + variation * 0.45);
    const toSun = distance(x, y, sun.x, sun.y);
    if (sun.isLit && toSun < SUN_RANGE && toSun > 0.01) {
      const towardSun = wrapAngle(Math.atan2(sun.y - y, sun.x - x) - Math.PI / 2 - angle);
      const turn = this.plant.kind === PlantKind.SHADE_SEEKER ? -towardSun : towardSun;
      angle += clamp(turn, -0.6, 0.6) * (1 - toSun / SUN_RANGE);
    }
    const before = this.leafAngles.get(index);
    if (before !== undefined) {
      angle = before + wrapAngle(angle - before) * Math.min(1, dt * 4);
    }
    this.leafAngles.set(index, angle);
    return angle;
  }

  // A few flowers open on the way, and the whole stem follows once the plant blooms.
  #drawFlower({ index, x, y, directionX, directionY, age }, time) {
    const isEarly = index % EARLY_FLOWER_EVERY === 14;
    const early = isEarly ? clamp((age - 4) / 1.2, 0, 1) * 0.72 : 0;
    const bloomed = clamp((this.secondsInBloom * BLOOM_SPEED - age) / 2, 0, 1);
    const size = Math.max(early, bloomed * (0.75 + 0.35 * hash(index, 5)));
    if (size <= 0) {
      return;
    }
    const side = index % (FLOWER_EVERY * 2) === 4 ? -1 : 1;
    const { placement } = this;
    placement.position.set(
      x - directionY * 0.2 * side,
      y + directionX * 0.2 * side,
      this.#depthAt(index) + 0.3 + 0.12 * hash(index, 8),
    );
    placement.rotation.set(
      -0.12,
      0.2 * side,
      hash(index, 9) * 6.28 + 0.06 * Math.sin(time + index),
    );
    placement.scale.setScalar(springOut(size) * size + 0.001);
    this.#addSprite(this.flowers);
  }

  #addSprite(mesh) {
    this.placement.updateMatrix();
    mesh.setMatrixAt(mesh.count, this.placement.matrix);
    mesh.count++;
  }

  #forgetLostLeaves() {
    for (const index of this.leafAngles.keys()) {
      if (index >= this.plant.points.length) {
        this.leafAngles.delete(index);
      }
    }
  }
}

import * as THREE from 'three';
import { CATERPILLAR_CHANGE_SECONDS } from '../../game/constants.js';
import { createBox } from '../geometry.js';

const SEGMENTS = 5;
const TRAIL_LENGTH = 40;
const TRAIL_STEPS_PER_SEGMENT = 4;
const TRAIL_SPACING = 0.05;
const DISTANCE_TO_WALL = 0.32;
const WALL_PREFERENCE = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
];

export class CaterpillarView {
  constructor(caterpillar, grid, materials, parent) {
    this.caterpillar = caterpillar;
    this.grid = grid;
    this.curl = 0;
    this.offsetX = 0;
    this.offsetY = -0.3;
    this.group = new THREE.Group();
    parent.add(this.group);
    // The body follows the positions the head has been in.
    this.trail = Array.from({ length: TRAIL_LENGTH }, (_, i) => ({
      x: caterpillar.x + (i - 8) * TRAIL_SPACING,
      y: caterpillar.y - DISTANCE_TO_WALL,
    }));
    this.segments = Array.from({ length: SEGMENTS }, (_, i) => {
      const size = i === 0 ? 0.34 : 0.3 - i * 0.02;
      const material = materials.createPlain(i % 2 ? '#ffb14d' : '#f0705a', 0.2, 0.25);
      const segment = createBox([size, size, size], [0, 0, 0], material);
      this.group.add(segment);
      return segment;
    });
    addFace(this.segments[0], materials);
  }

  update(dt, time) {
    const { caterpillar } = this;
    this.group.visible = caterpillar.isAlive;
    if (!caterpillar.isAlive) {
      return;
    }
    this.#hugWall(dt);
    const x = caterpillar.x + this.offsetX;
    const y = caterpillar.y + this.offsetY;
    if (Math.hypot(this.trail[0].x - x, this.trail[0].y - y) > TRAIL_SPACING) {
      this.trail.unshift({ x, y });
      this.trail.length = TRAIL_LENGTH;
    }
    const isCurled = caterpillar.mode === 'curl';
    this.curl += (Number(isCurled) - this.curl) * Math.min(1, dt * 9);
    this.segments.forEach((segment, i) => this.#placeSegment(segment, i, x, y, time));
  }

  #hugWall(dt) {
    const column = Math.floor(this.caterpillar.x);
    const row = Math.floor(this.caterpillar.y);
    const [wallX, wallY] = WALL_PREFERENCE.find(([deltaColumn, deltaRow]) =>
      this.grid.isSolid(column + deltaColumn, row + deltaRow),
    ) ?? [0, 0];
    const blend = Math.min(1, dt * 7);
    this.offsetX += (wallX * DISTANCE_TO_WALL - this.offsetX) * blend;
    this.offsetY += (wallY * DISTANCE_TO_WALL - this.offsetY) * blend;
  }

  // Blends from its place along the trail to its place in a curled-up ball.
  #placeSegment(segment, index, x, y, time) {
    const { caterpillar, curl } = this;
    const { mode } = caterpillar;
    const onTrail = this.trail[index * TRAIL_STEPS_PER_SEGMENT];
    const angle = (index * Math.PI * 2) / SEGMENTS + time * curl * 2;
    const inBallX = x + Math.cos(angle) * 0.17;
    const inBallY = y + Math.sin(angle) * 0.17;
    const change = caterpillar.lightExposure / CATERPILLAR_CHANGE_SECONDS;
    const isCrawling = mode === 'crawl' && index > 0;
    const hump = isCrawling ? Math.abs(Math.sin(time * 7 - index * 1.1)) * 0.08 : 0;

    let shiver = 0;
    if (mode === 'curl') {
      shiver = Math.sin(time * 50) * 0.05 * change;
    } else if (mode === 'chew') {
      shiver = Math.sin(time * 30) * 0.05;
    }
    segment.position.set(
      onTrail.x + (inBallX - onTrail.x) * curl + shiver,
      onTrail.y + hump + (inBallY - onTrail.y) * curl,
      0.1 + 0.001 * index,
    );
    const isBiting = mode === 'chew' && index === 0;
    const bite = isBiting ? Math.abs(Math.sin(time * 16)) * 0.2 : 0;
    segment.scale.setScalar(1 + curl * 0.05 + bite + Math.min(1, change) * 0.35);
  }
}

function addFace(head, materials) {
  const black = materials.createPlain('#141018', 0, 0.02);
  const white = materials.createPlain('#fff4e0', 0.2, 0.4);
  for (const side of [-1, 1]) {
    const feeler = createBox([0.035, 0.16, 0.035], [side * 0.09, 0.24, 0], black);
    feeler.rotation.z = -side * 0.4;
    head.add(
      createBox([0.11, 0.13, 0.05], [side * 0.09, 0.05, 0.18], white),
      createBox([0.05, 0.07, 0.05], [side * 0.09, 0.04, 0.21], black),
      feeler,
    );
  }
}

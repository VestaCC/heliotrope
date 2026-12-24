import * as THREE from 'three';
import { MINIMUM_LIGHT } from '../../game/constants.js';
import { clamp, wrapAngle } from '../../game/math.js';
import { createBox, createSpriteGeometry } from '../geometry.js';

const SIDES = [-1, 1];
const EYE_COLOR = '#10161c';
const CHEEK_COLOR = '#ff9fae';

// The little head at the tip of a vine. It watches the sun, blinks, and sleeps in the dark.
export class SproutFace {
  constructor(plant, species, materials, parent, swayOffset) {
    this.plant = plant;
    this.swayOffset = swayOffset;
    this.angle = plant.heading - Math.PI / 2;
    this.awakeness = 0;
    this.secondsUntilBlink = 2;
    this.head = new THREE.Group();

    const [, bodyColor, faceColor] = species.stem;
    const addPart = (size, position, color) => {
      const part = createBox(size, position, materials.createPlain(color, 0.32, 0.3));
      this.head.add(part);
      return part;
    };
    addPart([0.44, 0.3, 0.34], [0, 0.1, 0.04], bodyColor);
    addPart([0.34, 0.4, 0.38], [0, 0.12, 0.05], faceColor);
    this.eyes = SIDES.map((side) =>
      addPart([0.075, 0.13, 0.05], [side * 0.1, 0.13, 0.26], EYE_COLOR),
    );
    SIDES.forEach((side) => addPart([0.07, 0.05, 0.04], [side * 0.17, 0.03, 0.24], CHEEK_COLOR));
    this.leaves = SIDES.map((side) => this.#createHeadLeaf(side, species, materials));
    parent.add(this.head);
  }

  update(dt, time, sun, depth) {
    const { plant, head } = this;
    const isStartled = plant.stunSeconds > 0 || plant.witherTarget !== null;
    const isAwake = isStartled || plant.light > MINIMUM_LIGHT;
    this.awakeness += (Number(isAwake) - this.awakeness) * Math.min(1, dt * 7);
    this.angle += wrapAngle(plant.heading - Math.PI / 2 - this.angle) * Math.min(1, dt * 8);

    const wiggle = isStartled
      ? Math.sin(time * 40) * 0.12
      : Math.sin(time * 2.2 + this.swayOffset) * 0.05;
    head.visible = !plant.hasBloomed;
    head.position.set(plant.x, plant.y, depth + 0.1);
    head.rotation.z = this.angle + wiggle;
    head.scale.setScalar(1.12 + 0.05 * Math.sin(time * 3));
    this.#updateEyes(dt, sun);
    this.#updateLeaves(time);
  }

  #createHeadLeaf(side, species, materials) {
    const geometry = createSpriteGeometry(species.leaf, { isCentered: false });
    const leaf = new THREE.Mesh(geometry, materials.leaf);
    leaf.scale.setScalar(0.5);
    leaf.position.set(side * 0.06, 0.28, 0.1);
    this.head.add(leaf);
    return leaf;
  }

  #updateEyes(dt, sun) {
    this.secondsUntilBlink -= dt;
    if (this.secondsUntilBlink < -0.12) {
      this.secondsUntilBlink = 1.5 + Math.random() * 3;
    }
    const isBlinking = this.secondsUntilBlink < 0;
    const openness = isBlinking ? 0.15 : clamp(this.awakeness, 0.18, 1);
    const { plant, head } = this;
    const gaze = Math.atan2(sun.y - plant.y, sun.x - plant.x) - head.rotation.z;
    this.eyes.forEach((eye, i) => {
      eye.scale.set(1 + (1 - openness) * 0.5, openness, 1);
      eye.position.x = SIDES[i] * 0.1 + Math.cos(gaze) * 0.035 * this.awakeness;
      eye.position.y = 0.13 + Math.sin(gaze) * 0.035 * this.awakeness;
    });
  }

  // The leaves on its head droop when it falls asleep.
  #updateLeaves(time) {
    this.leaves.forEach((leaf, i) => {
      const droop = (1 - this.awakeness) * 0.7;
      leaf.rotation.z = -SIDES[i] * (0.75 + droop + 0.08 * Math.sin(time * 4 + i));
    });
  }
}

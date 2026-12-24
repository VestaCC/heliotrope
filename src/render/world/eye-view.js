import * as THREE from 'three';
import { createBox } from '../geometry.js';
import { GATE_COLORS } from './gate-view.js';

const PETALS = 8;

// A flower with an eye in it. It opens in the light and looks at the sun.
export class EyeView {
  constructor(eye, materials, parent) {
    this.eye = eye;
    this.openness = 0;
    const color = GATE_COLORS[eye.color];
    const group = new THREE.Group();
    group.position.set(eye.x, eye.y, -0.1);
    parent.add(group);
    const add = (size, position, material) => {
      const box = createBox(size, position, material);
      group.add(box);
      return box;
    };

    this.petalMaterial = materials.createPlain(color, 0.15, 0.45);
    this.petals = Array.from({ length: PETALS }, (_, i) => {
      const arm = new THREE.Group();
      const petal = createBox([0.2, 0.26, 0.14], [0, 0.38, 0], this.petalMaterial);
      arm.rotation.z = (i * Math.PI * 2) / PETALS;
      group.add(arm.add(petal));
      return petal;
    });
    const white = materials.createPlain('#fff6e0', 0.2, 0.55);
    const irisColor = eye.gate.isNightGate ? '#3a48b8' : color;
    add([0.56, 0.42, 0.3], [0, 0, 0.1], white);
    add([0.42, 0.54, 0.28], [0, 0, 0.1], white);
    this.iris = add([0.24, 0.24, 0.1], [0, 0, 0.25], materials.createPlain(irisColor, 0.3, 0.5));
    this.pupil = add([0.11, 0.13, 0.1], [0, 0, 0.28], materials.createPlain('#0c0a12'));
    this.lids = [1, -1].map((side) => ({
      side,
      box: add([0.62, 0.3, 0.36], [0, side * 0.15, 0.16], this.petalMaterial),
    }));
  }

  update(dt, sun) {
    const { eye, iris, pupil } = this;
    this.openness += (Number(eye.isLit) - this.openness) * Math.min(1, dt * 10);
    const gaze = Math.atan2(sun.y - eye.y, sun.x - eye.x);
    iris.position.x = Math.cos(gaze) * 0.1 * this.openness;
    iris.position.y = Math.sin(gaze) * 0.08 * this.openness;
    pupil.position.x = iris.position.x * 1.2;
    pupil.position.y = iris.position.y * 1.2;
    for (const { side, box } of this.lids) {
      box.position.y = side * (0.15 + this.openness * 0.2);
      box.scale.y = 1 - this.openness * 0.75;
    }
    for (const petal of this.petals) {
      petal.position.y = 0.33 + this.openness * 0.12;
    }
    this.petalMaterial.uniforms.uEmission.value = 0.1 + this.openness * 0.6;
  }
}

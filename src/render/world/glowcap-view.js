import * as THREE from 'three';
import { glowcapPower } from '../../game/light.js';
import { createBox } from '../geometry.js';

// Which way to turn the mushroom for each wall it can grow on.
const WALLS = [
  { deltaColumn: 0, deltaRow: -1, rotation: 0 },
  { deltaColumn: 0, deltaRow: 1, rotation: Math.PI },
  { deltaColumn: -1, deltaRow: 0, rotation: -Math.PI / 2 },
  { deltaColumn: 1, deltaRow: 0, rotation: Math.PI / 2 },
];
const FRESH_COLOR = [0.35, 0.88, 0.82];
const REACHED_COLOR = [0.4, 0.72, 0.5];

export class GlowcapView {
  constructor(glowcap, grid, materials, parent) {
    this.glowcap = glowcap;
    this.glow = 0;
    this.capMaterial = materials.createPlain('#58e0d0', 0.2, 0.4);
    this.group = new THREE.Group();
    parent.add(this.group);

    const stem = materials.createPlain('#c9d8e8', 0.05, 0.35);
    const dots = materials.createPlain('#e8fff8', 0.4, 0.5);
    const add = (size, position, material) => this.group.add(createBox(size, position, material));
    const { column, row, x, y } = glowcap;
    const wall = WALLS.find((side) => grid.isRock(column + side.deltaColumn, row + side.deltaRow));
    if (wall) {
      this.group.position.set(x + wall.deltaColumn / 2, y + wall.deltaRow / 2, -0.15);
      this.group.rotation.z = wall.rotation;
    } else {
      this.group.position.set(x, y - 0.5, -0.15);
      const threadLength = measureGapToCeiling(grid, column, row) + 0.3;
      add([0.05, threadLength, 0.05], [0, 0.7 + threadLength / 2, 0], stem);
    }
    add([0.16, 0.5, 0.16], [0, 0.25, 0], stem);
    add([0.7, 0.16, 0.7], [0, 0.5, 0], this.capMaterial);
    add([0.54, 0.16, 0.54], [0, 0.64, 0], this.capMaterial);
    add([0.3, 0.12, 0.3], [0, 0.76, 0], this.capMaterial);
    add([0.1, 0.1, 0.1], [-0.16, 0.62, 0.26], dots);
    add([0.1, 0.1, 0.1], [0.12, 0.68, 0.26], dots);
    add([0.08, 0.08, 0.08], [0.24, 0.53, 0.34], dots);
  }

  update(dt, time, particles) {
    const { glowcap, capMaterial } = this;
    const power = glowcapPower(glowcap) * (glowcap.isLit ? 1 : 0.4);
    this.glow += (power - this.glow) * Math.min(1, dt * 8);
    this.group.scale.setScalar(1 + 0.06 * Math.sin(time * 3 + glowcap.x) * this.glow);
    capMaterial.uniforms.uEmission.value = 0.1 + this.glow * 1.5;
    capMaterial.uniforms.uColor.value.set(...(glowcap.reachedBy ? REACHED_COLOR : FRESH_COLOR));
    if (this.glow > 0.4 && Math.random() < dt * 5) {
      particles.add({
        x: glowcap.x + (Math.random() - 0.5) * 0.7,
        y: glowcap.y,
        z: 0.2,
        velocityY: 0.5 + Math.random() * 0.5,
        velocityX: (Math.random() - 0.5) * 0.4,
        color: [0.4, 1.2, 1],
        life: 1.3,
        size: 0.07,
        drag: 0.4,
      });
    }
  }
}

function measureGapToCeiling(grid, column, row) {
  let gap = 0;
  while (!grid.isRock(column, row + 1 + gap)) {
    gap++;
  }
  return gap;
}

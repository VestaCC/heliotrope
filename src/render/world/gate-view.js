import * as THREE from 'three';
import { darken } from '../art/color.js';
import { createBox } from '../geometry.js';

// Gates and their eyes share a color, numbered from 1 like the eyes on the map.
export const GATE_COLORS = { 1: '#ff6f61', 2: '#b98cff', 3: '#ffa64d' };

const OPEN_SIZE = 0.06;
const WARNING_SECONDS = 0.9;

// Two petalled halves that slide into the walls.
export class GateView {
  constructor(gate, grid, materials, parent) {
    this.gate = gate;
    this.openness = Number(gate.isOpen);
    const { center, length, isVertical } = measureGate(gate, grid);
    const color = GATE_COLORS[gate.color];
    const group = new THREE.Group();
    group.position.set(center.x, center.y, 0);
    group.rotation.z = isVertical ? 0 : -Math.PI / 2;
    parent.add(group);

    const petalMaterials = {
      back: materials.createPlain(darken(color, gate.isNightGate ? 0.3 : 0.5), 0.1, 0.4),
      middle: materials.createPlain(color, 0.18, 0.5),
      outer: materials.createPlain(gate.isNightGate ? '#28305e' : '#fff0d0', 0.1, 0.45),
    };
    this.halves = [-1, 1].map((side) => createHalf(side, length, petalMaterials, group));
    const frame = materials.createPlain(color, 0.25, 0.5);
    for (const side of [-1, 1]) {
      group.add(createBox([0.94, 0.14, 0.5], [0, side * (length / 2 - 0.05), 0.35], frame));
    }
  }

  update(dt, time) {
    const { gate } = this;
    this.openness += (Number(gate.isOpen) - this.openness) * Math.min(1, dt * 12);
    const isAboutToShut =
      !gate.isNightGate &&
      gate.isOpen &&
      gate.secondsLeft > 0 &&
      gate.secondsLeft < WARNING_SECONDS;
    const tremble = isAboutToShut ? Math.sin(time * 45) * 0.03 : 0;
    for (const half of this.halves) {
      half.scale.y = Math.max(OPEN_SIZE, 1 - this.openness * 0.92 + tremble);
    }
  }
}

function measureGate({ cells }, grid) {
  const columns = cells.map((cell) => grid.columnOf(cell));
  const rows = cells.map((cell) => grid.rowOf(cell));
  const left = Math.min(...columns);
  const bottom = Math.min(...rows);
  const width = Math.max(...columns) + 1 - left;
  const height = Math.max(...rows) + 1 - bottom;
  const isVertical = height > width || (height === width && grid.isRock(left, bottom - 1));
  return {
    center: { x: left + width / 2, y: bottom + height / 2 },
    length: isVertical ? height : width,
    isVertical,
  };
}

function createHalf(side, length, materials, parent) {
  const half = new THREE.Group();
  half.position.y = (side * length) / 2;
  half.rotation.z = side > 0 ? Math.PI : 0;
  half.add(createBox([0.66, length / 2, 1.9], [0, length / 4, -0.62], materials.back));
  for (const offset of [-1, 0, 1]) {
    const isMiddle = offset === 0;
    half.add(
      createBox(
        [0.22, length * 0.43, 0.16],
        [offset * 0.24, length * 0.245, isMiddle ? 0.42 : 0.36],
        isMiddle ? materials.middle : materials.outer,
      ),
    );
  }
  parent.add(half);
  return half;
}

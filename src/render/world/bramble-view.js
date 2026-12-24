import * as THREE from 'three';
import { BRAMBLE_BURN_SECONDS, Tile } from '../../game/constants.js';
import { Sprite } from '../art/sprite-names.js';
import { createSpriteGeometry } from '../geometry.js';

const LAYERS = 5;
const FULL_SIZE = 1.18;
const PLAIN = new THREE.Color(1, 1, 1);
const BURNING = new THREE.Color(6, 2.6, 0.7);

export class BrambleView {
  constructor(sim, materials, parent) {
    this.sim = sim;
    this.drawnRevision = -1;
    this.cells = [];
    sim.grid.tiles.forEach((tile, cell) => {
      if (tile === Tile.BRAMBLE) {
        this.cells.push(cell);
      }
    });
    const geometry = createSpriteGeometry(Sprite.THORNS);
    const count = this.cells.length * LAYERS;
    this.mesh = new THREE.InstancedMesh(geometry, materials.bramble, count);
    this.mesh.frustumCulled = false;
    this.placement = new THREE.Object3D();
    this.#layOut();
    parent.add(this.mesh);
  }

  update(dt, time, particles) {
    const { burningCells, grid } = this.sim;
    if (burningCells.size || this.drawnRevision !== grid.revision) {
      this.#layOut();
      this.drawnRevision = grid.revision;
    }
    for (const cell of burningCells.keys()) {
      if (Math.random() < dt * 30) {
        particles.add({
          x: grid.columnOf(cell) + Math.random(),
          y: grid.rowOf(cell) + Math.random(),
          z: 0.5,
          velocityY: 1.5,
          color: Math.random() < 0.5 ? [2, 0.9, 0.2] : [1.6, 0.4, 0.1],
          life: 0.6,
          size: 0.14,
        });
      }
    }
  }

  // Each bramble is a stack of crossed sprites, turned so that no two look the same.
  #layOut() {
    const { grid, burningCells } = this.sim;
    this.cells.forEach((cell, i) => {
      const { x, y } = grid.centerOf(cell);
      const burnedFor = burningCells.get(cell);
      const isBurning = burnedFor !== undefined;
      let size = grid.tiles[cell] === Tile.BRAMBLE ? FULL_SIZE : 0;
      if (isBurning) {
        size = 1.15 * (1 - burnedFor / BRAMBLE_BURN_SECONDS);
      }
      for (let layer = 0; layer < LAYERS; layer++) {
        this.placement.position.set(x, y, -1.35 + layer * 0.45);
        this.placement.rotation.set(
          layer % 2 ? 0.25 : -0.2,
          0.2 * (layer - 2),
          (Math.PI / 2) * ((i + layer) % 4),
        );
        this.placement.scale.set(size, size, 1);
        this.placement.updateMatrix();
        this.mesh.setMatrixAt(i * LAYERS + layer, this.placement.matrix);
        this.mesh.setColorAt(i * LAYERS + layer, isBurning ? BURNING : PLAIN);
      }
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }
}

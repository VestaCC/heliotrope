import { SIDES, Tile } from '../../game/constants.js';
import { createBox } from '../geometry.js';
import { hash } from '../hash.js';

const BUBBLES = 5;

export class BlightView {
  constructor(sim, materials, parent) {
    this.parent = parent;
    this.dark = materials.createPlain('#7a2358', 0.16, 0.5);
    this.bright = materials.createPlain('#c43c86', 0.25, 0.5);
    this.lumps = [];
    sim.grid.tiles.forEach((tile, cell) => {
      if (tile === Tile.BLIGHT) {
        this.#createClump(sim.grid, cell);
      }
    });
  }

  update(dt, time) {
    for (const { box, phase, swelling } of this.lumps) {
      box.scale.setScalar(1 + Math.sin(time * 2.2 + phase * 1.7) * swelling);
    }
  }

  #createClump(grid, cell) {
    const { x, y } = grid.centerOf(cell);
    this.#addLump([0.92, 0.92, 0.7], [x, y, -0.1], this.dark, cell, 0.024);
    for (let i = 0; i < BUBBLES; i++) {
      const size = 0.16 + hash(cell, i) * 0.2;
      const position = [
        x - 0.38 + hash(cell, i + 9) * 0.76,
        y - 0.38 + hash(cell, i + 19) * 0.76,
        0.28 + hash(cell, i + 29) * 0.12,
      ];
      const material = i % 2 ? this.bright : this.dark;
      this.#addLump([size, size, size], position, material, cell + i * 3, 0.14);
    }
    for (const [sideX, sideY] of SIDES) {
      const position = [x + sideX * 0.46, y + sideY * 0.46, 0.05];
      const spike = this.#addLump([0.2, 0.2, 0.2], position, this.bright, cell + sideX * 5, 0.1);
      spike.rotation.z = Math.PI / 4;
    }
  }

  #addLump(size, position, material, phase, swelling) {
    const box = createBox(size, position, material);
    this.parent.add(box);
    this.lumps.push({ box, phase, swelling });
    return box;
  }
}

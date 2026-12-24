import { Tile } from './constants.js';
import { clamp } from './math.js';

// Solid matter this thick blocks light completely.
export const OPAQUE_THICKNESS = 0.25;

// How far along a line, as a fraction of its length, it first crosses into another cell.
function firstCrossing(position, delta) {
  if (delta === 0) {
    return Infinity;
  }
  const cell = Math.floor(position);
  const gap = delta > 0 ? cell + 1 - position : position - cell;
  return gap * Math.abs(1 / delta);
}

export class Grid {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.tiles = new Uint8Array(width * height);
    this.gloom = new Uint8Array(width * height);
    this.gateByCell = new Map();
    // Goes up whenever a tile changes between solid and open.
    this.revision = 0;
  }

  indexOf(column, row) {
    return row * this.width + column;
  }

  indexAt(x, y) {
    return this.indexOf(Math.floor(x), Math.floor(y));
  }

  columnOf(index) {
    return index % this.width;
  }

  rowOf(index) {
    return Math.floor(index / this.width);
  }

  centerOf(index) {
    return { x: this.columnOf(index) + 0.5, y: this.rowOf(index) + 0.5 };
  }

  isInside(column, row) {
    return column >= 0 && row >= 0 && column < this.width && row < this.height;
  }

  tileAt(column, row) {
    return this.isInside(column, row) ? this.tiles[this.indexOf(column, row)] : Tile.ROCK;
  }

  isRock(column, row) {
    return this.tileAt(column, row) === Tile.ROCK;
  }

  isSolid(column, row) {
    const tile = this.tileAt(column, row);
    if (tile === Tile.GATE) {
      return !this.gateByCell.get(this.indexOf(column, row)).isOpen;
    }
    return tile === Tile.ROCK || tile === Tile.BRAMBLE;
  }

  isGloomy(column, row) {
    return this.gloom[this.indexOf(column, row)] === 1;
  }

  // Walks the cells on the line and adds up how much of it runs through solid tiles.
  // Stops early once the total is enough to block all light.
  solidLength(x0, y0, x1, y1, ignoredCell = -1) {
    const deltaX = x1 - x0;
    const deltaY = y1 - y0;
    const length = Math.hypot(deltaX, deltaY);
    if (length < 1e-6) {
      return 0;
    }
    const stepX = deltaX > 0 ? 1 : -1;
    const stepY = deltaY > 0 ? 1 : -1;
    const strideX = Math.abs(1 / deltaX);
    const strideY = Math.abs(1 / deltaY);
    const lastColumn = Math.floor(x1);
    const lastRow = Math.floor(y1);
    let column = Math.floor(x0);
    let row = Math.floor(y0);
    let nextX = firstCrossing(x0, deltaX);
    let nextY = firstCrossing(y0, deltaY);
    let travelled = 0;
    let solid = 0;

    while (travelled < 1) {
      const next = Math.min(nextX, nextY, 1);
      if (this.indexOf(column, row) !== ignoredCell && this.isSolid(column, row)) {
        solid += (next - travelled) * length;
      }
      travelled = next;
      if (solid > OPAQUE_THICKNESS || (column === lastColumn && row === lastRow)) {
        break;
      }
      if (nextX < nextY) {
        column += stepX;
        nextX += strideX;
      } else {
        row += stepY;
        nextY += strideY;
      }
    }
    return solid;
  }

  // 1 for a clear line of sight, 0 for a blocked one, in between when it clips a corner.
  visibility(x0, y0, x1, y1, ignoredCell = -1) {
    return clamp(1 - this.solidLength(x0, y0, x1, y1, ignoredCell) / OPAQUE_THICKNESS, 0, 1);
  }
}

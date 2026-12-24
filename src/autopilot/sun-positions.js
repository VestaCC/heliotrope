import { SCORCH_RADIUS, SUN_RANGE, Tile } from '../game/constants.js';
import { distanceBetween } from '../game/math.js';

const EDGE_MARGIN = 0.05;
const CORNERS = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];
const TIP_CLEARANCE = 0.17;
const BLIGHT_CLEARANCE = 1.6 * TIP_CLEARANCE;

// Answers questions about where the sun can be and what it would reach from there.
export class SunPositions {
  constructor(sim) {
    this.sim = sim;
    this.grid = sim.grid;
  }

  // Keeps off tile edges, where rounding could tip the sun into the wall next door.
  isLit({ x, y }) {
    return CORNERS.every(([sideX, sideY]) => {
      const column = Math.floor(x + sideX * EDGE_MARGIN);
      const row = Math.floor(y + sideY * EDGE_MARGIN);
      return !this.grid.isSolid(column, row) && !this.grid.isGloomy(column, row);
    });
  }

  canSee(from, to, minimumVisibility) {
    return this.grid.visibility(from.x, from.y, to.x, to.y) >= minimumVisibility;
  }

  wouldScorch(plant, position) {
    return (
      distanceBetween(position, plant) < SCORCH_RADIUS + 0.4 &&
      this.grid.visibility(plant.x, plant.y, position.x, position.y) > 0
    );
  }

  // The lit position with the lowest score that shines on the target brightly enough.
  // A score of Infinity rules a position out.
  findBest(target, minimumBrightness, score) {
    let best = null;
    let lowest = Infinity;
    for (const position of this.#candidates()) {
      const away = distanceBetween(position, target);
      if (1 - away / SUN_RANGE < minimumBrightness || !this.canSee(target, position, 0.6)) {
        continue;
      }
      const result = score(position, away);
      if (result < lowest) {
        lowest = result;
        best = position;
      }
    }
    return best;
  }

  findNearestDark(from) {
    let nearest = null;
    let shortest = Infinity;
    for (let cell = 0; cell < this.grid.tiles.length; cell++) {
      const position = this.grid.centerOf(cell);
      const away = distanceBetween(position, from);
      if (away < shortest && !this.isLit(position)) {
        shortest = away;
        nearest = position;
      }
    }
    return nearest;
  }

  // Whether a tip could grow straight from one point to the other without touching anything.
  isClearPath(from, to) {
    const { grid } = this;
    const length = distanceBetween(from, to) || 1;
    const sideX = -(to.y - from.y) / length;
    const sideY = (to.x - from.x) / length;
    const solidBeside = (offset) =>
      grid.solidLength(
        from.x + sideX * offset,
        from.y + sideY * offset,
        to.x + sideX * offset,
        to.y + sideY * offset,
      );
    if (
      solidBeside(0) > 0 ||
      solidBeside(TIP_CLEARANCE) > 0.05 ||
      solidBeside(-TIP_CLEARANCE) > 0.05
    ) {
      return false;
    }
    for (let along = 0; along <= length; along += 0.2) {
      const x = from.x + ((to.x - from.x) * along) / length;
      const y = from.y + ((to.y - from.y) * along) / length;
      for (const offset of [-BLIGHT_CLEARANCE, 0, BLIGHT_CLEARANCE]) {
        const column = Math.floor(x + sideX * offset);
        const row = Math.floor(y + sideY * offset);
        if (grid.tileAt(column, row) === Tile.BLIGHT) {
          return false;
        }
      }
    }
    return true;
  }

  *#candidates() {
    const { sim, grid } = this;
    const bottom = sim.hasFrost ? Math.max(0, Math.floor(sim.plants[0].y) - 9) : 0;
    const top = sim.hasFrost ? Math.min(grid.height, bottom + 20) : grid.height;
    for (let y = bottom + 0.25; y < top; y += 0.5) {
      for (let x = 0.25; x < grid.width; x += 0.5) {
        if (this.isLit({ x, y })) {
          yield { x, y };
        }
      }
    }
  }
}

import { SIDES, Tile } from '../game/constants.js';
import { distanceBetween } from '../game/math.js';

const DIAGONALS = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
const DIRECTIONS = [...SIDES, ...DIAGONALS];

const TILE_COSTS = { [Tile.EMPTY]: 1, [Tile.BRAMBLE]: 2, [Tile.GATE]: 1.5 };
const NEXT_TO_ROCK_COST = 0.06;
const NEXT_TO_BLIGHT_COST = 1.2;
const TOO_COSTLY_TO_CUT = 3;
const TOWER_SEARCH_HEIGHT = 13;

// Finds the cheapest way for a tip through the grid. Brambles and gates count as
// passable at a price, because the autopilot knows how to open them.
export class RouteFinder {
  constructor(sim) {
    this.sim = sim;
    this.grid = sim.grid;
  }

  cellCost(column, row) {
    const { sim, grid } = this;
    if (sim.hasFrost && Math.abs(row - sim.plants[0].y) > TOWER_SEARCH_HEIGHT) {
      return Infinity;
    }
    let cost = TILE_COSTS[grid.tileAt(column, row)] ?? Infinity;
    if (cost === Infinity) {
      return cost;
    }
    for (const [deltaColumn, deltaRow] of DIRECTIONS) {
      if (!grid.isInside(column + deltaColumn, row + deltaRow)) {
        continue;
      }
      const neighbor = grid.tileAt(column + deltaColumn, row + deltaRow);
      if (neighbor === Tile.BLIGHT) {
        cost += NEXT_TO_BLIGHT_COST;
      } else if (neighbor === Tile.ROCK) {
        cost += NEXT_TO_ROCK_COST;
      }
    }
    return cost;
  }

  // Returns { points, cost, length }, or null when there is no way through.
  findRoute(from, to) {
    const { grid } = this;
    const goal = grid.indexAt(to.x, to.y);
    const { costs, previous } = this.#search(grid.indexAt(from.x, from.y), goal);
    if (costs[goal] === Infinity) {
      return null;
    }
    const points = [];
    for (let cell = goal; cell >= 0; cell = previous[cell]) {
      points.unshift(grid.centerOf(cell));
    }
    points[points.length - 1] = { x: to.x, y: to.y };
    let length = 0;
    for (let i = 1; i < points.length; i++) {
      length += distanceBetween(points[i - 1], points[i]);
    }
    return { points, cost: costs[goal], length };
  }

  // Dijkstra's algorithm.
  #search(start, goal) {
    const cellCount = this.grid.width * this.grid.height;
    const costs = new Float64Array(cellCount).fill(Infinity);
    const previous = new Int32Array(cellCount).fill(-1);
    const visited = new Uint8Array(cellCount);
    const open = [{ cell: start, cost: 0 }];
    costs[start] = 0;
    while (open.length) {
      const { cell, cost } = takeCheapest(open);
      if (visited[cell]) {
        continue;
      }
      visited[cell] = 1;
      if (cell === goal) {
        break;
      }
      for (const step of this.#stepsFrom(cell)) {
        const total = cost + step.cost;
        if (total < costs[step.cell]) {
          costs[step.cell] = total;
          previous[step.cell] = cell;
          open.push({ cell: step.cell, cost: total });
        }
      }
    }
    return { costs, previous };
  }

  #stepsFrom(cell) {
    const { grid } = this;
    const column = grid.columnOf(cell);
    const row = grid.rowOf(cell);
    const steps = [];
    for (const [deltaColumn, deltaRow] of DIRECTIONS) {
      const cost = this.cellCost(column + deltaColumn, row + deltaRow);
      const isDiagonal = deltaColumn !== 0 && deltaRow !== 0;
      if (
        cost < Infinity &&
        (!isDiagonal ||
          (this.#canCutPast(column + deltaColumn, row) && this.#canCutPast(column, row + deltaRow)))
      ) {
        steps.push({
          cell: grid.indexOf(column + deltaColumn, row + deltaRow),
          cost: cost * Math.hypot(deltaColumn, deltaRow),
        });
      }
    }
    return steps;
  }

  #canCutPast(column, row) {
    return (
      this.grid.tileAt(column, row) === Tile.EMPTY &&
      this.cellCost(column, row) <= TOO_COSTLY_TO_CUT
    );
  }
}

function takeCheapest(open) {
  let cheapest = 0;
  for (let i = 1; i < open.length; i++) {
    if (open[i].cost < open[cheapest].cost) {
      cheapest = i;
    }
  }
  const taken = open[cheapest];
  open[cheapest] = open[open.length - 1];
  open.pop();
  return taken;
}

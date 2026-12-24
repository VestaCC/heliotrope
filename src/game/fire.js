import { BLAZE_RADIUS, BRAMBLE_BURN_SECONDS, BURNING_HEAT, SIDES, Tile } from './constants.js';
import { clamp, distance } from './math.js';

const SECONDS_TO_IGNITE = 0.3;
const SPREAD_AFTER_SECONDS = 0.22;

export function updateFire(sim, dt) {
  if (sim.sun.heat > BURNING_HEAT) {
    heatNearbyBrambles(sim, dt);
  }
  for (const [cell, elapsed] of [...sim.burningCells]) {
    burnCell(sim, cell, elapsed, dt);
  }
}

function heatNearbyBrambles(sim, dt) {
  const { grid, sun } = sim;
  const reach = Math.ceil(BLAZE_RADIUS);
  const sunColumn = Math.floor(sun.x);
  const sunRow = Math.floor(sun.y);
  for (let row = sunRow - reach; row <= sunRow + reach; row++) {
    for (let column = sunColumn - reach; column <= sunColumn + reach; column++) {
      if (isWithinBlaze(sim, column, row)) {
        const cell = grid.indexOf(column, row);
        sim.brambleHeat[cell] += dt;
        if (sim.brambleHeat[cell] > SECONDS_TO_IGNITE) {
          ignite(sim, cell);
        }
      }
    }
  }
}

function isWithinBlaze({ grid, sun, burningCells }, column, row) {
  const cell = grid.indexOf(column, row);
  if (grid.tileAt(column, row) !== Tile.BRAMBLE || burningCells.has(cell)) {
    return false;
  }
  const nearestX = clamp(sun.x, column, column + 1);
  const nearestY = clamp(sun.y, row, row + 1);
  return (
    distance(nearestX, nearestY, sun.x, sun.y) <= BLAZE_RADIUS - 0.5 &&
    grid.visibility(column + 0.5, row + 0.5, sun.x, sun.y, cell) >= 0.5
  );
}

function burnCell(sim, cell, elapsedBefore, dt) {
  const elapsed = elapsedBefore + dt;
  sim.burningCells.set(cell, elapsed);
  if (elapsedBefore < SPREAD_AFTER_SECONDS && elapsed >= SPREAD_AFTER_SECONDS) {
    spreadFire(sim, cell);
  }
  if (elapsed >= BRAMBLE_BURN_SECONDS) {
    sim.burningCells.delete(cell);
    sim.grid.tiles[cell] = Tile.EMPTY;
    sim.grid.revision++;
    sim.emit('burnt', sim.grid.centerOf(cell));
  }
}

function spreadFire(sim, cell) {
  const { grid, burningCells } = sim;
  for (const [deltaColumn, deltaRow] of SIDES) {
    const column = grid.columnOf(cell) + deltaColumn;
    const row = grid.rowOf(cell) + deltaRow;
    const neighbor = grid.indexOf(column, row);
    if (grid.tileAt(column, row) === Tile.BRAMBLE && !burningCells.has(neighbor)) {
      ignite(sim, neighbor);
    }
  }
}

function ignite(sim, cell) {
  sim.burningCells.set(cell, 0);
  sim.emit('ignited', sim.grid.centerOf(cell));
}

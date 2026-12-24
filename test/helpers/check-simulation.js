import assert from 'node:assert/strict';
import { SAP_PER_DEWDROP, VINE_STUB_POINTS } from '../../src/game/constants.js';
import { distanceBetween } from '../../src/game/math.js';

// Checks everything that must hold after every step, whatever the player does.
export function checkSimulation(sim, context) {
  const { grid, vineCells, plants, dewdrops, level } = sim;
  const expectedCells = new Int16Array(vineCells.length);
  for (const plant of plants) {
    checkPlant(sim, plant, context);
    for (const { x, y } of plant.points) {
      expectedCells[grid.indexAt(x, y)]++;
    }
  }
  assert.deepEqual(vineCells, expectedCells, `${context}: vine cells are counted correctly`);

  const dewSap = plants.reduce((total, plant) => total + plant.dewSap, 0);
  const takenDew = dewdrops.filter((dewdrop) => dewdrop.isTaken).length;
  const sapPerDew = level.sapPerDew ?? SAP_PER_DEWDROP;
  assert.equal(dewSap, takenDew * sapPerDew, `${context}: sap from dew adds up`);
}

function checkPlant({ grid }, plant, context) {
  const { x, y, length, points, sapBudget, dewSap } = plant;
  assert.ok(Number.isFinite(x + y + length + plant.heading), `${context}: numbers stay finite`);
  assert.ok(length >= 0, `${context}: length is never negative`);
  assert.ok(length <= sapBudget + dewSap + 1e-6, `${context}: no more sap is used than there is`);
  assert.ok(points.length >= VINE_STUB_POINTS, `${context}: the stub is never lost`);
  for (const point of [plant, ...points]) {
    const isInWall = grid.isSolid(Math.floor(point.x), Math.floor(point.y));
    assert.ok(!isInWall, `${context}: no vine inside a wall or a closed gate`);
  }

  let measured = plant.hasBloomed ? 0 : distanceBetween(plant, points.at(-1));
  for (let i = VINE_STUB_POINTS; i < points.length; i++) {
    measured += distanceBetween(points[i - 1], points[i]);
  }
  const tolerance = 0.6 + length * 0.04;
  assert.ok(Math.abs(measured - length) < tolerance, `${context}: length matches the vine`);
}

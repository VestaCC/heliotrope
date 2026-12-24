import assert from 'node:assert/strict';
import test from 'node:test';
import { SIDES, Tile } from '../src/game/constants.js';
import { Simulation } from '../src/game/simulation.js';
import { createTower } from '../src/game/tower.js';

const TOWERS = 150;

// Every cell that can be reached from the seed once brambles and gates are open.
function findReachableCells({ grid, plants }) {
  const start = grid.indexAt(plants[0].x, plants[0].y);
  const reached = new Set([start]);
  for (const cell of reached) {
    for (const [deltaColumn, deltaRow] of SIDES) {
      const column = grid.columnOf(cell) + deltaColumn;
      const row = grid.rowOf(cell) + deltaRow;
      const isBlight = grid.tileAt(column, row) === Tile.BLIGHT;
      if (!grid.isRock(column, row) && !isBlight) {
        reached.add(grid.indexOf(column, row));
      }
    }
  }
  return reached;
}

test('every tower can be climbed to the top', () => {
  for (let seed = 0; seed < TOWERS; seed++) {
    const { grid, plants } = new Simulation(createTower(seed));
    const reached = findReachableCells({ grid, plants });
    const highest = Math.max(...[...reached].map((cell) => grid.rowOf(cell)));
    assert.equal(highest, grid.height - 1, `seed ${seed}`);
  }
});

test('every gate in a tower has one eye, within reach', () => {
  for (let seed = 0; seed < TOWERS; seed++) {
    const sim = new Simulation(createTower(seed));
    const reached = findReachableCells(sim);
    for (const gate of sim.gates) {
      const eyes = sim.eyes.filter((eye) => eye.gate === gate);
      assert.equal(eyes.length, 1, `seed ${seed}`);
      assert.ok(reached.has(sim.grid.indexAt(eyes[0].x, eyes[0].y)), `seed ${seed}`);
    }
  }
});

test('the same seed always builds the same tower', () => {
  assert.deepEqual(createTower(7), createTower(7));
  assert.notDeepEqual(createTower(7).map, createTower(8).map);
});

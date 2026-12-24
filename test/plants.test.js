import assert from 'node:assert/strict';
import test from 'node:test';
import { SUN_RANGE } from '../src/game/constants.js';
import { LEVELS } from '../src/game/levels.js';
import { Simulation } from '../src/game/simulation.js';
import { sapLeft } from '../src/game/vine.js';
import { checkSimulation } from './helpers/check-simulation.js';
import { createColumn, createRoom, runFor } from './helpers/run-simulation.js';

test('a light seeker reaches a resting sun and stops without wasting sap', () => {
  const room = createRoom(21, 21, { '10,10': 'S', '10,11': '#' });
  for (let i = 0; i < 24; i++) {
    for (const away of [1, 2.5, 5]) {
      const sim = new Simulation(room);
      const [plant] = sim.plants;
      const angle = (i / 24) * Math.PI * 2;
      const x = plant.x + Math.cos(angle) * away;
      const y = plant.y + Math.sin(angle) * away;
      if (sim.grid.isSolid(Math.floor(x), Math.floor(y))) {
        continue;
      }
      runFor(sim, 14, { x, y });
      const settledLength = plant.length;
      runFor(sim, 5, { x, y });
      assert.ok(plant.length - settledLength < 0.05, `keeps growing at angle ${angle}`);
      assert.ok(settledLength < away * 2 + 5, `spirals at angle ${angle}`);
    }
  }
});

test('nothing grows out of range', () => {
  const sim = new Simulation(createRoom(20, 8, { '2,6': 'S' }, { sunStart: [12, 6] }));
  runFor(sim, 3, { x: 2.5 + SUN_RANGE + 1, y: 1.6 });
  assert.equal(sim.plants[0].length, 0);
});

test('nothing grows behind a wall', () => {
  const symbols = { '2,6': 'S', ...createColumn(5, 8, '#') };
  const sim = new Simulation(createRoom(12, 8, symbols, { sunStart: [8, 4] }));
  runFor(sim, 4, { x: 8, y: 3 });
  assert.equal(sim.plants[0].length, 0);
});

test('a shade seeker runs from the light', () => {
  const sim = new Simulation(createRoom(20, 9, { '9,7': 'M' }));
  const [plant] = sim.plants;
  const start = plant.x;
  runFor(sim, 2, { x: start - 1.5, y: 2 });
  assert.ok(plant.x > start + 1.5);
});

test('a blaze burns a tip back, but not past its stub', () => {
  const sim = new Simulation(createRoom(14, 7, { '2,5': 'S' }));
  const [plant] = sim.plants;
  runFor(sim, 2, { x: 6, y: 3 });
  const grownLength = plant.length;
  runFor(sim, 3, () => ({ x: plant.x + 0.4, y: plant.y, blaze: true }));
  assert.ok(plant.length < grownLength);
  checkSimulation(sim, 'scorched');
});

test('blight withers a tip', () => {
  const symbols = { '2,5': 'S', '6,2': 'x', '6,3': 'x', '6,4': 'x' };
  const sim = new Simulation(createRoom(14, 7, symbols));
  assert.ok(runFor(sim, 4, { x: 9, y: 3.2 }).includes('blighted'));
  checkSimulation(sim, 'blighted');
});

test('running out of sap stops growth, and pruning gives sap back', () => {
  const sim = new Simulation(createRoom(20, 9, { '2,7': 'S' }, { sap: 4 }));
  const [plant] = sim.plants;
  const events = runFor(sim, 4, () => ({ x: plant.x + 2, y: 4 }));
  assert.ok(events.includes('ranDry'));
  assert.ok(sapLeft(plant) < 0.01);
  runFor(sim, 0.3, { x: plant.x, y: plant.y, prune: true });
  assert.ok(sapLeft(plant) > 1);
});

test('pruning one plant of a pair leaves the other alone', () => {
  const sim = new Simulation(LEVELS.find((level) => level.name === 'Two minds'));
  const [lightSeeker, shadeSeeker] = sim.plants;
  runFor(sim, 1.2, { x: 12.5, y: 4 });
  assert.ok(lightSeeker.length > 0.5 && shadeSeeker.length > 0.5);
  const lengthBefore = shadeSeeker.length;
  runFor(sim, 0.6, () => ({ x: lightSeeker.x, y: lightSeeker.y, prune: true }));
  assert.ok(lightSeeker.length < 0.5);
  assert.ok(Math.abs(shadeSeeker.length - lengthBefore) < 0.5);
});

test('the bud of another plant stays shut and says so', () => {
  const symbols = { '3,4': 'S', '7,4': 'M', '3,2': 'N', '7,1': 'F' };
  const sim = new Simulation(createRoom(10, 6, symbols, { sunStart: [3, 1] }));
  const events = runFor(sim, 5, { x: 3.5, y: 4.4 });
  assert.ok(events.includes('touchedWrongBud'));
  assert.ok(sim.buds.every((bud) => !bud.isOpen));
});

test('the same input always gives the same result', () => {
  const play = () => {
    const sim = new Simulation(LEVELS[9]);
    runFor(sim, 15, (step) => ({
      x: 12 + 8 * Math.sin(step / 90),
      y: 7 + 4 * Math.cos(step / 47),
      blaze: step % 200 < 20,
    }));
    return [sim.plants[0].points, sim.caterpillars];
  };
  assert.deepEqual(play(), play());
});

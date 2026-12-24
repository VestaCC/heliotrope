import assert from 'node:assert/strict';
import test from 'node:test';
import { LEVELS } from '../src/game/levels.js';
import { Simulation } from '../src/game/simulation.js';
import { createTower } from '../src/game/tower.js';
import { checkSimulation } from './helpers/check-simulation.js';
import { createColumn, createRoom, runFor } from './helpers/run-simulation.js';

test('brambles burn and the fire spreads', () => {
  const sim = new Simulation(createRoom(14, 7, { '2,5': 'S', ...createColumn(7, 7, '%') }));
  assert.ok(sim.grid.isSolid(7, 1));
  const events = runFor(sim, 4, { x: 5.8, y: 3.5, blaze: true });
  assert.ok(events.includes('ignited') && events.includes('burnt'));
  for (let row = 1; row < 6; row++) {
    assert.ok(!sim.grid.isSolid(7, row));
  }
});

test('a day gate opens in the light and never shuts on a vine', () => {
  const symbols = { '2,5': 'S', '4,1': '1', ...createColumn(8, 7, 'A') };
  const sim = new Simulation(createRoom(16, 7, symbols));
  const [plant] = sim.plants;
  const [gate] = sim.gates;
  runFor(sim, 0.5, { x: 5, y: 3 });
  assert.ok(gate.isOpen);
  runFor(sim, 4, () => ({ x: Math.min(11, plant.x + 1.6), y: 3 }));
  assert.ok(plant.x > 9, 'the vine got through');
  runFor(sim, 6, { x: 14.5, y: 1.2 });
  assert.ok(gate.isOpen, 'the gate waits for the vine');
  checkSimulation(sim, 'gate');
});

test('gates never flap, wherever the sun rests', () => {
  for (const level of LEVELS.filter(({ map }) => map.some((line) => /[A-Ca-c]/.test(line)))) {
    const { grid, gates } = new Simulation(level);
    for (let y = 0.5; y < grid.height; y += 0.5) {
      for (let x = 0.5; x < grid.width; x += 0.5) {
        const sim = new Simulation(level);
        Object.assign(sim.sun, { x, y });
        const events = runFor(sim, 0.65, { x, y, prune: true });
        const moves = events.filter((type) => type.startsWith('gate')).length;
        assert.ok(moves <= gates.length * 2, `${level.name}: ${moves} moves at ${x}, ${y}`);
      }
    }
  }
});

test('glowcaps light each other through gloom, then all go dark', () => {
  const symbols = { '2,5': 'S', '8,3': 'g', '12,3': 'g', '16,3': 'g', '20,3': 'g' };
  const options = { gloom: [[6, 1, 22, 5]], sunStart: [4, 3] };
  const sim = new Simulation(createRoom(24, 7, symbols, options));
  runFor(sim, 2.5, { x: 5, y: 3 });
  assert.ok(sim.glowcaps.every((glowcap) => glowcap.isLit));
  runFor(sim, 40, { x: 21, y: 3 });
  assert.ok(!sim.sun.isLit, 'the sun goes out in gloom');
  assert.ok(sim.glowcaps.every((glowcap) => !glowcap.isLit));
});

test('a caterpillar in the dark bites through a vine', () => {
  const sim = new Simulation(createRoom(30, 7, { '2,5': 'S', '26,5': 'w' }));
  runFor(sim, 3.5, { x: 9, y: 1.5 });
  const lengthBefore = sim.plants[0].length;
  const events = runFor(sim, 30, { x: 0.3, y: 5.9 });
  assert.ok(events.includes('startedChewing') && events.includes('bitThrough'));
  assert.ok(sim.plants[0].length < lengthBefore);
  checkSimulation(sim, 'bitten');
});

test('a caterpillar held in the light becomes a butterfly', () => {
  const sim = new Simulation(createRoom(26, 7, { '2,5': 'S', '22,5': 'w' }));
  assert.ok(runFor(sim, 6, { x: 22.5, y: 2.6 }).includes('becameButterfly'));
  assert.equal(sim.butterflyCount, 1);
});

test('the sun cools down once a climb is lost', () => {
  const sim = new Simulation(createTower(1));
  runFor(sim, 1, { x: 7, y: 5, blaze: true });
  assert.ok(sim.sun.heat > 0.9);
  sim.lost = true;
  runFor(sim, 0.5, { blaze: true });
  assert.equal(sim.sun.heat, 0);
});

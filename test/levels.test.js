import assert from 'node:assert/strict';
import test from 'node:test';
import { RouteFinder } from '../src/autopilot/route-finder.js';
import { playLevel } from '../src/autopilot/play-level.js';
import { CHAPTERS, LEVELS, levelLabel } from '../src/game/levels.js';
import { Simulation } from '../src/game/simulation.js';

// The light map has room for this many.
const MAX_GLOWCAPS = 8;

function findLevel(name) {
  return LEVELS.find((level) => level.name === name);
}

function replaceSymbols(level, pattern, symbol) {
  return { ...level, map: level.map.map((line) => line.replace(pattern, symbol)) };
}

function canReachAllBuds(level) {
  const sim = new Simulation(level);
  const routes = new RouteFinder(sim);
  return sim.plants.every((plant) => routes.findRoute(plant, plant.bud) !== null);
}

test('there are four levels in each of four chapters', () => {
  assert.equal(CHAPTERS.length, 4);
  assert.equal(LEVELS.length, 16);
  LEVELS.forEach((level, i) => {
    assert.equal(level.chapter, Math.floor(i / 4));
    assert.equal(levelLabel(i), `${level.chapter + 1}-${(i % 4) + 1}`);
  });
});

for (const [i, level] of LEVELS.entries()) {
  test(`${levelLabel(i)} ${level.name} is complete`, () => {
    const sim = new Simulation(level);
    const { gates, eyes, plants, buds, glowcaps } = sim;
    assert.equal(sim.pollen.length, 3);
    assert.equal(plants.length, buds.length);
    assert.ok(plants.length > 0 && plants.every((plant) => plant.bud));
    assert.ok(gates.every((gate) => eyes.some((eye) => eye.gate === gate)));
    assert.ok(eyes.every((eye) => eye.gate));
    assert.ok(glowcaps.length <= MAX_GLOWCAPS);
    assert.ok(level.hint && level.fact.title && level.fact.text);

    sim.step({});
    assert.ok(sim.sun.isLit, 'the sun starts in the open');
  });

  test(`${levelLabel(i)} ${level.name} is walled in`, () => {
    assert.match(level.map[0], /^#+$/);
    assert.match(level.map.at(-1), /^#+$/);
    assert.ok(level.map.every((line) => line.startsWith('#') && line.endsWith('#')));
  });
}

test('every caterpillar starts on a floor', () => {
  for (const level of LEVELS) {
    const { grid, caterpillars } = new Simulation(level);
    assert.ok(
      caterpillars.every(({ column, row }) => grid.isSolid(column, row - 1)),
      level.name,
    );
  }
});

for (const name of ['Day doors', 'Fire door', 'Night shift', 'The deep', 'Push and pull']) {
  test(`${name} needs its gates`, () => {
    const withoutEyes = replaceSymbols(findLevel(name), /[1-3]/g, '.');
    assert.ok(!canReachAllBuds(replaceSymbols(withoutEyes, /[A-Ca-c]/g, '#')));
  });
}

test('Kindling needs fire', () => {
  assert.ok(!canReachAllBuds(replaceSymbols(findLevel('Kindling'), /%/g, '#')));
});

test('Lanterns needs its glowcaps', () => {
  const sim = new Simulation(replaceSymbols(findLevel('Lanterns'), /g/g, '.'));
  assert.ok(!playLevel(sim, { collectPollen: false, maxSeconds: 40 }).won);
});

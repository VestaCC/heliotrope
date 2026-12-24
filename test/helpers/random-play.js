import assert from 'node:assert/strict';
import test from 'node:test';
import { VINE_STUB_POINTS } from '../../src/game/constants.js';
import { LEVELS, levelLabel } from '../../src/game/levels.js';
import { createRandom } from '../../src/game/random.js';
import { Simulation } from '../../src/game/simulation.js';
import { createTower } from '../../src/game/tower.js';
import { checkSimulation } from './check-simulation.js';

const STEPS_BETWEEN_CHECKS = 7;

// Plays without any sense: wild movement, random blazing and pruning, broken input.
function playRandomly(level, seed, seconds) {
  const sim = new Simulation(level);
  const random = createRandom(seed);
  let input = {};
  let stepsUntilChange = 0;
  for (let step = 0; step < seconds * 60 && !sim.won && !sim.lost; step++) {
    if (stepsUntilChange-- <= 0) {
      stepsUntilChange = random() * 70;
      input = chooseInput(sim, random);
    }
    sim.step(input);
    sim.events.length = 0;
    if (step % STEPS_BETWEEN_CHECKS === 0) {
      checkSimulation(sim, `${level.name}, seed ${seed}, step ${step}`);
    }
  }
  return sim;
}

function chooseInput({ grid, plants }, random) {
  const actions = { blaze: random() < 0.2, prune: random() < 0.12 };
  const roll = random();
  if (roll < 0.75) {
    const plant = plants[Math.floor(random() * plants.length)];
    const x = plant.x + (random() - 0.5) * 8;
    const y = plant.y + (random() - 0.4) * 8;
    return { x, y, ...actions };
  }
  if (roll < 0.97) {
    const x = random() * (grid.width + 6) - 3;
    const y = random() * (grid.height + 6) - 3;
    return { x, y, ...actions };
  }
  return { x: NaN, y: undefined, ...actions };
}

function pruneCompletely(sim, plant) {
  const input = { ...plant.points[VINE_STUB_POINTS - 1], prune: true };
  for (let step = 0; step < 60 * 30 && plant.length > 0; step++) {
    sim.step(input);
  }
}

function checkUntouched(sim) {
  const growing = sim.plants.filter((plant) => !plant.hasBloomed);
  for (const plant of growing) {
    assert.equal(plant.length, 0);
    assert.equal(plant.dewSap, 0);
    assert.equal(plant.pickups.length, 0);
    assert.equal(plant.points.length, VINE_STUB_POINTS);
  }
  if (growing.length === sim.plants.length) {
    assert.equal(sim.pollenCount, 0);
    assert.ok(sim.glowcaps.every((glowcap) => glowcap.reachedBy === null));
  }
}

// Each chapter has its own test file, because Node runs test files in parallel.
export function testRandomPlay(chapter) {
  LEVELS.forEach((level, i) => {
    if (level.chapter !== chapter) {
      return;
    }
    test(`${levelLabel(i)} survives random play`, () => {
      for (let seed = 0; seed < 14; seed++) {
        playRandomly(level, seed * 37 + i, 40);
      }
    });
    test(`${levelLabel(i)} is untouched after pruning everything`, () => {
      for (let seed = 0; seed < 8; seed++) {
        const sim = playRandomly(level, seed * 91 + 5, 12);
        sim.caterpillars.forEach((caterpillar) => {
          caterpillar.isAlive = false;
        });
        sim.plants
          .filter((plant) => !plant.hasBloomed)
          .forEach((plant) => pruneCompletely(sim, plant));
        checkSimulation(sim, level.name);
        checkUntouched(sim);
      }
    });
  });
}

export function testRandomClimbs(count) {
  test('towers survive random play', () => {
    for (let seed = 0; seed < count; seed++) {
      playRandomly(createTower(seed), seed, 40);
    }
  });
}

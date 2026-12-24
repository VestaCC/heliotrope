import assert from 'node:assert/strict';
import test from 'node:test';
import { playLevel } from '../../src/autopilot/play-level.js';
import { LEVELS, levelLabel } from '../../src/game/levels.js';
import { Simulation } from '../../src/game/simulation.js';

const MAX_SECONDS = 90;
const MIN_SPARE_SAP = 3;

// Has the autopilot prove that a chapter's levels can be finished.
// Each chapter has its own test file, because Node runs test files in parallel.
export function testSolutions(chapter) {
  LEVELS.forEach((level, i) => {
    if (level.chapter !== chapter) {
      return;
    }
    const name = `${levelLabel(i)} ${level.name}`;
    test(`${name} can be finished with all pollen`, () => {
      const result = playLevel(new Simulation(level), { maxSeconds: MAX_SECONDS });
      assert.ok(result.won, JSON.stringify(result));
      assert.equal(result.pollen, 3);
      assert.ok(result.sapLeft.every((sap) => sap >= MIN_SPARE_SAP));
    });
    test(`${name} can be finished the short way`, () => {
      const options = { collectPollen: false, maxSeconds: MAX_SECONDS };
      const result = playLevel(new Simulation(level), options);
      assert.ok(result.won, JSON.stringify(result));
    });
  });
}

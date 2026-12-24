import { TIME_STEP } from '../game/constants.js';
import { sapLeft } from '../game/vine.js';
import { Autopilot } from './autopilot.js';

const GIVE_UP_AFTER_IDLE_SECONDS = 15;

// Lets the autopilot play until it wins, loses or stops making progress.
export function playLevel(sim, { collectPollen = true, maxSeconds = 240 } = {}) {
  const autopilot = new Autopilot(sim, { collectPollen });
  let idleSeconds = 0;
  let lastLength = 0;
  for (let seconds = 0; seconds < maxSeconds; seconds += TIME_STEP) {
    sim.step(autopilot.step());
    sim.events.length = 0;
    const length = sim.plants.reduce((total, plant) => total + plant.length, 0);
    if (Math.abs(length - lastLength) > 0.02) {
      idleSeconds = 0;
      lastLength = length;
    } else {
      idleSeconds += TIME_STEP;
    }
    if (sim.won || sim.lost || autopilot.isStuck || idleSeconds > GIVE_UP_AFTER_IDLE_SECONDS) {
      break;
    }
  }
  return {
    won: sim.won,
    pollen: sim.pollenCount,
    seconds: sim.time,
    sapLeft: sim.plants.map(sapLeft),
  };
}

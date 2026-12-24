import { GLOWCAP_RANGE, GLOWCAP_SECONDS } from './constants.js';
import { sunlightAt } from './light.js';
import { distanceBetween } from './math.js';

const CHARGE_SECONDS = 0.35;
const LIT_AT_CHARGE = 0.9;
const SUNLIGHT_NEEDED = 0.12;

// A fading glowcap can't light others, and chains have a maximum length.
// Without both limits two glowcaps could keep each other lit for ever.
const NEIGHBOR_CHARGE_NEEDED = 0.45;
const MAX_CHAIN_LENGTH = 7;

export function updateGlowcaps(sim, dt) {
  for (const glowcap of sim.glowcaps) {
    const isInSunlight = sunlightAt(sim, glowcap.x, glowcap.y) > SUNLIGHT_NEEDED;
    const neighbor = isInSunlight || glowcap.isLit ? null : findLightingNeighbor(sim, glowcap);
    if (isInSunlight || neighbor) {
      chargeGlowcap(sim, glowcap, neighbor ? neighbor.chainLength + 1 : 0, dt);
    } else {
      fadeGlowcap(sim, glowcap, dt);
    }
  }
}

function findLightingNeighbor(sim, glowcap) {
  return sim.glowcaps.find(
    (other) =>
      other !== glowcap &&
      other.isLit &&
      other.charge >= NEIGHBOR_CHARGE_NEEDED &&
      other.chainLength < MAX_CHAIN_LENGTH &&
      distanceBetween(glowcap, other) < GLOWCAP_RANGE &&
      sim.grid.visibility(glowcap.x, glowcap.y, other.x, other.y) > 0.5,
  );
}

function chargeGlowcap(sim, glowcap, chainLength, dt) {
  glowcap.charge = Math.min(1, glowcap.charge + dt / CHARGE_SECONDS);
  if (!glowcap.isLit && glowcap.charge >= LIT_AT_CHARGE) {
    glowcap.charge = 1;
    glowcap.isLit = true;
    glowcap.chainLength = chainLength;
    sim.emit('glowcapLit', glowcap);
  } else if (chainLength === 0) {
    glowcap.chainLength = 0;
  }
}

function fadeGlowcap(sim, glowcap, dt) {
  glowcap.charge = Math.max(0, glowcap.charge - dt / GLOWCAP_SECONDS);
  if (glowcap.isLit && glowcap.charge <= 0) {
    glowcap.isLit = false;
    sim.emit('glowcapFaded', glowcap);
  }
}

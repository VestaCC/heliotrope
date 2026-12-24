import { GLOWCAP_RANGE, GLOWCAP_SECONDS, SUN_RANGE } from './constants.js';
import { distance } from './math.js';

const GLOWCAP_BRIGHTNESS = 0.75;

export function sunlightAt(sim, x, y) {
  const { sun, grid } = sim;
  if (!sun.isLit) {
    return 0;
  }
  const away = distance(x, y, sun.x, sun.y);
  if (away >= SUN_RANGE) {
    return 0;
  }
  return (1 - away / SUN_RANGE) * grid.visibility(x, y, sun.x, sun.y);
}

// Glowcaps shine at full strength until their last second.
export function glowcapPower(glowcap) {
  return Math.min(1, glowcap.charge * GLOWCAP_SECONDS);
}

// A plant no longer feels the glowcaps it has already reached.
export function brightestLight(sim, x, y, plant = null) {
  const { sun, grid } = sim;
  const brightness = sunlightAt(sim, x, y);
  let best = { brightness, x: sun.x, y: sun.y, source: brightness > 0 ? 'sun' : null };
  for (const glowcap of sim.glowcaps) {
    if (!glowcap.isLit || (plant && glowcap.reachedBy === plant)) {
      continue;
    }
    const away = distance(x, y, glowcap.x, glowcap.y);
    if (away >= GLOWCAP_RANGE) {
      continue;
    }
    const unblocked = GLOWCAP_BRIGHTNESS * (1 - away / GLOWCAP_RANGE) * glowcapPower(glowcap);
    if (unblocked <= best.brightness) {
      continue;
    }
    const visible = unblocked * grid.visibility(x, y, glowcap.x, glowcap.y);
    if (visible > best.brightness) {
      best = { brightness: visible, x: glowcap.x, y: glowcap.y, source: glowcap };
    }
  }
  return best;
}

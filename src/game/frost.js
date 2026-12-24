import { VINE_STUB_POINTS } from './constants.js';
import { lengthAtPoint } from './vine.js';

const START_SPEED = 0.35;
const TOP_EXTRA_SPEED = 0.95;
const ACCELERATION = 0.0055;
const MAX_LEAD = 13;
const SUMMIT_MARGIN = 4;

export function updateFrost(sim, dt) {
  const [plant] = sim.plants;
  sim.maxHeight = Math.max(sim.maxHeight, plant.y);
  if (!sim.hasStarted) {
    return;
  }
  sim.frostSeconds += dt;
  const speed = START_SPEED + Math.min(TOP_EXTRA_SPEED, sim.frostSeconds * ACCELERATION);
  sim.frostHeight = Math.max(sim.frostHeight + speed * dt, plant.y - MAX_LEAD);
  freezeStem(sim, plant);

  if (plant.y > sim.grid.height - SUMMIT_MARGIN) {
    // A climb always ends through `lost`, even at the top. `reachedSummit` tells the two apart.
    sim.lost = true;
    sim.reachedSummit = true;
    sim.emit('won');
  } else if (plant.y < sim.frostHeight) {
    sim.lost = true;
    sim.emit('froze', plant);
  }
}

// The frozen part of a stem can no longer be pruned or chewed.
function freezeStem(sim, plant) {
  while (
    plant.frozenPoints + 1 < plant.points.length &&
    plant.points[plant.frozenPoints].y < sim.frostHeight
  ) {
    plant.frozenPoints++;
  }
  if (plant.frozenPoints >= VINE_STUB_POINTS) {
    plant.frozenLength = Math.max(plant.frozenLength, lengthAtPoint(plant, plant.frozenPoints));
  }
}

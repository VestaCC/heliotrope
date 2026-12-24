import { GLOWCAP_RANGE, SCORCH_RADIUS, Tile } from '../game/constants.js';
import { distanceBetween } from '../game/math.js';

const LOOK_AHEAD = 4.2;
const EYE_LOOK_AHEAD = 2.6;
const WORRY_DISTANCE = 3;
const CHASE_DISTANCE = 6;

// Turns caterpillars that come near the vine into butterflies.
export class CaterpillarHunter {
  constructor(sim, positions) {
    this.sim = sim;
    this.positions = positions;
    this.prey = null;
  }

  nextOrder(plant) {
    for (const caterpillar of this.sim.caterpillars) {
      const worry = caterpillar === this.prey ? CHASE_DISTANCE : WORRY_DISTANCE;
      if (!caterpillar.isAlive || distanceToVine(plant, caterpillar) > worry) {
        continue;
      }
      const position = this.#findHuntingSpot(plant, caterpillar);
      if (position) {
        this.prey = caterpillar;
        return { ...position, blaze: this.#shouldBlaze(plant, caterpillar, position) };
      }
    }
    this.prey = null;
    return null;
  }

  #findHuntingSpot(plant, caterpillar) {
    return this.positions.findBest(
      caterpillar,
      0.3,
      (position, away) =>
        Math.abs(away - 1.3) +
        (this.positions.wouldScorch(plant, position) ? 20 : 0) +
        distanceBetween(position, this.sim.sun) * 0.05,
    );
  }

  #shouldBlaze(plant, caterpillar, position) {
    return (
      distanceBetween(this.sim.sun, position) < 0.3 &&
      distanceBetween(position, caterpillar) < 2.2 &&
      !this.positions.wouldScorch(plant, position)
    );
  }
}

function distanceToVine(plant, caterpillar) {
  let shortest = Infinity;
  for (let i = 4; i < plant.points.length; i += 2) {
    shortest = Math.min(shortest, distanceBetween(plant.points[i], caterpillar));
  }
  return shortest;
}

// Burns brambles and opens day gates on the next stretch of the route.
export function clearTheWay(sim, positions, plant, points) {
  let along = 0;
  for (let i = 1; i < points.length && along < LOOK_AHEAD; i++) {
    along += distanceBetween(points[i - 1], points[i]);
    const cell = sim.grid.indexAt(points[i].x, points[i].y);
    const tile = sim.grid.tiles[cell];
    let order = null;
    if (tile === Tile.BRAMBLE) {
      order = burnBramble(sim, positions, plant, points[i - 1], cell);
    } else if (tile === Tile.GATE) {
      const beyondGate = points[Math.min(i + 1, points.length - 1)];
      order = openGate(sim, positions, plant, sim.grid.gateByCell.get(cell), along, beyondGate);
    }
    if (order) {
      return order;
    }
  }
  return null;
}

function burnBramble(sim, positions, plant, before, cell) {
  const { grid, sun } = sim;
  const bramble = grid.centerOf(cell);
  const position = positions.findBest(before, 0, (candidate) => {
    const { x, y } = candidate;
    const toBramble = distanceBetween(candidate, bramble);
    const toPlant = distanceBetween(candidate, plant);
    const isOutOfReach = toBramble > 1.7;
    const isTooHot = toPlant < SCORCH_RADIUS + 0.3 && grid.visibility(plant.x, plant.y, x, y) > 0;
    const isBlocked = grid.visibility(bramble.x, bramble.y, x, y, cell) < 0.6;
    return (
      (isOutOfReach ? 50 + toBramble : 0) +
      (isTooHot ? 30 : 0) +
      (isBlocked ? 100 : 0) +
      toPlant * 0.1
    );
  });
  return position && { ...position, blaze: distanceBetween(sun, position) < 0.4 };
}

function openGate(sim, positions, plant, gate, along, beyondGate) {
  if (gate.isNightGate || gate.isOpen) {
    return null;
  }
  const eye = sim.eyes.find((candidate) => candidate.gate === gate);
  const position = positions.findBest(
    eye,
    0.1,
    (candidate) =>
      distanceBetween(candidate, beyondGate) + (positions.canSee(plant, candidate, 0.001) ? 0 : 1),
  );
  if (position) {
    return along < EYE_LOOK_AHEAD ? position : null;
  }
  return lightEyeWithGlowcap(sim, positions, eye);
}

function lightEyeWithGlowcap(sim, positions, eye) {
  for (const glowcap of sim.glowcaps) {
    if (
      distanceBetween(glowcap, eye) <= GLOWCAP_RANGE - 0.6 &&
      positions.canSee(glowcap, eye, 0.6)
    ) {
      const position = positions.findBest(glowcap, 0.16, (_, away) => away);
      if (position) {
        return position;
      }
    }
  }
  return null;
}

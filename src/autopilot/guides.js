import { GLOWCAP_RANGE, SUN_RANGE, Tile } from '../game/constants.js';
import { distanceBetween, wrapAngle } from '../game/math.js';

const MAX_LEAD = 3.4;
const MIN_LEAD = 0.9;
const MAX_ANGLE_ERROR = 0.7;
const PUSH_DISTANCES = [1.2, 0.8, 1.8, 0.5, 2.6, 3.6, 5];

// Each guide returns where the sun should go to move a plant along its route,
// or null to stay put.
export function guideLightSeeker(sim, positions, plant, points, currentPosition) {
  return (
    pullThroughNightGate(sim, positions, plant, points) ??
    leadAlongRoute(positions, plant, points) ??
    pullTheRightWay(positions, plant, points) ??
    guideWithGlowcaps(sim, positions, plant, points, currentPosition)
  );
}

export function guideShadeSeeker(sim, positions, plant, points, currentPosition) {
  return (
    pushFromBehind(positions, plant, points) ??
    guideWithGlowcaps(sim, positions, plant, points, currentPosition)
  );
}

function leadAlongRoute(positions, plant, points) {
  const visible = findFurthestVisiblePoint(positions, plant, points);
  const isLastStep = points.length <= 2;
  const lead = visible ?? (isLastStep ? points.at(-1) : null);
  if (!lead) {
    return null;
  }
  const position = overshoot(positions, plant, lead);
  return positions.isLit(position) ? position : null;
}

function findFurthestVisiblePoint(positions, plant, points) {
  let furthest = null;
  let along = 0;
  for (let i = 1; i < points.length && !(furthest && along > 3.2); i++) {
    const from = points[i - 1];
    const to = points[i];
    const length = distanceBetween(from, to);
    for (const fraction of [0.5, 1]) {
      const point = {
        x: from.x + (to.x - from.x) * fraction,
        y: from.y + (to.y - from.y) * fraction,
      };
      const lead = along + length * fraction;
      const isTooClose = lead < MIN_LEAD && i < points.length - 1;
      if (
        !isTooClose &&
        (lead <= MAX_LEAD || !furthest) &&
        positions.isLit(point) &&
        distanceBetween(point, plant) <= 6 &&
        positions.isClearPath(plant, point)
      ) {
        furthest = point;
      }
    }
    along += length;
  }
  return furthest;
}

// Standing a little past the target lets the tip arrive at speed.
function overshoot(positions, plant, target) {
  const away = distanceBetween(plant, target) || 1;
  if (away >= 2.2) {
    return target;
  }
  for (const extra of [1, 0.6]) {
    const position = {
      x: target.x + ((target.x - plant.x) / away) * extra,
      y: target.y + ((target.y - plant.y) / away) * extra,
    };
    if (positions.isLit(position) && positions.isClearPath(plant, position)) {
      return position;
    }
  }
  return target;
}

function pullTheRightWay(positions, plant, points) {
  const target = points[Math.min(2, points.length - 1)];
  const wanted = Math.atan2(target.y - plant.y, target.x - plant.x);
  return positions.findBest(plant, 0.04, (position, away) => {
    const angle = Math.atan2(position.y - plant.y, position.x - plant.x);
    const error = Math.abs(wrapAngle(angle - wanted));
    return error > MAX_ANGLE_ERROR || away < 1.1 ? Infinity : error * 4 + away * 0.15;
  });
}

// A night gate is open only while its eye is dark, so the sun has to pull from
// beyond the gate, out of the eye's sight.
function pullThroughNightGate(sim, positions, plant, points) {
  const gatePoint = findNextGatePoint(sim, points);
  const gate = gatePoint && sim.grid.gateByCell.get(sim.grid.indexAt(gatePoint.x, gatePoint.y));
  if (!gate?.isNightGate) {
    return null;
  }
  const toGate = distanceBetween(plant, gatePoint) || 1;
  const directionX = (gatePoint.x - plant.x) / toGate;
  const directionY = (gatePoint.y - plant.y) / toGate;
  const wasOpen = gate.isOpen;
  gate.isOpen = true;
  const position = positions.findBest(plant, 0.06, (candidate, away) => {
    const alignment =
      ((candidate.x - plant.x) * directionX + (candidate.y - plant.y) * directionY) / away;
    if (
      alignment < 0.75 ||
      away < toGate + 0.4 ||
      shutsNightGate(sim, positions, candidate, points) ||
      !positions.isClearPath(plant, candidate)
    ) {
      return Infinity;
    }
    return away + (1 - alignment) * 10;
  });
  gate.isOpen = wasOpen;
  return position;
}

function findNextGatePoint(sim, points) {
  let along = 0;
  for (let i = 1; i < points.length && along < 6; i++) {
    along += distanceBetween(points[i - 1], points[i]);
    if (sim.grid.tiles[sim.grid.indexAt(points[i].x, points[i].y)] === Tile.GATE) {
      return points[i];
    }
  }
  return null;
}

function shutsNightGate(sim, positions, position, points) {
  const routeCells = points.map((point) => sim.grid.indexAt(point.x, point.y));
  return sim.eyes.some(
    (eye) =>
      eye.gate.isNightGate &&
      eye.gate.cells.some((cell) => routeCells.includes(cell)) &&
      distanceBetween(eye, position) < SUN_RANGE * 0.94 &&
      positions.canSee(eye, position, 0.2),
  );
}

function pushFromBehind(positions, plant, points) {
  const target = findPushTarget(positions, plant, points);
  const behind = Math.atan2(plant.y - target.y, plant.x - target.x);
  let best = null;
  let lowest = Infinity;
  for (const away of PUSH_DISTANCES) {
    for (let i = -10; i <= 10; i++) {
      const offset = i * 0.09;
      const position = {
        x: plant.x + Math.cos(behind + offset) * away,
        y: plant.y + Math.sin(behind + offset) * away,
      };
      const score = Math.abs(offset) * 3 + away * 0.12;
      if (score < lowest && positions.isLit(position) && positions.canSee(plant, position, 0.5)) {
        lowest = score;
        best = position;
      }
    }
  }
  return best;
}

function findPushTarget(positions, plant, points) {
  let target = points[Math.min(1, points.length - 1)];
  let along = 0;
  for (let i = 1; i < points.length && along < 2.6; i++) {
    along += distanceBetween(points[i - 1], points[i]);
    if (positions.isClearPath(plant, points[i])) {
      target = points[i];
    }
  }
  return target;
}

// Lights the glowcap closest to the route, directly or through a chain of others,
// then hides the sun so that the glowcap is the only light the tip can see.
function guideWithGlowcaps(sim, positions, plant, points, currentPosition) {
  const goal = findGlowcapOnRoute(sim, positions, plant, points);
  if (!goal) {
    return null;
  }
  if (goal.isLit) {
    const isHidden = sim.sun.isLit && !positions.isLit(currentPosition);
    return isHidden ? null : positions.findNearestDark(sim.sun);
  }
  const queue = [goal];
  for (const glowcap of queue) {
    const position = findLightingSpot(positions, plant, glowcap, goal);
    if (position) {
      return position;
    }
    for (const other of sim.glowcaps) {
      if (
        !queue.includes(other) &&
        distanceBetween(other, glowcap) < GLOWCAP_RANGE &&
        positions.canSee(other, glowcap, 0.5)
      ) {
        queue.push(other);
      }
    }
  }
  return null;
}

function findGlowcapOnRoute(sim, positions, plant, points) {
  let closest = null;
  let lowest = Infinity;
  for (const glowcap of sim.glowcaps) {
    if (
      glowcap.reachedBy === plant ||
      distanceBetween(glowcap, plant) > GLOWCAP_RANGE ||
      !positions.canSee(plant, glowcap, 0.4)
    ) {
      continue;
    }
    // Later points on the route count for slightly more.
    const score = Math.min(
      ...points.map((point, i) => distanceBetween(point, glowcap) * 2 - i * 0.05),
    );
    if (score < lowest) {
      lowest = score;
      closest = glowcap;
    }
  }
  return closest;
}

// Avoids spots where the sun itself would pull the tip harder than the glowcap does.
function findLightingSpot(positions, plant, glowcap, goal) {
  const glowcapPull = 0.75 * (1 - distanceBetween(goal, plant) / GLOWCAP_RANGE);
  return positions.findBest(glowcap, 0.14, (position, away) => {
    const isSeen = positions.canSee(plant, position, 0.001);
    const sunPull = isSeen ? Math.max(0, 1 - distanceBetween(position, plant) / SUN_RANGE) : 0;
    const penalty = sunPull > glowcapPull * 0.6 ? 40 + sunPull * 10 : sunPull;
    return away * 0.2 + penalty;
  });
}

import { VINE_POINT_SPACING, VINE_STUB_POINTS } from './constants.js';
import { clamp, distance, distanceBetween } from './math.js';

export function createPlant(kind, level, column, row) {
  const hangs = hangsFromCeiling(level.map, column, row);
  const direction = hangs ? -1 : 1;
  const x = column + 0.5;
  const y = row + 0.5 + direction * 0.1;
  const points = [];
  for (let i = VINE_STUB_POINTS - 1; i >= 0; i--) {
    points.push({ x, y: y - direction * i * VINE_POINT_SPACING });
  }
  return {
    kind,
    column,
    row,
    hangs,
    x,
    y,
    heading: (direction * Math.PI) / 2,
    seedHeading: (direction * Math.PI) / 2,
    points,
    length: 0,
    lengthAtLastPoint: 0,
    chimedLength: 0,
    sapBudget: level.sap,
    dewSap: 0,
    pickups: [],
    bud: null,
    hasBloomed: false,
    light: 0,
    lightSource: null,
    isDry: false,
    stunSeconds: 0,
    witherTarget: null,
    frozenPoints: 0,
    frozenLength: 0,
    wrongBudTime: -Infinity,
  };
}

function hangsFromCeiling(map, column, row) {
  const line = map.length - 1 - row;
  const hasFloor = map[line + 1]?.[column] === '#' || line + 1 >= map.length;
  const hasCeiling = line === 0 || map[line - 1][column] === '#';
  return !hasFloor && hasCeiling;
}

export function sapLeft(plant) {
  return Math.max(0, plant.sapBudget + plant.dewSap - plant.length);
}

// Length is measured along the stored points, so a tip that jostles in place uses no sap.
export function extendVine(sim, plant, x, y) {
  const lastPoint = plant.points.at(-1);
  const reach = distance(lastPoint.x, lastPoint.y, x, y);
  plant.x = x;
  plant.y = y;
  plant.length = plant.lengthAtLastPoint + reach;
  if (reach >= VINE_POINT_SPACING) {
    plant.points.push({ x, y });
    plant.lengthAtLastPoint += reach;
    sim.vineCells[sim.grid.indexAt(x, y)]++;
  }
}

export function shortenVine(sim, plant, amount, minimumLength) {
  const target = Math.max(minimumLength, plant.frozenLength, plant.length - amount);
  const removed = plant.length - target;
  if (removed <= 0) {
    return;
  }
  plant.length = target;
  pullTipBack(sim, plant, removed);
  if (plant.length <= 1e-6) {
    resetToStub(sim, plant);
  } else {
    plant.lengthAtLastPoint = Math.max(
      0,
      plant.length - distanceBetween(plant, plant.points.at(-1)),
    );
    faceAlongVine(plant);
  }
  plant.isDry = false;
  plant.chimedLength = Math.min(plant.chimedLength, Math.floor(plant.length));
  returnLostPickups(sim, plant);
}

function pullTipBack(sim, plant, amount) {
  let remaining = amount;
  while (remaining > 1e-9) {
    const lastPoint = plant.points.at(-1);
    const deltaX = plant.x - lastPoint.x;
    const deltaY = plant.y - lastPoint.y;
    const reach = Math.hypot(deltaX, deltaY);
    if (reach > remaining) {
      plant.x -= (deltaX / reach) * remaining;
      plant.y -= (deltaY / reach) * remaining;
      return;
    }
    remaining -= reach;
    plant.x = lastPoint.x;
    plant.y = lastPoint.y;
    if (plant.points.length <= VINE_STUB_POINTS) {
      return;
    }
    removeLastPoint(sim, plant);
  }
}

function removeLastPoint(sim, plant) {
  const point = plant.points.pop();
  sim.vineCells[sim.grid.indexAt(point.x, point.y)]--;
}

function resetToStub(sim, plant) {
  while (plant.points.length > VINE_STUB_POINTS) {
    removeLastPoint(sim, plant);
  }
  const lastPoint = plant.points.at(-1);
  plant.x = lastPoint.x;
  plant.y = lastPoint.y;
  plant.length = 0;
  plant.lengthAtLastPoint = 0;
  plant.heading = plant.seedHeading;
}

function faceAlongVine(plant) {
  const earlier = plant.points[Math.max(0, plant.points.length - 4)];
  const deltaX = plant.x - earlier.x;
  const deltaY = plant.y - earlier.y;
  if (Math.hypot(deltaX, deltaY) > 0.05) {
    plant.heading = Math.atan2(deltaY, deltaX);
  }
}

// Whatever the lost stretch had collected goes back where it was.
function returnLostPickups(sim, plant) {
  while (plant.pickups.length && plant.pickups.at(-1).length > plant.length) {
    const { item, sap } = plant.pickups.pop();
    if ('reachedBy' in item) {
      item.reachedBy = null;
      continue;
    }
    item.isTaken = false;
    plant.dewSap -= sap;
    sim.emit('returned', item);
  }
}

// Points are evenly spaced, so length can be estimated from the index.
export function lengthAtPoint(plant, index) {
  const grownPoints = plant.points.length - VINE_STUB_POINTS;
  if (grownPoints <= 0) {
    return 0;
  }
  return clamp((plant.length * (index - VINE_STUB_POINTS + 1)) / grownPoints, 0, plant.length);
}

// The woody base and any frozen stem are too tough to chew.
export function firstChewablePoint(plant) {
  return Math.max(VINE_STUB_POINTS, plant.frozenPoints) + 2;
}

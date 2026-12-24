import { BLAZE_RADIUS, BURNING_HEAT, CATERPILLAR_CHANGE_SECONDS, SIDES } from './constants.js';
import { brightestLight } from './light.js';
import { clamp, distanceBetween } from './math.js';
import { firstChewablePoint, lengthAtPoint } from './vine.js';

const CRAWL_SPEED = 1.7;
const BITE_REACH = 0.75;
const SECONDS_TO_BITE = 1.3;
const REST_SECONDS = 2.5;
const ACTIVE_HEIGHT = 14;
const UNREACHED = -1;

export function updateCaterpillars(sim, dt) {
  let distances = null;
  for (const caterpillar of sim.caterpillars) {
    freezeBelowFrost(sim, caterpillar);
    if (!caterpillar.isAlive || isTooFarAway(sim, caterpillar)) {
      continue;
    }
    if (reactToLight(sim, caterpillar, dt)) {
      continue;
    }
    caterpillar.lightExposure = Math.max(0, caterpillar.lightExposure - dt * 0.8);
    if (caterpillar.restSeconds > 0) {
      caterpillar.restSeconds -= dt;
      caterpillar.mode = 'rest';
    } else if (caterpillar.stepProgress < 1) {
      crawl(caterpillar, dt);
    } else if (!chewNearbyVine(sim, caterpillar, dt)) {
      distances ??= measureDistancesToVines(sim);
      chooseNextStep(sim, caterpillar, distances);
    }
  }
}

function freezeBelowFrost(sim, caterpillar) {
  if (sim.hasFrost && caterpillar.y < sim.frostHeight) {
    caterpillar.isAlive = false;
  }
}

function isTooFarAway(sim, caterpillar) {
  return sim.hasFrost && Math.abs(caterpillar.y - sim.plants[0].y) > ACTIVE_HEIGHT;
}

// Light makes a caterpillar curl up, and enough of it turns it into a butterfly.
// Returns whether it is lit.
function reactToLight(sim, caterpillar, dt) {
  const { sun, grid } = sim;
  const { brightness } = brightestLight(sim, caterpillar.x, caterpillar.y);
  const isInBlaze =
    sun.heat > BURNING_HEAT &&
    distanceBetween(caterpillar, sun) < BLAZE_RADIUS &&
    grid.visibility(caterpillar.x, caterpillar.y, sun.x, sun.y) > 0.3;
  if (brightness <= 0.03 && !isInBlaze) {
    return false;
  }
  caterpillar.mode = 'curl';
  caterpillar.chewSeconds = 0;
  caterpillar.lightExposure += dt * (isInBlaze ? 6 : clamp(brightness * 2.2, 0.2, 1.3));
  if (caterpillar.lightExposure >= CATERPILLAR_CHANGE_SECONDS) {
    caterpillar.isAlive = false;
    sim.butterflyCount++;
    sim.emit('becameButterfly', caterpillar);
  }
  return true;
}

function crawl(caterpillar, dt) {
  const { column, row, nextColumn, nextRow } = caterpillar;
  const progress = Math.min(1, caterpillar.stepProgress + dt * CRAWL_SPEED);
  caterpillar.mode = 'crawl';
  caterpillar.stepProgress = progress;
  caterpillar.x = column + (nextColumn - column) * progress + 0.5;
  caterpillar.y = row + (nextRow - row) * progress + 0.5;
  if (progress >= 1) {
    caterpillar.column = nextColumn;
    caterpillar.row = nextRow;
  }
}

function chewNearbyVine(sim, caterpillar, dt) {
  const bite = findBite(sim, caterpillar);
  if (!bite) {
    caterpillar.chewSeconds = 0;
    return false;
  }
  caterpillar.mode = 'chew';
  if (caterpillar.chewSeconds === 0) {
    sim.emit('startedChewing', caterpillar);
  }
  caterpillar.chewSeconds += dt;
  if (caterpillar.chewSeconds >= SECONDS_TO_BITE) {
    caterpillar.chewSeconds = 0;
    caterpillar.restSeconds = REST_SECONDS;
    bite.plant.witherTarget = Math.max(bite.plant.frozenLength, bite.length);
    sim.emit('bitThrough', caterpillar, { plant: bite.plant });
  }
  return true;
}

function findBite(sim, caterpillar) {
  let closest = BITE_REACH;
  let bite = null;
  for (const plant of sim.plants) {
    if (plant.hasBloomed || plant.witherTarget !== null) {
      continue;
    }
    for (let i = firstChewablePoint(plant); i < plant.points.length; i++) {
      const away = distanceBetween(plant.points[i], caterpillar);
      if (away < closest) {
        closest = away;
        bite = { plant, length: lengthAtPoint(plant, i) };
      }
    }
  }
  return bite;
}

function chooseNextStep(sim, caterpillar, distances) {
  const { grid } = sim;
  const here = distances[grid.indexOf(caterpillar.column, caterpillar.row)];
  let shortest = here > 0 ? here : Infinity;
  caterpillar.mode = 'idle';
  for (const [deltaColumn, deltaRow] of SIDES) {
    const column = caterpillar.column + deltaColumn;
    const row = caterpillar.row + deltaRow;
    if (!grid.isInside(column, row)) {
      continue;
    }
    const steps = distances[grid.indexOf(column, row)];
    if (steps !== UNREACHED && steps < shortest) {
      shortest = steps;
      caterpillar.nextColumn = column;
      caterpillar.nextRow = row;
      caterpillar.stepProgress = 0;
      caterpillar.mode = 'crawl';
    }
  }
}

// Breadth-first steps from every living vine to every cell a caterpillar can crawl on.
function measureDistancesToVines(sim) {
  const { grid } = sim;
  const distances = new Int32Array(grid.width * grid.height).fill(UNREACHED);
  const queue = [];
  for (const plant of sim.plants) {
    if (plant.hasBloomed) {
      continue;
    }
    for (let i = firstChewablePoint(plant); i < plant.points.length; i++) {
      const cell = grid.indexAt(plant.points[i].x, plant.points[i].y);
      if (distances[cell] === UNREACHED) {
        distances[cell] = 0;
        queue.push(cell);
      }
    }
  }
  for (const cell of queue) {
    for (const [deltaColumn, deltaRow] of SIDES) {
      const column = grid.columnOf(cell) + deltaColumn;
      const row = grid.rowOf(cell) + deltaRow;
      const neighbor = grid.indexOf(column, row);
      if (canCrawlOn(sim, column, row) && distances[neighbor] === UNREACHED) {
        distances[neighbor] = distances[cell] + 1;
        queue.push(neighbor);
      }
    }
  }
  return distances;
}

function canCrawlOn({ grid, vineCells }, column, row) {
  if (grid.isSolid(column, row)) {
    return false;
  }
  if (vineCells[grid.indexOf(column, row)] > 0) {
    return true;
  }
  for (let deltaRow = -1; deltaRow <= 1; deltaRow++) {
    for (let deltaColumn = -1; deltaColumn <= 1; deltaColumn++) {
      if (grid.isSolid(column + deltaColumn, row + deltaRow)) {
        return true;
      }
    }
  }
  return false;
}

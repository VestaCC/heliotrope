import {
  BUD_PULL_RADIUS,
  BURNING_HEAT,
  MINIMUM_LIGHT,
  PlantKind,
  SAP_PER_DEWDROP,
  SCORCH_RADIUS,
  Tile,
} from './constants.js';
import { pushOutOfWalls } from './collision.js';
import { brightestLight } from './light.js';
import { clamp, distance, distanceBetween, wrapAngle } from './math.js';
import { extendVine, sapLeft, shortenVine } from './vine.js';

const PRUNE_SPEED = 8;
const WITHER_SPEED = 15;
const SCORCH_SPEED = 7;
const PICKUP_RADIUS = 0.6;
const BUD_RADIUS = 0.55;
const WRONG_BUD_RADIUS = 0.7;
const BLIGHT_WITHER_LENGTH = 3;

export function updatePlants(sim, input, dt) {
  sim.pruneTarget = findNearestPlant(sim, sim.sun.x, sim.sun.y);
  for (const plant of sim.plants) {
    if (!plant.hasBloomed) {
      updatePlant(sim, plant, input, dt);
    }
  }
}

function findNearestPlant(sim, x, y) {
  let nearest = null;
  let shortest = Infinity;
  for (const plant of sim.plants) {
    if (plant.hasBloomed) {
      continue;
    }
    // The head start makes a tip win over another plant's stem.
    let away = distance(x, y, plant.x, plant.y) - 0.5;
    for (let i = 0; i < plant.points.length; i += 4) {
      away = Math.min(away, distance(x, y, plant.points[i].x, plant.points[i].y));
    }
    if (away < shortest) {
      shortest = away;
      nearest = plant;
    }
  }
  return nearest;
}

function updatePlant(sim, plant, input, dt) {
  plant.stunSeconds = Math.max(0, plant.stunSeconds - dt);
  if (plant.witherTarget !== null) {
    wither(sim, plant, dt);
    return;
  }
  if (input.prune) {
    plant.light = 0;
    if (plant === sim.pruneTarget && plant.length > 0) {
      sim.hasStarted = true;
      shortenVine(sim, plant, PRUNE_SPEED * dt, 0);
    }
    return;
  }
  if (isScorched(sim, plant)) {
    scorch(sim, plant, dt);
    return;
  }
  const light = sensedLight(sim, plant);
  plant.light = light.brightness;
  plant.lightSource = light.source;
  if (light.brightness > MINIMUM_LIGHT && plant.stunSeconds <= 0) {
    grow(sim, plant, light, dt);
  }
}

function wither(sim, plant, dt) {
  shortenVine(sim, plant, WITHER_SPEED * dt, plant.witherTarget);
  if (plant.length <= Math.max(plant.witherTarget, plant.frozenLength) + 1e-6) {
    plant.witherTarget = null;
    plant.stunSeconds = 0.35;
  }
}

function isScorched({ sun, grid }, plant) {
  return (
    sun.heat > BURNING_HEAT &&
    sun.isLit &&
    plant.length > 0.3 &&
    distanceBetween(plant, sun) < SCORCH_RADIUS &&
    grid.visibility(plant.x, plant.y, sun.x, sun.y) > 0.3
  );
}

function scorch(sim, plant, dt) {
  if (plant.stunSeconds <= 0) {
    sim.emit('scorched', plant, { plant });
  }
  plant.stunSeconds = 0.3;
  plant.light = 0;
  shortenVine(sim, plant, SCORCH_SPEED * dt, 0.3);
}

// Close to its own bud a tip needs no light and heads straight for it.
function sensedLight(sim, plant) {
  const light = brightestLight(sim, plant.x, plant.y, plant);
  const { bud } = plant;
  if (
    bud &&
    plant.stunSeconds <= 0 &&
    distanceBetween(plant, bud) < BUD_PULL_RADIUS &&
    sim.grid.visibility(plant.x, plant.y, bud.x, bud.y) > 0.5
  ) {
    return { brightness: Math.max(0.5, light.brightness), x: bud.x, y: bud.y, source: 'bud' };
  }
  return light;
}

function grow(sim, plant, light, dt) {
  const sap = sapLeft(plant);
  if (sap <= 1e-3) {
    if (!plant.isDry) {
      plant.isDry = true;
      sim.emit('ranDry', plant, { plant });
    }
    return;
  }
  const step = Math.min(steer(plant, light, dt) * dt, sap);
  if (step <= 0 || !moveTip(sim, plant, step, dt)) {
    return;
  }
  sim.hasStarted = true;
  plant.isDry = false;
  if (plant.length >= plant.chimedLength + 1) {
    plant.chimedLength = Math.floor(plant.length);
    sim.emit('grew', plant, { plant });
  }
  touchSurroundings(sim, plant);
}

// Turns the tip toward its goal and returns how fast it may grow.
function steer(plant, light, dt) {
  const deltaX = light.x - plant.x;
  const deltaY = light.y - plant.y;
  const away = Math.hypot(deltaX, deltaY);
  const isFleeing = plant.kind === PlantKind.SHADE_SEEKER && light.source !== 'bud';
  const isSettling = plant.kind === PlantKind.LIGHT_SEEKER && light.source !== 'bud';
  const pull = isSettling ? clamp((away - 0.3) / 0.9, 0, 1) : 1;
  if (away < 1e-4 || pull <= 0) {
    return 0;
  }
  const wanted = isFleeing ? Math.atan2(-deltaY, -deltaX) : Math.atan2(deltaY, deltaX);
  const maxTurn = (4.2 + 5 * light.brightness) * dt;
  const turn = clamp(wrapAngle(wanted - plant.heading), -maxTurn, maxTurn);
  plant.heading = wrapAngle(plant.heading + turn);

  const alignment = Math.max(0, Math.cos(wrapAngle(wanted - plant.heading)));
  return (1.5 + 3 * light.brightness) * pull * (0.12 + 0.88 * alignment);
}

function moveTip(sim, plant, step, dt) {
  const target = pushOutOfWalls(
    sim.grid,
    plant.x + Math.cos(plant.heading) * step,
    plant.y + Math.sin(plant.heading) * step,
  );
  let deltaX = target.x - plant.x;
  let deltaY = target.y - plant.y;
  const pushed = Math.hypot(deltaX, deltaY);
  if (pushed < step * 0.12) {
    return false;
  }
  if (pushed > step) {
    deltaX *= step / pushed;
    deltaY *= step / pushed;
    target.x = plant.x + deltaX;
    target.y = plant.y + deltaY;
  } else if (pushed < step * 0.9) {
    leanAlongWall(plant, Math.atan2(deltaY, deltaX), dt);
  }
  extendVine(sim, plant, target.x, target.y);
  return true;
}

function leanAlongWall(plant, slideAngle, dt) {
  const turn = clamp(wrapAngle(slideAngle - plant.heading), -2 * dt, 2 * dt);
  plant.heading = wrapAngle(plant.heading + turn);
}

function touchSurroundings(sim, plant) {
  collectItems(sim, plant);
  if (isTouchingBlight(sim.grid, plant)) {
    plant.witherTarget = Math.max(0, plant.length - BLIGHT_WITHER_LENGTH);
    sim.emit('blighted', plant, { plant });
    return;
  }
  noticeWrongBuds(sim, plant);
  if (plant.bud && !plant.bud.isOpen && distanceBetween(plant, plant.bud) < BUD_RADIUS) {
    bloom(sim, plant);
  }
}

function collectItems(sim, plant) {
  const isNear = (item) => distanceBetween(item, plant) < PICKUP_RADIUS;
  for (const dewdrop of sim.dewdrops) {
    if (!dewdrop.isTaken && isNear(dewdrop)) {
      const sap = sim.level.sapPerDew ?? SAP_PER_DEWDROP;
      dewdrop.isTaken = true;
      plant.dewSap += sap;
      plant.pickups.push({ length: plant.length, item: dewdrop, sap });
      sim.emit('drankDew', dewdrop, { plant });
    }
  }
  for (const grain of sim.pollen) {
    if (!grain.isTaken && isNear(grain)) {
      grain.isTaken = true;
      plant.pickups.push({ length: plant.length, item: grain, sap: 0 });
      sim.emit('gatheredPollen', grain, { plant, count: sim.pollenCount });
    }
  }
  if (plant.kind !== PlantKind.LIGHT_SEEKER) {
    return;
  }
  for (const glowcap of sim.glowcaps) {
    if (!glowcap.reachedBy && isNear(glowcap)) {
      glowcap.reachedBy = plant;
      plant.pickups.push({ length: plant.length, item: glowcap, sap: 0 });
      sim.emit('reachedGlowcap', glowcap, { plant });
    }
  }
}

// Only the middle of a blighted tile bites, so a graze is forgiven.
function isTouchingBlight(grid, plant) {
  const column = Math.floor(plant.x);
  const row = Math.floor(plant.y);
  const isInMiddle = (offset) => offset > 0.12 && offset < 0.88;
  return (
    grid.tileAt(column, row) === Tile.BLIGHT &&
    isInMiddle(plant.x - column) &&
    isInMiddle(plant.y - row)
  );
}

function noticeWrongBuds(sim, plant) {
  for (const bud of sim.buds) {
    const isWrong = bud.kind !== plant.kind && !bud.isOpen;
    const isNews = sim.time - plant.wrongBudTime > 4;
    if (isWrong && isNews && distanceBetween(plant, bud) < WRONG_BUD_RADIUS) {
      plant.wrongBudTime = sim.time;
      sim.emit('touchedWrongBud', bud);
    }
  }
}

function bloom(sim, plant) {
  const { bud } = plant;
  bud.isOpen = true;
  plant.hasBloomed = true;
  plant.x = bud.x;
  plant.y = bud.y;
  plant.points.push({ x: bud.x, y: bud.y });
  sim.vineCells[sim.grid.indexAt(bud.x, bud.y)]++;
  sim.emit('bloomed', bud, { plant });
}

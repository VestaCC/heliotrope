import { clamp } from './math.js';

const EDGE_MARGIN = 0.12;
const MAX_SPEED = 26;
const HEAT_UP_SECONDS = 0.25;
const COOL_DOWN_SECONDS = 0.2;

export function createSun(x, y) {
  return { x, y, targetX: x, targetY: y, isLit: true, heat: 0 };
}

export function updateSun(sim, input, dt) {
  followInput(sim, input, dt);
  updateLitState(sim);
  updateHeat(sim, input.blaze, dt);
}

export function coolSun(sun, dt) {
  sun.heat = Math.max(0, sun.heat - dt / COOL_DOWN_SECONDS);
}

function followInput(sim, input, dt) {
  const { sun, grid } = sim;
  const lowest = sim.hasFrost ? Math.max(EDGE_MARGIN, sim.frostHeight) : EDGE_MARGIN;
  const wantedX = Number.isFinite(input.x) ? input.x : sun.targetX;
  const wantedY = Number.isFinite(input.y) ? input.y : sun.targetY;
  sun.targetX = clamp(wantedX, EDGE_MARGIN, grid.width - EDGE_MARGIN);
  sun.targetY = clamp(wantedY, lowest, grid.height - EDGE_MARGIN);

  const deltaX = sun.targetX - sun.x;
  const deltaY = sun.targetY - sun.y;
  const away = Math.hypot(deltaX, deltaY);
  if (away > 1e-5) {
    const travel = Math.min(away, Math.max(away * 14, 3) * dt, MAX_SPEED * dt);
    sun.x += (deltaX / away) * travel;
    sun.y += (deltaY / away) * travel;
  }
}

function updateLitState(sim) {
  const { sun, grid } = sim;
  const column = Math.floor(sun.x);
  const row = Math.floor(sun.y);
  sun.isLit = !grid.isSolid(column, row) && !grid.isGloomy(column, row);
}

function updateHeat(sim, wantsBlaze, dt) {
  const { sun } = sim;
  const isBlazing = wantsBlaze && sun.isLit && !sim.won;
  if (!isBlazing) {
    coolSun(sun, dt);
    return;
  }
  sun.heat = Math.min(1, sun.heat + dt / HEAT_UP_SECONDS);
}

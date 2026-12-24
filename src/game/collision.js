import { TIP_RADIUS } from './constants.js';
import { clamp } from './math.js';

const MAX_PASSES = 3;

// Moves a tip out of any wall it overlaps, which lets it slide along surfaces.
export function pushOutOfWalls(grid, x, y) {
  const tip = { x, y };
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    if (!resolveOverlaps(grid, tip)) {
      break;
    }
  }
  return tip;
}

function resolveOverlaps(grid, tip) {
  let hasOverlap = false;
  const centerColumn = Math.floor(tip.x);
  const centerRow = Math.floor(tip.y);
  for (let row = centerRow - 1; row <= centerRow + 1; row++) {
    for (let column = centerColumn - 1; column <= centerColumn + 1; column++) {
      if (grid.isSolid(column, row) && pushOutOfCell(grid, tip, column, row)) {
        hasOverlap = true;
      }
    }
  }
  return hasOverlap;
}

function pushOutOfCell(grid, tip, column, row) {
  const nearestX = clamp(tip.x, column, column + 1);
  const nearestY = clamp(tip.y, row, row + 1);
  const deltaX = tip.x - nearestX;
  const deltaY = tip.y - nearestY;
  const gap = Math.hypot(deltaX, deltaY);
  if (gap >= TIP_RADIUS) {
    return false;
  }
  if (gap > 1e-6) {
    tip.x = nearestX + (deltaX / gap) * TIP_RADIUS;
    tip.y = nearestY + (deltaY / gap) * TIP_RADIUS;
  } else {
    leaveThroughNearestFace(grid, tip, column, row);
  }
  return true;
}

function leaveThroughNearestFace(grid, tip, column, row) {
  const exits = [
    { x: -1, y: 0, depth: tip.x - column },
    { x: 1, y: 0, depth: column + 1 - tip.x },
    { x: 0, y: -1, depth: tip.y - row },
    { x: 0, y: 1, depth: row + 1 - tip.y },
  ];
  const [nearest] = exits
    .filter((exit) => !grid.isSolid(column + exit.x, row + exit.y))
    .sort((a, b) => a.depth - b.depth);
  if (nearest) {
    tip.x += nearest.x * (nearest.depth + TIP_RADIUS);
    tip.y += nearest.y * (nearest.depth + TIP_RADIUS);
  }
}

import { Tile } from '../game/constants.js';
import { InputMode } from './input-mode.js';

const SECONDS_BETWEEN_CHECKS = 0.4;
const PRUNE_HOW_TO = {
  [InputMode.MOUSE]: 'hold the right button',
  [InputMode.KEYBOARD]: 'hold Shift',
  [InputMode.TOUCH]: 'hold Prune',
};
const BLAZE_HOW_TO = {
  [InputMode.MOUSE]: 'Hold the left button',
  [InputMode.KEYBOARD]: 'Hold Space',
  [InputMode.TOUCH]: 'Hold Blaze',
};

// Explains things that go wrong, at the moment they do.
const EVENT_HINTS = {
  ranDry: (mode) => `Out of sap. To pull back, ${PRUNE_HOW_TO[mode]}.`,
  scorched: () => 'Too close! A blaze burns soft tips.',
  blighted: () => 'Blight. That stretch withered.',
  bitThrough: () => 'Bitten through! Shine on caterpillars to stop them.',
  touchedWrongBud: () => 'That bud belongs to the other plant.',
};

const OBSTACLE_HINTS = {
  brambles: (mode) => `Brambles! ${BLAZE_HOW_TO[mode]} close to them to burn through.`,
  gate: () => 'A petal door. Shine on its eye and it opens for a moment.',
  blight: () => 'Blight ahead. It withers any tip that touches it.',
  caterpillar: () => 'A caterpillar. Hold your light on it before it bites.',
};
const OBSTACLE_TILES = {
  [Tile.BRAMBLE]: 'brambles',
  [Tile.GATE]: 'gate',
  [Tile.BLIGHT]: 'blight',
};

export const CLIMB_HINT = 'Climb! The frost never stops. Drink dew to keep growing.';

// Some hints have one version for touch and one for everything else.
export function getLevelHint(hint, mode) {
  if (typeof hint === 'string') {
    return hint;
  }
  return mode === InputMode.TOUCH ? hint.touch : hint.mouse;
}

export function getEventHint(eventType, mode) {
  return EVENT_HINTS[eventType]?.(mode) ?? null;
}

// Explains each kind of obstacle the first time one comes near.
export class ObstacleGuide {
  constructor() {
    this.introduced = new Set();
    this.secondsUntilCheck = 0;
  }

  // Returns a hint, or null when there is nothing new.
  update(dt, sim, mode) {
    this.secondsUntilCheck -= dt;
    if (this.secondsUntilCheck > 0) {
      return null;
    }
    this.secondsUntilCheck = SECONDS_BETWEEN_CHECKS;
    const obstacle = findObstaclesAhead(sim).find((name) => !this.introduced.has(name));
    if (!obstacle) {
      return null;
    }
    this.introduced.add(obstacle);
    return OBSTACLE_HINTS[obstacle](mode);
  }
}

function findObstaclesAhead({ grid, plants, caterpillars }) {
  const [plant] = plants;
  const firstRow = Math.floor(plant.y);
  const lastRow = Math.min(grid.height - 1, firstRow + 5);
  const nearbyTiles = grid.tiles.subarray(grid.indexOf(0, firstRow), grid.indexOf(0, lastRow + 1));
  const obstacles = [...nearbyTiles].map((tile) => OBSTACLE_TILES[tile]).filter(Boolean);
  const isNear = ({ isAlive, y }) => isAlive && y > plant.y - 4 && y < plant.y + 6;
  if (caterpillars.some(isNear)) {
    obstacles.push('caterpillar');
  }
  return obstacles;
}

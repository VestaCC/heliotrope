import { PlantKind, Tile } from './constants.js';
import { Grid } from './grid.js';
import { createPlant } from './vine.js';

const TILE_SYMBOLS = { '#': Tile.ROCK, '%': Tile.BRAMBLE, x: Tile.BLIGHT };
const GATE_LETTERS = 'ABC';

const PLACEABLES = {
  S: ({ board, level, column, row }) =>
    board.plants.push(createPlant(PlantKind.LIGHT_SEEKER, level, column, row)),
  M: ({ board, level, column, row }) =>
    board.plants.push(createPlant(PlantKind.SHADE_SEEKER, level, column, row)),
  F: ({ board, position }) =>
    board.buds.push({ ...position, kind: PlantKind.LIGHT_SEEKER, isOpen: false }),
  N: ({ board, position }) =>
    board.buds.push({ ...position, kind: PlantKind.SHADE_SEEKER, isOpen: false }),
  o: ({ board, position }) => board.dewdrops.push({ ...position, isTaken: false }),
  '*': ({ board, position }) => board.pollen.push({ ...position, isTaken: false }),
  g: ({ board, position, column, row }) =>
    board.glowcaps.push(createGlowcap(position, column, row)),
  w: ({ board, position, column, row }) =>
    board.caterpillars.push(createCaterpillar(position, column, row)),
};

// Turns a level's text map into a grid and the lists of things that live on it.
export function parseLevel(level) {
  const height = level.map.length;
  const width = level.map[0].length;
  const board = {
    grid: new Grid(width, height),
    plants: [],
    buds: [],
    dewdrops: [],
    pollen: [],
    glowcaps: [],
    caterpillars: [],
    gates: [],
    eyes: [],
  };

  level.map.forEach((line, lineNumber) => {
    if (line.length !== width) {
      throw new Error(`"${level.name}" line ${lineNumber} should be ${width} wide`);
    }
    const row = height - 1 - lineNumber;
    [...line].forEach((symbol, column) => placeSymbol(board, level, symbol, column, row));
  });

  markGloom(board.grid, level.gloom ?? []);
  for (const plant of board.plants) {
    plant.bud = board.buds.find((bud) => bud.kind === plant.kind) ?? null;
  }
  for (const eye of board.eyes) {
    eye.gate = board.gates.find((gate) => gate.id === eye.gateId);
  }
  return board;
}

function placeSymbol(board, level, symbol, column, row) {
  const position = { x: column + 0.5, y: row + 0.5 };
  if (symbol === '.') {
    return;
  }
  if (symbol in TILE_SYMBOLS) {
    board.grid.tiles[board.grid.indexOf(column, row)] = TILE_SYMBOLS[symbol];
  } else if (/[A-Ca-c]/.test(symbol)) {
    placeGate(board, level, symbol, column, row);
  } else if (/[1-3]/.test(symbol)) {
    board.eyes.push(createEye(level, position, Number(symbol), row));
  } else if (symbol in PLACEABLES) {
    PLACEABLES[symbol]({ board, level, position, column, row });
  } else {
    throw new Error(`"${level.name}" has an unknown symbol "${symbol}"`);
  }
}

function placeGate(board, level, symbol, column, row) {
  const { grid, gates } = board;
  const color = GATE_LETTERS.indexOf(symbol.toUpperCase()) + 1;
  const id = makeGateId(level, color, row);
  let gate = gates.find((candidate) => candidate.id === id);
  if (!gate) {
    const isNightGate = symbol !== symbol.toUpperCase();
    gate = { id, color, isNightGate, cells: [], isOpen: false, secondsLeft: 0 };
    gates.push(gate);
  }
  const cell = grid.indexOf(column, row);
  gate.cells.push(cell);
  grid.tiles[cell] = Tile.GATE;
  grid.gateByCell.set(cell, gate);
}

// The tower reuses gate letters, so there every ledge is its own gate,
// opened by the eye two rows below it.
function makeGateId(level, color, row) {
  return level.hasFrost ? `${color}@${row}` : color;
}

function createEye(level, position, color, row) {
  return { ...position, color, gateId: makeGateId(level, color, row + 2), isLit: false };
}

function createGlowcap(position, column, row) {
  return { ...position, column, row, charge: 0, isLit: false, chainLength: 0, reachedBy: null };
}

function createCaterpillar(position, column, row) {
  return {
    ...position,
    column,
    row,
    nextColumn: column,
    nextRow: row,
    stepProgress: 1,
    mode: 'crawl',
    lightExposure: 0,
    chewSeconds: 0,
    restSeconds: 0,
    isAlive: true,
  };
}

function markGloom(grid, areas) {
  for (const [firstColumn, firstLine, lastColumn, lastLine] of areas) {
    for (let line = firstLine; line <= lastLine; line++) {
      for (let column = firstColumn; column <= lastColumn; column++) {
        grid.gloom[grid.indexOf(column, grid.height - 1 - line)] = 1;
      }
    }
  }
}

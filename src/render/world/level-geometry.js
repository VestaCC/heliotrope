import * as THREE from 'three';
import { TILE_VARIANTS } from '../art/tile-atlas.js';
import { hash } from '../hash.js';

const FRONT_DEPTH = 0.5;
const BACK_DEPTH = -1.6;
const WINDOW_DEPTH = 0.6;
const MULLION_DEPTH = BACK_DEPTH - 0.35;
const MULLION_WIDTH = 0.05;
const WINDOW_SPACING = 5;
const MARGIN_X = 16;
const MARGIN_Y = 9;
const FULL_FACE = [0, 0, 1, 0, 1, 1, 0, 1];
const NO_OPEN_EDGES = [0, 0, 0, 0];
const FACING_CAMERA = [0, 0, 1];

// The four sides of a block between a near and a far depth, facing away from the block.
const BLOCK_SIDES = [
  {
    direction: [0, 1],
    corners: (x, y, near, far) => [
      [x, y + 1, near],
      [x + 1, y + 1, near],
      [x + 1, y + 1, far],
      [x, y + 1, far],
    ],
    texture: (depth) => [0, 0, 1, 0, 1, depth, 0, depth],
  },
  {
    direction: [0, -1],
    corners: (x, y, near, far) => [
      [x, y, far],
      [x + 1, y, far],
      [x + 1, y, near],
      [x, y, near],
    ],
    texture: (depth) => [0, depth, 1, depth, 1, 0, 0, 0],
  },
  {
    direction: [1, 0],
    corners: (x, y, near, far) => [
      [x + 1, y, near],
      [x + 1, y, far],
      [x + 1, y + 1, far],
      [x + 1, y + 1, near],
    ],
    texture: (depth) => [0, 0, depth, 0, depth, 1, 0, 1],
  },
  {
    direction: [-1, 0],
    corners: (x, y, near, far) => [
      [x, y, far],
      [x, y, near],
      [x, y + 1, near],
      [x, y + 1, far],
    ],
    texture: (depth) => [depth, 0, 0, 0, 0, 1, depth, 1],
  },
];

// Builds all stone and walls of a level as one mesh.
export function createLevelGeometry(grid) {
  const quads = new QuadList();
  for (let row = -MARGIN_Y; row < grid.height + MARGIN_Y; row++) {
    for (let column = -MARGIN_X; column < grid.width + MARGIN_X; column++) {
      const tile = Math.floor(hash(column + 9, row + 4) * TILE_VARIANTS);
      if (grid.isRock(column, row)) {
        addRock(quads, grid, column, row, tile);
      } else if (isWindow(grid, column, row)) {
        addWindow(quads, grid, column, row, tile);
      } else {
        addBackWall(quads, column, row, tile);
      }
    }
  }
  return quads.toGeometry();
}

// Plain stone further out than any screen can show.
export function createOuterRock(grid) {
  const { width, height } = grid;
  const bands = [
    { x: -MARGIN_X - 40, y: height / 2, width: 80, height: height + 160 },
    { x: width + MARGIN_X + 40, y: height / 2, width: 80, height: height + 160 },
    { x: width / 2, y: -MARGIN_Y - 40, width: width + 160, height: 80 },
    { x: width / 2, y: height + MARGIN_Y + 40, width: width + 160, height: 80 },
  ];
  return bands.map((band) =>
    new THREE.PlaneGeometry(band.width, band.height).translate(band.x, band.y, FRONT_DEPTH),
  );
}

class QuadList {
  constructor() {
    this.attributes = {
      position: { size: 3, values: [] },
      normal: { size: 3, values: [] },
      uv: { size: 2, values: [] },
      aOpenEdges: { size: 4, values: [] },
      aTile: { size: 1, values: [] },
      aSoftness: { size: 1, values: [] },
      aIsBackWall: { size: 1, values: [] },
    };
    this.indices = [];
  }

  // `isSoft` faces lie inside the stone, so light fades into them instead of stopping.
  add({ corners, normal, texture, tile, isSoft = false, isBackWall = false, openEdges }) {
    const { attributes } = this;
    const first = attributes.position.values.length / 3;
    attributes.uv.values.push(...texture);
    for (const corner of corners) {
      attributes.position.values.push(...corner);
      attributes.normal.values.push(...normal);
      attributes.aOpenEdges.values.push(...(openEdges ?? NO_OPEN_EDGES));
      attributes.aTile.values.push(tile);
      attributes.aSoftness.values.push(Number(isSoft));
      attributes.aIsBackWall.values.push(Number(isBackWall));
    }
    this.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  toGeometry() {
    const geometry = new THREE.BufferGeometry();
    for (const [name, { size, values }] of Object.entries(this.attributes)) {
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, size));
    }
    geometry.setIndex(this.indices);
    return geometry;
  }
}

function faceCorners(left, bottom, right, top, depth) {
  return [
    [left, bottom, depth],
    [right, bottom, depth],
    [right, top, depth],
    [left, top, depth],
  ];
}

// Blocks stick out by slightly different amounts, which breaks up flat surfaces.
function rockFront(column, row) {
  return FRONT_DEPTH + Math.floor(hash(column * 3 + 1, row * 7 + 2) * 4) * 0.055;
}

function addRock(quads, grid, column, row, tile) {
  const front = rockFront(column, row);
  const isOpen = (deltaColumn, deltaRow) => !grid.isRock(column + deltaColumn, row + deltaRow);
  quads.add({
    corners: faceCorners(column, row, column + 1, row + 1, front),
    normal: FACING_CAMERA,
    texture: FULL_FACE,
    tile,
    isSoft: true,
    openEdges: [isOpen(0, 1), isOpen(0, -1), isOpen(-1, 0), isOpen(1, 0)].map(Number),
  });
  for (const { direction, corners, texture } of BLOCK_SIDES) {
    const [deltaColumn, deltaRow] = direction;
    const isExposed = isOpen(deltaColumn, deltaRow);
    const far = isExposed ? BACK_DEPTH : rockFront(column + deltaColumn, row + deltaRow);
    if (far < front) {
      quads.add({
        corners: corners(column, row, front, far),
        normal: [deltaColumn, deltaRow, 0],
        texture: texture(isExposed ? FRONT_DEPTH - BACK_DEPTH : front - far),
        tile,
        isSoft: !isExposed,
      });
    }
  }
}

function addBackWall(quads, column, row, tile) {
  quads.add({
    corners: faceCorners(column, row, column + 1, row + 1, BACK_DEPTH),
    normal: FACING_CAMERA,
    texture: FULL_FACE,
    tile,
    isBackWall: true,
  });
}

// Windows are two wide and three high, on a loose grid, wherever the wall is free.
function isWindow(grid, column, row) {
  const left = Math.floor((column - 1) / WINDOW_SPACING) * WINDOW_SPACING + 2;
  const bottom = Math.floor((row - 1) / WINDOW_SPACING) * WINDOW_SPACING + 2;
  const isInFrame = column >= left && column <= left + 1 && row >= bottom && row <= bottom + 2;
  if (!isInFrame || hash(left, bottom) < 0.22) {
    return false;
  }
  for (let j = bottom; j <= bottom + 2; j++) {
    for (let i = left; i <= left + 1; i++) {
      if (grid.isRock(i, j)) {
        return false;
      }
    }
  }
  return true;
}

function addWindow(quads, grid, column, row, tile) {
  const hasWindow = (deltaColumn, deltaRow) => isWindow(grid, column + deltaColumn, row + deltaRow);
  const add = (corners, normal, texture) =>
    quads.add({ corners, normal, texture, tile, isBackWall: true });

  for (const { direction, corners, texture } of BLOCK_SIDES) {
    const [deltaColumn, deltaRow] = direction;
    if (!hasWindow(deltaColumn, deltaRow)) {
      // Seen from inside the opening, so the corners run the other way round.
      const inside = corners(column, row, BACK_DEPTH, BACK_DEPTH - WINDOW_DEPTH);
      add(inside.reverse(), [-deltaColumn, -deltaRow, 0], reversePairs(texture(WINDOW_DEPTH)));
    }
  }

  const thickness = MULLION_WIDTH * 2;
  if (hasWindow(1, 0) && !hasWindow(-1, 0)) {
    const middle = column + 1;
    add(
      faceCorners(middle - MULLION_WIDTH, row, middle + MULLION_WIDTH, row + 1, MULLION_DEPTH),
      FACING_CAMERA,
      [0, 0, thickness, 0, thickness, 1, 0, 1],
    );
  }
  if (hasWindow(0, 1)) {
    const middle = row + 1;
    add(
      faceCorners(
        column,
        middle - MULLION_WIDTH,
        column + 1,
        middle + MULLION_WIDTH,
        MULLION_DEPTH,
      ),
      FACING_CAMERA,
      [0, 0, 1, 0, 1, thickness, 0, thickness],
    );
  }
}

function reversePairs(values) {
  const pairs = [];
  for (let i = values.length - 2; i >= 0; i -= 2) {
    pairs.push(values[i], values[i + 1]);
  }
  return pairs;
}

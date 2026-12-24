import { createCanvas, createPixelTexture } from './canvas.js';
import { FLOWERS, PETAL_COLORS, shadePetal } from './flowers.js';
import { SPRITE_DRAWINGS } from './sprite-drawings.js';

const CELL_SIZE = 16;
const CELLS_PER_ROW = 8;
const CENTER = (CELL_SIZE - 1) / 2;

let sheet = null;
let sheetTexture = null;

export function getSpriteTexture() {
  sheetTexture ??= createPixelTexture(getSpriteSheet());
  return sheetTexture;
}

// One sprite as an image address, for use in the menus.
export function getSpriteUrl(sprite, scale) {
  const size = CELL_SIZE * scale;
  const canvas = createCanvas(size, size);
  const context = canvas.getContext('2d');
  const { left, top } = cellPosition(sprite);
  context.imageSmoothingEnabled = false;
  context.drawImage(getSpriteSheet(), left, top, CELL_SIZE, CELL_SIZE, 0, 0, size, size);
  return canvas.toDataURL();
}

function getSpriteSheet() {
  sheet ??= drawSpriteSheet();
  return sheet;
}

function drawSpriteSheet() {
  const size = CELL_SIZE * CELLS_PER_ROW;
  const canvas = createCanvas(size, size);
  const context = canvas.getContext('2d');

  for (const [sprite, { palette, rows }] of Object.entries(SPRITE_DRAWINGS)) {
    drawCell(context, Number(sprite), (x, y) => palette[rows[y][x]]);
  }
  for (const [sprite, { colors, shade }] of Object.entries(FLOWERS)) {
    drawCell(context, Number(sprite), (x, y) => {
      const deltaX = x - CENTER;
      const deltaY = y - CENTER;
      return colors[shade(Math.atan2(deltaY, deltaX), Math.hypot(deltaX, deltaY))];
    });
  }
  for (const [sprite, colors] of Object.entries(PETAL_COLORS)) {
    drawCell(context, Number(sprite), (x, y) => shadePetal(colors, x, y));
  }
  return canvas;
}

function drawCell(context, sprite, colorAt) {
  const { left, top } = cellPosition(sprite);
  for (let y = 0; y < CELL_SIZE; y++) {
    for (let x = 0; x < CELL_SIZE; x++) {
      const color = colorAt(x, y);
      if (color) {
        context.fillStyle = color;
        context.fillRect(left + x, top + y, 1, 1);
      }
    }
  }
}

function cellPosition(sprite) {
  return {
    left: (sprite % CELLS_PER_ROW) * CELL_SIZE,
    top: Math.floor(sprite / CELLS_PER_ROW) * CELL_SIZE,
  };
}

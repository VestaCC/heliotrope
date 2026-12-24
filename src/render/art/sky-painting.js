import { clamp } from '../../game/math.js';
import { createRandom } from '../../game/random.js';
import { createCanvas } from './canvas.js';
import { hexToBytes } from './color.js';

const WIDTH = 384;
const HEIGHT = 192;
const COLOR_BANDS = 6;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export function paintNightSky(theme) {
  const { canvas, context, random } = createPainting(theme);
  paintGradient(context, theme.sky.night);
  paintStars(context, random);
  paintMoon(context);
  paintSkyline(context, random, theme.skyline.night);
  return canvas;
}

export function paintMorningSky(theme) {
  const { canvas, context, random } = createPainting(theme);
  paintGradient(context, theme.sky.morning);
  paintSkyline(context, random, theme.skyline.morning);
  paintTreetops(context, random, theme.moss);
  return canvas;
}

function createPainting(theme) {
  const canvas = createCanvas(WIDTH, HEIGHT);
  return { canvas, context: canvas.getContext('2d'), random: createRandom(theme.sky.seed) };
}

function paintGradient(context, colors) {
  const [top, middle, bottom] = colors.map(hexToBytes);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const dither = (BAYER[(y % 4) * 4 + (x % 4)] / 16 - 0.5) * 0.9;
      const band = Math.floor((y / HEIGHT) * (COLOR_BANDS - 0.001) + dither);
      const depth = clamp(band, 0, COLOR_BANDS - 1) / (COLOR_BANDS - 1);
      const isUpperHalf = depth < 0.5;
      const from = isUpperHalf ? top : middle;
      const to = isUpperHalf ? middle : bottom;
      const blend = isUpperHalf ? depth * 2 : depth * 2 - 1;
      const color = from.map((value, i) => Math.round(value + (to[i] - value) * blend));
      context.fillStyle = `rgb(${color.join(',')})`;
      context.fillRect(x, y, 1, 1);
    }
  }
}

function paintStars(context, random) {
  for (let i = 0; i < 260; i++) {
    context.fillStyle = random() < 0.3 ? '#ffffff' : '#8fa6c8';
    context.fillRect(Math.floor(random() * WIDTH), Math.floor(random() * HEIGHT * 0.7), 1, 1);
  }
}

function paintMoon(context) {
  context.fillStyle = '#dfe6ea';
  for (let y = -9; y <= 9; y++) {
    for (let x = -9; x <= 9; x++) {
      const isInMoon = x * x + y * y < 82;
      const isInShadow = (x + 4) ** 2 + (y + 3) ** 2 <= 60;
      if (isInMoon && !isInShadow) {
        context.fillRect(236 + x, 66 + y, 1, 1);
      }
    }
  }
}

// Ruined towers with crumbling tops.
function paintSkyline(context, random, color) {
  context.fillStyle = color;
  let left = 0;
  while (left < WIDTH) {
    const width = 6 + Math.floor(random() * 16);
    const height = 24 + Math.floor(random() * 66);
    for (let i = 0; i < width; i++) {
      const missing = random() < 0.4 ? Math.floor(random() * 5) : 0;
      context.fillRect(left + i, HEIGHT - height + missing, 1, height - missing);
    }
    left += width + Math.floor(random() * 9);
  }
}

function paintTreetops(context, random, colors) {
  for (let i = 0; i < 500; i++) {
    context.fillStyle = colors[Math.floor(random() * 3)];
    const x = Math.floor(random() * WIDTH);
    const y = HEIGHT - Math.floor(random() * 22);
    context.fillRect(x, y, 2, 1 + Math.floor(random() * 4));
  }
}

import { clamp } from '../../game/math.js';
import { createRandom } from '../../game/random.js';
import { createCanvas, createPixelTexture } from './canvas.js';

const TILE_SIZE = 16;
export const TILE_VARIANTS = 8;

// Indexes into a palette from themes.js.
const DARK = 0;
const MAIN = 1;
const LIGHT = 2;
const CRACK = 3;

const BARK_GRAIN = [1, 1, 2, 1, 0, 3, 1, 2, 1, 1, 0, 3, 2, 1, 1, 3];
const BARK_KNOT = [
  {
    shade: CRACK,
    pixels: [
      [6, 6],
      [7, 5],
      [8, 5],
      [9, 6],
      [9, 7],
      [8, 8],
      [7, 8],
      [6, 7],
    ],
  },
  {
    shade: DARK,
    pixels: [
      [7, 6],
      [8, 7],
      [7, 7],
      [8, 6],
    ],
  },
];

const PAINTERS = { brick: paintBrick, adobe: paintAdobe, cave: paintCave, bark: paintBark };

// Rows of the atlas, top to bottom: dead rock, living rock, dead wall, living wall, moss.
// Dead and living tiles share a seed, so their patterns line up when they blend.
export function createTileAtlas(theme) {
  const size = TILE_SIZE * TILE_VARIANTS;
  const canvas = createCanvas(size, size);
  const context = canvas.getContext('2d');
  for (let variant = 0; variant < TILE_VARIANTS; variant++) {
    paintTile(context, theme.style, theme.rock.dead, variant, 0, 1);
    paintTile(context, theme.style, theme.rock.alive, variant, 1, 1);
    paintTile(context, theme.style, theme.wall.dead, variant, 2, 2);
    paintTile(context, theme.style, theme.wall.alive, variant, 3, 2);
    paintMoss(context, theme.moss, variant, 4);
  }
  return createPixelTexture(canvas);
}

function paintTile(context, style, palette, variant, row, seed) {
  const random = createRandom(seed * 7919 + variant * 131 + 17);
  const randomPixel = () => Math.floor(random() * TILE_SIZE);
  const paint = (x, y, shade) => {
    context.fillStyle = palette[shade];
    context.fillRect(
      variant * TILE_SIZE + (x % TILE_SIZE),
      row * TILE_SIZE + (y % TILE_SIZE),
      1,
      1,
    );
  };
  PAINTERS[style](paint, random, variant);

  const chips = variant % 4 === 2 ? 5 : 2;
  for (let i = 0; i < chips; i++) {
    paint(randomPixel(), randomPixel(), CRACK);
  }
}

function forEachPixel(callback) {
  for (let y = 0; y < TILE_SIZE; y++) {
    for (let x = 0; x < TILE_SIZE; x++) {
      callback(x, y);
    }
  }
}

function paintBrick(paint, random, variant) {
  forEachPixel((x, y) => {
    const course = Math.floor(y / 4);
    const shifted = x + (course % 2 ? 4 : 0);
    const brick = Math.floor(shifted / 8);
    const tone = (course * 3 + brick * 5 + variant * 7) % 5;
    const isMortar = y % 4 === 3 || shifted % 8 === 7;
    let shade = MAIN;
    if (isMortar) {
      shade = CRACK;
    } else if (y % 4 === 0 && random() < 0.8) {
      shade = LIGHT;
    } else if (tone === 0) {
      shade = DARK;
    } else if (tone === 3 && random() < 0.3) {
      shade = LIGHT;
    }
    paint(x, y, shade);
  });
}

function paintAdobe(paint, random, variant) {
  forEachPixel((x, y) => {
    const roll = random();
    const seam = Math.floor(y / 8) % 2 ? 4 + (variant % 3) : 11 - (variant % 4);
    let shade = MAIN;
    if (x === seam) {
      shade = CRACK;
    } else if (y % 8 === 0 && roll < 0.6) {
      shade = LIGHT;
    } else if (y % 8 === 7) {
      shade = roll < 0.75 ? CRACK : DARK;
    } else if (roll < 0.1) {
      shade = DARK;
    } else if (roll > 0.93) {
      shade = LIGHT;
    }
    paint(x, y, shade);
  });
}

function paintCave(paint, random) {
  forEachPixel((x, y) => paint(x, y, random() < 0.12 ? DARK : MAIN));
  for (let i = 0; i < 4; i++) {
    const left = Math.floor(random() * TILE_SIZE);
    const top = Math.floor(random() * TILE_SIZE);
    const width = 3 + Math.floor(random() * 5);
    const height = 2 + Math.floor(random() * 3);
    paintBoulder(paint, left, top, width, height);
  }
}

function paintBoulder(paint, left, top, width, height) {
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const isCorner = y === 0 && (x === 0 || x === width - 1);
      let shade = MAIN;
      if (y === 0 && !isCorner) {
        shade = LIGHT;
      } else if (y === height - 1) {
        shade = CRACK;
      }
      paint(left + x, top + y, shade);
    }
  }
}

function paintBark(paint, random, variant) {
  for (let x = 0; x < TILE_SIZE; x++) {
    const shade = BARK_GRAIN[(x + variant * 5) % TILE_SIZE];
    for (let y = 0; y < TILE_SIZE; y++) {
      const sway = Math.floor((y + variant * 3) / 8) % 2;
      paint(x + sway, y, random() < 0.08 ? DARK : shade);
    }
  }
  if (variant % 3 === 0) {
    for (const { shade, pixels } of BARK_KNOT) {
      pixels.forEach(([x, y]) => paint(x, y, shade));
    }
  }
}

// Hangs over the edge of a ledge, to a different depth in every column.
function paintMoss(context, colors, variant, row) {
  const random = createRandom(variant * 77 + 5);
  let depth = 3;
  for (let x = 0; x < TILE_SIZE; x++) {
    depth = clamp(depth + Math.floor(random() * 3) - 1, 2, 7);
    for (let y = 0; y < depth; y++) {
      let shade = 0;
      if (y === 0) {
        shade = 2;
      } else if (y < depth - 1 && random() < 0.75) {
        shade = 1;
      }
      context.fillStyle = colors[shade];
      context.fillRect(variant * TILE_SIZE + x, row * TILE_SIZE + y, 1, 1);
    }
  }
}

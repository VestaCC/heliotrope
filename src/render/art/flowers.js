import { Sprite } from './sprite-names.js';

const TRANSPARENT = null;

// Flowers are drawn from the center out. `shade` gets an angle and a distance in pixels
// and returns an index into the flower's colors, or TRANSPARENT.
export const FLOWERS = {
  [Sprite.MORNING_GLORY]: {
    colors: ['#4a5fd0', '#6f8cf0', '#a7bcff', '#fff8e0', '#ffd257'],
    shade(angle, radius) {
      const star = Math.abs(Math.cos(angle * 2.5));
      if (radius < 1.6) {
        return 4;
      }
      if (radius < 3 || (star > 0.8 && radius < 2.2 + star * 3.2)) {
        return 3;
      }
      if (radius < 6) {
        return 1;
      }
      if (radius < 7.2 + 0.4 * star) {
        return star > 0.7 ? 2 : 0;
      }
      return TRANSPARENT;
    },
  },
  [Sprite.BOUGAINVILLEA]: {
    colors: ['#c42a7a', '#ea4a98', '#ff86bd', '#fff8e0', '#ffe08a'],
    shade(angle, radius) {
      const bract = Math.abs(Math.cos(angle * 1.5 + 0.4));
      const edge = 3.2 + 4.4 * bract ** 0.6;
      if (radius < 1.5) {
        return 3;
      }
      if (radius < 2.2) {
        return 4;
      }
      if (radius >= edge) {
        return TRANSPARENT;
      }
      if (bract > 0.96) {
        return 0;
      }
      return radius > edge - 1.3 ? 2 : 1;
    },
  },
  [Sprite.MOONFLOWER]: {
    colors: ['#7fb0b8', '#dcefee', '#ffffff', '#8fc87a', '#f2cf4a'],
    shade(angle, radius) {
      const star = Math.abs(Math.cos(angle * 2.5));
      if (radius < 1.8) {
        return 4;
      }
      if (star > 0.93 && radius < 6.2) {
        return 3;
      }
      if (radius < 5.6) {
        return 1;
      }
      if (radius < 7.4) {
        return star > 0.5 ? 2 : 0;
      }
      return TRANSPARENT;
    },
  },
  [Sprite.MONSTERA_FLOWER]: {
    colors: ['#d8c890', '#f4ecc4', '#fffbe8', '#e8c050', '#c89a38'],
    shade(angle, radius) {
      const x = radius * Math.cos(angle);
      const y = radius * Math.sin(angle);
      const isSpike = Math.abs(x) < 1.3 && Math.abs(y) < 4;
      if (isSpike) {
        return (Math.floor(y) + Math.floor(x)) & 1 ? 3 : 4;
      }
      const edge = (x * x) / 26 + (y * y) / 50;
      if (edge >= 1) {
        return TRANSPARENT;
      }
      if (x > 2.6) {
        return 0;
      }
      return edge < 0.6 ? 1 : 2;
    },
  },
  [Sprite.HELIOTROPE]: {
    colors: ['#6a3fb0', '#8d5fd8', '#c0a0ff', '#fff8e0', '#ffe08a'],
    shade(angle, radius) {
      if (radius > 7.2) {
        return TRANSPARENT;
      }
      // A cluster of tiny flowers, each four pixels wide.
      const x = Math.round(radius * Math.cos(angle)) + 20;
      const y = Math.round(radius * Math.sin(angle)) + 20;
      const column = x % 4;
      const row = (y + (x >> 2) * 2) % 4;
      if (column === 1 && row === 1) {
        return 3;
      }
      if (column === 3 && row === 3) {
        return radius > 5.5 ? TRANSPARENT : 0;
      }
      return row < 2 ? 2 : 1;
    },
  },
};

// Colors of the petals around a bud: vein, body, edge.
export const PETAL_COLORS = {
  [Sprite.MORNING_GLORY_PETAL]: ['#4a5fd0', '#6f8cf0', '#c4d2ff'],
  [Sprite.BOUGAINVILLEA_PETAL]: ['#c42a7a', '#ea4a98', '#ffa6d0'],
  [Sprite.MOONFLOWER_PETAL]: ['#b9d8d0', '#eaf8f0', '#ffffff'],
  [Sprite.MONSTERA_PETAL]: ['#d8c890', '#f4ecc4', '#fffbe8'],
  [Sprite.HELIOTROPE_PETAL]: ['#6a3fb0', '#8d5fd8', '#d0b8ff'],
};

export function shadePetal([vein, body, edge], x, y) {
  const across = (x - 7.5) / 5.2;
  const height = (15 - y) / 15;
  const halfWidth = Math.sin(Math.PI * height ** 0.75) * 0.95 + 0.12;
  if (Math.abs(across) > halfWidth) {
    return TRANSPARENT;
  }
  if (Math.abs(across) < 0.12) {
    return vein;
  }
  return height > 0.72 || across < 0.3 - halfWidth ? edge : body;
}

import { hexToUnits } from '../art/color.js';
import { getSpecies } from '../art/species.js';
import { GATE_COLORS } from './gate-view.js';

const STEM_COLORS = 'stem';
const GATE_COLOR = 'gate';

// Values above 1 glow.
const GOLD = [1.6, 1.2, 0.4];
const PALE_GOLD = [1.4, 1.3, 0.9];
const EMBER = [1.4, 0.5, 0.2];
const ASH = [0.35, 0.3, 0.3];

// A burst of particles, and sometimes a shake, for each thing that can happen.
const EFFECTS = {
  grew: { count: 2, colors: STEM_COLORS, speed: 0.7, life: 0.5, size: 0.08, gravity: 1 },
  drankDew: {
    count: 16,
    colors: ['#7fd4ff', '#e8fbff', '#3aa0e0'].map(hexToUnits),
    speed: 2.6,
    life: 0.6,
    gravity: 5,
  },
  gatheredPollen: {
    count: 24,
    colors: [GOLD, PALE_GOLD],
    speed: 3,
    life: 0.9,
    gravity: -0.6,
    drag: 2.5,
  },
  touchedWrongBud: { count: 10, colors: [[0.7, 0.7, 0.75]], speed: 1.4, life: 0.5, shake: 0.25 },
  returned: { count: 6, colors: [[0.9, 0.9, 0.8]], speed: 1, life: 0.4 },
  reachedGlowcap: {
    count: 12,
    colors: ['#58e0d0', '#e8fff8'].map(hexToUnits),
    speed: 1.6,
    life: 0.7,
    gravity: -1,
  },
  glowcapLit: { count: 10, colors: [[0.5, 1.4, 1.2]], speed: 1.4, life: 0.8, gravity: -1.2 },
  scorched: { count: 10, colors: [EMBER, ASH], speed: 1.6, life: 0.6, gravity: -2, shake: 0.4 },
  ignited: {
    count: 8,
    colors: [
      [2, 0.9, 0.2],
      [1.6, 0.4, 0.1],
    ],
    speed: 1.4,
    life: 0.7,
    size: 0.12,
    gravity: -3,
  },
  burnt: {
    count: 14,
    colors: [
      [1.8, 0.7, 0.2],
      [0.25, 0.22, 0.24],
      [0.4, 0.34, 0.34],
    ],
    speed: 1.8,
    life: 1,
    size: 0.12,
    gravity: -2,
    shake: 0.3,
  },
  blighted: {
    count: 20,
    colors: ['#c43c86', '#7a2358', '#ff86bd'].map(hexToUnits),
    speed: 2.4,
    life: 0.7,
    gravity: 3,
    shake: 0.55,
  },
  startedChewing: {
    count: 5,
    colors: [hexToUnits('#a8e06a')],
    speed: 1.2,
    life: 0.5,
    gravity: 4,
  },
  bitThrough: { count: 18, colors: STEM_COLORS, speed: 2.4, life: 0.8, gravity: 5, shake: 0.5 },
  gateOpened: { count: 8, colors: GATE_COLOR, speed: 1.5, life: 0.5, shake: 0.22 },
  gateClosed: { count: 8, colors: GATE_COLOR, speed: 1.5, life: 0.5, shake: 0.22 },
  becameButterfly: {
    count: 26,
    colors: [hexToUnits('#ff8fb0'), hexToUnits('#ffc6a0'), [1.4, 1.3, 1]],
    speed: 2.2,
    life: 1,
    gravity: -0.8,
    drag: 2,
  },
  bloomed: {
    count: 44,
    colors: STEM_COLORS,
    speed: 4.2,
    life: 1.3,
    size: 0.13,
    gravity: 0.6,
    drag: 2.2,
    shake: 0.4,
  },
  froze: {
    count: 40,
    colors: [[1, 1.2, 1.3], hexToUnits('#9fd4f8')],
    speed: 3.4,
    life: 1.1,
    gravity: 3,
    shake: 0.8,
  },
};

export function playEventEffect(event, chapter, particles, cameraRig) {
  const effect = EFFECTS[event.type];
  if (!effect) {
    return;
  }
  particles.burst(event.x, event.y, { ...effect, colors: chooseColors(event, chapter, effect) });
  cameraRig.addShake(effect.shake ?? 0);
}

function chooseColors(event, chapter, { colors }) {
  if (colors === GATE_COLOR) {
    return [hexToUnits(GATE_COLORS[event.gate.color])];
  }
  if (colors !== STEM_COLORS) {
    return colors;
  }
  const stem = getSpecies(chapter, event.plant.kind).stem.map(hexToUnits);
  return event.type === 'bloomed' ? [[1.5, 1.2, 0.7], ...stem, [1.4, 0.8, 1]] : stem;
}
